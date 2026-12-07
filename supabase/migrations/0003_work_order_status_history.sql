create table public.work_order_status_history (
  id uuid primary key default gen_random_uuid(),
  work_order_id uuid not null references public.work_orders(id) on delete cascade,
  previous_status public.work_order_status,
  new_status public.work_order_status not null,
  changed_by uuid references public.profiles(id) on delete set null,
  changed_at timestamptz not null default now()
);

create index work_order_status_history_order_idx
  on public.work_order_status_history(work_order_id, changed_at, id);

alter table public.work_order_status_history enable row level security;
revoke all on public.work_order_status_history from anon, authenticated;
grant select on public.work_order_status_history to authenticated;

create policy work_order_status_history_read on public.work_order_status_history
for select to authenticated
using (
  exists (
    select 1
    from public.work_orders w
    where w.id = work_order_status_history.work_order_id
  )
);

create function public.record_work_order_status_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.work_order_status_history (
      work_order_id, previous_status, new_status, changed_by, changed_at
    ) values (
      new.id, null, new.status, auth.uid(), coalesce(new.created_at, now())
    );
  elsif new.status is distinct from old.status then
    insert into public.work_order_status_history (
      work_order_id, previous_status, new_status, changed_by
    ) values (
      new.id, old.status, new.status, auth.uid()
    );
  end if;
  return new;
end;
$$;

revoke all on function public.record_work_order_status_change() from public;
create trigger work_order_status_history_insert
after insert on public.work_orders
for each row execute function public.record_work_order_status_change();
create trigger work_order_status_history_update
after update of status on public.work_orders
for each row execute function public.record_work_order_status_change();

-- Existing work orders receive a baseline event. Earlier status transitions cannot be reconstructed.
insert into public.work_order_status_history (
  work_order_id, previous_status, new_status, changed_by, changed_at
)
select id, null, status, null, now()
from public.work_orders;
