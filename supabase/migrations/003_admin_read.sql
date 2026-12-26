-- A exécuter après 002_security_fixes.sql.
-- Lecture seule pour les administrateurs. La fonction évite la récursion RLS sur profiles.
create function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'ADMINISTRATEUR');
$$;

create policy "profiles admin read" on public.profiles for select to authenticated using (public.is_admin());
create policy "appointments admin read" on public.appointments for select to authenticated using (public.is_admin());
