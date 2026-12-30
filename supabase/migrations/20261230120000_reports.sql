-- Reports ("Signaler" button on announcements and conversations).
--
-- The hosted project already had a small reports table (id, reporter_id,
-- reported_user_id, reason, status, created_at), so this migration completes it
-- there and creates it from scratch everywhere else.
--
-- Clients never insert directly: the report_content RPC works out who is being
-- reported, so nobody can file a report against an arbitrary person.
-- Read the reports in Studio: table reports, status = 'pending'.

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.users (id) on delete set null,
  reported_user_id uuid references public.users (id) on delete set null,
  reason text not null,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

alter table public.reports
  add column if not exists announcement_id uuid references public.announcements (id) on delete set null,
  add column if not exists conversation_id uuid references public.conversations (id) on delete set null,
  add column if not exists details text;

create index if not exists reports_status_created_idx on public.reports (status, created_at desc);
create index if not exists reports_reporter_idx on public.reports (reporter_id);
create index if not exists reports_reported_user_idx on public.reports (reported_user_id);
create index if not exists reports_announcement_idx on public.reports (announcement_id);
create index if not exists reports_conversation_idx on public.reports (conversation_id);

alter table public.reports enable row level security;

revoke all on public.reports from anon, authenticated;
grant select on public.reports to authenticated;

drop policy if exists "reporters read own reports" on public.reports;
create policy "reporters read own reports" on public.reports
  for select to authenticated using ((select auth.uid()) = reporter_id);

-- Give exactly one of the two ids.
create or replace function public.report_content(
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
    where r.reporter_id = v_uid and r.status = 'pending'
      and r.announcement_id is not distinct from p_announcement_id
      and r.conversation_id is not distinct from p_conversation_id
  ) then
    return;
  end if;

  if (select count(*) from public.reports r
      where r.reporter_id = v_uid and r.created_at > now() - interval '1 day') >= 20 then
    raise exception 'Trop de signalements aujourd''hui';
  end if;

  insert into public.reports (reporter_id, reported_user_id, announcement_id, conversation_id, reason, details)
  values (v_uid, v_reported, p_announcement_id, p_conversation_id, p_reason, nullif(btrim(p_details), ''));
end;
$$;

revoke execute on function public.report_content(text, uuid, uuid, text) from public, anon;
grant execute on function public.report_content(text, uuid, uuid, text) to authenticated;
