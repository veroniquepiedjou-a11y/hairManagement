-- MVP du cahier des charges : clients, rendez-vous du salon, prestations, visites, paiements, statistiques.

alter table public.professionals add column phone text;
alter table public.services add column category text not null default 'Autre';
alter table public.services add constraint services_id_salon_key unique (id, professional_id);

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.professionals(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  full_name text not null check (length(trim(full_name)) > 0),
  phone text,
  email text,
  birth_date date,
  first_visit_date date,
  notes text,
  hair_preferences text,
  preferences_consent boolean not null default false,
  created_at timestamptz not null default now(),
  unique (id, salon_id),
  unique (salon_id, user_id),
  -- Les préférences capillaires ne sont conservées qu'avec le consentement du client.
  check (preferences_consent or coalesce(hair_preferences, '') = '')
);
create index clients_salon_name_idx on public.clients(salon_id, full_name);

-- Un rendez-vous peut être pris en ligne (client_id) ou saisi par le salon (salon_client_id).
alter table public.appointments alter column client_id drop not null;
alter table public.appointments alter column hairstyle_description set default '';
alter table public.appointments add column salon_client_id uuid;
alter table public.appointments add constraint appointments_salon_client_fk
  foreign key (salon_client_id, professional_id) references public.clients(id, salon_id) on delete cascade;
alter table public.appointments add constraint appointments_service_salon_fk
  foreign key (service_id, professional_id) references public.services(id, professional_id);
alter table public.appointments add constraint appointments_has_client
  check (client_id is not null or salon_client_id is not null);
alter table public.appointments add constraint appointments_id_salon_key unique (id, professional_id);

create table public.visits (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.professionals(id) on delete cascade,
  client_id uuid not null,
  appointment_id uuid unique,
  service_id uuid,
  service_label text not null check (length(trim(service_label)) > 0),
  visit_date date not null,
  amount_due numeric(12,2) not null check (amount_due >= 0),
  comment text,
  created_at timestamptz not null default now(),
  unique (id, salon_id),
  foreign key (client_id, salon_id) references public.clients(id, salon_id) on delete cascade,
  foreign key (service_id, salon_id) references public.services(id, professional_id),
  foreign key (appointment_id, salon_id) references public.appointments(id, professional_id)
);
create index visits_client_idx on public.visits(client_id, visit_date);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null,
  visit_id uuid not null,
  amount numeric(12,2) not null check (amount > 0),
  method text not null check (method in ('ESPECES', 'MOBILE_MONEY', 'CARTE', 'AUTRE')),
  paid_at date not null,
  created_at timestamptz not null default now(),
  foreign key (visit_id, salon_id) references public.visits(id, salon_id) on delete cascade
);
create index payments_salon_date_idx on public.payments(salon_id, paid_at);

create function public.check_payment_total() returns trigger
language plpgsql set search_path = public as $$
declare due numeric; paid numeric;
begin
  select amount_due into due from public.visits where id = new.visit_id for update;
  select coalesce(sum(amount), 0) into paid from public.payments where visit_id = new.visit_id and id <> new.id;
  if paid + new.amount > due then
    raise exception 'Le paiement dépasse le solde restant.';
  end if;
  return new;
end; $$;
create trigger payments_check_total before insert or update on public.payments
  for each row execute function public.check_payment_total();

alter table public.clients enable row level security;
alter table public.visits enable row level security;
alter table public.payments enable row level security;

create policy "clients salon" on public.clients for all to authenticated
  using (salon_id in (select id from public.professionals where user_id = auth.uid()))
  with check (salon_id in (select id from public.professionals where user_id = auth.uid()));
create policy "visits salon" on public.visits for all to authenticated
  using (salon_id in (select id from public.professionals where user_id = auth.uid()))
  with check (salon_id in (select id from public.professionals where user_id = auth.uid()));
create policy "payments salon" on public.payments for all to authenticated
  using (salon_id in (select id from public.professionals where user_id = auth.uid()))
  with check (salon_id in (select id from public.professionals where user_id = auth.uid()));

create policy "appointments salon create" on public.appointments for insert to authenticated
  with check (client_id is null and salon_client_id is not null and status in ('EN ATTENTE', 'CONFIRMÉ')
    and professional_id in (select id from public.professionals where user_id = auth.uid()));

-- Réservation en ligne : rattache le compte à la fiche client du salon et calcule la durée.
create function public.link_online_booking() returns trigger
language plpgsql security definer set search_path = public as $$
declare minutes integer;
begin
  if new.client_id is null then return new; end if;
  insert into public.clients(salon_id, user_id, full_name, email)
    select new.professional_id, p.id, coalesce(nullif(trim(p.full_name), ''), p.email), p.email
    from public.profiles p where p.id = new.client_id
    on conflict (salon_id, user_id) do nothing;
  select id into new.salon_client_id from public.clients
    where salon_id = new.professional_id and user_id = new.client_id;
  if new.service_id is not null then
    select duration into minutes from public.services
      where id = new.service_id and professional_id = new.professional_id and is_active;
    if minutes is null then raise exception 'Prestation indisponible.'; end if;
    new.end_time := new.start_time + make_interval(mins => minutes);
  end if;
  return new;
end; $$;
revoke execute on function public.link_online_booking() from public, anon, authenticated;
create trigger appointments_link_booking before insert on public.appointments
  for each row execute function public.link_online_booking();

