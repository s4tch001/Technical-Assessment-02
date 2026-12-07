import { notFound } from 'next/navigation'
import { Shell } from '@/components/shell'
import { getProfile } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { saveWorkOrder, updateTechnicianOrder } from '@/app/actions'
export default async function WorkOrderDetails({params}:{params:Promise<{id:string}>}) {
  const {id}=await params; const profile=await getProfile(); const supabase=await createClient()
  const [{data:order,error},{data:customers},{data:properties},{data:techs},{data:companies}]=await Promise.all([
    supabase.from('work_orders').select('*,customers(name),properties(address),profiles(full_name),companies(name)').eq('id',id).maybeSingle(),
    profile.role==='technician'?Promise.resolve({data:[]}):supabase.from('customers').select('id,name,company_id').order('name'),
    profile.role==='technician'?Promise.resolve({data:[]}):supabase.from('properties').select('id,address,company_id').order('address'),
    profile.role==='technician'?Promise.resolve({data:[]}):supabase.from('profiles').select('id,full_name,company_id').eq('role','technician').order('full_name'),
    profile.role==='corporate_admin'?supabase.from('companies').select('id,name').order('name'):Promise.resolve({data:[]})
  ])
  if(error||!order) notFound()
  const admin=profile.role!=='technician'
  return <Shell><a href="/work-orders">← Work orders</a><h1 style={{fontSize:34,margin:'12px 0 22px'}}>{order.title}</h1>
    <section className="panel" style={{marginBottom:18}}><div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))',gap:18}}><div><div className="muted">CUSTOMER</div>{(order.customers as unknown as {name:string}|null)?.name}</div><div><div className="muted">PROPERTY</div>{(order.properties as unknown as {address:string}|null)?.address}</div><div><div className="muted">TECHNICIAN</div>{(order.profiles as unknown as {full_name:string}|null)?.full_name??'Unassigned'}</div><div><div className="muted">SCHEDULE</div>{order.scheduled_date?new Date(order.scheduled_date).toLocaleString('en-US'):'Unscheduled'}</div><div><div className="muted">COMPANY</div>{(order.companies as unknown as {name:string}|null)?.name}</div></div><p>{order.description||'No work description provided.'}</p></section>
    <section className="panel"><h2 style={{marginTop:0}}>{admin?'Edit work order':'Technician update'}</h2><form action={admin?saveWorkOrder:updateTechnicianOrder} style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(220px,1fr))',gap:14}}>
      <input type="hidden" name="id" value={id}/>
      {admin&&<><label>Title<input name="title" defaultValue={order.title} required/></label><label>Company<select name="company_id" defaultValue={order.company_id} disabled><option value={order.company_id}>{(order.companies as unknown as {name:string}|null)?.name}</option></select></label>
      <label>Customer<select name="customer_id" defaultValue={order.customer_id}>{customers?.filter(c=>c.company_id===order.company_id).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Property<select name="property_id" defaultValue={order.property_id}>{properties?.filter(p=>p.company_id===order.company_id).map(p=><option key={p.id} value={p.id}>{p.address}</option>)}</select></label>
      <label>Technician<select name="assigned_technician_id" defaultValue={order.assigned_technician_id??''}><option value="">Unassigned</option>{techs?.filter(t=>t.company_id===order.company_id).map(t=><option key={t.id} value={t.id}>{t.full_name}</option>)}</select></label><label>Schedule<input type="datetime-local" name="scheduled_date" defaultValue={order.scheduled_date?new Date(order.scheduled_date).toISOString().slice(0,16):''}/></label><label>Description<input name="description" defaultValue={order.description??''}/></label></>}
      <label>Status<select name="status" defaultValue={order.status}>{['New','Scheduled','In Progress','Completed'].map(s=><option key={s}>{s}</option>)}</select></label><label>Work notes<textarea name="work_notes" rows={4} defaultValue={order.work_notes??''}/></label><label>Completion notes<textarea name="completion_notes" rows={4} defaultValue={order.completion_notes??''}/></label>
      <button style={{alignSelf:'end'}}>{admin?'Save work order':'Save updates'}</button></form></section>
  </Shell>
}
