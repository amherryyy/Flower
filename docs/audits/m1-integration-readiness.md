# M1 Integration Readiness — 2026-12-11

## Status

**M1 remains open pending cross-platform CI.** Python's packed-CLI baseline passed in the earlier Windows verification. Rust and C# templates and diagnostics are implemented. This workstation's Windows security policy prevents some child processes and generated executables from running; the policy was not changed or bypassed. Linux and macOS evidence is still required.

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

The Python checkpoint remains `39017f98123e14003ad05f18b8cb57e1350a0d01`. The scoped M1 changes are on local branch `codex/m1-verification`; no M1 commit or push has been made yet. The unrelated JEV skill remains present and excluded. The workstation's Windows Application Control policy was preserved.

M1 remains open pending a new full CI matrix run on the repaired branch. Review the TypeScript suite, packed Python/Rust/C# initialization, dependency, test, build, and runtime checks on Windows, Ubuntu, and macOS, plus the live npm audit and PostgreSQL job. The earlier failed run does not certify any packed runtime checks. Do not disable or bypass workstation Application Control.

## Governance stabilization and latest local verification — 2026-12-12

- Flower previously persisted workflow journals without persisting the exact plan or workflow definition. The approved M1 workflow could not be resumed after a later process because its journal retained only the plan digest and step history. Reconstructing the candidate did not reproduce the approved digest. The owner approved a new, narrower plan after the missing state and unclassified paths were identified.
- The existing local workflow store now persists a digest-protected plan and workflow sidecar before execution, using its existing safe directory, lock, temporary-file, flush, and atomic-rename behavior. It stores only the input digest. Recovery verifies the artifact; callers re-supply inputs. Execution readiness now checks durable storage, action handlers, declared effects, and exact write ownership before an approval pause. Workflow selection binds known paths, owner classes, and effects. Routine agent invocation and process execution no longer raise risk by themselves.
- The original plan included `FLOWER_SPEC.md` and `workflows/feature.json`, which are not classified by the current ownership manifest. They were excluded from the recovered 18-path plan. `FLOWER_AGENTIC_SPEC.md`, the existing ADRs, readiness report, implementation, and tests remain in scope. JEV remains excluded.
- New plan `workflow-5a192b41d7b9`, digest `sha256:5a192b41d7b99bcee58eeb4b9c6dc48bd0281073825aec719621226196111193`, was approved by owner comment 7638826827 on issue #36 and is persisted at `.flower/journal/workflows/workflow-5a192b41d7b9.plan.json`.
- `npm.cmd test -- --pool=threads --maxWorkers=1` — passed, 244 tests across 41 files. After the final CLI readiness changes, the affected CLI and workflow suites passed 59 tests across 4 files.
- `npm.cmd run typecheck` — passed. `npm.cmd run flower:security` — passed, scanning 441 text files, 5 package manifests, 79 locked packages, and 2 CI workflows; its live vulnerability database is not configured. `npm.cmd audit --audit-level=high` — passed with zero findings.
- `npm.cmd run package:smoke` reached the Rust and .NET projects. Python packed initialization and smoke completed without a reported failure. Rust formatting, dependency setup, check, and Clippy passed, but Rust tests and runtime were blocked by Windows Application Control (OS error 4551). .NET produced no successfully executed tests and its apphost was blocked by the same policy. The policy was not changed.
- Cross-platform CI remains outstanding until the approved branch checkpoint is pushed. The prior three-platform run failed at the skill byte-count/digest check; that repair is present locally. Do not claim M1 closure until the new Windows, Ubuntu, and macOS matrix, including packed language runtime checks and PostgreSQL certification, has actual passing results.
