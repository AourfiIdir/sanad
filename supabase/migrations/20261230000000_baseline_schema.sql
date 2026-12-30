-- =============================================================================
-- Baseline schema for L'Escale Médicale (sanad)
--
-- This is the single source of truth for the database. It replaces the tables
-- that were created by hand in the Supabase dashboard plus the legacy
-- migrations 001-005 (kept for reference in supabase/legacy-migrations/).
--
-- To change the schema, never edit the dashboard: create a new migration with
--   supabase migration new <name>
-- and apply it locally with
--   supabase db reset
-- =============================================================================


-- -----------------------------------------------------------------------------
-- Reference data
-- -----------------------------------------------------------------------------

create table public.wilayas (
  code smallint primary key,
  name text not null unique
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text,
  category text,
  stock_estimate integer,
  -- Either a full https:// URL or a path inside the public "products" bucket
  -- (see lib/product-images.ts).
  image_url text,
  created_at timestamptz not null default now()
);


-- -----------------------------------------------------------------------------
-- Users (one row per auth user, created automatically on sign-up)
-- -----------------------------------------------------------------------------

create table public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default 'Anonyme',
  email text,
  avatar_url text,
  phone text,
  city text,
  role text not null default 'user' check (role in ('user', 'admin')),
  user_type text check (user_type in ('patient', 'voyageur')),
  created_at timestamptz not null default now()
);

-- Non-sensitive columns only. Everyone can read this view; phone and email
-- stay private in public.users (readable by the owner only). The view runs
-- with its owner's rights on purpose, so it can read past the users RLS.
-- The Supabase advisor reports this as "security_definer_view": that is
-- expected. Do NOT switch it to security_invoker, or every name in the app
-- turns into "Utilisateur".
create view public.user_public_profile as
  select id, name, city, avatar_url
  from public.users;


-- -----------------------------------------------------------------------------
-- Announcements (offers and needs)
-- -----------------------------------------------------------------------------

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  type text not null check (type in ('offer', 'need')),
  quantity integer check (quantity is null or quantity > 0),
  -- Maintained by triggers: quantity minus units held by active reservations.
  remaining_quantity integer,
  wilaya text references public.wilayas (name) on update cascade,
  daira text,
  travel_date date,
  message text,
  status text not null default 'active'
    check (status in ('active', 'fulfilled', 'cancelled', 'expired')),
  fulfilled_at timestamptz,
  created_at timestamptz not null default now(),
  constraint remaining_quantity_range check (
    remaining_quantity is null
    or (remaining_quantity >= 0 and remaining_quantity <= quantity)
  )
);

create index announcements_status_created_idx on public.announcements (status, created_at desc);
create index announcements_user_idx on public.announcements (user_id);
create index announcements_product_idx on public.announcements (product_id);
create index announcements_wilaya_idx on public.announcements (wilaya);


-- -----------------------------------------------------------------------------
-- Conversations, messages, reservations
-- -----------------------------------------------------------------------------

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  announcement_id uuid not null references public.announcements (id) on delete cascade,
  owner_id uuid not null references public.users (id) on delete cascade,   -- announcement author
  client_id uuid not null references public.users (id) on delete cascade,  -- person who reached out
  created_at timestamptz not null default now(),
  last_message_at timestamptz,
  last_message_preview text,
  owner_last_read_at timestamptz,
  client_last_read_at timestamptz,
  constraint conversations_announcement_client_key unique (announcement_id, client_id),
  constraint conversations_distinct_participants check (owner_id <> client_id)
);

create index conversations_owner_idx on public.conversations (owner_id);
create index conversations_client_idx on public.conversations (client_id);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid not null references public.users (id) on delete cascade,
  content text not null check (char_length(content) between 1 and 4000),
  -- 'reservation' content is "<quantity>|<remaining>", 'phone_share' content is the number.
  message_type text not null default 'text'
    check (message_type in ('text', 'phone_share', 'reservation')),
  created_at timestamptz not null default now()
);

create index messages_conversation_created_idx on public.messages (conversation_id, created_at);
create index messages_sender_idx on public.messages (sender_id);