-- Le salon peut déplacer ou modifier ses rendez-vous ; le client peut seulement annuler une demande.
create or replace function public.guard_appointment_update() returns trigger
language plpgsql set search_path = public as $$
declare
  editable text[] := array['appointment_date','start_time','end_time','service_id','hairstyle_type','hairstyle_description','additional_notes','status'];
begin
  if auth.uid() is null then return new; end if;

  if exists (select 1 from public.professionals where id = old.professional_id and user_id = auth.uid()) then
    if (to_jsonb(new) - editable) is distinct from (to_jsonb(old) - editable) then
      raise exception 'Modification non autorisée.';
    end if;
    if old.status not in ('EN ATTENTE', 'CONFIRMÉ')
       and (to_jsonb(new) - 'status') is distinct from (to_jsonb(old) - 'status') then
      raise exception 'Un rendez-vous clos ne peut plus être modifié.';
    end if;
    if new.status = old.status
       or (old.status = 'EN ATTENTE' and new.status in ('CONFIRMÉ', 'REFUSÉ', 'ANNULÉ'))
       or (old.status = 'CONFIRMÉ' and new.status in ('TERMINÉ', 'ANNULÉ')) then
      return new;
    end if;
  elsif old.client_id = auth.uid() and (to_jsonb(new) - 'status') = (to_jsonb(old) - 'status')
        and old.status = 'EN ATTENTE' and new.status = 'ANNULÉ' then
    return new;
  end if;

  raise exception 'Changement non autorisé : % vers %.', old.status, new.status;
end; $$;

-- Un professionnel peut ouvrir lui-même son compte. Le rôle administrateur reste manuel.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, full_name, email, role)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''), new.email,
    case when new.raw_user_meta_data->>'account_type' = 'professional'
         then 'COIFFEUR'::public.user_role else 'CLIENT'::public.user_role end);
  return new;
end; $$;

create view public.visit_balances with (security_invoker = true) as
  select v.id, v.salon_id, v.client_id, c.full_name as client_name, v.service_label, v.visit_date, v.comment,
         v.amount_due, coalesce(sum(p.amount), 0) as amount_paid,
         v.amount_due - coalesce(sum(p.amount), 0) as balance
  from public.visits v
  join public.clients c on c.id = v.client_id
  left join public.payments p on p.visit_id = v.id
  group by v.id, c.full_name;

-- Enregistre prestation, paiement et clôture du rendez-vous en une seule transaction.
create function public.record_visit(
  p_client uuid, p_label text, p_date date, p_due numeric, p_paid numeric,
  p_method text, p_comment text, p_service uuid default null, p_appointment uuid default null
) returns uuid language plpgsql security invoker set search_path = public as $$
declare v_salon uuid; v_id uuid;
begin
  select salon_id into v_salon from public.clients where id = p_client;
  if v_salon is null then raise exception 'Client introuvable.'; end if;
  if p_appointment is not null then
    update public.appointments set status = 'TERMINÉ'
      where id = p_appointment and professional_id = v_salon and salon_client_id = p_client and status = 'CONFIRMÉ';
    if not found then raise exception 'Ce rendez-vous ne peut pas être terminé.'; end if;
  end if;
  insert into public.visits(salon_id, client_id, appointment_id, service_id, service_label, visit_date, amount_due, comment)
    values (v_salon, p_client, p_appointment, p_service, p_label, p_date, p_due, p_comment) returning id into v_id;
  if coalesce(p_paid, 0) > 0 then
    insert into public.payments(salon_id, visit_id, amount, method, paid_at)
      values (v_salon, v_id, p_paid, p_method, p_date);
  end if;
  update public.clients set first_visit_date = least(coalesce(first_visit_date, p_date), p_date) where id = p_client;
  return v_id;
end; $$;

create function public.salon_stats(p_today date) returns jsonb
language sql stable security invoker set search_path = public as $$
  with s as (select id from public.professionals where user_id = auth.uid()),
  m as (select date_trunc('month', p_today)::date as start, (date_trunc('month', p_today) + interval '1 month')::date as stop),
  c as (select * from public.clients where salon_id in (select id from s)),
  a as (select * from public.appointments where professional_id in (select id from s)),
  p as (select * from public.payments where salon_id in (select id from s))
  select jsonb_build_object(
    'clients', (select count(*) from c),
    'new_clients', (select count(*) from c, m where c.created_at >= m.start),
    'today', (select count(*) from a where appointment_date = p_today and status in ('EN ATTENTE','CONFIRMÉ','TERMINÉ')),
    'upcoming', (select count(*) from a where appointment_date > p_today and status in ('EN ATTENTE','CONFIRMÉ')),
    'cancelled', (select count(*) from a, m where status = 'ANNULÉ' and appointment_date >= m.start and appointment_date < m.stop),
    'revenue_day', (select coalesce(sum(amount), 0) from p where paid_at = p_today),
    'revenue_month', (select coalesce(sum(amount), 0) from p, m where paid_at >= m.start and paid_at < m.stop),
    'unpaid', (select coalesce(sum(balance), 0) from public.visit_balances where salon_id in (select id from s)),
    'top_services', (select coalesce(jsonb_agg(t), '[]') from (
        select service_label as label, count(*) as total from public.visits
        where salon_id in (select id from s) group by service_label order by count(*) desc, service_label limit 5) t)
  );
$$;

grant execute on function public.is_admin() to authenticated;
