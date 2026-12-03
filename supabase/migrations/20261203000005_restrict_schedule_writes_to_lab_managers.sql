-- Align database write authorization with the manager-only edit controls in the UI.
-- Lab members retain SELECT access but cannot directly mutate meeting or duty schedules.
DROP POLICY IF EXISTS "Lab members manage duties" ON public.lab_duties;
CREATE POLICY "Lab managers manage duties"
ON public.lab_duties FOR ALL TO authenticated
USING (public.is_system_admin(auth.uid()) OR public.has_lab_role(auth.uid(), lab_id, ARRAY['lab_manager'::public.app_role]))
WITH CHECK (public.is_system_admin(auth.uid()) OR public.has_lab_role(auth.uid(), lab_id, ARRAY['lab_manager'::public.app_role]));

DROP POLICY IF EXISTS "Lab members manage meetings" ON public.lab_meetings;
CREATE POLICY "Lab managers manage meetings"
ON public.lab_meetings FOR ALL TO authenticated
USING (public.is_system_admin(auth.uid()) OR public.has_lab_role(auth.uid(), lab_id, ARRAY['lab_manager'::public.app_role]))
WITH CHECK (public.is_system_admin(auth.uid()) OR public.has_lab_role(auth.uid(), lab_id, ARRAY['lab_manager'::public.app_role]));
