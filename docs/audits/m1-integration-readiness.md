# M1 Integration Readiness — 2026-12-11

## Status

**M1 is closed on the verified starter-project scope.** GitHub Actions run `48939351595` passed on Windows, Ubuntu, and macOS, including the full 249-test TypeScript suite and packed Python, Rust, and C# smoke. PostgreSQL certification also passed. This workstation's Windows Application Control policy remains unchanged; the hosted Windows result provides the runtime evidence unavailable locally.

## Follow-up verification — 2026-12-12

- The owner-approved adoption and project-discovery checkpoint is `74bf81f82f307dee0523cd5f179d559633c239c4`, pushed only to `codex/m1-verification`. Hosted CI run `48964690861` passed PostgreSQL certification and the Windows, Ubuntu, and macOS jobs. Each platform passed build, security policy, typecheck, tests, fixture validation, and packed CLI smoke. The Ubuntu dependency audit passed; Windows and macOS skip that Linux-only step.
- After adding the retrieval evaluator and project-knowledge improvements locally, `npm.cmd test` passed 261 tests across 43 files, `npm.cmd run typecheck` passed, and packed smoke installed all six skills, executed the installed evaluator against labeled baseline/candidate JSONL, and initialized, verified, tested, built, and ran the Python, Rust, and C# templates. `npm.cmd run audit:dependencies` reported zero vulnerabilities, Flower validation passed, and the security scan returned `secure: true` with `vulnerabilityDatabase: not-configured`. These local results cover the subsequent uncommitted capability changes; hosted CI run `48964690861` does not include them.
- The workstation now executes generated Rust and .NET tests and applications after the owner resolved Windows Smart App Control. Ordinary sandboxed worker spawning remains restricted (`spawn EPERM`); the successful runs used the supported elevated execution permission without changing Windows security policy.

## Approved capability checkpoint follow-up — 2026-12-14

- Hosted run `49258725289` on checkpoint `552ce47ae84c6080e4ba0545b3e7504873bb7574` passed PostgreSQL certification, Windows, and Ubuntu. macOS passed all 266 tests and fixture validation, then failed at the packed retrieval evaluator invocation because it produced empty stdout before JSON parsing in `scripts/package-smoke.mjs`. This is a packed-smoke harness regression, not a unit-test failure. A portable explicit `main()` invocation is included in the approved follow-up checkpoint; it still requires hosted rerun before cross-platform verification is complete.
- On the workstation, the approved follow-up passed 270 tests across 45 files. `npm.cmd run package:smoke` passed after supplying the installed Cargo and .NET directories to the child-process PATH; it applied a module and transactionally updated a disposable fixture, then initialized, verified, tested, built, and ran the Python, Rust, and C# templates.
- The in-memory 24-query benchmark covers 350 tracked files and 1,027 chunks. Target-source hit@5 increased from 7/19 (0.368) to 8/19 (0.421), and MRR@5 from 0.234 to 0.252 after source-path diversity. The five unsupported questions still all returned candidates; safe abstention is not solved. Gold labels identify one intended source per answerable query and are not exhaustive, so precision is not reported.
- `npm.cmd run audit:dependencies` found zero vulnerabilities. `flower:security -- --json` returned `secure: true` across 559 files and 80 lockfile packages; the live vulnerability database remains `not-configured` in Flower's offline policy report.
- `flower code-intelligence check` reports TypeScript 6.0.3 `tsserver` available on this workstation. Pyright, rust-analyzer, and Roslyn Language Server were not found; their absence does not prevent native build/test verification.

## Implemented

- Added a verified `rust-cli` template with Cargo metadata, a meaningful unit test, stable Rust minimum, formatting, Clippy, compilation, and runtime commands.
- Added a verified `dotnet-console` template targeting .NET 10, with NuGet configuration and lock file, an xUnit test, formatting, analyzer/build checks, and runtime commands.
- Extended `flower doctor` to detect Cargo and dotnet and check the Rust compiler minimum and .NET SDK target compatibility.
- Extended packed-CLI smoke coverage to initialize both templates, handle native dependencies, run diagnostics and checks, build, execute the apps, and validate the generated projects. It continues through both templates and requires evidence that a .NET test actually ran.
- Updated the existing three-OS CI matrix to install stable Rust and .NET 10 before verification, and to run for pushes to `codex/m1-verification`.

## Installed toolchains

| Tool | Installed version |
| --- | --- |
| rustup | 1.29.3 |
| rustc | 1.100.1 |
| Cargo | 1.100.1 |
| rustfmt | 1.11.0-stable |
| Clippy | 0.1.100 |
| .NET SDK | 10.0.405 |
| Visual Studio Build Tools | 17.14.37930.15 |
| MSVC compiler/linker | 19.44.35230.0 / 14.44.35230.0 |

