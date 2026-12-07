import { Shell } from '@/components/shell';
import { requireAdmin } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { saveProperty } from '@/app/actions';
export default async function Properties() {
  const profile = await requireAdmin();
  const supabase = await createClient();
  const [
    { data: properties, error },
    { data: customers },
    { data: companies },
  ] = await Promise.all([
    supabase
      .from('properties')
      .select('id,address,company_id,customers(name),companies(name)')
      .order('address'),
    supabase.from('customers').select('id,name,company_id').order('name'),
    profile.role === 'corporate_admin'
      ? supabase.from('companies').select('id,name').order('name')
      : Promise.resolve({ data: [] }),
  ]);
  return (
    <Shell>
      <div className='page-heading'><div className='eyebrow'>SERVICE LOCATIONS</div><h1>Properties</h1><p className='page-intro'>Keep service addresses connected to the right customers.</p></div>
      <section className='panel' style={{ marginBottom: 20 }}>
        <h2 style={{ marginTop: 0 }}>Add property</h2>
        <form
          action={saveProperty}
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit,minmax(190px,1fr))',
            gap: 12,
            alignItems: 'end',
          }}
        >
          {profile.role === 'corporate_admin' && (
            <label>
              Customer company
              <select disabled>
                <option>Company is determined by customer</option>
              </select>
            </label>
          )}
          <label>
            Customer
            <select name='customer_id' required>
              {customers?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {profile.role === 'corporate_admin'
                    ? ` — ${companies?.find((company) => company.id === c.company_id)?.name ?? 'Company'}`
                    : ''}
                </option>
              ))}
            </select>
          </label>
          <label>
            Service address
            <input name='address' required maxLength={400} />
          </label>
          <button>Add property</button>
        </form>
        <p className='muted' style={{ fontSize: 12 }}>
          Corporate administrators can select a company before adding a
          customer-linked property.
        </p>
      </section>
      {error && <p role='alert'>Unable to load properties.</p>}
      <section className='panel'>
        <h2 style={{ marginTop: 0 }}>Property directory</h2>
        <div style={{ overflowX: 'auto' }}>
          <table>
            <thead>
              <tr>
                <th>Address</th>
                <th>Customer</th>
                <th>Company</th>
                <th>Edit</th>
              </tr>
            </thead>
            <tbody>
              {properties?.map((p) => (
                <tr key={p.id}>
                  <td>{p.address}</td>
                  <td>
                    {(p.customers as unknown as { name: string } | null)?.name}
                  </td>
                  <td>
                    {(p.companies as unknown as { name: string } | null)?.name}
                  </td>
                  <td>
                    <details>
                      <summary>Edit</summary>
                      <form
                        action={saveProperty}
                        style={{
                          display: 'grid',
                          gap: 8,
                          minWidth: 180,
                          marginTop: 8,
                        }}
                      >
                        <input type='hidden' name='id' value={p.id} />
                        <label>
                          Customer
                          <select
                            name='customer_id'
                            defaultValue={
                              customers?.find(
                                (c) =>
                                  c.company_id === p.company_id &&
                                  c.name ===
                                    (
                                      p.customers as unknown as {
                                        name: string;
                                      } | null
                                    )?.name,
                              )?.id
                            }
                          >
                            {customers
                              ?.filter((c) => c.company_id === p.company_id)
                              .map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.name}
                                </option>
                              ))}
                          </select>
                        </label>
                        <label>
                          Address
                          <input
                            name='address'
                            defaultValue={p.address}
                            required
                          />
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
        {!properties?.length && <p className='muted'>No properties yet.</p>}
      </section>
    </Shell>
  );
}
