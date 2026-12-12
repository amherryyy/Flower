# ADR 0052: Practical Agent-Enhancement Toolkit and M0–M6 Roadmap

## Status

Accepted by the repository owner for the M0/F8 scope recorded in workflow `workflow-e11159a33c8f` and approved on GitHub issue [#35](https://github.com/amherryyy/Flower/issues/35). F8 is closed for private local use with Windows-only evidence under the explicit acceptance on issue [#36](https://github.com/amherryyy/Flower/issues/36). The scoped local checkpoint completes M0. Python integration is verified; Rust and C# implementation is under the owner-approved M1 closeout plan on issue [#36](https://github.com/amherryyy/Flower/issues/36). M1 remains open pending actual tests and runtime evidence from the cross-platform CI matrix.

macOS/Linux and broader vulnerability verification remain follow-up work. M1's Python/FastAPI integration slice passed local packed-CLI verification before the current lockfile update. A targeted compatible npm lockfile remediation cleared the five reported findings. This workstation's Windows security policy blocks child-process test execution and generated Rust/.NET binaries; it remains unchanged. Cross-platform CI has not yet run.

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
- The 244-test TypeScript suite, affected 59-test CLI/workflow regression set, TypeScript typecheck, Flower source security check, and live npm audit passed locally; npm audit found zero vulnerabilities. The packed-CLI smoke passed its Python portion, but Rust tests/runtime and .NET test/runtime remain blocked on this workstation by Windows Application Control (OS error 4551); no security policy was changed. The previous Windows/Ubuntu/macOS matrix failed on the skill byte-count/digest check. The skill now matches the canonical LF blob at 4,435 bytes with SHA-256 `8874d0bb46e03474d55b5cba6d0c450f0ba21231b2dc72e96514ef669ac1d91a`, and integrity verification remains enabled. Rust setup cache remains disabled because the repository root has no Cargo workspace. M1 remains open pending new Windows, Ubuntu, and macOS CI results, including packed language runtime checks and PostgreSQL certification.
- RAG, hooks, additional adapters, external integrations, and autonomous deployment remain demand-driven. They do not justify a custom model router, agent runtime, multi-agent platform, graphical workspace, or commercial infrastructure.
- Existing project ownership, approval, security, immutable input, transaction, rollback, and recovery guarantees continue to apply.

## M2/M3 initial delivery — 2026-12-12

- The first practical M2/M3 slice adds four integrity-checked, read-only reusable skill packages for implementation, bug fixing, verification, and source-grounded project knowledge. Two native Codex agents provide bounded code review and test diagnosis while inheriting the caller's native permissions. Project notes point agents to canonical ADRs, `rg`/`git grep`, and line-level source citations; no separate retrieval infrastructure is justified yet.
- Generated Codex guidance now treats routine edits according to native Codex permissions and reserves Flower's explicit workflow approval for declared consequential effects and Flower-managed transactions. This does not remove any explicit approval step in a verified Flower workflow.
- The skill/adapter focused regression set passes (12 tests), typecheck passes, and root validation passes. After the owner-approved, two-output fixture sync (workflow `workflow-c86637e7000a`, issue #36 comment 7643810413), the full suite passes 245/245 across 41 files. Packed smoke is blocked in the current shell because Cargo and dotnet are unavailable. These results are partial M2/M3 implementation evidence only; they do not close M1 or certify language/runtime support.
- The latest CI run (48906654869, commit `96ebc454fca5bb4c3433de96ef960de4b6589378`) passed PostgreSQL certification but failed three CLI checks on Windows, Ubuntu, and macOS before the root generated adapter sync; packed smoke was skipped. After that sync, local workflow selection, doctor, status, and project validation pass. A rerun is required for platform evidence.
- The installed stable Rust and .NET SDK were not initially on the current shell's PATH. With a process-only PATH update, packed Rust formatting, checks, Clippy, and build pass, while tests and runtime are blocked by Windows Application Control. .NET formatting, restore, and build pass; xUnit adapter 4.0.2 fails discovery with a missing `Microsoft.Bcl.AsyncInterfaces` assembly, and a disposable test with adapter 3.1.5 reaches the test-host before Windows Application Control blocks its generated test assembly. No language test or runtime pass is claimed for those local checks.
- M1 remains open until actual Windows/Ubuntu/macOS CI plus packed Python/Rust/C# tests and runtime checks pass. JEV remains unrelated and excluded. Owner comment 7644227533 approves corrected workflow `workflow-aab3b85e8ba8`; the .NET template now pins adapter 3.1.5 with a matching lockfile. The scoped branch checkpoint is undergoing verification; no main push, merge, or package publication is authorized.

## Review triggers

## M2–M5 progress — 2026-12-12

- Added `flower skills sync` for four existing first-party Codex workflows. The CLI verifies bundled manifests and bytes, enforces generated ownership, records state, and preserves user edits. It uses native Codex skill files rather than a new runtime or skill service.
- Added Godot/GDScript recognition to the existing read-only adoption inspection. Existing reconnaissance indicates PPTy can use the Node.js path and Mito can use the Godot path; those projects were not modified. Real adoption should begin with a user-approved read-only inspection of the current worktrees, then a separate reviewed plan for any writes.
- Source-grounded project knowledge stays with ordinary repository search, accepted decisions, and citations. No vector database or separate index is justified by current evidence. Existing native review/debugger agent configurations remain in use; this slice does not add another agent architecture.
- Added the missing GitHub Actions `build` check mapping (`npm run build`) and regression coverage; refreshed the generated root and fixture adapters. Root and fixture CLI validation now pass. The skill, adapter, and Godot adoption regression set passes 16 tests across 3 files; packed-CLI initialization, skill installation, idempotent sync, and validation passed on a disposable Python project.
- Full-suite Windows execution remains incomplete: 206/249 passed, with 43 subprocess tests blocked by `spawn EPERM`; packed package smoke is blocked at nested npm startup. Typecheck and build pass, and live npm audit reports zero vulnerabilities. M1 remains open for hosted Windows/Ubuntu/macOS results and actual Rust/C# tests and runtime smoke.
- Governance review confirms the canonical agent guidance already uses native Codex permissions for routine work and limits Flower approvals to workflow-declared consequential operations and Flower-managed transactions. Keep that lightweight boundary; do not add custom approval infrastructure. Existing declared `approval.require` steps and transactional protections remain intact.
- No Flower or external project changes were made to PPTy or Mito. Read-only reconnaissance supports Node.js inspection for PPTy and Godot/GDScript inspection for Mito. Actual adoption requires inspecting each current worktree before a separately scoped write plan.

## Review triggers

Review this decision when M0 closes, after M1 language conformance evidence, or when a real project demonstrates that a deferred capability is needed.
