---
name: code-intelligence
description: Trace a symbol or behavior through definitions, callers, data flow, tests, and build configuration with verifiable source evidence.
version: 0.1
---

# Trace Code Behavior

## Purpose

Explain how a specific symbol or behavior moves through a codebase, using current source and tests rather than assumptions.

## When to Use

- A task asks where a function, type, command, event, or state change is implemented.
- A bug report describes behavior that may span multiple modules.
- A change needs its callers, data flow, error paths, or regression tests identified.

Use `understand-project` for a broad repository map and `project-knowledge` for project facts or design rationale. This skill is for tracing a concrete code path.

## Procedure

1. Confirm the exact symbol or observed behavior and the relevant language. Check the repository's current branch and worktree when freshness or changed files matter.
2. Check for language services already provided by the project or installed development environment. Prefer the project's pinned TypeScript Language Service/`tsserver`, Pyright for Python, `rust-analyzer` for Rust, and Roslyn Language Server for C# when already available. Use definition, reference, type, or call-hierarchy results when available. Do not install a server or build an index just for a trace. If unavailable, record the limitation and use the project's native compiler, tests, and targeted search instead of implying semantic reference coverage.
3. Otherwise search with `rg` or `git grep`: locate declarations and exports, then search imports, references, registrations, callbacks, and similarly named tests. Follow aliases and interface implementations rather than stopping at the first match.
4. Trace the relevant control and data path across module boundaries. Check input validation, state changes, error handling, async boundaries, configuration, and the observable output. Follow only branches relevant to the requested behavior.
5. Find tests that exercise the path and inspect the project's test/build configuration or CI entry point. Distinguish a test that proves behavior from one that only touches nearby code.
6. Reopen the current source at the cited lines. Report a compact path from entry point to outcome, with file and line references for each material link. Label conclusions as confirmed, inferred, or unknown. Mention when dynamic dispatch, reflection, generated code, or missing language tooling limits reference coverage.

## Guardrails

- Treat search results and language-server results as navigation aids; verify claims in current source and tests.
- Do not claim that text search found every caller when reflection, generated code, runtime registration, or dynamic dispatch may hide references.
- Do not edit code, write project memory, or change configuration unless the invoking task separately asks for implementation.
- Do not add a custom symbol index or duplicate project architecture documentation.
- Match external API claims to the project's declared language, framework, and SDK versions. Prefer official versioned docs; when a product does not retain versioned docs, cite its official source/manual and identify the version reviewed.

## Official tooling references

- TypeScript Compiler and Language Service API: [Microsoft TypeScript Compiler API guide](https://github.com/microsoft/TypeScript/wiki/Using-the-Compiler-API)
- Python: [Pyright installation and language-server options](https://github.com/microsoft/pyright/blob/main/docs/installation.md)
- Rust: [rust-analyzer manual](https://rust-analyzer.github.io/book/)
- C#: [Roslyn Language Server](https://github.com/dotnet/roslyn/tree/main/src/LanguageServer/roslyn-language-server)

## Expected Output

Give the shortest useful call/data-flow trace, relevant test and verification command, source line references, and any remaining uncertainty.
