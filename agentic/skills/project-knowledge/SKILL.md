---
name: project-knowledge
description: Find and verify current repository facts, decisions, and durable engineering context with source citations.
version: 0.2
---

# Retrieve Project Knowledge

## Purpose

Answer project questions from current repository evidence and preserve only durable, verified knowledge in the project's existing notes.

## When to Use

- A task depends on architecture, ownership, project direction, prior decisions, or verification status.
- A developer asks why a behavior exists or where a capability is implemented.
- The answer must distinguish current state from history, inference, or a version-sensitive external fact.

Use `code-intelligence` to trace a concrete symbol or behavior. For version-sensitive external claims, inspect declared versions and consult the official-source guidance and `technical-doc-researcher` agent when available.

## Required Context

- The exact question and any relevant symbols, paths, or behavior.
- The current branch and commit when changes or freshness matter.
- Relevant manifests, source, tests, accepted decisions, verification records, and project-owned notes.

## Procedure

1. Classify the question as current behavior, historical rationale, project direction, or external version-specific behavior. Check Git state if the worktree may differ from the committed baseline.
2. If Flower's CLI is available, search with `flower knowledge search --project . --query "..." --json`. Use `--fuzzy` for spelling variation, not as semantic proof. Rebuild a missing or stale tracked-file index with `flower knowledge index --project .`.
3. Search is a locator, not evidence by itself. Open the current cited lines and cross-check relevant tests, manifests, decisions, or verification records. If indexing omits relevant untracked work, read only the explicitly relevant paths; do not index all untracked content by default.
4. If exact terms miss, expand with vocabulary found in the repository: user-facing names, related symbols, test names, error codes, and decision titles. Use `rg` or `git grep` for direct searches and `git log -S`/`git blame` for historical questions.
5. Prefer current code, configuration, and passing behavior tests for current-state claims; use accepted decisions for intent and the latest applicable audit for verification status. Treat old notes and journals as leads, not current truth. Report conflicts explicitly.
6. For external version-specific facts, read versions from manifests and lockfiles. Consult the version-aware technical-source catalog when present; prefer official documentation for the matching release. If only current docs exist, name the version reviewed and state compatibility uncertainty. Use the `technical-doc-researcher` agent for focused source gathering when available.
7. Persist a fact only if it is verified, durable, useful across sessions, and not maintained elsewhere. Add a brief source-linked note to `docs/agent-notes.md` only when the task or developer asks to retain it. Never save transcripts, secrets, personal data, temporary state, or machine-specific paths.

## Guardrails

- Do not load the whole repository when a focused search is enough.
- Do not treat search ranking, agent conversation, unverified comments, or old reports as canonical state.
- Preserve user-owned and untracked work; inspect it only when relevant.
- Do not create a parallel memory store or automatically write notes.
- Do not infer that a fact is absent from a lexical search result.

## Verification

- Reopen cited sources at the current revision and confirm their line ranges.
- Check conflicting or historical sources against the current implementation and tests.
- For notes, verify each retained statement against its linked source and remove redundant facts.

## Expected Output

Give concise claims with repository paths and line references, branch/commit when relevant, source status (current, historical, or inferred), and unresolved uncertainty.
