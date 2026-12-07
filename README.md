# Fieldwork — Multi-Company Work Order Management

A small Next.js MVP for managing service customers, properties, work orders, technician assignments, schedules, and status across two independent fictional companies.

## Status and time box

This repository contains an implementation starter built in this workspace. It has **not** been connected to a hosted Supabase project or deployed to Vercel; no valid project credentials, test accounts, or GitHub remote were provided. Therefore the app has not yet been verified against a live database, and no deployment URL or demo credentials can honestly be supplied. Record actual assessment development time separately; this environment cannot verify elapsed human time or guarantee the requested four-hour cap.

## Stack and features

- Next.js App Router, React, TypeScript, Tailwind CSS.
- Supabase Auth sessions using `@supabase/ssr`, PostgreSQL, RLS, and the publishable/anon key.
- Role-based dashboard and work order listing/detail pages.
- Customer and property create/edit workflows; work order create/edit and technician status/notes workflows.
- Server Actions use authenticated server Supabase clients. RLS remains the authorization boundary.
- Responsive layouts, English-only copy, secure response headers.

## Roles and authorization

- **Corporate administrator:** both companies; CRUD operations as implemented.
- **Company administrator:** own company only; manages customers, properties, and work orders.
- **Technician:** only assigned work orders; may change status/work/completion notes.

SQL policies use the caller's profile and authenticated `auth.uid()`. `current_role`, `current_company_id`, and `can_access_company` are narrowly granted `SECURITY DEFINER` helpers with an empty search path to avoid profile-policy recursion. Composite foreign keys enforce same-company customer/property associations. A trigger verifies assigned technicians belong to the work order company and prevents technician changes to administrative order fields; a profile trigger protects role/company/id. Profile and company provisioning must be performed via Supabase trusted administration/SQL; there is no public registration or role-management page. No service-role key is used by the application.

`admin_update_work_order` is a security-invoker RPC for administrative work-order edits. Normal technician updates go through RLS and the database trigger. RLS is enabled for all five tables.

## Database and provisioning

1. Create a Supabase project.
2. Run `supabase/migrations/0001_schema.sql` in the Supabase SQL editor (or with Supabase CLI migrations).
3. Run later SQL migrations in order, including `0002_admin_delete_work_orders.sql` for admin-only deletion and `0003_work_order_status_history.sql` for status history.
4. Run `supabase/seed.sql`; this creates Company A and Company B.
5. In Supabase Auth, invite/create the corporate administrator, both company administrators, and technicians. Use fictional, unique emails and generated passwords; disable public signup.
6. Using the trusted SQL editor, assign `profiles` rows after company IDs are available. Example:

```sql
insert into public.profiles (id, full_name, role, company_id)
values
  ('AUTH-USER-UUID', 'Corporate Administrator', 'corporate_admin', null);
```

For company users, use the exact Company A/B UUID in `company_id` and role `company_admin` or `technician`. Replace placeholders before execution. Add initial fictional customers/properties/orders using an authenticated admin session or trusted seeding. Do not distribute privileged credentials in Git.

## Local setup

Requirements: Node.js 20+ and npm.

```sh
npm install
cp .env.example .env.local
# Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY from Supabase project settings
npm run dev
```

Open http://localhost:3000. Sign in with accounts provisioned in Supabase Auth. Environment variables prefixed `NEXT_PUBLIC_` are public by design; only the publishable/anon key belongs there. Never place a service-role key or database password in client or deployment public variables.

## Tests

`npm test` runs Vitest. The database integration suite uses real password-authenticated Supabase sessions and skips when required environment variables are missing. Populate the six `TEST_*` entries from `.env.example` only after creating users and assigning trusted profiles. Run against a dedicated test project; the test includes a status update on the first assigned test work order. Current integration coverage tests company-scoped reads, technician visibility, technician status update denial for protected edits/profile/customer changes, and invalid relation rejection. It does **not** yet provide exhaustive CRUD/dashboard integration coverage, exercise every company/technician pair, assert the other-technician lookup against stable seeded IDs, or cover production email abuse controls. Add isolated seeded fixtures before using destructive tests.

## Vercel deployment

Connect the GitHub repository to Vercel, set the two public Supabase variables in Vercel project settings, apply the migration/seed to hosted Supabase, configure Auth redirect URLs to the deployed domain, and provision fictional demo users. Deploy and verify each role using authenticated sessions. The deployment and invite-only demo account details remain external setup work; no URL or credentials are present yet.

## Known limitations

- No live Supabase project, seeded demo data/accounts, Vercel deployment, or GitHub remote is available from this workspace.
- Test suite requires a configured project and accounts; unavailable integration tests are reported as skipped, not passed.
- Property and work-order forms use option lists loaded by RLS; corporate admin forms derive company from customer selection. UX could be improved with a dependent selection widget.
- Customer/property edit forms are basic inline editors; validation errors in server actions are not yet rendered in a polished form-level feedback component.
- No deletion, company/user administration UI, search/filtering, password reset, audit trail, rate limiting, or full lifecycle test fixtures.
- The status-history migration seeds one baseline event per existing work order; previous transitions made before migration cannot be reconstructed.
- Database direct insert/update permissions rely on RLS and integrity triggers; additional operational hardening and migration review are needed before production use.

## AI-assisted development disclosure

OpenCode AI assistance was used in this environment to inspect the empty repository, draft implementation structure, SQL policies, app code, and documentation. No external planning/debugging tool or independent human review is evidenced by this workspace. The developer must review generated code, execute configured tests, and personally confirm understanding before assessment submission; this README does not claim those checks have already occurred.
