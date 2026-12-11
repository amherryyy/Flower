# Phase F8 Exit Review

**Review date:** 2026-12-11
**Outcome:** F8 closed for private local development with the Windows-only limitation explicitly accepted by the owner on [issue #36](https://github.com/amherryyy/Flower/issues/36). This is not cross-platform certification or a completed vulnerability audit.

## Scope

F8 is evaluated under [ADR 0051](../decisions/0051-private-local-development-distribution.md): private local workspaces and exact packed artifacts. Public registry publication, trusted publishing, and provenance for public releases are superseded for the active roadmap. The active strategic direction is [ADR 0052](../decisions/0052-revised-project-direction.md).

## Criteria and evidence

| Criterion | Result | Evidence |
| --- | --- | --- |
| Private kernel and CLI packages build and pack from the current source tree | Pass locally | `npm run package:smoke` builds both workspaces and packs the exact local package artifacts. |
| Clean installation and bundled runtime resources | Pass on Windows | The smoke installs those archives into an isolated temporary directory and initializes and validates a project. |
| Module application | Pass on Windows | The packed CLI applies `auth`; the smoke checks its module manifest and generated `src/flower/auth.ts`. |
| Transactional update application | Pass on Windows | The smoke applies `releases/0.2.0` to the existing disposable 0.1-to-0.2 fixture and checks migrated project, lock, and auth state, merged runtime bytes, and project-owned content preservation. |
| Type checking | Pass | `npm run typecheck`. |
| Full regression suite, serial | Pass | `npm test -- --maxWorkers=1`: 41 files, 243 tests passed. |
| Full regression suite, two workers | Pass | `npm test -- --maxWorkers=2`: 41 files, 243 tests passed. |
| Default parallel test behavior | Pass after concurrency fix | Unrestricted Vitest workers exceeded the configured 15-second timeout in transactional filesystem tests on Windows. Four tests timed out across adoption, migration, module disposition, and official module suites; cleanup also observed `ENOTEMPTY`. A two-worker run passed without changing assertions. Setting `maxWorkers: 2` preserves parallel execution; final `npm test` passed 41 files and 243 tests. |
| Project preflight, status, and generated adapters | Pass | `flower validate .`, `flower status .`, and adapter sync dry run report valid/unchanged. Adapter synchronization updated only generated outputs after the normative documentation changed. |
| Toolchain diagnostics | Pass with process permission | `flower doctor .` reports Node.js 24.20.0 and npm 11.19.0 healthy when run with the Windows process restriction lifted. The unsandboxed process-start failure is environmental (`spawn EPERM`), not a Flower toolchain diagnosis. |
| Offline security check | Pass, limited coverage | 389 files, 77 lockfile packages, and configured workflow/logging checks were scanned. The result explicitly reports `vulnerabilityDatabase: "not-configured"`. |
| Live dependency advisory check | Limited pass | `npm audit --audit-level=high`: found zero vulnerabilities in this thresholded npm registry check. This does not constitute a completed vulnerability audit; further verification remains outstanding. |
| Cross-platform package smoke on this revision | Windows-only evidence accepted | The owner accepted Windows-only evidence in the direct, authenticated comment on [issue #36](https://github.com/amherryyy/Flower/issues/36). macOS/Linux were not run for this revision. The older [CI run 37160824316](https://github.com/amherryyy/Flower/actions/runs/37160824316) passed on Ubuntu, macOS, and Windows for base revision `cb6045ca95109d2f2234f700d212389b7272d129`, but it predates these M0/F8 edits and the extended module/update smoke. It is not current cross-platform certification. |

## Test concurrency finding

The original `15_000` millisecond timeout was exceeded under unrestricted default parallelism by tests that perform many transactional filesystem operations. The same assertions passed with one worker and two workers. Vitest now uses two workers by default, retaining parallel execution and all assertions; the final normal `npm test` command passed. No test timeout was raised and no assertion was weakened.

## Follow-up limitations

- macOS/Linux verification remains outstanding. The owner accepted the Windows-only evidence for this private local F8 closeout; no full cross-platform certification is claimed.
- `npm audit --audit-level=high` found no high-threshold advisories during this run, but broader vulnerability verification remains outstanding. The offline Flower checker still has no vulnerability database. No completed vulnerability audit is claimed.
- The authenticated owner acceptance and approval comments are recorded on issue #36. A scoped local M0/F8 checkpoint was created after the changed paths were reviewed; its resulting SHA is reported with the closeout.
