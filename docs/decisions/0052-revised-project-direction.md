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

## Review triggers

Review this decision when M0 closes, after M1 language conformance evidence, or when a real project demonstrates that a deferred capability is needed.
