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
- A task needs repository facts across files; use `code-intelligence` when it specifically requires tracing a symbol through definitions, callers, data flow, and tests.

## Required Context

- The exact question and relevant terms, symbols, paths, or behavior.
- Current Git branch and commit when freshness matters.
- Canonical manifests, source, tests, accepted decisions, and project-owned notes as applicable.

## Procedure

1. Decide whether the question is about current behavior, historical rationale, or a version-sensitive external fact. Record the current branch and commit when freshness matters.
2. When Flower is adopted and its CLI is available, use `flower knowledge search --project . --query "..." --json` to find ranked passages with source paths, line ranges, authority labels, and index freshness. Use `--fuzzy` for likely spelling errors, not as a substitute for semantic paraphrase understanding. Rebuild a missing or stale index with `flower knowledge index --project .`; the index is local and ignored. By default only tracked source and documentation are indexed. Use `--include-untracked` only when the task requires work in progress and the repository content is trusted.
3. Treat search hits as leads, not answers: open the current file at the cited lines, then cross-check the relevant test, decision, workflow, manifest, or verification record. If the CLI is unavailable, search tracked files with `rg` or `git grep`, starting with exact terms, symbols, error codes, and likely paths.
4. If exact-term search misses or returns weak matches, expand from vocabulary found in the repository: feature names, user-facing labels, related symbols, test names, error codes, and decision titles. Try case-insensitive or pattern searches before concluding that evidence is missing. A lexical index can help with terms and small spelling variations; it does not establish that a paraphrase is equivalent or that missing evidence does not exist.
5. For historical rationale, use `git log -S'<symbol or phrase>' -- <path>` or `git log -G'<pattern>' -- <path>` and inspect relevant lines with `git blame`. Treat history as evidence of what changed, not proof that the old behavior is still current.
6. Rank evidence for current claims: current source/configuration and passing tests first; accepted decisions for design intent; the latest applicable audit or verification record for status; old notes and journals as historical leads. When they conflict, state the conflict and which source governs the answer.
7. For version-sensitive external behavior, first inspect the language, framework, SDK, and dependency versions declared in project manifests and lockfiles. Search the vendor or upstream project's official documentation for the matching version and cite the exact page and version. If the project only publishes current documentation, use its official source/manual and state the version you checked; do not silently substitute the latest behavior for an older project. Avoid downloading or indexing whole external documentation sites when a small set of cited pages answers the question.
8. Cite each material claim with a repository path and line number; include the branch/commit and external documentation version or URL when relevant. Mark uncertainty and distinguish observation from inference.
9. Persist only a verified, durable fact that will help future work and is not maintained elsewhere. Add it to the existing project-owned `docs/agent-notes.md`, link its canonical source, and keep the note brief. Do not create a parallel memory store.

## Guardrails

- Do not load the whole repository when targeted search is sufficient.
- Do not treat agent conversation, unverified comments, or old reports as canonical project state.
- Do not copy secrets, personal data, prompts, or machine-specific paths into notes.
- Do not build an embeddings or vector index unless repeated use demonstrates that lexical retrieval is inadequate.

## Verification

- Each answer has traceable source references.
- Conflicts between current code, tests, decisions, and old reports are surfaced rather than silently blended.
- New persistent notes add a useful fact and point to its canonical source.
- If evidence is missing, the answer says which searches and authoritative sources were checked instead of filling gaps with plausible guesses.

## Expected Output

Answer with concise claims, source path/line references, the commit or retrieval context when relevant, and clearly labeled uncertainty.
