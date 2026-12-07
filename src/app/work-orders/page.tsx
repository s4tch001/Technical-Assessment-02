import { Shell } from '@/components/shell';
import { getProfile } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { saveWorkOrder } from '@/app/actions';
import { WorkOrderAssociations } from '@/components/work-order-associations';
import { ScheduleTimeField } from '@/components/schedule-time';
import { SearchableWorkOrders } from '@/components/searchable-work-orders';
export default async function WorkOrders() {
  const profile = await getProfile();
  const supabase = await createClient();
  const [
    { data: orders, error },
    { data: customers },
    { data: properties },
    { data: techs },
    { data: companies },
  ] = await Promise.all([
    supabase
      .from('work_orders')
      .select(
        'id,title,status,scheduled_date,customers(name),properties(address),profiles(full_name),companies(name)',
      )
      .order('created_at', { ascending: false }),
    profile.role === 'technician'
      ? Promise.resolve({ data: [] })
      : supabase.from('customers').select('id,name,company_id').order('name'),
    profile.role === 'technician'
      ? Promise.resolve({ data: [] })
      : supabase
          .from('properties')
          .select('id,address,company_id,customer_id')
          .order('address'),
    profile.role === 'technician'
      ? Promise.resolve({ data: [] })
      : supabase
          .from('profiles')
          .select('id,full_name,company_id')
          .eq('role', 'technician')
          .order('full_name'),
    profile.role === 'corporate_admin'
      ? supabase.from('companies').select('id,name').order('name')
      : Promise.resolve({ data: [] }),
  ]);
  return (
    <Shell>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div className='page-heading'><div className='eyebrow'>FIELD OPERATIONS</div><h1>Work orders</h1><p className='page-intro'>Plan, assign, and track service work.</p></div>
      </div>
      {profile.role !== 'technician' && (
        <section className='panel' style={{ marginBottom: 20 }}>
          <h2 style={{ marginTop: 0 }}>Create work order</h2>
          <form
            action={saveWorkOrder}
            className='work-order-create-form'
            style={{
              alignItems: 'end',
            }}
          >
            <label>
              Title
              <input name='title' maxLength={180} required />
            </label>
            <WorkOrderAssociations
              customers={customers ?? []}
              properties={properties ?? []}
              technicians={techs ?? []}
              companyNames={Object.fromEntries(
                (companies ?? []).map((company) => [company.id, company.name]),
              )}
            />
            <label>
              Schedule
              <ScheduleTimeField />
            </label>
            <label>
              Status
              <select name='status'>
                {['New', 'Scheduled', 'In Progress', 'Completed'].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label>
              Description
              <input
                type='text'
                name='description'
                id='work-order-desc1'
                maxLength={5000}
              />
            </label>
            <button type='submit' className='work-order-create-submit'>Create work order</button>
          </form>
        </section>
      )}
      {error && <p role='alert'>Unable to load work orders.</p>}
      <section className='panel'>
        <SearchableWorkOrders
          orders={(orders ?? []).map((order) => ({
            ...order,
            customers: order.customers as unknown as { name: string } | null,
            properties: order.properties as unknown as { address: string } | null,
            profiles: order.profiles as unknown as { full_name: string } | null,
          }))}
        />
      </section>
    </Shell>
  );
}
