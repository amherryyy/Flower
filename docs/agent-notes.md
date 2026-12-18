# Flower project notes

Durable, verified context for future engineering sessions. Canonical requirements remain in the project specification and accepted ADRs; this file only points to useful sources.

- **Project direction:** Flower is a practical, local-first toolkit that enhances existing coding agents. See [ADR 0052](decisions/0052-revised-project-direction.md) and the private distribution policy in [ADR 0051](decisions/0051-private-local-development-distribution.md).
- **Source of truth:** read `.flower/project.json`, `.flower/ownership.json`, `agentic/AGENT_GUIDELINES.md`, and the relevant accepted ADR before changing project behavior. The generated `AGENTS.md` is an adapter view, not an independent contract.
- **Repository search:** use `rg` or Flower's `knowledge search` to find candidate passages, then open and verify the cited lines in current source, tests, and decisions. Search ranking is not proof. Untracked notes are excluded by default; name only relevant untracked paths for an in-memory search.
- **Version-sensitive references:** read the project's declared and locked toolchain versions first, then consult the official links exposed by `flower knowledge sources`. Prefer matching versioned documentation and state uncertainty when only rolling upstream docs exist.
- **Code navigation:** `flower code-intelligence check` reports available services; `flower code-intelligence locate` provides TypeScript definitions/references when the project has a usable TypeScript config. Python, Rust, and C# server checks are availability diagnostics only and do not install tools.
- **Verification:** use the existing `npm run build`, `npm run typecheck`, `npm test`, `npm run flower:security -- --json`, and `npm run package:smoke` scripts as appropriate. The M6 readiness audit records the actual scope and known verification limits for this checkpoint.

Review these pointers when the project direction, source catalog, or verification commands change. Do not add session transcripts, personal details, private project content, or machine-specific paths here.
