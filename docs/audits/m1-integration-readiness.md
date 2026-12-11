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
| Cross-platform CI | Not yet run. The branch push will trigger the Ubuntu, Windows, and macOS matrix; results are required before M1 can close. |

## Security audit

Before the lockfile update, a live registry audit found five vulnerable package entries (three moderate, two high): `vitest`/`@vitest/mocker`, `vite`, `source-map-js`, and production-transitive `fast-uri`. The lockfile-only compatible update cleared the findings; a subsequent live audit returned zero. The NuGet check found no vulnerable packages; Cargo has no external dependencies in the starter. This is targeted dependency verification, not a comprehensive repository vulnerability audit.

## Git state and next action

The Python checkpoint remains `39017f98123e14003ad05f18b8cb57e1350a0d01`. The scoped M1 changes are on local branch `codex/m1-verification`; no M1 commit or push has been made yet. The unrelated JEV skill remains present and excluded. The workstation's Windows Application Control policy was preserved.

M1 remains open until the approved verification branch CI run completes the packed smoke on Windows, Ubuntu, and macOS with actual test and runtime evidence. Investigate any workflow failures and make only scoped fixes; retain the packed smoke's requirement that .NET tests actually execute. Do not disable or bypass workstation Application Control.
