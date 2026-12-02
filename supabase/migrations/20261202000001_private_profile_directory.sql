-- Keep account directory details private while allowing lab peers to resolve names
-- through the authorization-checked get_lab_members RPC.
drop policy if exists "Users can view all profiles" on public.profiles;
create policy "Users view own profile and system admins view all"
on public.profiles
for select
to authenticated
using (
  user_id = (select auth.uid())
  or public.is_system_admin((select auth.uid()))
);
