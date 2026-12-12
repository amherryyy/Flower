---
name: implement-feature
description: Implement a scoped software feature with the smallest useful change, meaningful tests, and verified behavior.
---

# Implement a Feature

## Purpose

Deliver the requested behavior while preserving the project's architecture and existing guarantees.

## When to Use

- A user requests new or expanded product behavior.
- The feature spans more than a single obvious correction.

## Required Context

- The request and acceptance behavior.
- Relevant project manifest, ownership rules, source, tests, and accepted decisions.
- Existing verification commands for the affected area.

## Procedure

1. Find the current behavior and identify the smallest code path that owns it.
2. Check the relevant ownership and security rules; inspect only nearby decisions and tests.
3. State the expected behavior as observable outcomes before editing.
4. Implement the smallest compatible change using existing abstractions.
5. Add or update a focused test that fails for the old behavior and passes for the new one.
6. Run focused checks, then broader checks when the change crosses package or security boundaries.
7. Review the diff for unrelated changes and report evidence, limits, and follow-up work.

## Guardrails

- Do not redesign neighboring systems to make the feature more general.
- Do not weaken assertions or hide failed checks.
- Use native agent permissions for ordinary edits; follow Flower approval steps when a Flower-managed operation requires them.
- Do not edit generated files directly; update their canonical source and regenerate them.

## Verification

- Confirm the new behavior through a focused automated test or repeatable smoke check.
- Run the affected type, lint, build, and security checks that the repository already provides.
- Distinguish checks that passed from checks that could not run.

## Expected Output

Summarize the behavior added, changed files, verification evidence, and material limitations.
