import { Shell } from '@/components/shell';
import { requireAdmin } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { saveCustomer } from '@/app/actions';
export default async function Customers() {
  const profile = await requireAdmin();
  const supabase = await createClient();
  const [{ data: customers, error }, { data: companies }] = await Promise.all([
    supabase
      .from('customers')
      .select('id,name,email,phone,company_id,companies(name)')
      .order('name'),
    profile.role === 'corporate_admin'
      ? supabase.from('companies').select('id,name').order('name')
      : Promise.resolve({ data: [] }),
  ]);
  return (
    <Shell>
      <div className='page-heading'><div className='eyebrow'>PEOPLE & ACCOUNTS</div><h1>Customers</h1><p className='page-intro'>Manage customer records for your authorized companies.</p></div>
      <section className='panel' style={{ marginBottom: 20 }}>
        <h2 style={{ marginTop: 0 }}>Add customer</h2>
        <form
          action={saveCustomer}
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))',
            gap: 12,
            alignItems: 'end',
          }}
        >
          {profile.role === 'corporate_admin' && (
            <label>
              Company
              <select name='company_id' required>
                {companies?.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            Name
            <input name='name' required maxLength={180} />
          </label>
          <label>
            Email
            <input name='email' type='email' />
          </label>
          <label>
            Phone
            <input name='phone' type='tel' />
          </label>
          <button>Add customer</button>
        </form>
      </section>
      {error && <p role='alert'>Unable to load customers.</p>}
      <section className='panel'>
        <h2 style={{ marginTop: 0 }}>Customer directory</h2>
        <div style={{ overflowX: 'auto' }}>
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Company</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Edit</th>
              </tr>
            </thead>
            <tbody>
              {customers?.map((c) => (
                <tr key={c.id}>
                  <td>{c.name}</td>
                  <td>
                    {(c.companies as unknown as { name: string } | null)?.name}
                  </td>
                  <td>{c.email || '—'}</td>
                  <td>{c.phone || '—'}</td>
                  <td>
                    <details>
                      <summary>Edit</summary>
                      <form
                        action={saveCustomer}
                        style={{
                          display: 'grid',
                          gap: 8,
                          minWidth: 180,
                          marginTop: 8,
                        }}
                      >
                        <input type='hidden' name='id' value={c.id} />
                        <label>
                          Name
                          <input name='name' defaultValue={c.name} required />
                        </label>
                        <label>
                          Email
                          <input
                            name='email'
                            type='email'
                            defaultValue={c.email ?? ''}
                          />
                        </label>
                        <label>
                          Phone
                          <input name='phone' defaultValue={c.phone ?? ''} />
                        </label>
                        <button>Save</button>
                      </form>
                    </details>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!customers?.length && <p className='muted'>No customers yet.</p>}
      </section>
    </Shell>
  );
}
