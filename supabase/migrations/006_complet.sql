-- Employés et droits, abonnements, support, journal, notifications et règles d'annulation.

alter table public.professionals add column cancel_notice_hours integer not null default 24 check (cancel_notice_hours >= 0);
alter table public.professionals add column timezone text not null default 'Africa/Douala';

-- ---------- Équipe ----------
create table public.employees (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.professionals(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  full_name text not null check (length(trim(full_name)) > 0),
  phone text,
  email text,
  access text not null default 'COIFFEUR' check (access in ('GERANT', 'COIFFEUR')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (id, salon_id),
  unique (salon_id, user_id)
);
create unique index employees_salon_email_idx on public.employees(salon_id, lower(email)) where email is not null;

alter table public.professional_availability add column employee_id uuid;
alter table public.professional_availability add constraint availability_employee_fk
  foreign key (employee_id, professional_id) references public.employees(id, salon_id) on delete cascade;

create table public.days_off (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.professionals(id) on delete cascade,
  employee_id uuid,
  day date not null,
  foreign key (employee_id, salon_id) references public.employees(id, salon_id) on delete cascade
);

alter table public.appointments add column employee_id uuid;
alter table public.appointments add column reminder_sent_at timestamptz;
alter table public.appointments add constraint appointments_employee_fk
  foreign key (employee_id, professional_id) references public.employees(id, salon_id);
alter table public.visits add column employee_id uuid;
alter table public.visits add constraint visits_employee_fk
  foreign key (employee_id, salon_id) references public.employees(id, salon_id);

-- La double réservation se contrôle désormais par personne (NULL = le propriétaire).
alter table public.appointments drop constraint appointments_no_overlap;
alter table public.appointments add constraint appointments_no_overlap exclude using gist (
  professional_id with =, (coalesce(employee_id, professional_id)) with =,
  tsrange(appointment_date + start_time, appointment_date + end_time, '[)') with &&)
  where (status in ('EN ATTENTE', 'CONFIRMÉ'));

-- ---------- Abonnements ----------
create table public.plans (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  monthly_price numeric(12,2) check (monthly_price >= 0),
  yearly_price numeric(12,2) check (yearly_price >= 0),
  max_employees integer not null default 0 check (max_employees >= 0),
  is_active boolean not null default true
);
insert into public.plans(name, max_employees) values ('Starter', 0), ('Professionnel', 5), ('Salon', 50);

create table public.subscriptions (
  salon_id uuid primary key references public.professionals(id) on delete cascade,
  plan_id uuid not null references public.plans(id),
  status text not null default 'ESSAI' check (status in ('ESSAI', 'ACTIF', 'SUSPENDU', 'DESACTIVE')),
  billing text not null default 'MENSUEL' check (billing in ('MENSUEL', 'ANNUEL')),
  ends_on date
);
insert into public.subscriptions(salon_id, plan_id)
  select p.id, (select id from public.plans where name = 'Salon') from public.professionals p;

create function public.create_subscription() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.subscriptions(salon_id, plan_id, ends_on)
  values (new.id, (select id from public.plans where name = 'Salon'), current_date + 30);
  return new;
end; $$;
create trigger professionals_subscription after insert on public.professionals for each row execute function public.create_subscription();

-- ---------- Droits ----------
create function public.salon_access(p_salon uuid) returns text language sql stable security definer set search_path = public as $$
  select case
    when exists (select 1 from public.professionals where id = p_salon and user_id = auth.uid()) then 'PROPRIETAIRE'
    else (select access from public.employees where salon_id = p_salon and user_id = auth.uid() and is_active)
  end;
$$;
create function public.salon_writable(p_salon uuid) returns boolean language sql stable security definer set search_path = public as $$
  select not exists (select 1 from public.subscriptions where salon_id = p_salon and status in ('SUSPENDU', 'DESACTIVE'));
$$;
create function public.my_employee_id(p_salon uuid) returns uuid language sql stable security definer set search_path = public as $$
  select id from public.employees where salon_id = p_salon and user_id = auth.uid() and is_active;
$$;

-- Rattache un compte à sa fiche employé (e-mail confirmé obligatoire) et renvoie son salon.
create function public.my_membership() returns jsonb language plpgsql security definer set search_path = public as $$
declare v jsonb;
begin
  update public.employees e set user_id = auth.uid()
    from auth.users u
    where u.id = auth.uid() and u.email_confirmed_at is not null and e.user_id is null and e.is_active
      and lower(e.email) = lower(u.email)
      and not exists (select 1 from public.employees x where x.salon_id = e.salon_id and x.user_id = auth.uid());
  select jsonb_build_object('salon_id', id, 'access', 'PROPRIETAIRE', 'employee_id', null) into v
    from public.professionals where user_id = auth.uid();
  if v is null then
    select jsonb_build_object('salon_id', salon_id, 'access', access, 'employee_id', id) into v
      from public.employees where user_id = auth.uid() and is_active order by created_at limit 1;
  end if;
  return v;
end; $$;

alter table public.employees enable row level security;
alter table public.days_off enable row level security;
alter table public.plans enable row level security;
alter table public.subscriptions enable row level security;

create policy "employees manage" on public.employees for all to authenticated
  using (public.salon_access(salon_id) = 'PROPRIETAIRE') with check (public.salon_access(salon_id) = 'PROPRIETAIRE');
create policy "employees read team" on public.employees for select to authenticated using (public.salon_access(salon_id) is not null);

create policy "days off read" on public.days_off for select to authenticated using (public.salon_access(salon_id) is not null);
create policy "days off manage" on public.days_off for all to authenticated
  using (public.salon_access(salon_id) in ('PROPRIETAIRE', 'GERANT') or employee_id = public.my_employee_id(salon_id))
  with check (public.salon_access(salon_id) in ('PROPRIETAIRE', 'GERANT') or employee_id = public.my_employee_id(salon_id));
create policy "availability team read" on public.professional_availability for select to authenticated
  using (public.salon_access(professional_id) is not null);
create policy "availability team manage" on public.professional_availability for all to authenticated
  using (public.salon_access(professional_id) = 'GERANT' or employee_id = public.my_employee_id(professional_id))
  with check (public.salon_access(professional_id) = 'GERANT' or employee_id = public.my_employee_id(professional_id));

create policy "professionals team read" on public.professionals for select to authenticated using (public.salon_access(id) is not null);
drop policy "professionals public active" on public.professionals;
create policy "professionals public active" on public.professionals for select
  using ((is_active and public.salon_writable(id)) or user_id = auth.uid());
create policy "services team read" on public.services for select to authenticated using (public.salon_access(professional_id) is not null);
create policy "services manager" on public.services for all to authenticated
  using (public.salon_access(professional_id) = 'GERANT') with check (public.salon_access(professional_id) = 'GERANT');

drop policy "clients salon" on public.clients;
create policy "clients team read" on public.clients for select to authenticated using (public.salon_access(salon_id) is not null);
create policy "clients team add" on public.clients for insert to authenticated with check (public.salon_access(salon_id) is not null);
create policy "clients team edit" on public.clients for update to authenticated
  using (public.salon_access(salon_id) is not null) with check (public.salon_access(salon_id) is not null);
create policy "clients manager delete" on public.clients for delete to authenticated using (public.salon_access(salon_id) in ('PROPRIETAIRE', 'GERANT'));

drop policy "visits salon" on public.visits;
create policy "visits team read" on public.visits for select to authenticated using (public.salon_access(salon_id) is not null);
create policy "visits team add" on public.visits for insert to authenticated with check (public.salon_access(salon_id) is not null);
create policy "visits manager edit" on public.visits for update to authenticated
  using (public.salon_access(salon_id) in ('PROPRIETAIRE', 'GERANT')) with check (public.salon_access(salon_id) in ('PROPRIETAIRE', 'GERANT'));

drop policy "payments salon" on public.payments;
create policy "payments manager" on public.payments for all to authenticated
  using (public.salon_access(salon_id) in ('PROPRIETAIRE', 'GERANT')) with check (public.salon_access(salon_id) in ('PROPRIETAIRE', 'GERANT'));
create policy "payments team add" on public.payments for insert to authenticated with check (public.salon_access(salon_id) is not null);

-- Le montant payé est tenu sur la visite : un coiffeur n'a pas besoin de lire les recettes.
drop view public.visit_balances;
alter table public.visits add column amount_paid numeric(12,2) not null default 0;
update public.visits v set amount_paid = coalesce((select sum(amount) from public.payments where visit_id = v.id), 0);
create view public.visit_balances with (security_invoker = true) as
  select v.id, v.salon_id, v.client_id, c.full_name as client_name, v.service_label, v.visit_date, v.comment,
         v.amount_due, v.amount_paid, v.amount_due - v.amount_paid as balance
  from public.visits v join public.clients c on c.id = v.client_id;

create or replace function public.check_payment_total() returns trigger
language plpgsql security definer set search_path = public as $$
declare due numeric; paid numeric;
begin
  select amount_due into due from public.visits where id = new.visit_id for update;
  select coalesce(sum(amount), 0) into paid from public.payments where visit_id = new.visit_id and id <> new.id;
  if paid + new.amount > due then raise exception 'Le paiement dépasse le solde restant.'; end if;
  return new;
end; $$;
create function public.sync_amount_paid() returns trigger language plpgsql security definer set search_path = public as $$
declare v uuid := coalesce(new.visit_id, old.visit_id);
begin
  update public.visits set amount_paid = (select coalesce(sum(amount), 0) from public.payments where visit_id = v) where id = v;
  return null;
end; $$;
create trigger payments_sync after insert or update or delete on public.payments for each row execute function public.sync_amount_paid();
create function public.reset_amount_paid() returns trigger language plpgsql set search_path = public as $$
begin if current_user = 'authenticated' then new.amount_paid := 0; end if; return new; end; $$;
create trigger visits_reset_paid before insert on public.visits for each row execute function public.reset_amount_paid();

drop policy "appointments professional read own" on public.appointments;
drop policy "appointments professional update own" on public.appointments;
drop policy "appointments salon create" on public.appointments;
drop policy "appointments client cancel pending" on public.appointments;
create policy "appointments team read" on public.appointments for select to authenticated
  using (public.salon_access(professional_id) in ('PROPRIETAIRE', 'GERANT') or employee_id = public.my_employee_id(professional_id));
create policy "appointments team create" on public.appointments for insert to authenticated
  with check (client_id is null and salon_client_id is not null and status in ('EN ATTENTE', 'CONFIRMÉ')
    and (public.salon_access(professional_id) in ('PROPRIETAIRE', 'GERANT') or employee_id = public.my_employee_id(professional_id)));
create policy "appointments team update" on public.appointments for update to authenticated
  using (public.salon_access(professional_id) in ('PROPRIETAIRE', 'GERANT') or employee_id = public.my_employee_id(professional_id))
  with check (public.salon_access(professional_id) in ('PROPRIETAIRE', 'GERANT') or employee_id = public.my_employee_id(professional_id));

-- Un abonnement suspendu passe le salon en lecture seule.
do $$
declare r record; a text;
begin
  for r in select * from (values ('clients','salon_id'), ('appointments','professional_id'), ('visits','salon_id'),
      ('payments','salon_id'), ('services','professional_id'), ('employees','salon_id')) t(tbl, col) loop
    execute format('create policy "writable insert" on public.%I as restrictive for insert to authenticated with check (public.salon_writable(%I))', r.tbl, r.col);
    execute format('create policy "writable update" on public.%I as restrictive for update to authenticated using (public.salon_writable(%I))', r.tbl, r.col);
    execute format('create policy "writable delete" on public.%I as restrictive for delete to authenticated using (public.salon_writable(%I))', r.tbl, r.col);
  end loop;
end $$;

create policy "plans read" on public.plans for select to authenticated using (true);
create policy "plans admin" on public.plans for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "subscriptions read" on public.subscriptions for select to authenticated
  using (public.salon_access(salon_id) = 'PROPRIETAIRE' or public.is_admin());
create policy "subscriptions admin" on public.subscriptions for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "professionals admin read" on public.professionals for select to authenticated using (public.is_admin());

create function public.check_employee_limit() returns trigger language plpgsql security definer set search_path = public as $$
declare allowed integer;
begin
  if not new.is_active or (tg_op = 'UPDATE' and old.is_active) then return new; end if;
  select p.max_employees into allowed from public.subscriptions s join public.plans p on p.id = s.plan_id where s.salon_id = new.salon_id for update of s;
  if (select count(*) from public.employees where salon_id = new.salon_id and is_active and id <> new.id) >= coalesce(allowed, 0) then
    raise exception 'Votre offre ne permet pas d''ajouter un employé de plus.';
  end if;
  return new;
end; $$;
create trigger employees_limit before insert or update on public.employees for each row execute function public.check_employee_limit();

-- Le lien avec un compte se fait uniquement par my_membership(), jamais à la main.
create function public.guard_employee_link() returns trigger language plpgsql set search_path = public as $$
begin
  if current_user = 'authenticated' then
    if tg_op = 'INSERT' then new.user_id := null;
    elsif lower(new.email) is distinct from lower(old.email) then new.user_id := null;
    else new.user_id := old.user_id;
    end if;
  end if;
  return new;
end; $$;
create trigger employees_guard_link before insert or update on public.employees for each row execute function public.guard_employee_link();

-- ---------- Horaires ----------
create function public.check_working_time() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status not in ('EN ATTENTE', 'CONFIRMÉ') then return new; end if;
  if tg_op = 'UPDATE' and (new.appointment_date, new.start_time, new.end_time, new.employee_id)
      is not distinct from (old.appointment_date, old.start_time, old.end_time, old.employee_id) then return new; end if;
  if exists (select 1 from public.days_off where salon_id = new.professional_id and employee_id is not distinct from new.employee_id and day = new.appointment_date) then
    raise exception 'Jour de repos : choisissez une autre date.';
  end if;
  if exists (select 1 from public.professional_availability where professional_id = new.professional_id and employee_id is not distinct from new.employee_id)
     and not exists (select 1 from public.professional_availability where professional_id = new.professional_id
        and employee_id is not distinct from new.employee_id and is_available
        and day_of_week = extract(dow from new.appointment_date) and start_time <= new.start_time and end_time >= new.end_time) then
    raise exception 'En dehors des horaires de travail.';
  end if;
  return new;
end; $$;
create trigger appointments_working_time before insert or update on public.appointments for each row execute function public.check_working_time();

create or replace function public.link_online_booking() returns trigger
language plpgsql security definer set search_path = public as $$
declare minutes integer;
begin
  if new.client_id is null then return new; end if;
  new.employee_id := null;
  new.reminder_sent_at := null;
  insert into public.clients(salon_id, user_id, full_name, email)
    select new.professional_id, p.id, coalesce(nullif(trim(p.full_name), ''), p.email), p.email
    from public.profiles p where p.id = new.client_id
    on conflict (salon_id, user_id) do nothing;
  select id into new.salon_client_id from public.clients where salon_id = new.professional_id and user_id = new.client_id;
  if new.service_id is not null then
    select duration into minutes from public.services where id = new.service_id and professional_id = new.professional_id and is_active;
    if minutes is null then raise exception 'Prestation indisponible.'; end if;
    new.end_time := new.start_time + make_interval(mins => minutes);
  end if;
  return new;
end; $$;

create or replace function public.guard_appointment_update() returns trigger
language plpgsql set search_path = public as $$
declare
  editable text[] := array['appointment_date','start_time','end_time','service_id','hairstyle_type','hairstyle_description','additional_notes','status','employee_id','reminder_sent_at'];
begin
  -- Les fonctions vérifiées (security definer) et la console SQL passent ; l'API directe est contrôlée.
  if current_user <> 'authenticated' then return new; end if;
  if public.salon_access(old.professional_id) is null then raise exception 'Modification non autorisée.'; end if;
  if (to_jsonb(new) - editable) is distinct from (to_jsonb(old) - editable) then raise exception 'Modification non autorisée.'; end if;
  if old.status not in ('EN ATTENTE', 'CONFIRMÉ')
     and (to_jsonb(new) - array['status','reminder_sent_at']) is distinct from (to_jsonb(old) - array['status','reminder_sent_at']) then
    raise exception 'Un rendez-vous clos ne peut plus être modifié.';
  end if;
  if new.status = old.status
     or (old.status = 'EN ATTENTE' and new.status in ('CONFIRMÉ', 'REFUSÉ', 'ANNULÉ'))
     or (old.status = 'CONFIRMÉ' and new.status in ('TERMINÉ', 'ANNULÉ')) then
    return new;
  end if;
  raise exception 'Changement non autorisé : % vers %.', old.status, new.status;
end; $$;

-- Annulation ou report par le client, selon le délai fixé par le salon.
create function public.client_change_appointment(p_id uuid, p_cancel boolean, p_date date default null, p_time time default null)
returns void language plpgsql security definer set search_path = public as $$
declare a public.appointments; s public.professionals; local_now timestamp; minutes interval;
begin
  select * into a from public.appointments where id = p_id and client_id = auth.uid() for update;
  if a.id is null or a.status not in ('EN ATTENTE', 'CONFIRMÉ') then raise exception 'Rendez-vous non modifiable.'; end if;
  select * into s from public.professionals where id = a.professional_id;
  if not public.salon_writable(s.id) then raise exception 'Ce salon n''accepte pas de modification pour le moment.'; end if;
  local_now := now() at time zone s.timezone;
  if a.status = 'CONFIRMÉ' and a.appointment_date + a.start_time < local_now + make_interval(hours => s.cancel_notice_hours) then
    raise exception 'Délai dépassé : contactez le salon (préavis de % h).', s.cancel_notice_hours;
  end if;
  if p_cancel then
    update public.appointments set status = 'ANNULÉ' where id = a.id;
  else
    if p_date is null or p_time is null or p_date + p_time <= local_now then raise exception 'Choisissez une date à venir.'; end if;
    minutes := a.end_time - a.start_time;
    if p_time + minutes <= p_time then raise exception 'Choisissez une heure plus tôt.'; end if;
    update public.appointments set appointment_date = p_date, start_time = p_time, end_time = p_time + minutes,
      status = 'EN ATTENTE', reminder_sent_at = null where id = a.id;
  end if;
end; $$;

-- ---------- Notifications ----------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  message text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.notifications enable row level security;
create policy "notifications read own" on public.notifications for select to authenticated using (user_id = auth.uid());
create policy "notifications mark own" on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create function public.notify_appointment() returns trigger language plpgsql security definer set search_path = public as $$
declare label text;
begin
  if tg_op = 'UPDATE' and (new.status, new.appointment_date, new.start_time, new.employee_id)
      is not distinct from (old.status, old.appointment_date, old.start_time, old.employee_id) then return null; end if;
  label := (select salon_name from public.professionals where id = new.professional_id)
    || ' : ' || new.hairstyle_type || ' le ' || to_char(new.appointment_date, 'DD/MM/YYYY') || ' à ' || to_char(new.start_time, 'HH24:MI')
    || ' (' || new.status || ')';
  insert into public.notifications(user_id, message)
    select u, case when tg_op = 'INSERT' then 'Nouveau rendez-vous. ' else 'Rendez-vous mis à jour. ' end || label
    from (select user_id as u from public.professionals where id = new.professional_id
          union select user_id from public.employees where id = new.employee_id
          union select new.client_id) x
    where u is not null and u is distinct from auth.uid();
  return null;
end; $$;
create trigger appointments_notify after insert or update on public.appointments for each row execute function public.notify_appointment();

-- ---------- Support ----------
create table public.tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  subject text not null check (length(trim(subject)) between 1 and 200),
  message text not null check (length(trim(message)) between 1 and 4000),
  reply text,
  status text not null default 'OUVERT' check (status in ('OUVERT', 'RESOLU')),
  created_at timestamptz not null default now()
);
alter table public.tickets enable row level security;
create policy "tickets read" on public.tickets for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "tickets create" on public.tickets for insert to authenticated with check (user_id = auth.uid() and reply is null and status = 'OUVERT');
create policy "tickets admin" on public.tickets for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- Journal ----------
create table public.audit_log (
  id bigint generated always as identity primary key,
  salon_id uuid not null references public.professionals(id) on delete cascade,
  actor uuid,
  actor_name text,
  action text not null,
  entity text not null,
  entity_id uuid,
  created_at timestamptz not null default now()
);
create index audit_salon_idx on public.audit_log(salon_id, created_at desc);
alter table public.audit_log enable row level security;
create policy "audit owner read" on public.audit_log for select to authenticated using (public.salon_access(salon_id) = 'PROPRIETAIRE');

create function public.write_audit() returns trigger language plpgsql security definer set search_path = public as $$
declare r jsonb := to_jsonb(case when tg_op = 'DELETE' then old else new end); salon uuid;
begin
  salon := coalesce(r->>'salon_id', r->>'professional_id')::uuid;
  if exists (select 1 from public.professionals where id = salon) then
    insert into public.audit_log(salon_id, actor, actor_name, action, entity, entity_id)
    values (salon, auth.uid(), (select full_name from public.profiles where id = auth.uid()), tg_op, tg_table_name, (r->>'id')::uuid);
  end if;
  return null;
end; $$;
do $$
declare t text;
begin
  foreach t in array array['clients','appointments','visits','payments','services','employees'] loop
    execute format('create trigger audit_%s after insert or update or delete on public.%I for each row execute function public.write_audit()', t, t);
  end loop;
end $$;

-- ---------- Enregistrement et statistiques ----------
drop function public.record_visit(uuid, text, date, numeric, numeric, text, text, uuid, uuid);
create function public.record_visit(
  p_client uuid, p_label text, p_date date, p_due numeric, p_paid numeric,
  p_method text, p_comment text, p_service uuid default null, p_appointment uuid default null, p_employee uuid default null
) returns uuid language plpgsql security invoker set search_path = public as $$
declare v_salon uuid; v_id uuid := gen_random_uuid(); v_employee uuid;
begin
  select salon_id into v_salon from public.clients where id = p_client;
  if v_salon is null then raise exception 'Client introuvable.'; end if;
  v_employee := case when public.salon_access(v_salon) = 'COIFFEUR' then public.my_employee_id(v_salon) else p_employee end;
  if p_appointment is not null then
    update public.appointments set status = 'TERMINÉ'
      where id = p_appointment and professional_id = v_salon and salon_client_id = p_client and status = 'CONFIRMÉ'
      returning employee_id into v_employee;
    if not found then raise exception 'Ce rendez-vous ne peut pas être terminé.'; end if;
  end if;
  insert into public.visits(id, salon_id, client_id, appointment_id, service_id, service_label, visit_date, amount_due, comment, employee_id)
    values (v_id, v_salon, p_client, p_appointment, p_service, p_label, p_date, p_due, p_comment, v_employee);
  if coalesce(p_paid, 0) > 0 then
    insert into public.payments(salon_id, visit_id, amount, method, paid_at) values (v_salon, v_id, p_paid, p_method, p_date);
  end if;
  update public.clients set first_visit_date = least(coalesce(first_visit_date, p_date), p_date) where id = p_client;
  return v_id;
end; $$;

create function public.salon_report(p_salon uuid, p_from date, p_to date) returns jsonb
language sql stable security invoker set search_path = public as $$
  with p as (select * from public.payments where salon_id = p_salon and paid_at between p_from and p_to
             and public.salon_access(p_salon) in ('PROPRIETAIRE', 'GERANT')),
  v as (select * from public.visits where salon_id = p_salon and visit_date between p_from and p_to
        and public.salon_access(p_salon) in ('PROPRIETAIRE', 'GERANT'))
  select jsonb_build_object(
    'revenue', (select coalesce(sum(amount), 0) from p),
    'visits', (select count(*) from v),
    'by_method', (select coalesce(jsonb_agg(t), '[]') from (select method as label, sum(amount) as total from p group by method order by 2 desc) t),
    'by_service', (select coalesce(jsonb_agg(t), '[]') from (select service_label as label, count(*) as count, sum(amount_due) as total from v group by 1 order by 2 desc) t),
    'by_employee', (select coalesce(jsonb_agg(t), '[]') from (
        select coalesce(e.full_name, 'Propriétaire') as label, count(*) as count, sum(v.amount_due) as total
        from v left join public.employees e on e.id = v.employee_id group by 1 order by 3 desc) t));
$$;

drop function public.salon_stats(date);
create function public.salon_stats(p_today date) returns jsonb
language sql stable security invoker set search_path = public as $$
  with s as (select id from public.professionals where public.salon_access(id) in ('PROPRIETAIRE', 'GERANT')),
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
        where salon_id in (select id from s) group by service_label order by count(*) desc, service_label limit 5) t));
$$;

create function public.admin_stats() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Accès refusé.'; end if;
  return jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'salons', (select count(*) from public.professionals),
    'clients', (select count(*) from public.clients),
    'appointments', (select count(*) from public.appointments),
    'open_tickets', (select count(*) from public.tickets where status = 'OUVERT'),
    'suspended', (select count(*) from public.subscriptions where status in ('SUSPENDU', 'DESACTIVE')));
end; $$;

-- ---------- Droits d'exécution ----------
revoke execute on function public.create_subscription(), public.sync_amount_paid(), public.check_payment_total(), public.check_employee_limit(),
  public.check_working_time(), public.notify_appointment(), public.write_audit(), public.link_online_booking() from public, anon, authenticated;
revoke execute on function public.my_membership(), public.my_employee_id(uuid), public.client_change_appointment(uuid, boolean, date, time),
  public.admin_stats() from public, anon;
grant execute on function public.my_membership(), public.my_employee_id(uuid), public.client_change_appointment(uuid, boolean, date, time),
  public.admin_stats() to authenticated;
-- salon_access et salon_writable servent aux règles publiques : ils ne renvoient que les droits de l'appelant.
grant execute on function public.salon_access(uuid), public.salon_writable(uuid) to anon, authenticated;