## Verification

| Area | Result |
| --- | --- |
| npm remediation | `npm audit fix --package-lock-only` without `--force`, followed by `npm ci` — completed; live `npm audit --audit-level=high` reports zero vulnerabilities. Root `package.json` was unchanged. |
| TypeScript type-check | `npm.cmd run typecheck` — passed after the lockfile update. |
| TypeScript tests | `npm.cmd test` default parallel execution could not start Vitest fork workers (`spawn EPERM`). Single-worker thread mode ran 200 tests successfully; 43 CLI tests failed because their subprocesses were denied by Windows policy. This is not a passing full suite. |
| Packed CLI smoke | `npm.cmd run package:smoke` could not spawn its child Node/npm process (`spawnSync ... EPERM`), so the packed-CLI sequence did not run on this workstation. The existing Python packed smoke passed before this lockfile update. |
| Rust dependency/format/check/lint/build | On the initialized disposable project, `cargo fetch --locked`, `cargo fmt --all -- --check`, `cargo check --locked`, `cargo clippy --locked --all-targets -- -D warnings`, and `cargo build --locked` — passed. The template has no third-party Rust dependencies. |
| Rust tests/runtime | `cargo test --locked` compiled but Windows Application Control blocked the generated test executable (OS error 4551). `cargo run --quiet --locked` was blocked the same way. No test or runtime pass is claimed. |
| .NET restore/analyzers/build | .NET SDK 10.0.405 restore passed with the configured NuGet source and locked mode. Release solution build with warnings as errors passed with zero warnings. `dotnet format` could not connect to its MSBuild build-host named pipe (access denied). |
| .NET tests/runtime | Test adapter failed to load; no tests were available (the command exit code alone is not treated as success). Generated apphost execution was blocked by Windows Application Control. No test or runtime pass is claimed. |
| NuGet audit | `dotnet list tests/FlowerApp.Tests.csproj package --vulnerable --include-transitive --no-restore` — no vulnerable packages reported from nuget.org. |
| Cross-platform CI | Run `48775560919` on commit `b63e16ea1fe19164a536fb18a911622623bd5fb7`: PostgreSQL certification passed; Windows, Ubuntu, and macOS each reached the test step and reported 242 passed / 1 failed. The failure was a `understand-project/SKILL.md` manifest digest/byte-count mismatch between CRLF working-tree bytes and LF Git checkout bytes. Owner approved the scoped repair on issue #36 (comment 7619873845). The file now matches the canonical LF Git blob at 4,435 bytes and SHA-256 `8874d0bb46e03474d55b5cba6d0c450f0ba21231b2dc72e96514ef669ac1d91a`; integrity verification remains enabled. |

## Security audit

Before the lockfile update, a live registry audit found five vulnerable package entries (three moderate, two high): `vitest`/`@vitest/mocker`, `vite`, `source-map-js`, and production-transitive `fast-uri`. The lockfile-only compatible update cleared the findings; a subsequent live audit returned zero. The NuGet check found no vulnerable packages; Cargo has no external dependencies in the starter. This is targeted dependency verification, not a comprehensive repository vulnerability audit.

## Git state and next action

The Python checkpoint remains `39017f98123e14003ad05f18b8cb57e1350a0d01`. At the time of this earlier audit, M1 had not yet been checkpointed. The later M1 checkpoint and hosted evidence are recorded below. The unrelated JEV skill remains present and excluded. The workstation's Windows Application Control policy was preserved.

The earlier failure history and local execution limitations remain recorded below; hosted run `48939351595` is the final M1 evidence and supersedes the prior pending status.

## M1–M5 vertical slice — 2026-12-12

