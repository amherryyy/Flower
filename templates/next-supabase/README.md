# Next.js and Supabase workspace starter

An original, responsive landing page and authenticated project dashboard. The example uses Next.js App Router, Supabase Auth with cookie sessions, Postgres row-level security, Server Actions, and a small owner-scoped CRUD table.

## Start

1. Copy `.env.example` to `.env.local` and set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` from your Supabase project. Never put a service-role key in a browser or this template.
2. Apply `database/migrations/202612190001_create_dashboard_items.sql` in the Supabase SQL editor or your normal migration workflow.
3. Enable email/password authentication and create a test user in the Supabase dashboard.
4. Run `npm ci`, then `npm run dev` and open `http://localhost:3000`.

The dashboard refuses unauthenticated access, verifies signed claims on the server, and relies on database RLS for every read/write. The Next.js 16 `proxy.ts` refreshes cookie sessions and forwards refreshed cookies to server rendering. The migration enforces ownership on select/insert/update/delete and bounds title/detail lengths. The current Flower `auth` module is an integration descriptor, so this template deliberately uses Supabase's runtime SDK directly rather than claiming that module enforces authentication.

Supabase labels `@supabase/ssr` beta and API-unstable. Its exact version is pinned in `package.json` and `package-lock.json`; review upstream changes before upgrading. Exercise sign-in, cookie refresh, sign-out, and RLS behavior against the configured live Supabase project before production use. Do not treat this starter as a complete organization/role admin system.

## Checks

- `npm test` checks the template contract and protected-data migration.
- `npm run typecheck` checks TypeScript.
- `npm run test:e2e:install` installs the Chromium browser for Playwright.
- `npm run test:e2e` starts a dedicated server on `127.0.0.1:3100` and refuses to reuse an existing server. It clears inherited Supabase settings and blocks browser requests to non-loopback hosts, so it cannot use a developer's configured Supabase project. The current browser suite checks public-page rendering and accessibility; it does not exercise live authentication or RLS.
- `npm audit --audit-level=high` and `flower security check` review the resolved dependency graph and project policy.

Screenshots go to Playwright's temporary test output and should be inspected before they are shared. axe reports automated findings only; it does not certify accessibility.
