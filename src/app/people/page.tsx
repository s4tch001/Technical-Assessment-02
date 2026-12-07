import { redirect } from 'next/navigation';
import { Shell } from '@/components/shell';
import { getProfile } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { createCompany, createTechnician, setCompanyActive, setTechnicianActive, updateCompany, updateTechnician } from '@/app/actions';

export default async function PeoplePage() {
  const profile = await getProfile();
  if (profile.role === 'technician') redirect('/work-orders');
  const supabase = await createClient();
  const [companyResult, techniciansResult] = profile.role === 'corporate_admin'
    ? await Promise.all([
        createAdminClient().from('companies').select('id,name,active,created_at').order('name'),
        createAdminClient().from('profiles').select('id,full_name,email,company_id,active,companies(name)').eq('role', 'technician').order('full_name'),
      ])
    : await Promise.all([
        Promise.resolve({ data: [] as { id: string; name: string; active: boolean; created_at: string }[] }),
        supabase.from('profiles').select('id,full_name,email,company_id,active,companies(name)').eq('role', 'technician').eq('company_id', profile.company_id).order('full_name'),
      ]);
  const companies = companyResult.data;
  const technicians = techniciansResult.data;
  return (
    <Shell>
      <div className="page-heading">
        <div className="eyebrow">ACCESS & ORGANIZATION</div>
        <h1>{profile.role === 'corporate_admin' ? 'People & companies' : 'Technicians'}</h1>
        <p className="page-intro">{profile.role === 'corporate_admin' ? 'Manage the companies and technician accounts in your organization.' : 'Manage technician accounts for your company.'}</p>
      </div>

      {profile.role === 'corporate_admin' && <section className="panel management-section">
        <div className="section-heading"><div><div className="eyebrow">ORGANIZATION</div><h2>Companies</h2></div><span className="record-count">{companies?.length ?? 0} total</span></div>
        <form action={createCompany} className="management-create-form company-create-form">
          <label>Company name<input name="name" maxLength={120} placeholder="e.g. Company C" required /></label>
          <button type="submit">Add company</button>
        </form>
        <div className="management-list">
          {companies?.map((company) => <article className={`management-row${company.active ? '' : ' is-inactive'}`} key={company.id}>
            <form action={updateCompany} className="management-inline-form">
              <input type="hidden" name="id" value={company.id} />
              <label className="company-edit-label">Company name<input name="name" defaultValue={company.name} maxLength={120} required /></label>
              <span className={`state-label ${company.active ? 'state-active' : 'state-inactive'}`}>{company.active ? 'Active' : 'Inactive'}</span>
              <button className="button button-secondary" type="submit">Save</button>
            </form>
            <form action={setCompanyActive}>
              <input type="hidden" name="id" value={company.id} />
              <input type="hidden" name="active" value={String(!company.active)} />
              <button className={company.active ? 'button button-danger-quiet' : 'button button-secondary'} type="submit">{company.active ? 'Deactivate' : 'Reactivate'}</button>
            </form>
          </article>)}
        </div>
        <p className="management-note">Deactivated companies and their records are retained. Users assigned to an inactive company cannot access the app.</p>
      </section>}

      <section className="panel management-section">
        <div className="section-heading"><div><div className="eyebrow">TEAM ACCESS</div><h2>Add technician</h2></div></div>
        <form action={createTechnician} className="management-create-form technician-create-form">
          {profile.role === 'corporate_admin' && <label>Company<select name="company_id" required defaultValue="">{companies?.filter((company) => company.active).map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}</select></label>}
          <label className="technician-name-field">Full name<input name="full_name" maxLength={120} autoComplete="name" placeholder="Technician name" required /></label>
          <label className="technician-email-field">Email<input name="email" type="email" autoComplete="email" placeholder="name@example.com" required /></label>
          <label className="technician-password-field">Temporary password<input name="password" type="password" minLength={10} autoComplete="new-password" required /><small>At least 10 characters. Share it securely with the technician.</small></label>
          <button type="submit">Create technician</button>
        </form>
        <div className="management-list">
          {technicians?.map((technician) => <article className={`technician-card${technician.active ? '' : ' is-inactive'}`} key={technician.id}>
            <form action={updateTechnician} className="technician-edit-form">
              <input type="hidden" name="id" value={technician.id} />
              <label>Full name<input name="full_name" defaultValue={technician.full_name} maxLength={120} required /></label>
              <label>Email<input name="email" type="email" defaultValue={technician.email ?? ''} required /></label>
              <div className="technician-meta"><span>{profile.role === 'corporate_admin' ? (technician.companies as unknown as {name:string}|null)?.name : 'Your company'}</span><span className={`state-label ${technician.active ? 'state-active' : 'state-inactive'}`}>{technician.active ? 'Active' : 'Inactive'}</span></div>
              <div className="technician-actions"><button className="button button-secondary" type="submit">Save changes</button></div>
            </form>
            <form action={setTechnicianActive}>
              <input type="hidden" name="id" value={technician.id} />
              <input type="hidden" name="active" value={String(!technician.active)} />
              <button className={technician.active ? 'button button-danger-quiet' : 'button button-secondary'} type="submit">{technician.active ? 'Deactivate account' : 'Reactivate account'}</button>
            </form>
          </article>)}
          {!technicians?.length && <p className="empty-state">No technicians yet. Add the first technician above.</p>}
        </div>
        <p className="management-note">New technicians are created in Supabase Auth with a confirmed email. Deactivation blocks sign-in and retains their work orders and history.</p>
      </section>
    </Shell>
  );
}
