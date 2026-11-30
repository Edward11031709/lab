-- Run this once after registering your own first account.
-- Replace the username below with your exact registered username.
DO $$
DECLARE target_user_id uuid;
BEGIN
  SELECT user_id INTO target_user_id
  FROM public.profiles
  WHERE lower(username) = lower('REPLACE_WITH_YOUR_USERNAME')
  LIMIT 1;

  IF target_user_id IS NULL THEN
    RAISE EXCEPTION 'No profile found for that username';
  END IF;

  INSERT INTO public.user_roles (user_id, role, lab_id)
  VALUES (target_user_id, 'system_admin'::public.app_role, NULL)
  ON CONFLICT (user_id, role, lab_id) DO NOTHING;
END;
$$;
