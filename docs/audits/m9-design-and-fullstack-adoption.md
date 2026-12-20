# M9 Design and Full-Stack Adoption Audit

## Scope and provenance

M9 is authorized by the exact authenticated approval on GitHub issue [#45](https://github.com/amherryyy/Flower/issues/45), comment 7865642051, for plan `workflow-8cb1b487c4af` (digest `sha256:8cb1b487c4af29c97cd0961d95f290ed56ed13cf6270dfed6f600a10c5265545`). The implementation starts from verified M8 `origin/main` commit `8378045a6249db45a9c51a96260367055240c23f` on `codex/m9-design-intelligence`. No M9 code publication or merge is in scope.

The upstream review and links are in issue #45. M9 keeps attribution and source files upstream, adds no external design packs, uses only the existing license policy, and installs browser/a11y tools as development dependencies.

| Upstream | Reviewed source | License / M9 decision |
| --- | --- | --- |
| [i-cant-design](https://github.com/zatrodev/i-cant-design) | `8d2059bfa1945f10a655fec885092921d37eb61f` | MIT declared. Reference only: repository claims synthesis of copyrighted books; no source text reused pending rights review. |
| [Impeccable](https://github.com/pbakaus/impeccable) | `46fe6de8d5e75961bf8c950f2b6126ca9044c7a6`; npm `4.13.16` | Apache-2.0. CLI, detectors, hooks and optional catalog/telemetry are unnecessary runtime weight; independently author only relevant process ideas. |
| [Taste](https://github.com/Leonxlnx/taste-skill) | `bada7b70eb0c0f0d59ebfeac5c3022d54646b0eb` | MIT. Re-author selected principles; do not bundle competing broad instructions. |
| [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | `c5ba382c024c4ed3a2d1afe72a7a3496067263f8`; CLI `2.5.0` | MIT. Python CLI and bundled data are too heavy for targeted skill retrieval; reference only. |
| [Anthropic frontend-design](https://github.com/anthropics/skills/tree/main/skills/frontend-design) | `c82f95bc9d46711013adb11f692bcd915f559ce0` | Selected skill Apache-2.0; repository contains folders under differing terms. Re-author and attribute, do not assume repository-wide licensing. |
| [Google design.md](https://github.com/google-labs-code/design.md) | `326ec860e51fce0241ce4d750df0fe880a374759`; release `0.4.0` | Apache-2.0. Adopt optional project-owned `DESIGN.md` convention; omit Bun/Turbo CLI. |
| [Vercel Web Interface Guidelines](https://github.com/vercel-labs/web-interface-guidelines) | `434b7f91364665f2f733b310ec54809bf8f37937` | MIT. Cited interaction reference; not another competing rulebook. |
| [Playwright](https://github.com/microsoft/playwright) | `e9e9edc4517c0c26113861c59b1a0708f7998671`; npm `1.66.1` | Apache-2.0, Node >=20. Stable version pinned as template dev tooling only; do not bundle Flower runtime. |
| [axe-core](https://github.com/dequelabs/axe-core) | `a2d21d2becd4d3c6fe391b5b54f48b71119e744d`; npm `4.14.1` | MPL-2.0, already allowed by policy. `@axe-core/playwright` is also MPL-2.0; keep development-only and preserve notices. |

Supabase `@supabase/ssr@0.12.7` was reviewed as MIT with one runtime dependency (`cookie`); Supabase still calls the API beta/unstable. It is paired with `@supabase/supabase-js@2.120.1`, `next@16.0.10`, React 19.2.3, Playwright 1.66.1, and axe-core 4.14.1. Current [Supabase SSR guidance](https://supabase.com/docs/guides/auth/server-side/creating-a-client?framework=nextjs) uses Next.js 16 `proxy.ts` for refresh and `auth.getClaims()` to verify server identity. The template follows that model; live auth/session refresh still requires a configured Supabase project.

## Implemented capabilities

- One bundled `flower-web-design` Codex skill with selectively loaded references for design intelligence, frontend design, design review, and visual verification. It starts from the project brief and its own visual identity; it does not activate every reference or impose a universal style.
- A Next.js App Router/Supabase SSR starter vertical slice: email/password login, callback route, server-side authenticated dashboard, create/toggle/delete actions, owner-scoped SQL row-level security, and a considered responsive landing/login/dashboard experience.
- Pinned direct dependencies and lockfile, Playwright configuration, screenshot capture at phone and desktop widths, keyboard checks, and axe WCAG 2.1 A/AA checks.
- CLI approval marker supports the current M9 plan while preserving M8 approval text for existing workflow compatibility. CLI entry-point guarding prevents tests/importers from accidentally invoking the executable.

## Verification evidence

Final verification evidence. Keep commands, counts, accessibility findings, measured durations, and unavailable external prerequisites explicit. Do not convert unexecuted live-service checks into passing claims.

| Check | Result | Evidence / limitation |
| --- | --- | --- |
| Repository build | Passed | Final `npm run build` succeeds for kernel and CLI. |
| Full repository tests | Passed | `npm test` with authorized elevated child-process execution: 49/49 test files and 309/309 tests passed. The first run after M9 corrections exposed a stale template digest and outdated workflow-help expectation; both were fixed before the passing run. |
| Focused workflow recovery tests | Passed | `npm exec vitest -- run tests/workflow-journal.test.ts --pool=threads --maxWorkers=1`: 7/7, including approval-only recovery, refusal before an approval pause, digest-bound plans, and journal integrity. |
| CLI approval marker tests | Passed directly | The M9 marker and legacy M8 compatibility assertion passes in source-level tests. Subprocess-driven CLI coverage cannot run here (`spawnSync` yields `status: null`). |
| Flower validation and generated skill sync | Passed | Root validates with no diagnostics; `skills sync` reports unchanged and installs all 10 skills. Generated Next/Supabase project v5 validates with no diagnostics; template contract tests pass 2/2. |
| Generated adapter sync | Passed | Final `flower adapters sync` refreshes the workflow projection, AGENTS.md, and adapter state; subsequent root validation passes. |
| Flower offline security policy | Passed | Root: 649 files, 5 package manifests, 81 lockfile packages, 2 workflow files, no policy diagnostics. Demo: 29 files, 1 manifest, 72 lockfile packages, 6 security headers and RLS upload policy checks pass. Vulnerability database is not configured in this CLI check. |
| Flower engineering verification | Passed | Final `engineering-6b719f0e8cdb`: 67.9 s total; tests 54.2 s, typecheck 6.7 s, build 5.0 s, security 2.0 s; optional root lint skipped because no lint script is defined. |
| Cross-platform template digests and packaged fixture | Passed on final code head | CI run [50558700551](https://github.com/amherryyy/Flower/actions/runs/50558700551) passed on Windows, macOS, and Ubuntu, plus PostgreSQL certification. Generated verification [50558700544](https://github.com/amherryyy/Flower/actions/runs/50558700544) passed. The run verifies normalized template digests and the realpath-based CLI entrypoint fix on macOS. |
| Demo install and npm audit | Passed | A fresh generated app installed offline with `npm ci --ignore-scripts --no-audit --no-fund --offline` in 27 seconds; `npm audit --audit-level=high --offline` reported 0 vulnerabilities. This one setup measurement has no matched non-Flower baseline. |
| Generated starter production build | Passed | `npm run build` compiled, typechecked, collected page data, generated static pages, and finalized routes. It required elevated child-process execution. |
| Generated starter unit test, typecheck, lint | Passed | `npm test`: 2/2; `npm run typecheck` and the configured `lint` alias (`tsc --noEmit`) pass. The contract test verifies creates bind the authenticated user ID required by the migration and RLS policy. |
| Generated app dependency audit | Passed | `npm audit --audit-level=high --offline`: 0 vulnerabilities. |
| Local route smoke | Passed | Next served `/` and `/login` with 200; `/dashboard` redirected to `/login?error=configuration` without credentials, and configuration guidance rendered. The checked routes included CSP, X-Frame-Options, and nosniff headers. A nonexistent route returned 404. |
| Playwright screenshots, keyboard, axe scan | Passed | `npm run test:e2e -- --workers=1`: 6/6 on mobile Pixel Chromium and desktop Chromium. Landing and login axe scans reported 0 violations; keyboard focus, no horizontal overflow, and the fail-closed dashboard configuration guard passed. Automated screenshots were captured by the suite. |
| Visual quality and responsive review | Passed after corrections | Manual desktop and Pixel 9 Pro 427px review caught headline overflow. Playwright then found low-contrast labels and a rotated decorative mobile backdrop that extended the page by 9px. The labels now meet the automated axe checks and the decoration is contained at phone widths; the final desktop/mobile suite passes. |
| Flower package smoke | Passed | `npm run package:smoke` built and packed the CLI, installed all ten bundled skills including `flower-web-design`, applied a module, transactionally updated a disposable fixture, and initialized, verified, and ran the Python, Rust, and C# templates. The harness now asserts the actual design guidance shipped in the skill. |
| `git diff --check` | Passed | Working-tree diff has no whitespace errors. Git emitted only line-ending normalization warnings for the two already edited template files. |
| M9 workflow replay and integration review | Workflow completed; PR ready to merge | Revised plan `workflow-75729c9de64b` is approved by owner comment `7876733868`. Its tests, typecheck, build, and security checks passed; root lint and architecture were skipped because no root scripts are defined. After publishing the final checkpoint, the workflow revalidated the owner approval and branch head and completed all seven steps. PR #46 targets the exact M8 main baseline, contains only the 46 approved paths, has clean merge state, no requested review, and no pending review decision. Security review covered the workflow recovery, cookie/session proxy, server actions, authenticated owner binding, and RLS migration. Seven focused journal tests and two M9 resume/target tests pass. |
| Historical integration PRs | Already reconciled | GitHub confirms M6 PR #38 and M7 PR #41 were closed as superseded by M8 PR #43. M8 PR #43 and documentation follow-up #44 are merged. No legacy M6/M7/M8 PR closure remains for M9. |
| Live Supabase auth/session refresh and RLS CRUD | Not run | Requires a configured Supabase project, credentials, and applied migration. |

## Outcome measurement and limits

No matched with/without-Flower task experiment has established engineering-time, AI-token, rework, or quality improvement. Two offline installs took 27 and 35 seconds; these are environment-specific measurements without a baseline. AI usage metrics are unavailable. Desktop/mobile Playwright screenshots, keyboard focus, responsive overflow, and axe checks now pass, but they do not replace assistive-technology review. Supabase SSR auth, session refresh, and CRUD need a configured live project. The package smoke harness, Flower workflow, and final Windows/macOS/Ubuntu hosted CI now pass. PR #46 is ready for merge; no deployment is claimed.
