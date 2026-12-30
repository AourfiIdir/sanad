-- Enable RLS on users table (safe to run even if already enabled)
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

-- Allow users to read any user profile
DROP POLICY IF EXISTS "users_select_any" ON public.users;
CREATE POLICY "users_select_any" ON public.users
  FOR SELECT USING (true);

-- Allow users to insert their own row
DROP POLICY IF EXISTS "users_insert_own" ON public.users;
CREATE POLICY "users_insert_own" ON public.users
  FOR INSERT WITH CHECK (auth.uid() = id);

-- Allow users to update their own row
DROP POLICY IF EXISTS "users_update_own" ON public.users;
CREATE POLICY "users_update_own" ON public.users
  FOR UPDATE USING (auth.uid() = id);

-- Auto-create user row on signup via Auth trigger
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.users (id, name, email, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', split_part(NEW.email, '@', 1), 'Anonyme'),
    NEW.email,
    NEW.raw_user_meta_data ->> 'avatar_url'
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Backfill existing auth users who don't have a row in public.users
INSERT INTO public.users (id, name, email, avatar_url)
SELECT
  au.id,
  COALESCE(au.raw_user_meta_data ->> 'full_name', split_part(au.email, '@', 1), 'Anonyme'),
  au.email,
  au.raw_user_meta_data ->> 'avatar_url'
FROM auth.users au
LEFT JOIN public.users pu ON pu.id = au.id
WHERE pu.id IS NULL;