- The authenticated approval for replacement plan `workflow-392c72cfb59b` was revalidated on issue #36, comment `7645845334`, by `amherryyy` (GitHub account ID `152149285`). Its digest is `sha256:392c72cfb59b59d3ee8e2358ad7ebfba038048f904c9b65e156ca6736dc367ec`, step `approve`. The 56-path plan completed and its journal records all seven steps.
- Added minimal verified Codex skill synchronization. Four packaged skills are generated from the existing first-party skill sources, installed under ownership-protected `.agents/skills/`, and tracked by `.flower/generated/agent-skills.json`. Edited or untracked files are preserved; installation verifies package and file digests and uses atomic updates with rollback.
- Packed CLI integration was exercised on a disposable Python template project: initialization passed; first `skills sync` installed all four skills and recorded state; the second returned `unchanged`; Flower validation passed. The focused skill materialization and adoption inspection set passed 9 tests. `npm.cmd run typecheck`, `npm.cmd run build`, and live `npm.cmd audit --audit-level=high` passed; the audit reported zero vulnerabilities.
- Adoption inspection now recognizes Godot/GDScript evidence without invoking an engine. This prepares Flower's read-only adoption path for Godot projects; it does not modify them. Prior read-only reconnaissance found PPTy's Node.js structure and Mito's Godot/GDScript structure. No changes were made to either external project; PPTy is not checked out locally, and Mito has unrelated uncommitted work.
- Added `build` to the existing GitHub Actions check map as `npm run build` and a regression assertion. Regenerated root and fixture adapters; `flower validate .` and fixture validation now pass. Focused adapter, skill materialization, and Godot adoption tests pass: 16 tests across 3 files.
- `npm.cmd run build` and `npm.cmd run typecheck` pass; `npm.cmd audit --audit-level=high` reports zero vulnerabilities. The full local serialized suite reported 206/249 passed, with 43 CLI process failures caused by Windows `spawn EPERM`. Packed package smoke was blocked before nested npm startup by the same workstation restriction. Windows Application Control remains unchanged.
- The Flower security check passed its offline baseline scan (491 text files, 5 manifests, 79 locked packages, 2 CI workflows); it does not provide a live vulnerability database.
- Canonical guidance already delegates routine edits and commands to native agent permissions and reserves Flower workflows for managed transactions and consequential effects. The remaining approval gate applies when an explicit workflow declares it; retire or simplify no further controls in this slice.
- Checkpoint `f0fc304c96d710eae392244daa679608d5ba9adf` was pushed only to `codex/m1-verification`. Run `48939351595` passed on all three operating systems. Packed smoke applied a module and transactional update, then initialized, verified, tested, built, and ran all three language templates; it requires a nonzero passing .NET test count and exact Rust/.NET runtime output. PostgreSQL certification passed. Ubuntu `npm audit --audit-level=high` found zero vulnerabilities; that audit step is skipped on Windows and macOS. No main push, merge, or package publication occurred.
- M1 is closed for the TypeScript/Python/Rust/C# starter scope. This is integration evidence, not comprehensive certification of every project configuration. The broader vulnerability audit remains incomplete.

## Consolidated M1–M3 assignment verification — 2026-12-12

