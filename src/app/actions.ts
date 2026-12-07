'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getProfile } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

function text(form: FormData, key: string) {
  return String(form.get(key) ?? '').trim();
}
function optional(form: FormData, key: string) {
  return text(form, key) || null;
}
async function admin() {
  const profile = await getProfile();
  if (profile.role === 'technician') throw new Error('Not authorized');
  return profile;
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/login');
}
export async function saveCustomer(form: FormData) {
  const profile = await admin();
  const supabase = await createClient();
  const id = text(form, 'id');
  const companyId =
    profile.role === 'corporate_admin'
      ? text(form, 'company_id')
      : profile.company_id;
  if (!text(form, 'name') || (!id && !companyId))
    throw new Error('Customer name and company are required.');
  const result = id
    ? await supabase
        .from('customers')
        .update({
          name: text(form, 'name'),
          email: optional(form, 'email'),
          phone: optional(form, 'phone'),
        })
        .eq('id', id)
    : await supabase.from('customers').insert({
        company_id: companyId,
        name: text(form, 'name'),
        email: optional(form, 'email'),
        phone: optional(form, 'phone'),
      });
  if (result.error)
    throw new Error(
      'Could not save customer. Verify the selected company and input.',
    );
  revalidatePath('/customers');
}
export async function saveProperty(form: FormData) {
  const profile = await admin();
  const supabase = await createClient();
  const customerId = text(form, 'customer_id');
  if (!text(form, 'address') || !customerId)
    throw new Error('All property fields are required.');
  const { data: customer } = await supabase
    .from('customers')
    .select('company_id')
    .eq('id', customerId)
    .single();
  const companyId =
    profile.role === 'corporate_admin'
      ? customer?.company_id
      : profile.company_id;
  if (!companyId || (customer && customer.company_id !== companyId))
    throw new Error('Customer is outside your company.');
  const id = text(form, 'id');
  const result = id
    ? await supabase
        .from('properties')
        .update({
          customer_id: text(form, 'customer_id'),
          address: text(form, 'address'),
        })
        .eq('id', id)
    : await supabase.from('properties').insert({
        company_id: companyId,
        customer_id: text(form, 'customer_id'),
        address: text(form, 'address'),
      });
  if (result.error)
    throw new Error(
      'Could not save property. Confirm customer belongs to this company.',
    );
  revalidatePath('/properties');
}
export async function saveWorkOrder(form: FormData) {
  const profile = await admin();
  const supabase = await createClient();
  const customerId = text(form, 'customer_id');
  if (!text(form, 'title') || !customerId || !text(form, 'property_id'))
    throw new Error('Title, customer, and property are required.');
  const { data: customer } = await supabase
    .from('customers')
    .select('company_id')
    .eq('id', customerId)
    .single();
  const companyId =
    profile.role === 'corporate_admin'
      ? customer?.company_id
      : profile.company_id;
  if (!companyId || (customer && customer.company_id !== companyId))
    throw new Error('Customer is outside your company.');
  const id = text(form, 'id');
  const fields = {
    title: text(form, 'title'),
    description: optional(form, 'description'),
    customer_id: text(form, 'customer_id'),
    property_id: text(form, 'property_id'),
    assigned_technician_id: optional(form, 'assigned_technician_id'),
    scheduled_date: optional(form, 'scheduled_date'),
    status: text(form, 'status') || 'New',
    work_notes: optional(form, 'work_notes'),
    completion_notes: optional(form, 'completion_notes'),
  };
  const result = id
    ? await supabase.rpc('admin_update_work_order', {
        p_id: id,
        p_title: fields.title,
        p_description: fields.description,
        p_customer_id: fields.customer_id,
        p_property_id: fields.property_id,
        p_assigned_technician_id: fields.assigned_technician_id,
        p_scheduled_date: fields.scheduled_date,
        p_status: fields.status,
        p_work_notes: fields.work_notes,
        p_completion_notes: fields.completion_notes,
      })
    : await supabase
        .from('work_orders')
        .insert({ ...fields, company_id: companyId });
  if (result.error)
    throw new Error(
      'Could not save work order. Check company relationships and assigned technician.',
    );
  revalidatePath('/work-orders');
  revalidatePath('/dashboard');
  if (id) redirect(`/work-orders/${id}`);
}
export async function deleteWorkOrder(form: FormData) {
  await admin();
  const id = text(form, 'id');
  if (!id) throw new Error('Work order ID is required.');
  const supabase = await createClient();
  const { error } = await supabase.from('work_orders').delete().eq('id', id);
  if (error) throw new Error('Could not delete work order. It may not exist or be outside your company.');
  revalidatePath('/work-orders');
  revalidatePath('/dashboard');
  redirect('/work-orders');
}
export async function updateTechnicianOrder(form: FormData) {
  const profile = await getProfile();
  if (profile.role !== 'technician') throw new Error('Not authorized');
  const id = text(form, 'id');
  const supabase = await createClient();
  const { error } = await supabase
    .from('work_orders')
    .update({
      status: text(form, 'status'),
      work_notes: optional(form, 'work_notes'),
      completion_notes: optional(form, 'completion_notes'),
    })
    .eq('id', id);
  if (error) throw new Error('Unable to update assigned work order.');
  revalidatePath(`/work-orders/${id}`);
  revalidatePath('/dashboard');
}

async function peopleManager() {
  const profile = await getProfile();
  if (profile.role === 'technician') throw new Error('Not authorized');
  return profile;
}

