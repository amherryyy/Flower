---
name: fix-bug
description: Reproduce and diagnose a software defect, apply a narrow correction, and prevent regression with a test.
---

# Fix a Bug

## Purpose

Correct a demonstrated defect without masking its cause or changing unrelated behavior.

## When to Use

- A user reports incorrect, failing, or inconsistent behavior.
- A test, runtime trace, or CI result identifies a regression.

## Required Context

- Reproduction steps, failing command, error, or expected-versus-actual result.
- The owning code path, related tests, and relevant project decisions.

## Procedure

1. Reproduce the issue with the narrowest available test or command.
2. Capture the actual failure and separate product defects from environment restrictions.
3. Trace the responsible code and determine the smallest root cause supported by evidence.
4. Add a regression assertion before or with the correction.
5. Make the narrow fix and rerun the reproducer.
6. Run adjacent regression checks and inspect the diff for unrelated changes.
7. Report the cause, correction, evidence, and any remaining uncertainty.

## Guardrails

- Do not infer success from a zero exit code if the command may have skipped its work.
- Do not remove assertions, broaden exclusions, or weaken security controls to get a green run.
- Do not classify an operating-system execution restriction as an application defect without evidence.
- Use native agent permissions for routine work and the Flower workflow only when a Flower-managed operation requires it.

## Verification

- The original failure is reproduced before the fix when feasible.
- A focused regression check demonstrates the corrected behavior.
- Relevant neighboring checks pass, or their exact blocker is recorded.

## Expected Output

State the reproduced failure, root cause, minimal correction, test evidence, and remaining limits.
