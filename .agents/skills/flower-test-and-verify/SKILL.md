---
name: test-and-verify
description: Select and run proportionate software checks, then report what they actually prove and what remains unverified.
---

# Test and Verify

## Purpose

Turn implementation claims into direct, repeatable verification evidence.

## When to Use

- A code change needs regression or integration verification.
- A CI failure or verification gap needs diagnosis.
- A readiness or closeout report must distinguish evidence from assumptions.

## Required Context

- Changed paths and the behavior they are meant to preserve or add.
- Existing test, typecheck, lint, build, security, and smoke commands.
- Supported platform and toolchain requirements.

## Procedure

1. Map each acceptance claim to the command or test that can prove it.
2. Run the narrowest relevant checks first; expand to repository-wide checks when required by scope.
3. Check that integration commands actually executed their target work, not just that the process exited successfully.
4. Inspect output and exit status; identify skipped tests, missing result counts, and environment blocks.
5. Run cross-platform CI when platform behavior is part of acceptance.
6. Report exact commands, counts or artifacts, platform, and limits.

## Document and Import Evaluation

- Prefer native PDF text or spreadsheet-cell extraction before OCR. For workbooks with repeated or staggered side-by-side tables, test each table block independently instead of flattening rows across the sheet.
- Evaluate row detection and each important field separately; report completeness separately from exact-match accuracy. Use sanitized fixtures for committed regressions and keep authorized private source records out of fixtures, logs, screenshots, and reports. Reserve a representative example for a final held-out check when practical.
- For targeted OCR retries or preprocessing variants, compare held-out field-level exact-match gains with end-to-end processing time and review corrections; keep an extra pass only when it provides a measured, useful improvement.
- Never turn missing or uncertain academic data into a confident value. Check false-positive rows as well as missed rows and preserve a correction path in the user-facing review.

## Guardrails

- Never weaken tests or change assertions merely to make the run pass.
- Never call a build a runtime test or a zero-test run a successful test run.
- Preserve operating-system security controls and report restrictions accurately.
- Do not add a new test framework when existing tools provide the required evidence.

## Verification

- Every reported pass maps to an observed result.
- Failed, skipped, blocked, or incomplete checks remain explicit.
- The verification commands match the changed behavior and supported toolchain.

## Expected Output

Provide a compact check matrix with command, result, platform, and any remaining limit.
