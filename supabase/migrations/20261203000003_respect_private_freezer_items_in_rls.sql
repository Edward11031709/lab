DROP POLICY IF EXISTS "Lab users view own lab items" ON public.freezer_items;
CREATE POLICY "Lab users view own lab items"
ON public.freezer_items FOR SELECT TO authenticated
USING (
  public.is_system_admin(auth.uid())
  OR (
    lab_id IN (SELECT public.get_user_lab_ids(auth.uid()))
    AND (
      COALESCE(is_private, false) = false
      OR user_id = auth.uid()
      OR public.has_lab_role(auth.uid(), lab_id, ARRAY['lab_manager'::public.app_role])
    )
  )
);
