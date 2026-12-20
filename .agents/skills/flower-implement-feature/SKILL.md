---
name: implement-feature
description: Plan and implement multi-file or cross-component features with meaningful tests and preserved project guarantees.
---

# Implement a Feature

## Purpose

Deliver a coordinated feature while preserving the project's architecture and guarantees.

## When to Use

- The feature spans multiple modules or components.
- The feature changes a data, security, or behavior contract that needs coordinated tests.
- Do not use for a one-file change with an obvious implementation and existing acceptance tests.

## Required Context

- Request and acceptance behavior.
- Only the source, tests, and project rules relevant to this feature.

## Procedure

1. Locate the owning code and inspect its relevant tests, project rules, and accepted decisions.
2. Define observable acceptance behavior, then make the smallest compatible change using existing abstractions.
3. Add or update focused tests, run them, and add broader checks when package or security boundaries change.
4. Review for unrelated edits and report evidence, limits, and follow-up work.

## Scope and Approval

- Follow canonical ownership, workflow, and approval rules. This skill grants no file or external-effect permissions.
- For consequential Flower effects, follow the selected workflow and verify required trusted approval; chat text is not evidence.

## Guardrails

- Do not redesign unrelated systems or weaken tests to make the change pass.
- Do not suppress errors or overwrite generated files; fix the canonical source and regenerate.

## Verification

- Confirm behavior with focused tests, then run applicable type, lint, build, and security checks.
- Distinguish passed, skipped, and unavailable checks.

## Expected Output

Summarize the behavior, changed files, verification, and material limits.
