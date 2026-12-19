# M9 Closeout Scope

Status: authenticated approval verified; local implementation and verification complete. Branch publication and one pull request to `main` are authorized by the exact approval below. Merge remains gated on successful hosted checks and required review; deployment and package publication are excluded.

## Baseline and reason for one closeout authorization

- Verified implementation baseline: M8 `main` commit `8378045a6249db45a9c51a96260367055240c23f`.
- Current worktree branch: `codex/m9-design-intelligence`.
- Existing M9 approval: issue [#45](https://github.com/amherryyy/Flower/issues/45), authenticated owner comment `7865642051`, plan `workflow-8cb1b487c4af`, digest `sha256:8cb1b487c4af29c97cd0961d95f290ed56ed13cf6270dfed6f600a10c5265545`.
- Consolidated closeout Flower plan: task `m9-closeout`, plan `workflow-3c81f36373c6`, digest `sha256:3c81f36373c623a14ac9bf2aabdd8f2170378de5ad2e8c44aa723886a2c3b0d1`. Its saved critical workflow includes preflight, planning, approval, delegated implementation, checks, external publication verification, and journal recording. The plan binds the exact path allowlist below and declares `network.publish` for the single `codex/m9-design-intelligence` branch and one PR to `main` after green hosted CI.
- Authenticated owner comment `7876733868` approves revised plan `workflow-75729c9de64b`, digest `sha256:75729c9de64b27136cca7373bf5d0e3b25190bea92ef58a484b1023e25f6e90a`. It adds only `scripts/package-smoke.mjs` to correct the stale expected skill set. The packed CLI smoke now passes with all ten Codex skills, including `flower-web-design`.
- Issue #45 authorizes M9 implementation and local verification but explicitly excludes code branch publication and merge to `main`. Its saved write allowlist also omits generated adapter files and Next.js 16 proxy files that are part of the implemented vertical slice. This one closeout scope resolves those gaps, completes verification, and authorizes eventual integration only after review and successful hosted checks.

## Scope

1. Finish and correct the existing M9 implementation only: the Flower design skill, workflow resume recovery, Next.js/Supabase starter, generated resources/adapters, tests, and M9 documentation listed below.
2. Complete local verification and run hosted CI on the consolidated branch. Cover Flower tests, build, package smoke, project validation, adapter/skill sync, security/license policy, generated-app tests/typecheck/build, and Playwright screenshot, keyboard, responsive, and axe checks. Resolve ordinary regressions in these paths without weakening ownership, digest checks, authentication, RLS, headers, or security policy.
3. Validate the generated starter as far as credentials permit. Exercise routes and unauthenticated behavior without credentials. Run authenticated CRUD, session-refresh, and RLS checks only when an approved test Supabase project is configured; do not invent credentials or claim live-service coverage when absent.
4. Finish the visual review at desktop and narrow phone widths, capture reproducible screenshots in CI, and report automated accessibility findings alongside the manual review. Correct practical layout/accessibility defects found within the listed paths.
5. Measure setup/check durations and comparable work outcomes when a real matched baseline is available. Record raw, reproducible measurements, interventions, rework, and limits. Make no time/token/quality savings claim without evidence.
6. Update the M9 audit with exact final results, benchmark evidence, security/license status, unresolved environment limitations, and CI links.
7. After local checks pass, create the local checkpoint, publish only `codex/m9-design-intelligence`, and open or update one pull request against `main`. Obtain and review hosted cross-platform CI. Integrate to `main` only after hosted checks pass and required repository review is complete. Do not deploy or publish a package.
8. The GitHub review confirms M6 PR #38 and M7 PR #41 are already closed as superseded by M8 PR #43; M8 PR #43 and its documentation follow-up #44 are merged. Recheck before final integration and leave unrelated PRs untouched; no M6/M7/M8 pull request needs another close action.

## Exact repository paths covered

The authenticated approval applies to this path list only. `**` is limited to the named directories below.

```text
.agents/skills/flower-web-design/SKILL.md
.agents/skills/flower-web-design/references/design-intelligence.md
.agents/skills/flower-web-design/references/design-review.md
.agents/skills/flower-web-design/references/frontend-design.md
.agents/skills/flower-web-design/references/visual-verification.md
.flower/generated/agent-adapters.json
.flower/generated/agent-skills.json
.github/workflows/flower-generated.yml
scripts/package-smoke.mjs
AGENTS.md
FLOWER_AGENTIC_SPEC.md
agentic/AGENT_GUIDELINES.md
agentic/skills/web-design/SKILL.md
agentic/skills/web-design/skill.json
agentic/skills/web-design/references/design-intelligence.md
agentic/skills/web-design/references/design-review.md
agentic/skills/web-design/references/frontend-design.md
agentic/skills/web-design/references/visual-verification.md
docs/audits/m9-design-and-fullstack-adoption.md
docs/audits/m9-closeout-scope.md
docs/decisions/0054-m9-design-intelligence-and-web-app-baseline.md
packages/cli/scripts/copy-resources.mjs
packages/cli/src/index.ts
packages/kernel/src/types.ts
packages/kernel/src/workflow.ts
templates/next-supabase/README.md
templates/next-supabase/app/auth/callback/route.ts
templates/next-supabase/app/dashboard/actions.ts
templates/next-supabase/app/dashboard/page.tsx
templates/next-supabase/app/layout.tsx
templates/next-supabase/app/login/page.tsx
templates/next-supabase/app/page.tsx
templates/next-supabase/app/styles.css
templates/next-supabase/database/migrations/202612190001_create_dashboard_items.sql
templates/next-supabase/flower.template.json
templates/next-supabase/package-lock.json
templates/next-supabase/package.json
templates/next-supabase/playwright.config.ts
templates/next-supabase/proxy.ts
templates/next-supabase/src/lib/supabase/client.ts
templates/next-supabase/src/lib/supabase/proxy.ts
templates/next-supabase/src/lib/supabase/server.ts
templates/next-supabase/tests/e2e/visual-review.spec.ts
templates/next-supabase/tests/template.test.mjs
tests/cli.test.ts
tests/workflow-journal.test.ts
```

Preserve all unrelated changes and untracked files. In particular, exclude `agentic/skills/jev-decision-integration/**`, `tests/fixtures/valid-project/.flower/journal/**`, and all disposable verification output. Do not alter the allowed-license list or make package distribution public.

## Completion and approval gate

- Keep the existing M9 trusted approval and digest protections. Workflow recovery may resume only a persisted journal paused at `approval.require`; it must revalidate the exact plan and owner evidence, never reconstruct private inputs, and never skip approval.
- If local verification remains blocked by sandbox process-launch restrictions, report the exact failed command and reason. Do not weaken Playwright, Next.js, Flower, or repository security to manufacture a local pass; use the authorized hosted CI environment to complete checks.
- Before merge, inspect the complete PR diff against M8, confirm only paths above are included, review the security-sensitive auth/RLS/proxy changes, and verify required hosted checks are green.
- Approval text in chat is not workflow evidence. The repository owner must post the exact line below as an authenticated comment on issue #45 (or on a dedicated issue containing this exact scope):

```text
APPROVE M9-CLOSEOUT <plan-id> sha256:<digest>
```

Post this exact line for the saved Flower plan above:

```text
APPROVE M9 workflow-75729c9de64b sha256:75729c9de64b27136cca7373bf5d0e3b25190bea92ef58a484b1023e25f6e90a
```

Verified in authenticated owner comment `7876733868` on issue #45.

The persisted revised plan has been resumed with trusted GitHub evidence. Local checks passed; its external publication verification is pending the approved branch being pushed at the final checkpoint commit.
