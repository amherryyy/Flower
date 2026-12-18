# M8 Stable Toolkit Baseline

Status: consolidated baseline merged to `main`; package distribution remains private and unreleased.

## Integration state

- Integration branch: `codex/m8-stable-toolkit`, based on verified M7 head `803ce0a3628fdf58b68eb4401957f9487deaa4cf` and current F7 `main` head `89ef449224e6300f8c2f0a90d11e80db6338fad1`.
- M8 PR [#43](https://github.com/amherryyy/Flower/pull/43) merged into `main` as `b5c1751e5e1428764e446f091e0ab0f648a605b0` after all hosted checks passed.
- The M8 branch was based on integration checkpoint `acdfee3`, which combined the verified M7 chain with the then-current `main` and retained the F7 release package, migration fixtures, and certification tests. Generated adapter state was synchronized with the supported `flower adapters sync` command.
- Superseded PRs [#38](https://github.com/amherryyy/Flower/pull/38) (M6) and [#41](https://github.com/amherryyy/Flower/pull/41) (M7) were closed after M8 integration; their complete histories are included in the consolidated baseline.

The M8 approval-gated workflow journal completed after verifying the published M8 branch head and recording the final result.

## Workflow usability

Flower’s existing selector chooses quick for a small, low-risk scope, standard for broader routine work, and critical when sensitive files or consequential effects are present. Quick and standard omit `approval.require`; critical retains it. This preserves approval for consequential work while removing an unnecessary approval step from routine edits.

M8 corrects the engineering-automation skill’s unsupported `--task verify` example and documents the risk-matched workflow selector in the implementation skill. The two skill manifests, bundled package resources, and generated Codex skills were refreshed and digest-checked. The CLI now exposes `workflow run` and `workflow resume`, loads only digest-verified persisted plans, re-supplies private inputs, pauses on missing approval, revalidates GitHub issue approval comments against the repository owner and exact plan digest, and resumes from its durable journal without replaying completed steps. The local adapter executes configured project checks, skips unconfigured checks explicitly, requires an explicit delegation completion flag and verifies changed paths against the workflow write scope, and confirms an approved branch is published at the expected remote head. It does not invoke a native agent or push a branch itself; those actions remain with Codex/Git and are checked at the workflow boundary.

## Practical use in PPTy and Mito

These checks used existing user worktrees and did not edit their source files.

| Project | Flower-assisted task | Evidence and result |
| --- | --- | --- |
| PPTy | Retrieved the current cached-render fingerprint behavior for a source-change question and checked available language tools and project memory. | Fresh local index; cited current project documentation, including `docs/ppty/M4_HYBRID_EDITABLE_PPTX.md:1-48`. Tests passed 310/310 (29.1 seconds). Memory list was empty; TypeScript Language Service and Pyright were unavailable. No controlled before/after development-time measurement was available. |
| Mito | Retrieved the bell-recovery expectations for the failed-interaction investigation and checked available language tools and project memory. | Fresh local index; top result cited `seed_bell_test.gd:321-368`. The full native harness passed 30/36 suites, timed out five suites, and reported two assertions in the remaining suite. A direct rerun exited successfully, so the assertion failure was not reproduced. Memory list was empty. Mito is GDScript, which Flower does not support for navigation; TypeScript Language Service and Pyright were also unavailable. No Mito source change was made. |

Flower retrieval helped locate relevant source, but the timeout and non-reproducing assertion prevent a clean Mito verification claim. Persistent memory was empty in both projects and was not used to direct a change. Neither project had a controlled productivity baseline; no efficiency gain is claimed.

## Retrieval and language-tool decisions

The earlier M6 held-out evaluation improved MRR from 0.1162 to 0.2284 while hit@5 changed from 12/37 to 11/37; unsupported false hits stayed at 8/8. M7’s semantic experiment reached hit@5 1/5 versus lexical 0/5, but indexing took 141.7 seconds and median query latency was about 756 ms versus 13.9 ms. The semantic stack remains experimental and is not part of the shipped CLI. These results do not establish a human productivity gain.

Rust Analyzer launches and Cargo checks passed in M7, but a real Rust definition lookup returned no location. That limitation remains documented in `docs/audits/m7-capability-readiness.md`; M8 does not claim Rust navigation is complete.

## Verification on the M8 candidate

| Check | Result |
| --- | --- |
| Build and focused skill tests | Passed; build completed and skill contract tests passed 12/12. |
| Full test suite | Passed; 305 tests across 49 files (local final run). |
| Offline security check | Passed with zero diagnostics across 593 files and 81 lockfile packages. Vulnerability database was not configured. |
| Package smoke | Passed; packed CLI installed cleanly, applied a module, transactionally updated a disposable fixture, and initialized, verified, and ran Python, Rust, and C# templates. |
| Typecheck | Passed for kernel and CLI workspaces. |
| Digest-bound workflow run/resume | Completed after revalidating the exact GitHub approval and confirming the published branch head matched the local checkpoint. Tests, typecheck, build, and security passed; lint and architecture were explicitly skipped because no scripts are configured. |
| Hosted cross-platform verification | CI run `50296929360` passed on Ubuntu, macOS, and Windows, including PostgreSQL certification and packed CLI smoke. Generated verification run `50296929372` passed. |
| Git integration | PR #43 merged to `main` at `b5c1751e5e1428764e446f091e0ab0f648a605b0`; superseded PRs #38 and #41 closed. |

## Release boundary and remaining limits

Flower remains `private`, licensed Apache-2.0, and at `0.2.0-preview.0`. ADR 0051 retains private local development distribution; no public package or stable semver release was part of this M8 closeout. Rust navigation remains unverified for real symbol lookup; Mito's GDScript navigation is unsupported. Lint and architecture checks are skipped when the project does not configure those scripts.
