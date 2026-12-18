# M6 capability readiness audit

**Status:** implementation and local plus hosted verification complete. The M6 workflow journal remains open because this adapter exposes no workflow resume/execute command and the original invocation inputs are not stored in a supported recoverable form.

## Delivered in scope

- Source-grounded repository retrieval continues to use the existing MiniSearch index, line citations, authority/freshness metadata, digest freshness checks, and explicit untracked-path selection. A broader 45-question benchmark covers paraphrases, project facts, official technical sources, verification, security, and unsupported claims.
- `flower knowledge sources` exposes a small version-aware catalog of official TypeScript, Python, Rust, and .NET references. It records where to read project versions and distinguishes matching-project guidance from rolling upstream pages.
- `flower code-intelligence locate` uses the project's TypeScript Language Service for definition and reference navigation. Toolchain checks for Pyright, rust-analyzer, and Roslyn remain detection-only and do not claim semantic navigation or install servers.
- Existing knowledge, retrieval-evaluation, and code-intelligence skills now require source verification, version awareness, privacy-safe benchmarks, and explicit service limits. Native Codex specialists cover repository investigation, retrieval, code tracing, and technical documentation research.
- Project memory remains in repository-owned notes and ADRs; the new notes file contains only durable navigation pointers.

## Benchmark and verification evidence

The fixed 45-query held-out set was run at `k=5` against the in-memory Flower retrieval session and the frozen direct-search baseline. The corpus contained 354 tracked files and 1,058 chunks. On the 37 answerable queries, hit@5 was 12/37 (0.3243) for the baseline and 11/37 (0.2973) for Flower; MRR improved from 0.1162 to 0.2284. All 8 unsupported queries returned a candidate for both systems (8/8 false hits), so abstention remains unsolved. Indexing took 900.53 ms and median query latency was 3.43 ms on this workstation. The result is mixed: substantially better rank for relevant sources when found, one fewer answerable query with a relevant source in the top five, and no unsupported-query rejection.

Reproduction on a host where Node can launch Git:

```sh
npm run build
node scripts/project-capability-benchmark.mjs --project . --queries tests/fixtures/retrieval/m6-heldout-queries.jsonl --gold tests/fixtures/retrieval/m6-heldout-gold.jsonl --baseline tests/fixtures/retrieval/m6-heldout-baseline.jsonl --k 5
```

On this Windows workstation, the first sandboxed attempt failed because the local process policy returns `spawnSync git EPERM` from Node. The exact command then passed with the approved elevated process mode. The benchmark emitted aggregate results only; no corpus text, query text, paths, or result artifacts were added to the repository. External project corpora remain read-only.

Local verification evidence:

- `npm run build` and `npm run typecheck` pass.
- `flower validate .` passes. The offline security check passes with no diagnostics across 570 files, 5 package manifests, and 80 lockfile packages; live vulnerability database coverage is not configured.
- The initial sandboxed test run was blocked by Windows `spawn EPERM`. Re-running with the approved elevated process mode passed the full suite: 284/284 tests across 46 files. The workstation security policy was not changed.
- No `lint` script is configured, so the CI `--if-present` lint step is skipped.
- `npm run package:smoke` passed with elevated process permission: it installed the packed CLI, applied a module, transactionally updated a disposable fixture, and initialized, verified, and ran the Python, Rust, and C# templates.
- Hosted CI run `49521575861` completed successfully on the published M6 head. PostgreSQL certification and Verify jobs on Ubuntu, Windows, and macOS all passed, including build, security policy, typecheck, test, fixture validation, and packed CLI smoke. Ubuntu dependency audit passed; Windows and macOS correctly skipped that Linux-only step.
- Generated verification run `49521575624` also completed successfully on the same commit.
- Workflow-record reconciliation remains blocked by the current supported interface: `flower workflow` exposes `select` only, while the persisted M6 journal is running at step 3 (implementation pending). The kernel executor requires the original digest-bound workflow inputs, and no supported CLI resume/execute path exists to continue it. The journal was left intact instead of being manually advanced; the passing checks are recorded here and on PR #38.

The benchmark report now omits per-query source paths. Its aggregate output retains hit rate, MRR, unsupported false-hit rate, corpus size, and latency without exposing project-relative paths.

## Limits

- Search is lexical with optional fuzzy spelling tolerance. It does not provide embedding-based semantic retrieval, calibrated confidence, or reliable abstention. Unsupported-result rates must be reported as measured.
- TypeScript navigation is semantic within the configured TypeScript project. Other language services are currently availability checks only.
- External benchmarks may be incomplete when a checkout is inaccessible or its owner-owned worktree cannot be safely indexed. No project-specific content is copied into Flower.
- This audit does not claim a complete vulnerability audit; the existing live dependency audit remains dependent on authorized network availability.

