---
name: code-intelligence
description: Navigate definitions and references with installed language services, then verify behavior in source and tests.
version: 1.0
---

# Trace Code with Language Intelligence

## Purpose

Trace a symbol or behavior from its entry point through callers, state, tests, and observable result.

## Procedure

1. Identify the current worktree, declared language, framework, and SDK versions, and project configuration.
2. Run flower code-intelligence check --project . --json. Use only services reported available.
3. Use flower code-intelligence locate with a file, line, and character to find definitions. Add --references to find references. For Python, Rust, or C#, use the already configured and available Pyright, rust-analyzer, or Roslyn Language Server.
4. If a server is missing or cannot initialize, do not install one just for this task. Use focused rg or git grep searches, then verify each candidate in source.
5. Follow declarations, imports, references, registrations, callbacks, and implementations across relevant boundaries. Cross-check with tests and project configuration.
6. Reopen the current source lines and report a compact evidence path. State when generated code, reflection, dynamic dispatch, or missing language servers limit coverage.

## Guardrails

- Language-service output is a navigation aid, not proof.
- Do not claim complete reference coverage unless the service and project configuration support it.
- Do not edit code or configuration unless implementation is separately authorized.
- Match external claims to project versions and official documentation.
