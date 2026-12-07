import { notFound } from 'next/navigation';
import { Shell } from '@/components/shell';
import { getProfile } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { saveWorkOrder, updateTechnicianOrder } from '@/app/actions';
import { WorkOrderAssociations } from '@/components/work-order-associations';
import {
  LocalDateTimeDisplay,
  LocalScheduleDisplay,
  ScheduleTimeField,
} from '@/components/schedule-time';
import { DeleteWorkOrder } from '@/components/delete-work-order';
export default async function WorkOrderDetails({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const profile = await getProfile();
  const supabase = await createClient();
  const [
    { data: order, error },
    { data: customers },
    { data: properties },
    { data: techs },
    { data: companies },
    { data: statusHistory, error: statusHistoryError },
  ] = await Promise.all([
    supabase
      .from('work_orders')
      .select(
        '*,customers(name),properties(address),profiles(full_name),companies(name)',
      )
      .eq('id', id)
      .maybeSingle(),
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
    supabase
      .from('work_order_status_history')
      .select('id,previous_status,new_status,changed_at,profiles(full_name)')
      .eq('work_order_id', id)
      .order('changed_at', { ascending: true })
      .order('id', { ascending: true }),
  ]);
  if (error || !order) notFound();
  const admin = profile.role !== 'technician';
  return (
    <Shell>
      <a href='/work-orders'>← Work orders</a>
      <h1 style={{ fontSize: 34, margin: '12px 0 22px' }}>{order.title}</h1>
      <section className='panel' style={{ marginBottom: 18 }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))',
            gap: 18,
          }}
        >
          <div>
            <div className='muted'>CUSTOMER</div>
            {(order.customers as unknown as { name: string } | null)?.name}
          </div>
          <div>
            <div className='muted'>PROPERTY</div>
            {
              (order.properties as unknown as { address: string } | null)
                ?.address
            }
          </div>
          <div>
            <div className='muted'>TECHNICIAN</div>
            {(order.profiles as unknown as { full_name: string } | null)
              ?.full_name ?? 'Unassigned'}
          </div>
          <div>
            <div className='muted'>SCHEDULE</div>
            <LocalScheduleDisplay value={order.scheduled_date} />
          </div>
          <div>
            <div className='muted'>COMPANY</div>
            {(order.companies as unknown as { name: string } | null)?.name}
          </div>
        </div>
        <p
          style={{
            whiteSpace: 'pre-wrap',
            overflowWrap: 'anywhere',
            marginTop: 26,
            marginBottom: 4,
            lineHeight: 1.65,
          }}
        >
          {order.description || 'No work description provided.'}
        </p>
      </section>
      <section className='panel' style={{ marginBottom: 18 }}>
        <h2 style={{ marginTop: 0 }}>Status history</h2>
        {statusHistoryError ? (
          <p className='muted'>Status history is not available yet. Apply database migration 0003 to enable it.</p>
        ) : statusHistory?.length ? (
          <ol className='status-history'>
            {statusHistory.map((event) => (
              <li key={event.id}>
                <span className='status-history-dot' aria-hidden='true' />
                <div>
                  <strong>{event.new_status}</strong>
                  <div className='muted' style={{ fontSize: 13, marginTop: 4 }}>
                    {event.previous_status ? `${event.previous_status} → ${event.new_status}` : 'Work order created'}
                    {' · '}<LocalDateTimeDisplay value={event.changed_at} />
                    {event.profiles && ` · ${(event.profiles as unknown as { full_name: string }).full_name}`}
                  </div>
                </div>
              </li>
            ))}
          </ol>
        ) : <p className='muted'>No status changes recorded.</p>}
      </section>
      <section className='panel'>
        <h2 style={{ marginTop: 0 }}>
          {admin ? 'Edit work order' : 'Technician update'}
        </h2>
        <form
          action={admin ? saveWorkOrder : updateTechnicianOrder}
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))',
            gap: 14,
          }}
        >
          <input type='hidden' name='id' value={id} />
          {admin && (
            <>
              <label>
                Title
                <input name='title' defaultValue={order.title} required />
              </label>
              <label>
                Company
                <select
                  name='company_id'
                  defaultValue={order.company_id}
                  disabled
                >
                  <option value={order.company_id}>
                    {
                      (order.companies as unknown as { name: string } | null)
                        ?.name
                    }
                  </option>
                </select>
              </label>
              <WorkOrderAssociations
                customers={(customers ?? []).map((customer) => ({
                  ...customer,
                  name: customer.name ?? '',
                }))}
                properties={(properties ?? []).map((property) => ({
                  ...property,
                  address: property.address ?? '',
                }))}
                technicians={(techs ?? []).map((technician) => ({
                  ...technician,
                  full_name: technician.full_name ?? '',
                }))}
                companyNames={{}}
                companyId={order.company_id}
                defaultCustomerId={order.customer_id}
                defaultPropertyId={order.property_id}
                defaultTechnicianId={order.assigned_technician_id}
              />
              <label>
                Schedule
                <ScheduleTimeField initialValue={order.scheduled_date ?? ''} />
              </label>
              <label>
                Description
                <input
                  type='text'
                  name='description'
                  id='work-order-desc2'
                  maxLength={5000}
                  defaultValue={order.description ?? ''}
                  style={{ gridColumn: '1 / -1', width: '100%' }}
                />
              </label>
            </>
          )}
          <label>
            Status
            <select name='status' defaultValue={order.status}>
              {['New', 'Scheduled', 'In Progress', 'Completed'].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            Work notes
            <textarea
              name='work_notes'
              rows={2}
              className='resizable-notes'
              defaultValue={order.work_notes ?? ''}
            />
          </label>
          <label>
            Completion notes
            <textarea
              name='completion_notes'
              rows={2}
              className='resizable-notes'
              defaultValue={order.completion_notes ?? ''}
            />
          </label>
          <button style={{ alignSelf: 'end' }}>
            {admin ? 'Save work order' : 'Save updates'}
          </button>
        </form>
      </section>
      {admin && (
        <section
          className='panel'
          style={{ marginTop: 18, borderColor: '#f1c2be' }}
        >
          <h2 style={{ marginTop: 0 }}>Danger zone</h2>
          <p className='muted'>Permanently remove this work order.</p>
          <DeleteWorkOrder id={id} />
        </section>
      )}
    </Shell>
  );
}
