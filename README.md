# Fieldwork — Work Order Management

Fieldwork is a multi-company work order app for managing customers, service locations, technician assignments, schedules, status updates, and status history for Company A and Company B.

## Technology stack

- **Framework:** Next.js 15 App Router
- **UI:** React 19, TypeScript, Tailwind CSS 3, responsive application CSS
- **Authentication:** Supabase Auth with `@supabase/ssr`
- **Trusted account administration:** Supabase Auth Admin API using a server-only service-role key
- **Database:** Supabase PostgreSQL, accessed with `@supabase/supabase-js`
- **Authorization:** PostgreSQL Row Level Security (RLS), integrity constraints, triggers, and narrowly scoped database functions
- **Testing:** Vitest with authenticated Supabase integration tests
- **Hosting:** Vercel (configure from this repository)
- **Source control:** Git and GitHub

## Features and how to use the app

### Sign in

Open `/login` and sign in with an account created by a Supabase project administrator. Public registration is not provided. Use the Logout button to end the session.

### Dashboard

The dashboard displays status counts based only on records the signed-in user can access. Upcoming work excludes completed orders; completed orders appear in a separate history list. Corporate administrators see the combined authorized view across Company A and Company B.

### Customers and properties

Company and corporate administrators can add and edit customers. They can add and edit properties linked to a customer. For corporate administrators, property company ownership follows the selected customer.

### Work orders

Administrators can create, edit, schedule, assign, search, and delete work orders. Customer selection filters the property and technician choices to the customer's company. Work-order search covers title, customer, property, technician, schedule, and status.

Open a work order to see its details and status timeline. Assigned technicians can update status, work notes, and completion notes, but cannot change administrative fields. Administrators can delete an order from its edit page; a confirmation is required.

### People and companies

Corporate administrators use **People & companies** to add, rename, deactivate/reactivate companies, and create, edit, or deactivate/reactivate technician accounts across companies. Company administrators use **Technicians** to manage technician names, emails, and access in their assigned company only. Creating a technician provisions both a confirmed Supabase Auth login and its profile. Deactivation blocks login/access while preserving work orders and history; records are not hard-deleted.

## Roles and data access

- **Corporate administrator:** access to both companies.
- **Company administrator:** access to the assigned company only.
- **Technician:** access to work orders assigned to their user, and permitted status and notes updates only.

RLS enforces these scopes in the database, independently of navigation visibility. Composite foreign keys and database triggers enforce company relationships between customers, properties, orders, and assigned technicians. User role and company are provisioned by a trusted administrator in `public.profiles`; they are not editable from the application.

## Requirements

- Node.js 20 or later and npm
- A Supabase project
- Git (optional for local use; required for GitHub/Vercel integration)

## Install and configure

```bash
git clone https://github.com/s4tch001/Technical-Assessment-02.git
cd Technical-Assessment-02
npm install
```

Create `.env.local` in the repository root:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-publishable-or-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-server-only-service-role-key
```

Use the Supabase Project URL and publishable/anon key. The service-role key is required only for trusted server-side user/company administration; it is protected by the `server-only` import and must never use a `NEXT_PUBLIC_` name or enter browser code. Store it only in local `.env.local` and Vercel server environment settings. Never commit secrets or use the service-role key in client code. `.env.local` is ignored by Git; `.env.example` contains placeholders only.

## Supabase setup

In the Supabase SQL Editor, run the SQL files in this order:

1. `supabase/migrations/0001_schema.sql` — base tables, constraints, policies, and functions.
2. `supabase/migrations/0002_admin_delete_work_orders.sql` — admin-only deletion.
3. `supabase/migrations/0003_work_order_status_history.sql` — status audit table and automatic history trigger.
4. `supabase/migrations/0004_people_and_company_management.sql` — adds active flags, profile email, and deactivation-aware authorization helpers.
5. `supabase/seed.sql` — inserts Company A and Company B.

Create the initial corporate administrator and company administrators in **Authentication → Users**, then add their `profiles` rows with correct roles/company IDs in the trusted SQL Editor. After that, corporate/company admins can create technician accounts in the app. The signed-in admin creates confirmed Auth accounts with a temporary password; securely deliver that password to the technician and have them change it through a separate trusted process before production use. Do not enable public account registration for evaluator/demo accounts. The status-history migration adds a baseline event for existing work orders; it cannot reconstruct status changes that occurred before it was run.

## Run locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and sign in with a provisioned user. Do not run `npm run dev` at the same time as `npm run build`; both use Next.js `.next` output.

## Checks and tests

```bash
npm run lint
npm test
npm run build
```

The Vitest Supabase integration suite requires the test project URL/key plus the six `TEST_*` account email/password pairs shown as placeholders in `.env.example`. It uses real authenticated sessions. Without those variables, integration cases are skipped. Use a dedicated test project and test data before enabling tests that create or update records.

## Deploy to Vercel

1. Push the GitHub repository to an account/team connected to Vercel.
2. In Vercel, choose **Add New → Project**, import the repository, and keep the detected Next.js build settings.
3. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` to the Vercel environment settings for Preview and Production.
4. Add `SUPABASE_SERVICE_ROLE_KEY` as a server-only Vercel environment variable (no `NEXT_PUBLIC_` prefix) to enable People & Companies actions.
5. Confirm all four SQL migrations and seed have been applied to the hosted Supabase project.
6. Add the Vercel domain to Supabase Auth's allowed Site URL and redirect URLs.
7. Deploy, then test corporate, company administrator, and assigned technician accounts on the live domain.

Do not add service-role keys to Vercel public environment variables. Provide evaluator credentials securely and separately; do not commit them to this repository.

## Incomplete work and limitations

- Automated database tests have not been run against the current hosted Supabase project unless the integration test credentials are configured locally.
- Vercel deployment and production domain/auth redirect setup must be completed in the connected Vercel account.
- No in-app company-administrator provisioning, password reset/invitation email flow, customer/property deletion, bulk operations, attachments, notification delivery, or audit export.
- Technician account creation uses an admin-entered temporary password and confirms the email administratively; no invitation email or forced password-change flow is implemented yet.
- Company and technician removal is implemented as deactivate/reactivate so historical work remains. It also bans/unbans associated Supabase Auth accounts; test company deactivation carefully before using with real users.
- Search currently filters the authorized work-order rows loaded for the page; it is not server-paginated for very large datasets.
- Status history captures changes after migration; older orders get only their current status as a baseline event.
- There is no full automated end-to-end browser suite or completed manual assistive-technology audit.
