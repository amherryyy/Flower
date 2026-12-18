# M8 Stable Toolkit Baseline

Status: local integration candidate; not published or released.

## Integration state

- Local branch: `codex/m8-stable-toolkit`, based on verified M7 head `803ce0a3628fdf58b68eb4401957f9487deaa4cf`.
- Current `main`: `89ef449224e6300f8c2f0a90d11e80db6338fad1`, which adds the F7 repository-owned update certification.
- Local two-parent integration checkpoint: `acdfee3`, merging current `main` with the verified M7 chain. The M8 skill, workflow, regression-test, and audit changes are committed as a follow-up on this branch.
- GitHub comparison reports the M7 branch 23 commits ahead and 1 behind `main`, with merge base `b5a66af2a7748ec4f53bfffcedfdf9d75b2ac285`.
- The local integration preview reconciles five conflicts. The F7 release package, migration fixtures, and certification tests are present on the candidate. Adapter headers and `AGENTS.md` were resolved with the supported `flower adapters sync` command; its plan and result were both `unchanged`.
- PR [#38](https://github.com/amherryyy/Flower/pull/38) remains open: M6 head `34dda4d85bb9c17908a90579cbcb0c45b4280e54` against `codex/m1-verification`. Its hosted final CI run `49523451973` and generated verification run `49523451788` passed.
- PR [#41](https://github.com/amherryyy/Flower/pull/41) remains open: M7 head `803ce0a3628fdf58b68eb4401957f9487deaa4cf` against `codex/m6-capability-expansion`. Hosted CI run `50280150851` and generated workflow run `50280150848` passed. Neither PR has a review or merge recorded in the fetched state.

The PR chain is verified but not integrated on GitHub. The local candidate does not retarget, merge, close, or publish those PRs.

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
| Full test suite | Passed; 304 tests across 49 files. |
| Offline security check | Passed with zero diagnostics across 593 files and 81 lockfile packages. Vulnerability database was not configured. |
| Package smoke | Passed; packed CLI installed cleanly, applied a module, transactionally updated a disposable fixture, and initialized, verified, and ran Python, Rust, and C# templates. |
| Typecheck | Passed for kernel and CLI workspaces. |
| Digest-bound workflow run/resume | Approval was revalidated; tests, typecheck, build, and security passed. Lint and architecture were explicitly skipped because no scripts are configured. The run then stopped at publication verification because the current commit was not yet on the remote branch. |
| Git checkpoint | Local merge and M8 closeout are committed on `codex/m8-stable-toolkit`; branch publication remains pending. |

## Release boundary and remaining limits

Flower remains `private`, licensed Apache-2.0, and at `0.2.0-preview.0`. ADR 0051 retains private local development distribution; no public package or stable semver release is authorized by this M8 scope. M8 prepares a tested local integration candidate only. Hosted release readiness still depends on integrating the open M6/M7 PR chain through the authenticated repository workflow.
