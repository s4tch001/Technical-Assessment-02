alter table public.companies
  add column active boolean not null default true;

alter table public.profiles
  add column active boolean not null default true;
alter table public.profiles
  add column email text;

create index profiles_company_role_idx on public.profiles(company_id, role, active);
create unique index profiles_email_lower_unique_idx
  on public.profiles (lower(email)) where email is not null;

update public.profiles p
set email = u.email
from auth.users u
where u.id = p.id;

-- Disabled accounts and inactive companies no longer satisfy authorization helpers.
create or replace function public.current_role() returns public.app_role
language sql stable security definer set search_path = ''
as $$
  select p.role
  from public.profiles p
  left join public.companies c on c.id = p.company_id
  where p.id = (select auth.uid())
    and p.active
    and (p.company_id is null or c.active)
$$;

create or replace function public.current_company_id() returns uuid
language sql stable security definer set search_path = ''
as $$
  select p.company_id
  from public.profiles p
  left join public.companies c on c.id = p.company_id
  where p.id = (select auth.uid())
    and p.active
    and (p.company_id is null or c.active)
$$;

create or replace function public.can_access_company(target_company uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.companies c
    where c.id = target_company
      and (
        public.current_role() = 'corporate_admin'
        or (public.current_role() = 'company_admin' and public.current_company_id() = target_company and c.active)
      )
  )
$$;

grant execute on function public.current_role(), public.current_company_id(), public.can_access_company(uuid) to authenticated;

-- Company and protected profile fields are changed only by authenticated server actions
-- using the server-only service-role client. Browser clients cannot promote users or
-- deactivate accounts/companies by sending direct table updates.
revoke insert, update, delete on public.companies from anon, authenticated;
revoke insert, update, delete on public.profiles from anon, authenticated;
grant select on public.companies, public.profiles to authenticated;
