# M7 Practical Intelligence Capability Readiness

Date: 2026-12-17

## Delivered capability

- Persistent project memory stores source-linked notes in the ownership-validated, ignored `.flower/cache` directory. Searches hide stale citations by default; tampered stores, credential-like content, secret paths, symlinks, and invalid line ranges fail closed.
- Project knowledge uses the existing MiniSearch index to return current excerpts with exact source and line citations. Index freshness follows the indexed source snapshot; unrelated untracked files do not stale the index.
- TypeScript definition navigation uses the project TypeScript Language Service. Installed Pyright and Roslyn Language Server return real definitions in isolated Python and C# sample projects. Rust Analyzer 1.100.1 is installed and Cargo checks pass, but definition requests in the isolated Rust crate returned no locations; Rust navigation remains unverified and must not be presented as functional.
- Engineering automation creates digest-bound plans from declared package scripts and configured checks, runs them sequentially from the validated project root with per-step timeouts, and reports exit status, duration, and output byte counts without returning command output.
- Skills and manifests include code intelligence, project knowledge, retrieval evaluation, and engineering automation. Supported `skills sync` and `adapters sync` refreshed the generated Codex adapter files from their canonical sources.

## Retrieval cost and measured results

- The pinned MiniLM/LanceDB experiment used a 364-file / 1,155-chunk corpus and five explicitly included M7 source files, excluding all held-out query, gold, and baseline fixtures.
- Against the frozen lexical baseline, semantic hybrid improved hit@5 from 0/5 to 1/5 and MRR from 0 to 0.05. Both systems returned one false hit for the unsupported question.
- Semantic indexing took 141,704 ms. Lexical query latency was 13.91 ms p50 / 23.98 ms p95; semantic hybrid was 756.47 ms p50 / 1,087.67 ms p95.
- The measured quality gain did not justify the latency, indexing time, dependency size, or transitive license findings. Semantic retrieval dependencies and runtime integration are absent from the shipped CLI; the protected license policy is unchanged. The benchmark is a negative cost-benefit result, not a productivity gain.

## Verification evidence

- `npm.cmd test`: 49 test files and 303 tests passed.
- `npm.cmd test`: 49 test files and 303 tests passed.
- `engineering verify` plan `engineering-6b719f0e8cdb`, digest `sha256:6b719f0e8cdb9f09f85b69c89e5da95b0ec083ce52df0b2ec465a38e75cdd86f`: passed in 108,706 ms; tests 88,571 ms, typecheck 10,931 ms, build 6,094 ms, security 3,110 ms; lint skipped because no lint check is configured.
- Flower security check: secure, 590 files scanned, 81 lockfile packages checked, zero diagnostics. Vulnerability database is not configured. The separate npm uninstall audit reported zero vulnerabilities.
- Project validation, doctor, and status all passed with no diagnostics after supported skills and adapter synchronization.
- Persistent memory lifecycle passed through the CLI in an isolated project: add, source-linked search, remove, and empty-list confirmation. Focused tests cover rejecting a runtime-assembled credential-like note.
- Real Pyright definition navigation found `answer` in `target.py` from a separate Python module. Real Roslyn navigation found `Target` in a C# project. Rust `cargo check` passed, but Rust Analyzer definition lookups returned `not-found` for both a call and declaration in a minimal crate.
- The corrected `npm.cmd run package:smoke` passed: the packed CLI installed, applied a module, transactionally updated a disposable fixture, and initialized, verified, and ran the Python, Rust, and C# templates. The smoke assertions verify the engineering-automation skill and current code-intelligence and retrieval-evaluation skill text.
- A clean build followed by `npm pack` produced a 161-entry CLI tarball containing both engineering-automation skill resources and no stale `semantic-knowledge` build output.

## Limits and publication

- No human-time productivity gain is claimed. The available benchmark compares retrieval quality and cost; it does not establish time saved on engineering tasks.
- Python and C# navigation are verified; Rust navigation remains a real limitation despite the installed tool and successful Cargo compilation.
- Authorization is bound to workflow `workflow-d366fec0aac4`, digest `sha256:d366fec0aac48381a413391992253ac3a79a738e0805d103ae44389403103b87`, and supplemental closeout workflow `workflow-3b7cf9531fdb`, digest `sha256:3b7cf9531fdb19799589de0217d91f70ce176f9800c257b8f1bf2d2f44a16989`; both were approved by the authenticated repository owner on GitHub issue #40.
- The approved checkpoint target is `codex/m7-practical-intelligence`. Publication is branch-only; no pull request, merge, release, or npm publication is authorized.
- Flower CLI can persist the digest-bound M7 workflow plan but has no supported workflow run/resume command to write the ordered completion journal. Verification evidence is recorded by the engineering task and this audit; no synthetic workflow completion journal was created. GitHub Actions reported no hosted run for the published branch at closeout time.
- M6 hosted verification passed, while its historical local workflow journal remains at `implement:pending`; the raw transition inputs and supported resume command were unavailable. No synthetic workflow journal state was written.
