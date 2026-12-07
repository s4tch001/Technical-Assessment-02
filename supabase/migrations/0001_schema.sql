create extension if not exists pgcrypto;

create type public.app_role as enum ('corporate_admin', 'company_admin', 'technician');
create type public.work_order_status as enum ('New', 'Scheduled', 'In Progress', 'Completed');

create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  role public.app_role not null,
  company_id uuid references public.companies(id),
  created_at timestamptz not null default now(),
  constraint profile_company_role check (
    (role = 'corporate_admin' and company_id is null) or
    (role in ('company_admin', 'technician') and company_id is not null)
  )
);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id),
  name text not null check (length(trim(name)) between 1 and 180),
  email text,
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, company_id)
);

create table public.properties (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id),
  customer_id uuid not null,
  address text not null check (length(trim(address)) between 1 and 400),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, company_id),
  foreign key (customer_id, company_id) references public.customers(id, company_id)
);

create table public.work_orders (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id),
  customer_id uuid not null,
  property_id uuid not null,
  assigned_technician_id uuid references public.profiles(id),
  title text not null check (length(trim(title)) between 1 and 180),
  description text,
  scheduled_date timestamptz,
  status public.work_order_status not null default 'New',
  work_notes text,
  completion_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (customer_id, company_id) references public.customers(id, company_id),
  foreign key (property_id, company_id) references public.properties(id, company_id)
);
create index work_orders_company_idx on public.work_orders(company_id);
create index work_orders_technician_idx on public.work_orders(assigned_technician_id);
create index work_orders_schedule_idx on public.work_orders(scheduled_date);

create function public.current_role() returns public.app_role
language sql stable security definer set search_path = ''
as $$ select p.role from public.profiles p where p.id = (select auth.uid()) $$;
create function public.current_company_id() returns uuid
language sql stable security definer set search_path = ''
as $$ select p.company_id from public.profiles p where p.id = (select auth.uid()) $$;
create function public.can_access_company(target_company uuid) returns boolean
language sql stable security definer set search_path = ''
as $$ select public.current_role() = 'corporate_admin' or
  (public.current_role() = 'company_admin' and public.current_company_id() = target_company) $$;
revoke all on function public.current_role() from public;
revoke all on function public.current_company_id() from public;
revoke all on function public.can_access_company(uuid) from public;
grant execute on function public.current_role(), public.current_company_id(), public.can_access_company(uuid) to authenticated;

create function public.enforce_profile_protection() returns trigger
language plpgsql security definer set search_path = ''
as $$ begin
  if auth.uid() is not null and (new.role is distinct from old.role or new.company_id is distinct from old.company_id or new.id is distinct from old.id) then
    raise exception 'Protected profile fields cannot be changed';
  end if;
  return new;
end $$;
create trigger profile_protection before update on public.profiles
for each row execute function public.enforce_profile_protection();

create function public.enforce_order_integrity() returns trigger
language plpgsql set search_path = ''
as $$ begin
  if new.assigned_technician_id is not null and not exists (
    select 1 from public.profiles p where p.id = new.assigned_technician_id and p.role = 'technician' and p.company_id = new.company_id
  ) then raise exception 'Technician must belong to the work order company'; end if;
  if tg_op = 'UPDATE' and public.current_role() = 'technician' and (
    new.company_id is distinct from old.company_id or new.customer_id is distinct from old.customer_id or
    new.property_id is distinct from old.property_id or new.assigned_technician_id is distinct from old.assigned_technician_id or
    new.title is distinct from old.title or new.description is distinct from old.description or
    new.scheduled_date is distinct from old.scheduled_date or new.created_at is distinct from old.created_at
  ) then raise exception 'Technicians may update only status and notes'; end if;
  new.updated_at = now();
  return new;
end $$;
create trigger work_order_integrity before insert or update on public.work_orders
for each row execute function public.enforce_order_integrity();

alter table public.companies enable row level security;
alter table public.profiles enable row level security;
alter table public.customers enable row level security;
alter table public.properties enable row level security;
alter table public.work_orders enable row level security;

