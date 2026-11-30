-- Only the account owner and system administrators can read role assignments.
-- Lab peers must not be able to inspect each other's permission labels.
drop policy if exists "Users can view roles in their labs" on public.user_roles;
drop policy if exists "Users can view own roles and admins can manage visibility" on public.user_roles;
create policy "Users can view own roles and admins can manage visibility"
on public.user_roles
for select
to authenticated
using (
  user_id = (select auth.uid())
  or public.is_system_admin((select auth.uid()))
);