- The authenticated owner approval for `workflow-a926f739a2c9` was revalidated against GitHub issue #36, comment 7640307413, account `amherryyy` (ID 152149285), digest `sha256:a926f739a2c9405665ffca0607fb77425fab8761196942908fa3a9405a5e18d1`, step `approve`. Its persisted inputs use Flower's `local-task` default.
- Delivered four small reusable Flower skill packages for feature implementation, bug fixing, testing/verification, and source-grounded project knowledge. Added native Codex `code-reviewer` and `test-debugger` agents that inherit the invoking agent's permissions, plus concise project-owned notes using `rg`/`git grep` and source citations. No custom retrieval service or vector index was added.
- Updated generated Codex guidance to keep routine repository work under native permissions while retaining Flower's explicit checks for declared consequential effects and transactional operations. JEV remains excluded.
- Focused regression: `npm.cmd test -- --pool=threads --maxWorkers=1 tests/agent-skill.test.ts tests/agent-adapter.test.ts` — passed, 12 tests. `npm.cmd run typecheck` — passed. Root `flower validate .` — passed. `node --check scripts/package-smoke.mjs` — passed. `npm.cmd audit --audit-level=high` — passed, zero vulnerabilities.
- Full serialized suite before fixture refresh: `npm.cmd test -- --pool=threads --maxWorkers=1` — 244 passed, 1 failed (245 total). The failure was `tests/cli.test.ts > validates a project directory`: the static valid-project fixture had stale generated Codex adapter files after the approved guidance change. Owner approved a two-file refresh in workflow `workflow-c86637e7000a` (issue #36, comment 7643810413); the generated outputs were refreshed without changing fixture source or assertions.
- Full serialized suite after fixture refresh: `npm.cmd test -- --pool=threads --maxWorkers=1` — **245 passed across 41 files**. The approved fixture workflow completed with all six steps recorded; its exact plan and approval remain in the local workflow journal.
- Packed CLI smoke: the test-count check parses actual TRX counters and requires nonzero total/executed/passed counts with zero failed/error tests. The official local toolchains are installed: Python 3.14.10, uv 0.13.9, stable Rust 1.100.1/Cargo 1.100.1, and .NET SDK 10.0.405. Rustup/Cargo and dotnet directories were absent from this shell's PATH, so the smoke was rerun with a temporary process-only PATH update. Python and Rust formatting, dependency setup, check, Clippy, and build passed. Rust tests and runtime were blocked by Windows Application Control (OS error 4551). .NET restore, formatting, and build passed, but the current xUnit adapter failed discovery with a missing `Microsoft.Bcl.AsyncInterfaces, Version=9.0.0.8`; the TRX correctly recorded zero tests. A disposable copy with adapter 3.1.5 reached test execution, where Windows Application Control blocked the generated test assembly (0x800711C7). The .NET app runtime was also blocked by that policy. No Rust or C# tests/runtime pass is claimed.
- `npm.cmd run typecheck` and focused tests are passing, but the single full-suite fixture failure and missing native toolchains prevent a clean local release gate. No new cross-platform CI run was triggered. M1 remains open; Windows, Ubuntu, macOS, packed Rust/.NET runtime, and PostgreSQL evidence remain outstanding.
- GitHub Actions run `48906654869` on commit `96ebc454fca5bb4c3433de96ef960de4b6589378` completed with PostgreSQL certification passing and Windows, Ubuntu, and macOS jobs failing in three CLI checks; packed smoke was skipped. Those failures came from root generated adapter outputs that were stale in that commit. After synchronization, local workflow selection, doctor, status, root validation, and fixture validation all pass. A new CI run is still needed to verify these fixes across platforms.
- Workflow `workflow-e0ba32a0bbd3` was not executed because its summary and file allowlist conflicted on the .NET lockfile. Corrected plan `workflow-aab3b85e8ba8` is approved by owner comment 7644227533. The .NET template now pins xUnit Visual Studio adapter 3.1.5 with its regenerated lockfile. The exact reviewed branch checkpoint is being verified before push; no main push, merge, or package publication is included. M1 remains open until Windows/Ubuntu/macOS CI and packed runtime evidence is reviewed; Windows local runtime restrictions remain in place.

## Governance stabilization and latest local verification — 2026-12-12

- Flower previously persisted workflow journals without persisting the exact plan or workflow definition. The approved M1 workflow could not be resumed after a later process because its journal retained only the plan digest and step history. Reconstructing the candidate did not reproduce the approved digest. The owner approved a new, narrower plan after the missing state and unclassified paths were identified.
- The existing local workflow store now persists a digest-protected plan and workflow sidecar before execution, using its existing safe directory, lock, temporary-file, flush, and atomic-rename behavior. It stores only the input digest. Recovery verifies the artifact; callers re-supply inputs. Execution readiness now checks durable storage, action handlers, declared effects, and exact write ownership before an approval pause. Workflow selection binds known paths, owner classes, and effects. Routine agent invocation and process execution no longer raise risk by themselves.
- The original plan included `FLOWER_SPEC.md` and `workflows/feature.json`, which are not classified by the current ownership manifest. They were excluded from the recovered 18-path plan. `FLOWER_AGENTIC_SPEC.md`, the existing ADRs, readiness report, implementation, and tests remain in scope. JEV remains excluded.
- New plan `workflow-5a192b41d7b9`, digest `sha256:5a192b41d7b99bcee58eeb4b9c6dc48bd0281073825aec719621226196111193`, was approved by owner comment 7638826827 on issue #36 and is persisted at `.flower/journal/workflows/workflow-5a192b41d7b9.plan.json`.
- `npm.cmd test -- --pool=threads --maxWorkers=1` — passed, 244 tests across 41 files. After the final CLI readiness changes, the affected CLI and workflow suites passed 59 tests across 4 files.
- `npm.cmd run typecheck` — passed. `npm.cmd run flower:security` — passed, scanning 441 text files, 5 package manifests, 79 locked packages, and 2 CI workflows; its live vulnerability database is not configured. `npm.cmd audit --audit-level=high` — passed with zero findings.
- `npm.cmd run package:smoke` reached the Rust and .NET projects. Python packed initialization and smoke completed without a reported failure. Rust formatting, dependency setup, check, and Clippy passed, but Rust tests and runtime were blocked by Windows Application Control (OS error 4551). .NET produced no successfully executed tests and its apphost was blocked by the same policy. The policy was not changed.
- Cross-platform CI remains outstanding until the approved branch checkpoint is pushed. The prior three-platform run failed at the skill byte-count/digest check; that repair is present locally. Do not claim M1 closure until the new Windows, Ubuntu, and macOS matrix, including packed language runtime checks and PostgreSQL certification, has actual passing results.
