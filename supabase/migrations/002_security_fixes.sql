-- A exécuter après 001_init.sql.

-- Seul un compte COIFFEUR peut créer ou modifier une fiche salon.
drop policy "professionals owner manage" on public.professionals;
create policy "professionals owner manage" on public.professionals for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.role = 'COIFFEUR'));

-- Réservation uniquement auprès d'un professionnel actif.
drop policy "appointments client create" on public.appointments;
create policy "appointments client create" on public.appointments for insert to authenticated
  with check (client_id = auth.uid() and status = 'EN ATTENTE' and exists (
    select 1 from public.professionals pr where pr.id = professional_id and pr.is_active));

-- Via l'application, seul le statut d'un rendez-vous peut changer, selon des transitions précises.
create function public.guard_appointment_update() returns trigger
language plpgsql set search_path = public as $$
declare is_pro boolean;
begin
  if auth.uid() is null then return new; end if; -- console SQL / administration

  if (to_jsonb(new) - 'status') is distinct from (to_jsonb(old) - 'status') then
    raise exception 'Seul le statut du rendez-vous peut être modifié.';
  end if;
  if new.status = old.status then return new; end if;

  is_pro := exists (select 1 from public.professionals
                    where id = old.professional_id and user_id = auth.uid());

  if is_pro and (
       (old.status = 'EN ATTENTE' and new.status in ('CONFIRMÉ', 'REFUSÉ'))
    or (old.status = 'CONFIRMÉ' and new.status in ('TERMINÉ', 'ANNULÉ'))) then
    return new;
  end if;
  if old.client_id = auth.uid() and old.status = 'EN ATTENTE' and new.status = 'ANNULÉ' then
    return new;
  end if;

  raise exception 'Changement de statut non autorisé : % vers %.', old.status, new.status;
end; $$;

create trigger appointments_guard_update before update on public.appointments
  for each row execute function public.guard_appointment_update();
