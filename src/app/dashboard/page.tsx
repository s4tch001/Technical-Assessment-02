import Link from 'next/link';
import { Shell } from '@/components/shell';
import { getProfile } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
const statuses = ['New', 'Scheduled', 'In Progress', 'Completed'] as const;
export default async function Dashboard() {
  const profile = await getProfile();
  const supabase = await createClient();
  const { data: orders, error } = await supabase
    .from('work_orders')
    .select('id,status,title,scheduled_date,updated_at,customers(name)')
    .order('scheduled_date', { ascending: true });
  const counts = Object.fromEntries(
    statuses.map((status) => [
      status,
      orders?.filter((order) => order.status === status).length ?? 0,
    ]),
  );
  const upcoming = orders?.filter((order) => order.status !== 'Completed') ?? [];
  const completedHistory = (orders ?? [])
    .filter((order) => order.status === 'Completed')
    .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());
  return (
    <Shell>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'end',
          gap: 16,
          flexWrap: 'wrap',
        }}
      >
        <div>
          <div className='muted'>OPERATIONS OVERVIEW</div>
          <h1 style={{ fontSize: 34, margin: '8px 0' }}>Dashboard</h1>
          <p className='muted'>
            {profile.role === 'corporate_admin'
              ? 'Combined activity across both companies.'
              : profile.role === 'technician'
                ? 'Your assigned service workload.'
                : 'Activity for your company.'}
          </p>
        </div>
        <Link className='button' href='/work-orders'>
          Open work orders
        </Link>
      </div>
      {error && (
        <p role='alert'>
          Dashboard data could not be loaded. Check your database setup.
        </p>
      )}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit,minmax(160px,1fr))',
          gap: 14,
          margin: '24px 0',
        }}
      >
        {statuses.map((s, i) => (
          <div className='panel' key={s}>
            <div className='muted'>{s.toUpperCase()}</div>
            <div style={{ fontSize: 36, fontWeight: 700, marginTop: 10 }}>
              {counts[s]}
            </div>
            <div className='muted' style={{ fontSize: 13 }}>
              Work orders
            </div>
          </div>
        ))}
      </div>
      <section className='panel'>
        <h2 style={{ marginTop: 0 }}>Upcoming work</h2>
        {upcoming.length ? (
          <div style={{ overflowX: 'auto' }}>
            <table>
              <thead>
                <tr>
                  <th>Work order</th>
                  <th>Customer</th>
                  <th>Scheduled</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {upcoming.slice(0, 6).map((o) => (
                  <tr key={o.id}>
                    <td>
                      <Link href={`/work-orders/${o.id}`}>{o.title}</Link>
                    </td>
                    <td>
                      {(o.customers as unknown as { name: string } | null)
                        ?.name ?? '—'}
                    </td>
                    <td>
                      {o.scheduled_date
                        ? new Date(o.scheduled_date).toLocaleDateString('en-US')
                        : 'Unscheduled'}
                    </td>
                    <td>{o.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className='muted'>No upcoming work orders.</p>
        )}
      </section>
      <section className='panel' style={{ marginTop: 18 }}>
        <h2 style={{ marginTop: 0 }}>Completed work history</h2>
        {completedHistory.length ? (
          <div style={{ overflowX: 'auto' }}>
            <table>
              <thead><tr><th>Work order</th><th>Customer</th><th>Completed</th><th>Status</th></tr></thead>
              <tbody>
                {completedHistory.slice(0, 8).map((o) => (
                  <tr key={o.id}>
                    <td><Link href={`/work-orders/${o.id}`}>{o.title}</Link></td>
                    <td>{(o.customers as unknown as { name: string } | null)?.name ?? '—'}</td>
                    <td><LocalDateDisplay value={o.updated_at} /></td>
                    <td>{o.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className='muted'>No completed work orders yet.</p>}
      </section>
    </Shell>
  );
}

function LocalDateDisplay({ value }: { value: string }) {
  return <time dateTime={value}>{new Date(value).toLocaleDateString('en-US')}</time>;
}
