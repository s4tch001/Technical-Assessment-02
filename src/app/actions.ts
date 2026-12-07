'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getProfile } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';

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
