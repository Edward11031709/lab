-- Run this once after creating the first Auth user in Supabase Dashboard.
-- This script grants system_admin to the designated initial account.
-- It accepts either the profile username or the internal Auth email.

DO $$
DECLARE target_user_id uuid;
BEGIN
  SELECT p.user_id INTO target_user_id
  FROM public.profiles p
  JOIN auth.users u ON u.id = p.user_id
  WHERE lower(coalesce(p.username, '')) = lower('edward')
     OR lower(coalesce(u.email, '')) = lower('edward@lab.internal')
  ORDER BY CASE WHEN lower(coalesce(p.username, '')) = lower('edward') THEN 0 ELSE 1 END
  LIMIT 1;

  IF target_user_id IS NULL THEN
    RAISE EXCEPTION 'Initial Auth user not found. Create edward@lab.internal in Authentication > Users first.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = target_user_id
      AND role = 'system_admin'::public.app_role
      AND lab_id IS NULL
  ) THEN
    INSERT INTO public.user_roles (user_id, role, lab_id)
    VALUES (target_user_id, 'system_admin', NULL);
  END IF;
END;
$$;
