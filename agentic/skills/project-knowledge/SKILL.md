---
name: project-knowledge
description: Find current repository facts, durable decisions, and source-linked project memory.
version: 1.0
---

# Retrieve and Maintain Project Knowledge

## Purpose

Answer engineering questions from current repository evidence and durable project memory. Keep temporary task state separate from facts worth retaining across sessions.

## Procedure

1. Check the current branch, commit, and worktree state when freshness matters.
2. Search durable memory first with: flower memory search --project . --query "question". Inspect each cited source path and line range. Treat stale entries as leads; verify them against current source, tests, configuration, or accepted decisions.
3. Search repository knowledge with flower knowledge search --project . --query "question" --json. Rebuild a missing or stale lexical index with flower knowledge index --project ..
4. Use the source-cited lexical results to locate current evidence. Do not describe retrieval as semantic or exhaustive; inspect the cited source before answering.
5. Prefer current code, configuration, tests, accepted decisions, and recent verification records for current-state claims. Cite exact paths and lines. Distinguish observed behavior, historical rationale, and inference.
6. Read external versions from project manifests and lockfiles. Consult official version-matched references; use technical-doc-researcher for focused version-sensitive research.
7. Add memory only when the user asks to retain a durable, verified fact. Use flower memory add --project . --content "short fact" --source path --start-line N, adding --end-line or --tag only when useful. Verify the source first. Never save secrets, personal data, copied documentation, temporary status, or machine-specific paths.
8. List, search, and remove memory with the matching flower memory subcommands. Remove or correct entries when their cited source is deleted, changed, or superseded.

## Guardrails

- Search results locate evidence; they do not prove a claim.
- Do not automatically write notes or memory after ordinary tasks.
- Keep repository and query content local. Do not upload project data to hosted embedding or search services.
- Do not index untracked files wholesale. Include only explicitly relevant paths.
- Do not duplicate facts already maintained in a canonical decision or manifest.

## Verification

Reopen every cited source at the current revision. Confirm that memory citations resolve to the expected lines and report stale entries explicitly.