create table public.reservations (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  -- Filled in from the conversation by a trigger; callers don't send it.
  client_id uuid not null references public.users (id) on delete cascade,
  quantity integer not null check (quantity > 0),
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'completed', 'cancelled')),
  confirmed_at timestamptz,
  created_at timestamptz not null default now()
);

create index reservations_conversation_idx on public.reservations (conversation_id, created_at desc);
create index reservations_client_idx on public.reservations (client_id);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,      -- person reviewed
  reviewer_id uuid not null references public.users (id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now(),
  constraint reviews_not_self check (user_id <> reviewer_id)
);

create index reviews_user_idx on public.reviews (user_id);
create index reviews_reviewer_idx on public.reviews (reviewer_id);


-- -----------------------------------------------------------------------------
-- Triggers and functions
-- -----------------------------------------------------------------------------

-- Create public.users row when someone signs up.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.users (id, name, email, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1), 'Anonyme'),
    new.email,
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();


-- Keep remaining_quantity in step with quantity. On insert it starts full; when
-- the author edits the quantity, units already reserved stay reserved (the
-- check constraint rejects a quantity below what is reserved).
create function public.announcements_sync_remaining()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.remaining_quantity := new.quantity;
  elsif new.quantity is distinct from old.quantity then
    new.remaining_quantity :=
      new.quantity - (coalesce(old.quantity, 0) - coalesce(old.remaining_quantity, 0));
  end if;
  return new;
end;
$$;

create trigger announcements_sync_remaining
  before insert or update of quantity on public.announcements
  for each row execute function public.announcements_sync_remaining();


-- Reservation client is always the conversation's client.
create function public.reservations_set_client()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  select c.client_id into new.client_id
  from public.conversations c
  where c.id = new.conversation_id;

  if new.client_id is null then
    raise exception 'Conversation introuvable';
  end if;
  return new;
end;
$$;

create trigger reservations_set_client
  before insert on public.reservations
  for each row execute function public.reservations_set_client();


-- Deduct / restore announcement stock when reservations change, so that
--   remaining_quantity = quantity - sum(quantity of non-cancelled reservations)
-- pending, accepted and completed reservations hold stock (completed units were
-- handed over); only cancelling or deleting a reservation gives units back.
create function public.sync_reservation_stock()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  v_conversation_id uuid;
  v_announcement_id uuid;
  v_owner_id uuid;
  v_delta integer;
  v_remaining integer;
begin
  if tg_op = 'DELETE' then
    if old.status = 'cancelled' then
      return old;
    end if;
    v_conversation_id := old.conversation_id;
    v_delta := old.quantity;
  elsif tg_op = 'UPDATE' then
    if new.status = 'cancelled' and old.status <> 'cancelled' then
      v_delta := old.quantity;
    elsif old.status = 'cancelled' and new.status <> 'cancelled' then
      v_delta := -new.quantity;
    else
      return new;
    end if;
    v_conversation_id := new.conversation_id;
  else
    if new.status = 'cancelled' then
      return new;
    end if;
    v_conversation_id := new.conversation_id;
    v_delta := -new.quantity;
  end if;

  select c.announcement_id, c.owner_id into v_announcement_id, v_owner_id
  from public.conversations c
  where c.id = v_conversation_id;

  if v_announcement_id is null then
    raise exception 'Conversation has no linked announcement';
  end if;

  update public.announcements
  set remaining_quantity = remaining_quantity + v_delta
  where id = v_announcement_id
    and remaining_quantity + v_delta between 0 and quantity
  returning remaining_quantity into v_remaining;

  if v_remaining is null then
    if v_delta < 0 then
      raise exception 'Stock insuffisant';
    else
      raise exception 'Stock invalide';
    end if;
  end if;

  -- Announce new reservations in the chat (rendered by components/chat.tsx).
  if tg_op = 'INSERT' then
    insert into public.messages (conversation_id, sender_id, content, message_type)
    values (v_conversation_id, v_owner_id, new.quantity || '|' || v_remaining, 'reservation');
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create trigger on_reservation_stock_change
  after insert or update of status or delete on public.reservations
  for each row execute function public.sync_reservation_stock();


