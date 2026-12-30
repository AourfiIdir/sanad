-- 1. SECURITY -----------------------------------------------------------------

-- This view runs with its owner's rights, so any write through it skips RLS:
-- with the default grants, a visitor could rename or delete every user.
revoke all on public.user_public_profile from public, anon, authenticated;
grant select on public.user_public_profile to anon, authenticated;

-- Nobody may create their own profile row as an admin.
alter policy "insert_self" on public.users
  with check (auth.uid() = id and role = 'user');

-- Clients post plain text only. Phone shares go through share_phone_number and
-- reservation notices come from a trigger, so neither can be forged.
alter policy "messages_insert" on public.messages
  with check (
    sender_id = auth.uid()
    and message_type = 'text'
    and conversation_id in (
      select c.id from public.conversations c
      where c.owner_id = auth.uid() or c.client_id = auth.uid()
    )
  );

-- Both participants may change a reservation's status, never its quantity.
revoke update on public.reservations from anon, authenticated;
grant update (status, confirmed_at) on public.reservations to authenticated;

-- Trigger functions and maintenance helpers are not API endpoints.
do $$
declare f regprocedure;
begin
  for f in
    select p.oid::regprocedure from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and (p.prorettype = 'trigger'::regtype
           or p.proname in ('recalc_announcement_remaining', 'expire_stale_announcements'))
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
  end loop;
end $$;


-- 2. CLOSED ANNOUNCEMENTS -----------------------------------------------------

-- Without this, a conversation vanishes from the client's inbox as soon as the
-- announcement is fulfilled or cancelled.
create policy "participants_select" on public.announcements
  for select to authenticated
  using (exists (
    select 1 from public.conversations c
    where c.announcement_id = announcements.id
      and (c.owner_id = (select auth.uid()) or c.client_id = (select auth.uid()))
  ));


-- 3. RESERVATION NOTICES IN THE CHAT ------------------------------------------

alter table public.messages drop constraint messages_message_type_check;
alter table public.messages add constraint messages_message_type_check
  check (message_type in ('text', 'phone_share', 'reservation'));

-- Content is "<quantity>|<remaining>" (rendered by components/chat.tsx).
create function public.post_reservation_notice()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.messages (conversation_id, sender_id, content, message_type)
  select c.id, c.owner_id, new.quantity || '|' || a.remaining_quantity, 'reservation'
  from public.conversations c
  join public.announcements a on a.id = c.announcement_id
  where c.id = new.conversation_id and new.status <> 'cancelled';
  return null;
end;
$$;
revoke execute on function public.post_reservation_notice() from public, anon, authenticated;

-- Triggers run in name order: "zz" puts this after the stock recalculation.
create trigger trg_zz_reservation_notice
  after insert on public.reservations
  for each row execute function public.post_reservation_notice();

-- Readable inbox previews, and no phone number copied into the preview.
create or replace function public.update_conversation_last_message()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  update public.conversations
  set last_message_at = new.created_at,
      last_message_preview = case new.message_type
        when 'phone_share' then 'Numéro de téléphone partagé'
        when 'reservation' then 'Réservation de ' || split_part(new.content, '|', 1) || ' unité(s)'
        else left(new.content, 140)
      end
  where id = new.conversation_id;
  return new;
end;
$$;


-- 4. REPORTS ("Signaler") -----------------------------------------------------

alter table public.reports
  add column reported_conversation_id uuid references public.conversations (id) on delete set null,
  add column details text;

-- Deleting the announcement or message must not erase the report about it.
alter table public.reports
  drop constraint reports_reported_announcement_id_fkey,
  drop constraint reports_reported_message_id_fkey,
  add constraint reports_reported_announcement_id_fkey
    foreign key (reported_announcement_id) references public.announcements (id) on delete set null,
  add constraint reports_reported_message_id_fkey
    foreign key (reported_message_id) references public.messages (id) on delete set null;

create index reports_status_created_idx on public.reports (status, created_at desc);
create index reports_reporter_idx on public.reports (reporter_id);

-- Reports are only created by the function below, which works out who is being
-- reported. Admins keep their read and update policies.
drop policy "reports_insert" on public.reports;
revoke all on public.reports from anon;
revoke insert, delete, truncate on public.reports from authenticated;

-- Give exactly one of the two ids.
create function public.report_content(
  p_reason text,
  p_announcement_id uuid default null,
  p_conversation_id uuid default null,
  p_details text default null
)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_reported uuid;
begin
  if v_uid is null then
    raise exception 'Connexion requise';
  end if;
  if num_nonnulls(p_announcement_id, p_conversation_id) <> 1 then
    raise exception 'Signalement invalide';
  end if;
  if p_reason is null or p_reason not in ('money', 'scam', 'product', 'abuse', 'other') then
    raise exception 'Motif invalide';
  end if;
  if char_length(p_details) > 1000 then
    raise exception 'Message trop long';
  end if;

  if p_announcement_id is not null then
    select a.user_id into v_reported from public.announcements a where a.id = p_announcement_id;
  else
    select case when c.owner_id = v_uid then c.client_id else c.owner_id end into v_reported
    from public.conversations c
    where c.id = p_conversation_id and v_uid in (c.owner_id, c.client_id);
  end if;

  if v_reported is null then
    raise exception 'Contenu introuvable';
  end if;
  if v_reported = v_uid then
    raise exception 'Vous ne pouvez pas vous signaler vous-même';
  end if;

  -- Serialize one person's reports, so the two checks below cannot be raced.
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text, 0));

  -- Same thing already reported and not handled yet: nothing to add.
  if exists (
    select 1 from public.reports r
    where r.reporter_id = v_uid and r.status = 'open'
      and r.reported_announcement_id is not distinct from p_announcement_id
      and r.reported_conversation_id is not distinct from p_conversation_id
  ) then
    return;
  end if;

  if (select count(*) from public.reports r
      where r.reporter_id = v_uid and r.created_at > now() - interval '1 day') >= 20 then
    raise exception 'Trop de signalements aujourd''hui';
  end if;

  insert into public.reports
    (reporter_id, reported_user_id, reported_announcement_id, reported_conversation_id, reason, details)
  values (v_uid, v_reported, p_announcement_id, p_conversation_id, p_reason, nullif(btrim(p_details), ''));
end;
$$;

revoke execute on function public.report_content(text, uuid, uuid, text) from public, anon;
grant execute on function public.report_content(text, uuid, uuid, text) to authenticated;


-- 5. DATA FIX -----------------------------------------------------------------

-- Old rows stored "16 - Alger" instead of "Alger", so filters missed them.
update public.announcements
set wilaya = regexp_replace(wilaya, '^\d+\s*-\s*', '')
where wilaya ~ '^\d+\s*-\s*';
