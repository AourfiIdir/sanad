-- =============================================================================
-- Local development data. Loaded automatically by `supabase db reset`.
-- Never run against production.
--
-- Test accounts (password for all: password123)
--   amira@example.com   patient,  Alger        (has a phone number)
--   yacine@example.com  voyageur, Oran         (has a phone number)
--   fatima@example.com  patient,  Constantine  (no phone: exercises /phone)
--   karim@example.com   voyageur, Blida        (has a phone number)
-- =============================================================================

-- Auth users. Token columns must be '' (not NULL) or GoTrue refuses the login.
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
select
  '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
  extensions.crypt('password123', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  jsonb_build_object('full_name', u.full_name), now(), now(),
  '', '', '', ''
from (values
  ('11111111-1111-1111-1111-111111111111'::uuid, 'amira@example.com',  'Amira Benali'),
  ('22222222-2222-2222-2222-222222222222'::uuid, 'yacine@example.com', 'Yacine Meziani'),
  ('33333333-3333-3333-3333-333333333333'::uuid, 'fatima@example.com', 'Fatima Zouaoui'),
  ('44444444-4444-4444-4444-444444444444'::uuid, 'karim@example.com',  'Karim Hadj')
) as u (id, email, full_name);

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text, 'email',
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       now(), now(), now()
from auth.users u;

-- public.users rows were created by the on_auth_user_created trigger; fill in profiles.
update public.users set phone = '0551234567', city = 'Alger',       user_type = 'patient'  where id = '11111111-1111-1111-1111-111111111111';
update public.users set phone = '0662345678', city = 'Oran',        user_type = 'voyageur' where id = '22222222-2222-2222-2222-222222222222';
update public.users set phone = null,         city = 'Constantine', user_type = 'patient'  where id = '33333333-3333-3333-3333-333333333333';
update public.users set phone = '0554567890', city = 'Blida',       user_type = 'voyageur' where id = '44444444-4444-4444-4444-444444444444';

-- Catalog
insert into public.products (id, name, description, category, stock_estimate) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'Fortimel Compact', 'Complément nutritionnel hypercalorique, 125 ml', 'nutrition', 100),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'Fortimel Protein', 'Complément nutritionnel hyperprotéiné, 200 ml', 'nutrition', 80),
  ('aaaaaaaa-0000-0000-0000-000000000003', 'Fortimel Extra',   'Complément nutritionnel riche en énergie, 200 ml', 'nutrition', 60);

-- Announcements (message format matches components/publish-announcement-form.tsx)
insert into public.announcements (id, user_id, product_id, type, quantity, wilaya, daira, travel_date, message) values
  ('bbbbbbbb-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'aaaaaaaa-0000-0000-0000-000000000001',
   'offer', 6, 'Alger', 'Sidi M''Hamed', current_date + 14,
   E'Je rentre de Paris avec des bouteilles en surplus.\nProduit: Fortimel Compact\nSaveur: Vanille'),
  ('bbbbbbbb-0000-0000-0000-000000000002', '44444444-4444-4444-4444-444444444444', 'aaaaaaaa-0000-0000-0000-000000000002',
   'offer', 4, 'Blida', 'Boufarik', current_date + 7,
   E'Stock disponible, je peux passer par Alger.\nProduit: Fortimel Protein\nSaveur: Chocolat'),
  ('bbbbbbbb-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000001',
   'need', 3, 'Alger', 'Bab El Oued', null,
   E'Besoin pour ma mère en chimiothérapie.\nProduit: Fortimel Compact\nSaveur: Fraise'),
  ('bbbbbbbb-0000-0000-0000-000000000004', '33333333-3333-3333-3333-333333333333', 'aaaaaaaa-0000-0000-0000-000000000003',
   'need', 2, 'Constantine', 'El Khroub', null,
   E'Introuvable en pharmacie ici.\nProduit: Fortimel Extra\nSaveur: Neutre');

-- Amira contacts Yacine about his offer; Yacine reserves 2 units for her.
insert into public.conversations (id, announcement_id, owner_id, client_id) values
  ('cccccccc-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001',
   '22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111');

insert into public.messages (conversation_id, sender_id, content, created_at) values
  ('cccccccc-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111',
   'Bonjour, est-ce qu''il vous reste du Fortimel Compact ? J''en aurais besoin de 2.', now() - interval '2 hours'),
  ('cccccccc-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222',
   'Oui bien sûr, je vous les réserve. On se retrouve à Alger Centre ?', now() - interval '1 hour');

-- client_id is filled from the conversation; the stock trigger takes remaining 6 -> 4
-- and posts a "reservation" notice in the chat.
insert into public.reservations (conversation_id, quantity, status) values
  ('cccccccc-0000-0000-0000-000000000001', 2, 'pending');
