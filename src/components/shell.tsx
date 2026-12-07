import Link from 'next/link';
import { getProfile } from '@/lib/auth';
import { signOut } from '@/app/actions';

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
  const links = [
    ['/dashboard', 'Dashboard'],
    ['/work-orders', 'Work Orders'],
    ...(isAdmin
      ? [
          ['/customers', 'Customers'],
          ['/properties', 'Properties'],
        ]
      : []),
  ];
  const roleLabel =
    profile.role === 'corporate_admin'
      ? 'Corporate administrator · Both companies'
      : `${profile.role === 'company_admin' ? 'Company administrator' : 'Technician'} · ${company?.data?.name ?? 'Company'}`;
  return (
    <div style={{ minHeight: '100vh' }}>
      <header
        style={{
          background: '#fff',
          borderBottom: '1px solid #e6eaed',
          padding: '14px max(20px,calc((100vw - 1180px)/2))',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 16,
        }}
      >
        <Link
          href='/dashboard'
          style={{ fontWeight: 800, letterSpacing: '.1em', color: '#176b5b' }}
        >
          FIELDWORK
        </Link>
        <nav
          style={{
            display: 'flex',
            gap: 20,
            alignItems: 'center',
            flexWrap: 'wrap',
          }}
        >
          {links.map(([href, label]) => (
            <Link key={href} href={href}>
              {label}
            </Link>
          ))}
          <form action={signOut}>
            <button style={{ padding: '8px 12px' }}>Log out</button>
          </form>
        </nav>
      </header>
      <main style={{ maxWidth: 1180, margin: '0 auto', padding: '30px 20px' }}>
        <div className='muted' style={{ fontSize: 13, marginBottom: 20 }}>
          {roleLabel}
        </div>
        {children}
      </main>
    </div>
  );
}
