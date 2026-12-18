# ADR 0052: Practical Agent-Enhancement Toolkit and M0–M6 Roadmap

## Status

Accepted by the repository owner for the M0/F8 scope recorded in workflow `workflow-e11159a33c8f` and approved on GitHub issue [#35](https://github.com/amherryyy/Flower/issues/35). F8 is closed for private local use with Windows-only evidence under the explicit acceptance on issue [#36](https://github.com/amherryyy/Flower/issues/36). The scoped local checkpoint completes M0. M1 is closed for the verified TypeScript, Python/FastAPI, Rust, and C# starter integrations based on successful Windows, Ubuntu, macOS, packed runtime, and PostgreSQL CI in run `48939351595` on `f0fc304c96d710eae392244daa679608d5ba9adf`.

Broader vulnerability verification remains follow-up work. A targeted compatible npm lockfile remediation cleared the five reported findings, and the current Ubuntu CI audit reports zero npm vulnerabilities. This workstation's Windows security policy still blocks some local child processes and generated binaries; it remains unchanged. Hosted Windows/Linux/macOS results provide M1 integration evidence without changing that policy.

## Context

Flower's earlier roadmap describes a broad development framework, public packages, hosted integrations, production operations, and an external ecosystem. The repository already contains useful project manifests, transactional module and update operations, security controls, workflows, and agent skills. Maintaining those guarantees does not require building a replacement coding-agent runtime or a large orchestration platform.

ADR 0051 makes private local distribution the active packaging policy. The current development objective is to make Flower useful alongside existing coding agents, beginning with Codex, while preserving the working TypeScript profile and proving additional language integrations with real toolchains and checks.

## Decision

- Define Flower as a practical, reusable AI-powered software development toolkit that enhances existing coding agents, initially Codex. Flower is not a replacement agent runtime or a standalone agent platform.
- Prefer small changes, existing agent and language tooling, repository-local workflows, and demonstrated use cases. Preserve working implementations and existing security, ownership, transactional, recovery, and verification boundaries.
- Keep private, local-first distribution under ADR 0051. Public npm distribution is superseded for the active roadmap.
- Establish the following M0–M6 roadmap as the active strategic sequence:

| Milestone | Direction |
| --- | --- |
| **M0 — Foundation stabilization** | Preserve the worktree, restore preflight and generated state, resolve approval recording, reconcile the roadmap, and finish the private local F8 baseline. |
| **M1 — Multi-language integration** | Verify the existing Python/FastAPI template first, then Rust and C# using native ecosystem tools. Keep TypeScript regressions green; distinguish command execution from integration conformance. |
| **M2 — Skills and agent configurations** | Improve a small set of useful repository, architecture, implementation, debugging, testing, security, research, Git, and documentation skills for native coding-agent interfaces. |
| **M3 — Project knowledge and retrieval** | Improve access to repository decisions, project facts, and authoritative technical references with provenance and version awareness. Start with ordinary search and indexing; add embeddings or vector storage only when evidence warrants them. |
| **M4 — Tools and workflows** | Improve existing tools, modules, adapters, hooks, adoption, testing, debugging, dependency, and verification capabilities where real projects need them. |
| **M5 — Real project validation** | Exercise Flower in Flower itself and authorized representative TypeScript, Python, Rust, and C# projects. Record usefulness and limitations without modifying external projects absent authorization. |
| **M6 — Continuous improvement** | Reduce duplication, improve compatibility and performance, and add capabilities only when actual development needs justify them. |

- Keep TypeScript as the current certified application profile. Language support claims require representative projects and conformance evidence; templates and declared commands alone are insufficient.
- Preserve historical ADRs and F9–F12 specifications as records of earlier proposals. Their revised disposition is:
  - **F9:** hosted deployment, hosted Supabase execution, and external pilot certification are deferred. ADR 0051's local profile and explicit hosted-effect boundary remain active.
  - **F10:** current security and transactional guarantees remain mandatory. Additional production operations, online enrichment, and incident infrastructure are deferred until a concrete need exists.
  - **F11:** local official modules and adapters remain useful. Third-party ecosystem, public catalog, and authoring commitments are deferred; public distribution requirements are superseded by ADR 0051.
  - **F12:** repository-local verified skills and approval controls remain active through M2/M4. Broad UI inspiration registries, jurisdiction policy scaffolds, Husky, and consent packages are deferred unless an actual project needs them.
- Treat the earlier AF track in ADR 0048 as implementation guidance within M0–M6, not a second roadmap. Retain its single-primary-agent, deterministic context, measured value, and avoid-premature-infrastructure principles.
- Continue to use the existing ADR system for decisions. Do not create a parallel DD or roadmap decision system.

## Consequences

- M0/F8 remains closed under the Windows-only acceptance on issue #36. Python/FastAPI initialization, uv dependency installation, pytest, mypy, Ruff, build, Flower validation, diagnostics, and endpoint smoke are verified locally through the packed CLI.
- Governance stabilization persists and verifies the exact workflow plan and definition alongside the journal, without raw task inputs. Before an approval pause, execution checks plan persistence, handler readiness, declared effects, and exact write ownership. Routine `agent.invoke` and `process.execute` effects do not alone elevate risk. The original approved plan could not be reconstructed from its digest-only journal, so owner approval was recorded for the persisted replacement plan `workflow-5a192b41d7b9` (issue #36, comment 7638826827). The two originally listed paths `FLOWER_SPEC.md` and `workflows/feature.json` lack ownership classification and were excluded from that narrower scope; JEV remains untouched.
- Run `48939351595` on `f0fc304c96d710eae392244daa679608d5ba9adf` passed the complete CI matrix. Windows, Ubuntu, and macOS each passed build, security policy, typecheck, 249 tests, fixture validation, and packed CLI smoke; PostgreSQL certification passed. Packed smoke verified module application, transactional update, and Python/Rust/C# initialization, tests, builds, and runtime. Ubuntu npm audit reported zero vulnerabilities. This closes M1 at starter-project scope, not comprehensive language certification. The earlier skill digest repair remains byte-exact and integrity verification remains enabled. Cargo caching stays disabled because the repository root has no Cargo workspace.
- RAG, hooks, additional adapters, external integrations, and autonomous deployment remain demand-driven. They do not justify a custom model router, agent runtime, multi-agent platform, graphical workspace, or commercial infrastructure.
- Existing project ownership, approval, security, immutable input, transaction, rollback, and recovery guarantees continue to apply.

## Historical M2/M3 initial delivery — pre-closeout snapshot, 2026-12-12

- The first practical M2/M3 slice adds four integrity-checked, read-only reusable skill packages for implementation, bug fixing, verification, and source-grounded project knowledge. Two native Codex agents provide bounded code review and test diagnosis while inheriting the caller's native permissions. Project notes point agents to canonical ADRs, `rg`/`git grep`, and line-level source citations; no separate retrieval infrastructure is justified yet.
- Generated Codex guidance now treats routine edits according to native Codex permissions and reserves Flower's explicit workflow approval for declared consequential effects and Flower-managed transactions. This does not remove any explicit approval step in a verified Flower workflow.
- The skill/adapter focused regression set passes (12 tests), typecheck passes, and root validation passes. After the owner-approved, two-output fixture sync (workflow `workflow-c86637e7000a`, issue #36 comment 7643810413), the full suite passes 245/245 across 41 files. Packed smoke is blocked in the current shell because Cargo and dotnet are unavailable. These results are partial M2/M3 implementation evidence only; they do not close M1 or certify language/runtime support.
- The latest CI run (48906654869, commit `96ebc454fca5bb4c3433de96ef960de4b6589378`) passed PostgreSQL certification but failed three CLI checks on Windows, Ubuntu, and macOS before the root generated adapter sync; packed smoke was skipped. After that sync, local workflow selection, doctor, status, and project validation pass. A rerun is required for platform evidence.
- The installed stable Rust and .NET SDK were not initially on the current shell's PATH. With a process-only PATH update, packed Rust formatting, checks, Clippy, and build pass, while tests and runtime are blocked by Windows Application Control. .NET formatting, restore, and build pass; xUnit adapter 4.0.2 fails discovery with a missing `Microsoft.Bcl.AsyncInterfaces` assembly, and a disposable test with adapter 3.1.5 reaches the test-host before Windows Application Control blocks its generated test assembly. No language test or runtime pass is claimed for those local checks.
- M1 is closed based on the passing hosted evidence above. JEV remains unrelated and excluded. The verification checkpoint is public only on `codex/m1-verification`; no main push, merge, or package publication occurred.

## Historical M2–M5 progress — before real-project evaluation, 2026-12-12

- Added `flower skills sync` for four existing first-party Codex workflows. The CLI verifies bundled manifests and bytes, enforces generated ownership, records state, and preserves user edits. It uses native Codex skill files rather than a new runtime or skill service.
- Added Godot/GDScript recognition to the existing read-only adoption inspection. Existing reconnaissance indicates PPTy can use the Node.js path and Mito can use the Godot path; those projects were not modified. Real adoption should begin with a user-approved read-only inspection of the current worktrees, then a separate reviewed plan for any writes.
- Source-grounded project knowledge stays with ordinary repository search, accepted decisions, and citations. No vector database or separate index is justified by current evidence. Existing native review/debugger agent configurations remain in use; this slice does not add another agent architecture.
- Added the missing GitHub Actions `build` check mapping (`npm run build`) and regression coverage; refreshed the generated root and fixture adapters. Root and fixture CLI validation now pass. The skill, adapter, and Godot adoption regression set passes 16 tests across 3 files; packed-CLI initialization, skill installation, idempotent sync, and validation passed on a disposable Python project.
- The local full suite remains restricted by Windows policy (206/249 passed locally), but the hosted matrix passed all 249 tests on each OS and completed packed smoke. The native Codex skill integration and Godot read-only adoption detector are verified. No vector RAG service is warranted; source search and citations remain the practical retrieval path.
- Governance review confirms the canonical agent guidance already uses native Codex permissions for routine work and limits Flower approvals to workflow-declared consequential operations and Flower-managed transactions. Keep that lightweight boundary; do not add custom approval infrastructure. Existing declared `approval.require` steps and transactional protections remain intact.

## M3 retrieval capability extension — 2026-12-14

- Added an optional local project index backed by MiniSearch 7.2.0. It indexes bounded tracked source/documentation files, keeps an integrity-checked cache only in ownership-classified and Git-ignored `.flower/cache/`, and returns ranked line citations, authority labels, and freshness state. It supports lexical/prefix search and opt-in fuzzy spelling tolerance; semantic retrieval, embeddings, and reranking remain deferred until representative held-out benchmarks show a need.
- The project-knowledge skill now treats the index as a discovery aid and requires opening/cross-checking current sources. Added a native Codex project investigator for evidence-backed repository orientation. Neither grants additional permissions or writes project memory automatically.
- On PPTy's authorized local agriculture benchmark (19 passages, 15 labeled queries: 12 answerable, 3 unsupported), applying MiniSearch ranking to the same passages improved recall@3 from 0.786 to 0.842 and MRR from 0.875 to 0.917, with precision@1 unchanged at 0.833. Both lexical systems returned a result for all three unsupported queries, so this is a modest ranking gain, not semantic retrieval or reliable abstention. The Mito snapshot search also surfaced its save-failure audit and root-level GDScript test with corrected evidence labels; neither external project was edited.
- At that checkpoint, no Flower or external project changes had been made to PPTy or Mito. The real-project evaluation below supersedes its adoption-readiness status.

## M5/M6 real-project evaluation — 2026-12-12

- Using the verified `05fe154b14ecf504be0d78f097ba7f011308ef3e` baseline against Mito exposed two reusable adoption gaps: Godot projects have no package manager to detect, and normal game assets exceeded the 64 MiB plan snapshot cap. Adoption now permits package-manager-free projects, records the detected Godot runtime, keeps module composition restricted to npm, excludes only the generated `.godot/` cache, and uses streamed file hashing within bounded 256 MiB-per-file and 1 GiB-project limits.
- A disposable Godot project exercised Flower end to end: `adopt` created only Flower metadata, `skills sync` installed the four verified skills, repeat sync returned `unchanged`, and `validate` passed. `doctor` attempted the Godot version probe and reported Windows `EPERM` as a warning; no Godot runtime verification is claimed.
- Mito read-only inspection detected GDScript, GitHub Actions, and existing project instructions. Its 50 modified tracked files and 16 untracked entries were preserved. The real adoption dry run now reaches an unreadable top-level `mito-probe-*` directory and stops with `EPERM`; that path was not skipped or bypassed, and no Mito files were changed. The local Godot executable is also unavailable to the process probe.
- No PPTy repository checkout was found. The available PPTy handoff marks itself source-limited and explicitly blocks repository edits until the missing approved decisions and complete roadmap are restored. No PPTy files were changed.
- Focused adoption, application, inspection, and manifest tests pass (20 tests); typecheck, Flower validation, and the offline security baseline pass. The full local suite is 209/252: 43 CLI-subprocess tests cannot start in this Windows environment; the earlier hosted M1 matrix remains valid for its checkpoint but does not verify this new M6 change. Live vulnerability database coverage remains unavailable in the local security command.
- Practical benefit measured in this slice: a package-manager-free Godot starter now completes adoption, installs the skills idempotently, validates its Flower metadata, and receives a truthful toolchain-blocked warning. Actual Mito adoption and PPTy adoption remain pending the specific project blockers above.

## Retrieval integrity and code-intelligence diagnostics — 2026-12-14

- The local knowledge index now verifies the current bytes of each bounded indexed source against its stored SHA-256 during freshness checks. It returns at most one citation per source path so repeated chunks cannot consume the result list. A read-only in-memory session reuses the production chunking, tokenization, ranking, and limits for reproducible evaluation without creating the local index cache.
- The frozen initial held-out probe contains 24 questions (19 paraphrases, 5 unsupported) over a 350-file, 1,027-chunk tracked corpus. Source-diverse search improved target-source hit@5 from 7/19 (0.368) to 8/19 (0.421) and MRR@5 from 0.234 to 0.252. All five unsupported questions still return results; labels are provisional and identify one intended source rather than every relevant source. This is a small diagnostic improvement, not semantic retrieval, calibrated confidence, or safe abstention.
- `flower code-intelligence check` reports whether the project TypeScript service and optional Pyright, rust-analyzer, and Roslyn servers are available. It does not install tools or claim semantic navigation when a server is missing. Current Windows evidence found TypeScript 6.0.3 available and the other three servers absent.
- The existing native Codex code tracer, project investigator, retrieval analyst, test debugger, reviewer, and security reviewer remain the specialist set; this work adds no agent runtime or overlapping agent profile. A semantic embedding trial remains deferred: no embedding runtime or model is cached in this environment, and this checkpoint contains no model download or permanent dependency.

## Review triggers

Review this direction after Mito or PPTy adoption becomes possible, or when repeated project use demonstrates a capability gap beyond the current native skills, diagnostics, and digest-protected adoption flow.
