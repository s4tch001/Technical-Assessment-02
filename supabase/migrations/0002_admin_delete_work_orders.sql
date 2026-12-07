-- Permit work-order deletion only for administrators authorized for the order's company.
create policy orders_admin_delete on public.work_orders
for delete to authenticated
using (
  public.current_role() in ('corporate_admin', 'company_admin')
  and public.can_access_company(company_id)
);

grant delete on public.work_orders to authenticated;