export async function createCompany(form: FormData) {
  const profile = await peopleManager();
  if (profile.role !== 'corporate_admin') throw new Error('Only corporate administrators can create companies.');
  const name = text(form, 'name');
  if (!name || name.length > 120) throw new Error('Enter a company name up to 120 characters.');
  const admin = createAdminClient();
  const { error } = await admin.from('companies').insert({ name, active: true });
  if (error) throw new Error('Could not create company. The name may already be in use.');
  revalidatePath('/people');
}

export async function updateCompany(form: FormData) {
  const profile = await peopleManager();
  if (profile.role !== 'corporate_admin') throw new Error('Only corporate administrators can edit companies.');
  const id = text(form, 'id');
  const name = text(form, 'name');
  if (!id || !name || name.length > 120) throw new Error('Company ID and a valid name are required.');
  const admin = createAdminClient();
  const { error } = await admin.from('companies').update({ name }).eq('id', id);
  if (error) throw new Error('Could not update company. The name may already be in use.');
  revalidatePath('/people');
}

export async function setCompanyActive(form: FormData) {
  const profile = await peopleManager();
  if (profile.role !== 'corporate_admin') throw new Error('Only corporate administrators can manage companies.');
  const id = text(form, 'id');
  const active = text(form, 'active') === 'true';
  if (!id) throw new Error('Company ID is required.');
  const admin = createAdminClient();
  const { data: company, error: companyError } = await admin.from('companies').select('id,active').eq('id', id).single();
  if (companyError || !company) throw new Error('Company not found.');
  const { error } = await admin.from('companies').update({ active }).eq('id', id);
  if (error) throw new Error('Could not update company status.');
  const { data: profiles, error: profilesError } = await admin.from('profiles').select('id,active').eq('company_id', id).in('role', ['company_admin', 'technician']);
  if (profilesError) {
    await admin.from('companies').update({ active: !active }).eq('id', id);
    throw new Error('Could not update company account access. Company status was rolled back.');
  }
  for (const profile of profiles ?? []) {
    const { error: authError } = await admin.auth.admin.updateUserById(profile.id, { ban_duration: active && profile.active ? 'none' : '876000h' });
    if (authError) throw new Error('Company status was saved, but a user login could not be synchronized. Review account access.');
  }
  revalidatePath('/people');
}

export async function createTechnician(form: FormData) {
  const manager = await peopleManager();
  const fullName = text(form, 'full_name');
  const email = text(form, 'email').toLowerCase();
  const password = text(form, 'password');
  const companyId = manager.role === 'corporate_admin' ? text(form, 'company_id') : manager.company_id;
  if (!fullName || fullName.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 10 || !companyId) {
    throw new Error('Provide a name, valid email, password of at least 10 characters, and company.');
  }
  const admin = createAdminClient();
  const { data: company, error: companyError } = await admin.from('companies').select('id,active').eq('id', companyId).single();
  if (companyError || !company?.active) throw new Error('Select an active company you are allowed to manage.');
  if (manager.role === 'company_admin' && manager.company_id !== companyId) throw new Error('You can only manage technicians in your company.');
  const { data: created, error: authError } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (authError || !created.user) throw new Error('Could not create the technician login. The email may already be registered.');
  const { error: profileError } = await admin.from('profiles').insert({ id: created.user.id, full_name: fullName, email, role: 'technician', company_id: companyId, active: true });
  if (profileError) {
    await admin.auth.admin.deleteUser(created.user.id);
    throw new Error('Could not create the technician profile; the Auth account was rolled back.');
  }
  revalidatePath('/people');
}

export async function updateTechnician(form: FormData) {
  const manager = await peopleManager();
  const id = text(form, 'id');
  const fullName = text(form, 'full_name');
  const email = text(form, 'email').toLowerCase();
  if (!id || !fullName || fullName.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Enter a name and valid email.');
  const admin = createAdminClient();
  let query = admin.from('profiles').select('id,company_id,role').eq('id', id).eq('role', 'technician');
  if (manager.role === 'company_admin') query = query.eq('company_id', manager.company_id);
  const { data: target, error: targetError } = await query.single();
  if (targetError || !target) throw new Error('Technician not found or outside your company.');
  const { error: authError } = await admin.auth.admin.updateUserById(id, { email, email_confirm: true });
  if (authError) throw new Error('Could not update the technician email.');
  const { error } = await admin.from('profiles').update({ full_name: fullName, email }).eq('id', id);
  if (error) throw new Error('Could not update technician details.');
  revalidatePath('/people');
}

export async function setTechnicianActive(form: FormData) {
  const manager = await peopleManager();
  const id = text(form, 'id');
  const active = text(form, 'active') === 'true';
  if (!id) throw new Error('Technician ID is required.');
  const admin = createAdminClient();
  let query = admin.from('profiles').select('id,company_id,role').eq('id', id).eq('role', 'technician');
  if (manager.role === 'company_admin') query = query.eq('company_id', manager.company_id);
  const { data: target, error: targetError } = await query.single();
  if (targetError || !target) throw new Error('Technician not found or outside your company.');
  const { error } = await admin.from('profiles').update({ active }).eq('id', id);
  if (error) throw new Error('Could not update technician status.');
  const { error: authError } = await admin.auth.admin.updateUserById(id, { ban_duration: active ? 'none' : '876000h' });
  if (authError) {
    await admin.from('profiles').update({ active: !active }).eq('id', id);
    throw new Error('Could not update login access; profile status was rolled back.');
  }
  revalidatePath('/people');
}
