---
name: code-intelligence
description: Trace code behavior with language-service navigation, tests, and source evidence.
version: 0.2
---

# Trace Code Behavior

## Purpose

Follow a symbol or behavior from its entry point through implementation, callers, data flow, tests, and observable outcome.

## When to Use

- A bug report or engineering task crosses modules or files.
- A symbol's definition, callers, or runtime behavior is unclear.
- A change needs evidence for affected tests and verification commands.

Use `project-knowledge` for project facts or rationale, and `understand-project` for a broad repository map.

## Required Context

- The exact symbol or behavior, language, and relevant project root.
- Current branch/worktree when local changes affect the trace.
- Relevant language-service and project configuration availability.

## Procedure

1. Identify the language, declared runtime/compiler version, project configuration, and current working-tree state.
2. Check available language services with `flower code-intelligence check --project <root> --json`. For a TypeScript definition or reference query, use `flower code-intelligence locate --project <root> --file <relative-path> --line <1-based> --character <1-based> [--references] --json` when the project has a usable TypeScript config.
3. Use Pyright, rust-analyzer, or Roslyn Language Server only when already installed and configured. Do not install a server just to trace one task. If the matching service is unavailable, state the limit and use focused `rg` or `git grep` searches instead.
4. Follow definitions, references, imports, registrations, callbacks, and interface implementations. Trace only relevant branches, including validation, state changes, async boundaries, and error handling.
5. Find a test that proves the behavior and the project command or CI job that runs it. Distinguish direct behavior coverage from nearby smoke coverage.
6. Reopen source locations at the current revision. Report a short path from entry point to outcome and label facts as confirmed, inferred, or unknown.

## Guardrails

- Treat language-server and text-search results as navigation aids; verify material claims in source and tests.
- Do not claim complete reference coverage where dynamic dispatch, reflection, generated code, or unavailable services limit it.
- Do not modify code or project configuration unless the task separately authorizes implementation.
- Do not build a custom symbol index or duplicate repository architecture documentation.
- Match external claims to the project's declared language, framework, and SDK versions; use `technical-doc-research` for official documentation.

## Verification

- Confirm each important location in current source and at least one meaningful test.
- State the exact test/build command and any language-service coverage limits.

## Expected Output

Provide a compact call/data-flow trace, file and line references, verification command, and remaining uncertainty.
