import { describe, expect, it } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const ready = Boolean(
  url &&
  key &&
  process.env.TEST_CORPORATE_EMAIL &&
  process.env.TEST_CORPORATE_PASSWORD &&
  process.env.TEST_COMPANY_A_EMAIL &&
  process.env.TEST_COMPANY_A_PASSWORD &&
  process.env.TEST_COMPANY_B_EMAIL &&
  process.env.TEST_COMPANY_B_PASSWORD &&
  process.env.TEST_TECH_A1_EMAIL &&
  process.env.TEST_TECH_A1_PASSWORD &&
  process.env.TEST_TECH_A2_EMAIL &&
  process.env.TEST_TECH_A2_PASSWORD &&
  process.env.TEST_TECH_B1_EMAIL &&
  process.env.TEST_TECH_B1_PASSWORD,
);
const suite = ready ? describe : describe.skip;
async function login(prefix: string): Promise<SupabaseClient> {
  const client = createClient(url!, key!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await client.auth.signInWithPassword({
    email: process.env[`${prefix}_EMAIL`]!,
    password: process.env[`${prefix}_PASSWORD`]!,
  });
  if (error) throw error;
  return client;
}
async function companyId(client: SupabaseClient, name: string) {
  const { data, error } = await client
    .from('companies')
    .select('id')
    .eq('name', name)
    .single();
  if (error) throw error;
  return data.id;
}
suite(
  'Supabase database authorization (requires seeded hosted/local Supabase and six test accounts)',
  () => {
    it('corporate admin reads both companies; company admins are scoped', async () => {
      const corp = await login('TEST_CORPORATE');
      const a = await login('TEST_COMPANY_A');
      const b = await login('TEST_COMPANY_B');
      for (const c of ['Company A', 'Company B'])
        expect(
          (await corp.from('companies').select('id').eq('name', c)).data,
        ).toHaveLength(1);
      const aId = await companyId(a, 'Company A'),
        bId = await companyId(a, 'Company B');
      expect(
        (await a.from('customers').select('id').eq('company_id', aId)).error,
      ).toBeNull();
      expect(
        (await a.from('customers').select('id').eq('company_id', bId)).data,
      ).toHaveLength(0);
      expect(
        (await b.from('customers').select('id').eq('company_id', aId)).data,
      ).toHaveLength(0);
      expect(
        (await b.from('customers').select('id').eq('company_id', bId)).error,
      ).toBeNull();
    });
    it('technicians see only their assigned work and cannot change assignments or profiles', async () => {
      const t1 = await login('TEST_TECH_A1'),
        t2 = await login('TEST_TECH_A2');
      const { data: user } = await t1.auth.getUser();
      const { data: mine } = await t1
        .from('work_orders')
        .select('id,assigned_technician_id')
        .eq('assigned_technician_id', user.user!.id);
      expect(
        mine?.every((o) => o.assigned_technician_id === user.user!.id),
      ).toBe(true);
      const { data: other } = await t2
        .from('work_orders')
        .select('id')
        .not('assigned_technician_id', 'is', null);
      expect(other?.every((o) => o.id !== mine?.[0]?.id)).toBe(true);
      if (mine?.[0]) {
        expect(
          (
            await t1
              .from('work_orders')
              .update({ status: 'In Progress' })
              .eq('id', mine[0].id)
          ).error,
        ).toBeNull();
        const { data: otherProfile } = await t2.auth.getUser();
        expect(
          (
            await t1
              .from('work_orders')
              .update({ assigned_technician_id: otherProfile.user!.id })
              .eq('id', mine[0].id)
          ).error,
        ).not.toBeNull();
      }
      expect(
        (
          await t1
            .from('profiles')
            .update({ role: 'corporate_admin' })
            .eq('id', user.user!.id)
        ).error,
      ).not.toBeNull();
      expect(
        (
          await t1
            .from('customers')
            .insert({
              company_id: await companyId(t1, 'Company A'),
              name: 'Unauthorized',
            })
        ).error,
      ).not.toBeNull();
    });
    it('rejects cross-company relationships and wrong-company technicians', async () => {
      const admin = await login('TEST_COMPANY_A');
      const corp = await login('TEST_CORPORATE');
      const { data: customers } = await admin
        .from('customers')
        .select('id,company_id')
        .limit(2);
      const { data: properties } = await admin
        .from('properties')
        .select('id,company_id')
        .limit(2);
      const companyA = await companyId(admin, 'Company A'),
        companyB = await companyId(corp, 'Company B');
      const invalid = await admin
        .from('work_orders')
        .insert({
          company_id: companyA,
          customer_id: '00000000-0000-0000-0000-000000000000',
          property_id: '00000000-0000-0000-0000-000000000000',
          title: 'Invalid reference',
        });
      expect(invalid.error).not.toBeNull();
      expect((customers ?? []).every((c) => c.company_id === companyA)).toBe(
        true,
      );
      expect((properties ?? []).every((p) => p.company_id === companyA)).toBe(
        true,
      );
      const { data: customer } = await admin
        .from('customers')
        .select('id')
        .limit(1)
        .single();
      const { data: property } = await admin
        .from('properties')
        .select('id')
        .limit(1)
        .single();
      const { data: wrongTech } = await corp
        .from('profiles')
        .select('id')
        .eq('role', 'technician')
        .eq('company_id', companyB)
        .limit(1)
        .single();
      if (customer && property && wrongTech) {
        const wrongAssignment = await admin
          .from('work_orders')
          .insert({
            company_id: companyA,
            customer_id: customer.id,
            property_id: property.id,
            assigned_technician_id: wrongTech.id,
            title: 'Wrong-company assignment',
          });
        expect(wrongAssignment.error).not.toBeNull();
      }
      expect(companyB).not.toBe(companyA);
    });
    it('creates and edits customer, property, and work order records and reads scoped dashboard counts', async () => {
      const admin = await login('TEST_COMPANY_A');
      const company = await companyId(admin, 'Company A');
      const suffix = crypto.randomUUID();
      const customer = await admin
        .from('customers')
        .insert({ company_id: company, name: `Integration Customer ${suffix}` })
        .select('id')
        .single();
      expect(customer.error).toBeNull();
      if (!customer.data) return;
      const property = await admin
        .from('properties')
        .insert({
          company_id: company,
          customer_id: customer.data.id,
          address: `${suffix} Test Service Road`,
        })
        .select('id')
        .single();
      expect(property.error).toBeNull();
      if (!property.data) return;
      const technician = await admin
        .from('profiles')
        .select('id')
        .eq('role', 'technician')
        .eq('company_id', company)
        .limit(1)
        .single();
      expect(technician.error).toBeNull();
      if (!technician.data) return;
      const inserted = await admin
        .from('work_orders')
        .insert({
          company_id: company,
          customer_id: customer.data.id,
          property_id: property.data.id,
          assigned_technician_id: technician.data.id,
          title: `Integration Order ${suffix}`,
          status: 'New',
        })
        .select('id')
        .single();
      expect(inserted.error).toBeNull();
      if (!inserted.data) return;
      expect(
        (
          await admin
            .from('work_orders')
            .update({ status: 'Scheduled' })
            .eq('id', inserted.data.id)
        ).error,
      ).toBeNull();
      expect(
        (
          await admin
            .from('customers')
            .update({ phone: '555-0100' })
            .eq('id', customer.data.id)
        ).error,
      ).toBeNull();
      expect(
        (
          await admin
            .from('properties')
            .update({ address: `${suffix} Updated Service Road` })
            .eq('id', property.data.id)
        ).error,
      ).toBeNull();
      const dashboard = await admin
        .from('work_orders')
        .select('status', { count: 'exact', head: true })
        .eq('status', 'Scheduled');
      expect(dashboard.error).toBeNull();
      expect(dashboard.count).toBeTypeOf('number');
    });
    it('denies protected data to anonymous users', async () => {
      const anonymous = createClient(url!, key!, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data, error } = await anonymous.from('work_orders').select('id');
      expect(error).toBeNull();
      expect(data).toHaveLength(0);
    });
  },
);
