-- Wipe all user-generated data in the production database.
-- Keeps reference/catalog data the app needs: products, wilayas.
-- Run with:  supabase db query --linked --file scripts/wipe-data.sql
-- or paste into Dashboard > Database > SQL Editor.

BEGIN;

-- 1. User-generated rows, children first (FK order)
TRUNCATE TABLE public.reservations CASCADE;
TRUNCATE TABLE public.messages;
TRUNCATE TABLE public.conversations;
TRUNCATE TABLE public.announcements;
TRUNCATE TABLE public.reviews;
TRUNCATE TABLE public.users;

-- 2. Delete all Auth users (sessions, refresh tokens, identities cascade)
DELETE FROM auth.users;

-- 3. Delete announcement images in the "products" storage bucket
--    (public objects; auth.uid() rows and folders we can't know — use service-level storage cleanup)
DO $$
DECLARE
  v_bucket_id TEXT;
  v_prefix TEXT;
BEGIN
  SELECT id INTO v_bucket_id FROM storage.buckets WHERE id = 'products';
  IF v_bucket_id IS NULL THEN
    RAISE NOTICE 'Bucket "products" not found, skipping storage cleanup.';
    RETURN;
  END IF;

  -- Remove objects that belong to wiped announcements/users by clearing the bucket's public content.
  DELETE FROM storage.objects WHERE bucket_id = v_bucket_id;
END $$;

-- 4. Reset sequences (no-op for pure UUID keys; harmless if none exist)
SELECT setval(pg_get_serial_sequence('public.users', 'id'), 1, false) WHERE EXISTS (
  SELECT 1 FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'id'
    AND column_default LIKE 'nextval(%'
);

COMMIT;