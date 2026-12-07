import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

export type Profile = {
  id: string;
  full_name: string;
  role: 'corporate_admin' | 'company_admin' | 'technician';
  company_id: string | null;
};

export async function getProfile(): Promise<Profile> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const { data: profile, error } = await supabase
    .from('profiles')
    .select('id,full_name,role,company_id')
    .eq('id', user.id)
    .single();
  if (error || !profile) redirect('/login?error=profile');
  return profile as Profile;
}

export async function requireAdmin() {
  const profile = await getProfile();
  if (profile.role === 'technician') redirect('/work-orders');
  return profile;
}
