# Fieldwork — Work Order Management

Multi-company app for customers, properties, work orders, schedules, technician assignments, and status history.

## Tech stack

- Next.js 15 App Router, React 19, TypeScript
- Tailwind CSS 3 and responsive CSS
- Supabase Auth (`@supabase/ssr`), PostgreSQL, `@supabase/supabase-js`
- PostgreSQL RLS, constraints, triggers, and functions
- Vitest
- Vercel, GitHub

## Access by role

- **Corporate administrator:** both companies; manages companies and technicians.
- **Company administrator:** assigned company only; manages technicians in that company.
- **Technician:** assigned work orders only; updates status and notes. Cannot access People & Companies.

The management page is `/people`. Company and technician removal is deactivation, preserving work orders and history.

## Local setup

Requirements: Node.js 20+ and npm.

```bash
git clone https://github.com/s4tch001/Technical-Assessment-02.git
cd Technical-Assessment-02
npm install
```

Create `.env.local` in the project root:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-publishable-or-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-server-only-service-role-key
```

The service-role key is required for People & Companies server actions. Keep it server-side; never prefix it with `NEXT_PUBLIC_` or commit it. `.env.local` is Git-ignored.

In the Supabase SQL Editor, run in order:

1. `supabase/migrations/0001_schema.sql`
2. `supabase/migrations/0002_admin_delete_work_orders.sql`
3. `supabase/migrations/0003_work_order_status_history.sql`
4. `supabase/migrations/0004_people_and_company_management.sql`
5. `supabase/seed.sql`

Create the initial corporate and company administrator accounts in **Supabase → Authentication → Users**. Add their roles and company IDs in `public.profiles` using the SQL Editor. After that, admins can create technician accounts on `/people`. Technician accounts use an admin-provided temporary password; deliver it securely.

Run the app:

```bash
npm run dev
```

Open http://localhost:3000 and sign in with a provisioned account.

## Vercel setup

1. Push the repository to GitHub and import it in **Vercel → Add New → Project**.
2. Keep the detected Next.js settings.
3. Add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` in **Project Settings → Environment Variables** for Production and Preview. Keep the service-role key server-only.
4. Confirm the four migrations and seed have been run on the hosted Supabase project.
5. Set the deployed domain in **Supabase → Authentication → URL Configuration** for Site URL and allowed redirect URLs.
6. Deploy and test each role.

## Checks

```bash
npm run lint
npm test
npm run build
```

Supabase integration tests require the test credentials in `.env.example`. Without them, those tests are skipped.

Automated tests cover critical functionality and database security, including company isolation, technician permissions, protected fields, record relationships, and core work-order operations.

## Security and remaining work

Basic security is implemented: authenticated sessions, backend role checks, RLS, company integrity constraints, technician field restrictions, and server-only Auth administration. **The project has not had a deep security assessment or penetration test.**

Still to improve: invitation/password-reset and forced password-change flows; company administrator provisioning; full automated end-to-end tests; server-side pagination for large work-order lists. Existing work orders receive only a baseline status-history entry when the history migration runs; earlier changes cannot be reconstructed.
