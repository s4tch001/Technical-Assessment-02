import Link from 'next/link';
import { getProfile } from '@/lib/auth';
import { signOut } from '@/app/actions';
import { AppNavigation } from '@/components/app-navigation';

export async function Shell({ children }: { children: React.ReactNode }) {
  const profile = await getProfile();
  const isAdmin = profile.role !== 'technician';
  const { createClient } = await import('@/lib/supabase/server');
  const supabase = await createClient();
  const company = profile.company_id
    ? await supabase
        .from('companies')
        .select('name')
        .eq('id', profile.company_id)
        .maybeSingle()
    : null;
  const links: [string, string][] = [
    ['/dashboard', 'Dashboard'],
    ['/work-orders', 'Work Orders'],
    ...(isAdmin
      ? ([
          ['/customers', 'Customers'],
          ['/properties', 'Properties'],
          ['/people', profile.role === 'corporate_admin' ? 'People & companies' : 'Technicians'],
        ] as [string, string][])
      : []),
  ];
  const roleLabel =
    profile.role === 'corporate_admin'
      ? 'Corporate administrator · Both companies'
      : `${profile.role === 'company_admin' ? 'Company administrator' : 'Technician'} · ${company?.data?.name ?? 'Company'}`;
  return (
    <div style={{ minHeight: '100vh' }}>
      <header className="app-header">
        <div className="app-header-inner">
          <Link href='/dashboard' className="brand-lockup">
            <span className="brand-mark" aria-hidden="true">F</span>
            <span><strong>Fieldwork</strong><small>Service operations</small></span>
          </Link>
          <AppNavigation links={links} />
          <form action={signOut} className="logout-form">
            <button className="button button-secondary">Log out</button>
          </form>
        </div>
      </header>
      <main className="app-main">
        <div className='role-context'><span>{profile.email}</span><span className='role-context-divider' aria-hidden='true'>·</span><span>{roleLabel}</span></div>
        {children}
      </main>
    </div>
  );
}
