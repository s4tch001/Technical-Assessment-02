import Link from 'next/link';
import { Shell } from '@/components/shell';
import { getProfile } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { saveWorkOrder } from '@/app/actions';
import { WorkOrderAssociations } from '@/components/work-order-associations';
import { LocalScheduleDisplay, ScheduleTimeField } from '@/components/schedule-time';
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
        <h1 style={{ fontSize: 34, margin: '0 0 22px' }}>Work orders</h1>
      </div>
      {profile.role !== 'technician' && (
        <section className='panel' style={{ marginBottom: 20 }}>
          <h2 style={{ marginTop: 0 }}>Create work order</h2>
          <form
            action={saveWorkOrder}
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit,minmax(190px,1fr))',
              gap: 12,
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
                companyNames={Object.fromEntries((companies ?? []).map((company) => [company.id, company.name]))}
              />
            <div style={{ display: 'grid', gap: 12, alignContent: 'start' }}>
              <label>
                Schedule
                <ScheduleTimeField />
              </label>
              <button>Create work order</button>
            </div>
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
                maxLength={5000}
                style={{ gridColumn: '1 / -1', width: '100%' }}
              />
            </label>
          </form>
        </section>
      )}
      {error && <p role='alert'>Unable to load work orders.</p>}
      <section className='panel'>
        <div style={{ overflowX: 'auto' }}>
          <table>
            <thead>
              <tr>
                <th>Work order</th>
                <th>Customer / property</th>
                <th>Technician</th>
                <th>Schedule</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {orders?.map((o) => (
                <tr key={o.id}>
                  <td>
                    <Link href={`/work-orders/${o.id}`}>{o.title}</Link>
                  </td>
                  <td>
                    {(o.customers as unknown as { name: string } | null)?.name}
                    <div className='muted'>
                      {
                        (o.properties as unknown as { address: string } | null)
                          ?.address
                      }
                    </div>
                  </td>
                  <td>
                    {(o.profiles as unknown as { full_name: string } | null)
                      ?.full_name ?? 'Unassigned'}
                  </td>
                  <td>
                    {o.scheduled_date
                      ? <LocalScheduleDisplay value={o.scheduled_date} />
                      : '—'}
                  </td>
                  <td>{o.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!orders?.length && <p className='muted'>No work orders found.</p>}
      </section>
    </Shell>
  );
}