create policy companies_read on public.companies for select to authenticated
using (public.can_access_company(id) or (public.current_role() = 'technician' and id = public.current_company_id()));
create policy profiles_read on public.profiles for select to authenticated
using (id = (select auth.uid()) or public.current_role() = 'corporate_admin' or
  (public.current_role() = 'company_admin' and company_id = public.current_company_id()));
create policy customers_read on public.customers for select to authenticated using (
  public.can_access_company(company_id) or (public.current_role() = 'technician' and exists (
    select 1 from public.work_orders w where w.customer_id = customers.id and w.company_id = customers.company_id and w.assigned_technician_id = (select auth.uid())
  ))
);
create policy customers_insert on public.customers for insert to authenticated
with check (public.current_role() in ('corporate_admin','company_admin') and public.can_access_company(company_id));
create policy customers_update on public.customers for update to authenticated
using (public.current_role() in ('corporate_admin','company_admin') and public.can_access_company(company_id))
with check (public.current_role() in ('corporate_admin','company_admin') and public.can_access_company(company_id));
create policy properties_read on public.properties for select to authenticated using (
  public.can_access_company(company_id) or (public.current_role() = 'technician' and exists (
    select 1 from public.work_orders w where w.property_id = properties.id and w.company_id = properties.company_id and w.assigned_technician_id = (select auth.uid())
  ))
);
create policy properties_insert on public.properties for insert to authenticated
with check (public.current_role() in ('corporate_admin','company_admin') and public.can_access_company(company_id));
create policy properties_update on public.properties for update to authenticated
using (public.current_role() in ('corporate_admin','company_admin') and public.can_access_company(company_id))
with check (public.current_role() in ('corporate_admin','company_admin') and public.can_access_company(company_id));
create policy orders_read on public.work_orders for select to authenticated
using (public.can_access_company(company_id) or (public.current_role() = 'technician' and assigned_technician_id = (select auth.uid())));
create policy orders_admin_insert on public.work_orders for insert to authenticated
with check (public.current_role() in ('corporate_admin','company_admin') and public.can_access_company(company_id));
create policy orders_admin_update on public.work_orders for update to authenticated
using (public.current_role() in ('corporate_admin','company_admin') and public.can_access_company(company_id))
with check (public.current_role() in ('corporate_admin','company_admin') and public.can_access_company(company_id));
create policy orders_tech_update on public.work_orders for update to authenticated
using (public.current_role() = 'technician' and assigned_technician_id = (select auth.uid()))
with check (public.current_role() = 'technician' and assigned_technician_id = (select auth.uid()));

-- Writes are restricted to required operations; no deletes are exposed in the MVP.
revoke all on public.companies, public.profiles, public.customers, public.properties, public.work_orders from anon, authenticated;
grant select on public.companies, public.profiles, public.customers, public.properties, public.work_orders to authenticated;
grant insert, update on public.customers, public.properties to authenticated;
grant insert on public.work_orders to authenticated;
grant update on public.work_orders to authenticated;
-- The trigger above rejects protected-column changes by technicians; RLS still limits their rows.
-- Admin order editing uses a vetted RPC so column grants cannot broaden technician authority.
create function public.admin_update_work_order(
  p_id uuid, p_title text, p_description text, p_customer_id uuid, p_property_id uuid,
  p_assigned_technician_id uuid, p_scheduled_date timestamptz, p_status public.work_order_status,
  p_work_notes text, p_completion_notes text
) returns public.work_orders
language plpgsql security invoker set search_path = ''
as $$ declare result public.work_orders; begin
  if public.current_role() not in ('corporate_admin','company_admin') then raise exception 'Not authorized'; end if;
  update public.work_orders set title=p_title, description=p_description, customer_id=p_customer_id,
    property_id=p_property_id, assigned_technician_id=p_assigned_technician_id, scheduled_date=p_scheduled_date,
    status=p_status, work_notes=p_work_notes, completion_notes=p_completion_notes
  where id=p_id returning * into result;
  if result.id is null then raise exception 'Work order not found or not authorized'; end if;
  return result;
end $$;
grant execute on function public.admin_update_work_order(uuid,text,text,uuid,uuid,uuid,timestamptz,public.work_order_status,text,text) to authenticated;