-- Keep the inbox preview fresh.
create function public.update_conversation_last_message()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  update public.conversations
  set
    last_message_at = new.created_at,
    last_message_preview = case new.message_type
      when 'phone_share' then '📞 Numéro de téléphone partagé'
      when 'reservation' then '✅ Réservation de ' || split_part(new.content, '|', 1) || ' unité(s)'
      else left(new.content, 200)
    end
  where id = new.conversation_id;
  return new;
end;
$$;

create trigger on_message_insert
  after insert on public.messages
  for each row execute function public.update_conversation_last_message();


-- RPC: mark a conversation as read for the caller.
create function public.mark_conversation_read(p_conversation_id uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  update public.conversations
  set owner_last_read_at = case when owner_id = v_uid then now() else owner_last_read_at end,
      client_last_read_at = case when client_id = v_uid then now() else client_last_read_at end
  where id = p_conversation_id
    and v_uid in (owner_id, client_id);
end;
$$;


-- RPC: post the caller's phone number in a conversation.
create function public.share_phone_number(p_conversation_id uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_phone text;
begin
  if not exists (
    select 1 from public.conversations c
    where c.id = p_conversation_id and v_uid in (c.owner_id, c.client_id)
  ) then
    raise exception 'You are not a participant of this conversation';
  end if;

  select u.phone into v_phone from public.users u where u.id = v_uid;

  if v_phone is null or v_phone = '' then
    raise exception 'You have no phone number on your profile';
  end if;

  insert into public.messages (conversation_id, sender_id, content, message_type)
  values (p_conversation_id, v_uid, v_phone, 'phone_share');
end;
$$;

revoke execute on function public.mark_conversation_read(uuid) from public, anon;
revoke execute on function public.share_phone_number(uuid) from public, anon;
grant execute on function public.mark_conversation_read(uuid) to authenticated;
grant execute on function public.share_phone_number(uuid) to authenticated;

-- Trigger functions are not API endpoints (triggers still fire without this grant).
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.announcements_sync_remaining() from public, anon, authenticated;
revoke execute on function public.reservations_set_client() from public, anon, authenticated;
revoke execute on function public.sync_reservation_stock() from public, anon, authenticated;
revoke execute on function public.update_conversation_last_message() from public, anon, authenticated;


-- -----------------------------------------------------------------------------
-- Row level security
-- (select auth.uid()) is wrapped so Postgres evaluates it once per query.
-- -----------------------------------------------------------------------------

alter table public.wilayas       enable row level security;
alter table public.products      enable row level security;
alter table public.users         enable row level security;
alter table public.announcements enable row level security;
alter table public.conversations enable row level security;
alter table public.messages      enable row level security;
alter table public.reservations  enable row level security;
alter table public.reviews       enable row level security;

create policy "wilayas are public" on public.wilayas for select using (true);
create policy "products are public" on public.products for select using (true);

-- users: private to their owner (public fields go through user_public_profile)
create policy "users read own row" on public.users
  for select to authenticated using ((select auth.uid()) = id);
create policy "users insert own row" on public.users
  for insert to authenticated with check ((select auth.uid()) = id);
create policy "users update own row" on public.users
  for update to authenticated using ((select auth.uid()) = id);

-- users may not promote themselves: role is not writable from the API
revoke insert, update on public.users from anon, authenticated;
grant insert (id, name, email, avatar_url, phone, city, user_type) on public.users to authenticated;
grant update (id, name, email, avatar_url, phone, city, user_type) on public.users to authenticated;

-- announcements
create policy "announcements are public" on public.announcements
  for select using (true);
create policy "authors create announcements" on public.announcements
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "authors update announcements" on public.announcements
  for update to authenticated using ((select auth.uid()) = user_id);
create policy "authors delete announcements" on public.announcements
  for delete to authenticated using ((select auth.uid()) = user_id);

-- conversations: only the two participants see them; only the client opens one,
-- and owner_id must be the announcement's real author
create policy "participants read conversations" on public.conversations
  for select to authenticated
  using ((select auth.uid()) in (owner_id, client_id));
create policy "clients open conversations" on public.conversations
  for insert to authenticated
  with check (
    (select auth.uid()) = client_id
    and owner_id = (select a.user_id from public.announcements a where a.id = announcement_id)
  );

-- messages: participants only; phone shares and reservation notices come from
-- server-side functions, so clients may only post plain text as themselves
create policy "participants read messages" on public.messages
  for select to authenticated
  using (exists (
    select 1 from public.conversations c
    where c.id = conversation_id and (select auth.uid()) in (c.owner_id, c.client_id)
  ));
create policy "participants send messages" on public.messages
  for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and message_type = 'text'
    and exists (
      select 1 from public.conversations c
      where c.id = conversation_id and (select auth.uid()) in (c.owner_id, c.client_id)
    )
  );

-- reservations: the announcement author creates and deletes; both can read and
-- change the status (only status/confirmed_at are writable)
create policy "participants read reservations" on public.reservations
  for select to authenticated
  using (
    (select auth.uid()) = client_id
    or (select auth.uid()) = (select c.owner_id from public.conversations c where c.id = conversation_id)
  );
create policy "owners create reservations" on public.reservations
  for insert to authenticated
  with check ((select auth.uid()) = (select c.owner_id from public.conversations c where c.id = conversation_id));
create policy "participants update reservations" on public.reservations
  for update to authenticated
  using (
    (select auth.uid()) = client_id
    or (select auth.uid()) = (select c.owner_id from public.conversations c where c.id = conversation_id)
  );
create policy "owners delete reservations" on public.reservations
  for delete to authenticated
  using ((select auth.uid()) = (select c.owner_id from public.conversations c where c.id = conversation_id));

revoke update on public.reservations from anon, authenticated;
grant update (status, confirmed_at) on public.reservations to authenticated;

-- reviews
create policy "reviews are public" on public.reviews for select using (true);
create policy "users write reviews as themselves" on public.reviews
  for insert to authenticated with check ((select auth.uid()) = reviewer_id);


-- -----------------------------------------------------------------------------
-- Realtime (chat, inbox and unread badge listen to new messages)
-- -----------------------------------------------------------------------------

alter publication supabase_realtime add table public.messages;


-- -----------------------------------------------------------------------------
-- Storage: public bucket for product photos
-- -----------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('products', 'products', true)
on conflict (id) do nothing;


-- -----------------------------------------------------------------------------
-- The 58 wilayas of Algeria
-- -----------------------------------------------------------------------------

insert into public.wilayas (code, name) values
  (1, 'Adrar'), (2, 'Chlef'), (3, 'Laghouat'), (4, 'Oum El Bouaghi'), (5, 'Batna'),
  (6, 'Béjaïa'), (7, 'Biskra'), (8, 'Béchar'), (9, 'Blida'), (10, 'Bouira'),
  (11, 'Tamanrasset'), (12, 'Tébessa'), (13, 'Tlemcen'), (14, 'Tiaret'), (15, 'Tizi Ouzou'),
  (16, 'Alger'), (17, 'Djelfa'), (18, 'Jijel'), (19, 'Sétif'), (20, 'Saïda'),
  (21, 'Skikda'), (22, 'Sidi Bel Abbès'), (23, 'Annaba'), (24, 'Guelma'), (25, 'Constantine'),
  (26, 'Médéa'), (27, 'Mostaganem'), (28, 'M''Sila'), (29, 'Mascara'), (30, 'Ouargla'),
  (31, 'Oran'), (32, 'El Bayadh'), (33, 'Illizi'), (34, 'Bordj Bou Arréridj'), (35, 'Boumerdès'),
  (36, 'El Tarf'), (37, 'Tindouf'), (38, 'Tissemsilt'), (39, 'El Oued'), (40, 'Khenchela'),
  (41, 'Souk Ahras'), (42, 'Tipaza'), (43, 'Mila'), (44, 'Aïn Defla'), (45, 'Naâma'),
  (46, 'Aïn Témouchent'), (47, 'Ghardaïa'), (48, 'Relizane'), (49, 'Timimoun'), (50, 'Bordj Badji Mokhtar'),
  (51, 'Ouled Djellal'), (52, 'Béni Abbès'), (53, 'In Salah'), (54, 'In Guezzam'), (55, 'Touggourt'),
  (56, 'Djanet'), (57, 'El M''Ghair'), (58, 'El Meniaa')
on conflict (code) do nothing;
