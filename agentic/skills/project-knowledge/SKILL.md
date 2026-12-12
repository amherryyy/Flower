---
name: project-knowledge
description: Answer project questions using current repository sources with citations, provenance, and clear separation from historical or inferred claims.
---

# Retrieve Project Knowledge

## Purpose

Ground engineering answers in durable project evidence instead of conversation memory or unsupported assumptions.

## When to Use

- A task depends on architecture, ownership, project direction, prior decisions, or current verification status.
- A developer asks why a behavior exists or where a project capability is implemented.
- Knowledge must survive beyond the current agent session.

## Required Context

- The exact question and relevant terms, symbols, paths, or behavior.
- Current Git branch and commit when freshness matters.
- Canonical manifests, source, tests, accepted decisions, and project-owned notes as applicable.

## Procedure

1. Search tracked files with `rg` or `git grep` using concrete symbols, phrases, and likely paths.
2. Read only the matching source and its nearby tests or accepted decision.
3. Prefer current code and validated manifests for current behavior; use accepted ADRs for intent and label superseded decisions as historical.
4. Cross-check important claims against a second source such as a test, workflow, schema, or Git history.
5. Cite each material claim with a repository path and line number; record branch/commit when changes over time matter.
6. Mark uncertainty and distinguish directly observed facts from inference.
7. Persist a fact only when it will help future work, is not already maintained elsewhere, and can be kept accurate. Add it to the existing project-owned `docs/agent-notes.md`; do not create a parallel memory store.

## Guardrails

- Do not load the whole repository when targeted search is sufficient.
- Do not treat agent conversation, unverified comments, or old reports as canonical project state.
- Do not copy secrets, personal data, prompts, or machine-specific paths into notes.
- Do not build an embeddings or vector index unless repeated use demonstrates that lexical retrieval is inadequate.

## Verification

- Each answer has traceable source references.
- Conflicts between current code, tests, decisions, and old reports are surfaced rather than silently blended.
- New persistent notes add a useful fact and point to its canonical source.

## Expected Output

Answer with concise claims, source path/line references, the commit or retrieval context when relevant, and clearly labeled uncertainty.
