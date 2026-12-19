# ADR 0054: Design Intelligence and Full-Stack Web Baseline

## Status

Accepted in the M9 scope approved on GitHub issue [#45](https://github.com/amherryyy/Flower/issues/45), comment 7865642051. Implementation and verification evidence is recorded in [the M9 adoption audit](../audits/m9-design-and-fullstack-adoption.md).

## Context

M8 provides a verified Next.js/Supabase starter, but it does not provide an integrated design workflow or an end-to-end example of authenticated application work. M9 evaluates established design references, improves that starter into a practical full-stack vertical slice, and makes design guidance available through the existing Codex skill mechanism. The M9 scope explicitly preserves Flower's private local distribution, security policy, transactional ownership boundaries, and lightweight architecture.

## Decision

- Add one first-party `flower-web-design` skill with four selectively loaded references: design intelligence, frontend design, design review, and visual verification. Use the current project's brief and visual identity as the source of design decisions. Read only relevant reference sections for a task; do not impose one aesthetic or component system on every project.
- Keep native Codex skills and browser tooling as the execution interface. Playwright and axe-core are development-only checks in the web starter. Do not add a model runtime, hosted design service, design registry, or duplicate agent.
- Extend the existing `next-supabase` template with Supabase SSR email/password authentication, a server-guarded dashboard, owner-scoped CRUD, and an RLS migration. Keep the landing page's visual identity separate from framework and data-access choices.
- Use browser screenshots and automated axe checks as repeatable evidence, with human visual inspection as a separate review. Automated accessibility checks do not establish full accessibility conformance.
- Keep upstream work as references. Do not vendor upstream source files or data packs. Retain the template's existing license policy.
- Pin direct starter dependencies and commit its lockfile for repeatable local installs. Treat `@supabase/ssr`'s upstream beta status and auth-cookie refresh behavior as a documented production-readiness limitation.
- Follow current Supabase SSR guidance for Next.js 16 with `proxy.ts` refresh and `auth.getClaims()` server verification; do not treat unverified cookie contents as identity.

## Upstream review

The approved M9 review considered `i-cant-design`, Impeccable, Taste, UI UX Pro Max, Anthropic frontend-design, Google's design.md, Vercel web-interface-guidelines, Playwright, and axe-core. Their exact versions, license files, source URLs, provenance, dependency observations, and adoption decisions are recorded in issue #45's approved scope and the M9 audit. No third-party design skill source, proprietary book content, or design dataset is copied into Flower. Current Supabase SSR integration follows its [server-side setup guidance](https://supabase.com/docs/guides/auth/server-side/creating-a-client?framework=nextjs), which requires a Next.js 16 Proxy to refresh sessions and signed-claim checks for server authorization.

## Consequences

- Design advice is available as an existing-format skill and stays separate from the starter's technical stack.
- The starter provides a reviewable full-stack example while keeping credentials and production service setup project-owned.
- Screenshot, keyboard, responsive-overflow, and axe checks are runnable locally; a live Supabase service is still needed to exercise real auth sessions, cookie refresh, and database policies end to end.
- Productivity claims require comparable task measurements. A generated starter build or test pass alone is not evidence of development-time or token savings.
