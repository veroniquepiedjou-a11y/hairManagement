create type public.user_role as enum ('CLIENT','COIFFEUR','ADMINISTRATEUR');
create type public.appointment_status as enum ('EN ATTENTE','CONFIRMÉ','REFUSÉ','ANNULÉ','TERMINÉ');

create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 full_name text not null default '',
 email text not null,
 phone text,
 role public.user_role not null default 'CLIENT',
 avatar_url text,
 is_active boolean not null default true,
 created_at timestamptz not null default now()
);
create table public.professionals (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null unique references public.profiles(id) on delete cascade,
 salon_name text not null,
 description text,
 address text,
 is_active boolean not null default false,
 created_at timestamptz not null default now()
);
create table public.services (
 id uuid primary key default gen_random_uuid(),
 professional_id uuid not null references public.professionals(id) on delete cascade,
 name text not null,
 description text,
 price numeric(10,2) check(price>=0),
 duration integer not null default 60 check(duration>0),
 is_active boolean not null default true
);
create table public.professional_availability (
 id uuid primary key default gen_random_uuid(),
 professional_id uuid not null references public.professionals(id) on delete cascade,
 day_of_week smallint not null check(day_of_week between 0 and 6),
 start_time time not null,
 end_time time not null,
 is_available boolean not null default true,
 check(end_time>start_time)
);
create table public.appointments (
 id uuid primary key default gen_random_uuid(),
 client_id uuid not null references public.profiles(id),
 professional_id uuid not null references public.professionals(id),
 service_id uuid references public.services(id),
 appointment_date date not null,
 start_time time not null,
 end_time time not null,
 hairstyle_type text not null,
 hairstyle_description text not null,
 hairstyle_preferences text,
 inspiration_image_url text,
 additional_notes text,
 status public.appointment_status not null default 'EN ATTENTE',
 created_at timestamptz not null default now(),
 check(end_time>start_time)
);
create index appointments_prof_date_idx on public.appointments(professional_id,appointment_date);
create index appointments_client_idx on public.appointments(client_id);
-- Prevent overlapping bookings while status is active.
create extension if not exists btree_gist;
alter table public.appointments add constraint appointments_no_overlap
 exclude using gist (professional_id with =, appointment_date with =, tsrange(appointment_date + start_time, appointment_date + end_time, '[)') with &&)
 where (status in ('EN ATTENTE','CONFIRMÉ'));

alter table public.profiles enable row level security;
alter table public.professionals enable row level security;
alter table public.services enable row level security;
alter table public.professional_availability enable row level security;
alter table public.appointments enable row level security;

create policy "profiles read own" on public.profiles for select to authenticated using (id=auth.uid());
create policy "profiles update own" on public.profiles for update to authenticated using (id=auth.uid()) with check (id=auth.uid() and role=(select p.role from public.profiles p where p.id=auth.uid()));
create policy "profiles insert own default client" on public.profiles for insert to authenticated with check (id=auth.uid() and role='CLIENT');
create policy "professionals public active" on public.professionals for select using (is_active=true or user_id=auth.uid());
create policy "professionals owner manage" on public.professionals for all to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid());
create policy "services public active" on public.services for select using (is_active=true);
create policy "services owner manage" on public.services for all to authenticated using (professional_id in (select id from public.professionals where user_id=auth.uid())) with check (professional_id in (select id from public.professionals where user_id=auth.uid()));
create policy "availability public active" on public.professional_availability for select using (is_available=true);
create policy "availability owner manage" on public.professional_availability for all to authenticated using (professional_id in (select id from public.professionals where user_id=auth.uid())) with check (professional_id in (select id from public.professionals where user_id=auth.uid()));
create policy "appointments client read own" on public.appointments for select to authenticated using (client_id=auth.uid());
create policy "appointments client create" on public.appointments for insert to authenticated with check (client_id=auth.uid() and status='EN ATTENTE');
create policy "appointments client cancel pending" on public.appointments for update to authenticated using (client_id=auth.uid() and status='EN ATTENTE') with check (client_id=auth.uid() and status in ('EN ATTENTE','ANNULÉ'));
create policy "appointments professional read own" on public.appointments for select to authenticated using (professional_id in (select id from public.professionals where user_id=auth.uid()));
create policy "appointments professional update own" on public.appointments for update to authenticated using (professional_id in (select id from public.professionals where user_id=auth.uid())) with check (professional_id in (select id from public.professionals where user_id=auth.uid()));

create function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
begin insert into public.profiles(id,full_name,email,role) values(new.id,coalesce(new.raw_user_meta_data->>'full_name',''),new.email,'CLIENT'); return new; end; $$;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();

insert into storage.buckets(id,name,public) values('hair-inspiration','hair-inspiration',false) on conflict(id) do nothing;
create policy "users upload own inspiration" on storage.objects for insert to authenticated with check (bucket_id='hair-inspiration' and (storage.foldername(name))[1]=auth.uid()::text);
create policy "users read own inspiration" on storage.objects for select to authenticated using (bucket_id='hair-inspiration' and (storage.foldername(name))[1]=auth.uid()::text);
