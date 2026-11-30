-- PI is no longer an active application role.
-- Keep the legacy enum value for historical compatibility, but remove all PI-only
-- authorization paths and leave lab_manager as the sole lab-management role.
DO $$
DECLARE
  p record;
  q text;
  wc text;
  stmt text;
BEGIN
  FOR p IN
    SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
    FROM pg_policies
    WHERE schemaname = 'public'
      AND (coalesce(qual, '') LIKE '%pi%' OR coalesce(with_check, '') LIKE '%pi%')
      AND policyname NOT IN ('PI can delete lab roles', 'PI can insert lab roles')
  LOOP
    q := replace(p.qual, 'ARRAY[''pi''::app_role, ''lab_manager''::app_role]', 'ARRAY[''lab_manager''::app_role]');
    wc := replace(p.with_check, 'ARRAY[''pi''::app_role, ''lab_manager''::app_role]', 'ARRAY[''lab_manager''::app_role]');
    EXECUTE format('DROP POLICY %I ON %I.%I', p.policyname, p.schemaname, p.tablename);
    stmt := format(
      'CREATE POLICY %I ON %I.%I AS %s FOR %s TO %s',
      p.policyname, p.schemaname, p.tablename, p.permissive, p.cmd, array_to_string(p.roles, ', ')
    );
    IF q IS NOT NULL THEN
      stmt := stmt || format(' USING (%s)', q);
    END IF;
    IF wc IS NOT NULL THEN
      stmt := stmt || format(' WITH CHECK (%s)', wc);
    END IF;
    EXECUTE stmt;
  END LOOP;

  DROP POLICY IF EXISTS "PI can delete lab roles" ON public.user_roles;
  DROP POLICY IF EXISTS "PI can insert lab roles" ON public.user_roles;
END $$;
