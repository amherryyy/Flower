---
name: engineering-automation
description: Plan and run bounded project verification with digest-bound commands, timeouts, and measured results.
version: 1.0
---

# Run Engineering Tasks Safely

## Purpose

Run the checks a project declares, report evidence and elapsed time, and keep task automation bounded to the selected project.

## Procedure

1. Inspect branch and worktree state before running checks when local changes matter.
2. Preview the verification plan with flower engineering plan --project . --json. The `plan` subcommand always plans verification and does not accept a `--task` option. Review the step IDs and unavailable checks.
3. Run flower engineering verify --project . --json. Set --timeout-ms only when a longer per-step limit is justified.
4. The CLI binds the plan to detected package scripts and verification configuration. If those change, make a fresh plan rather than forcing the old one.
5. Review the result status, each check's exit code and elapsed time, skipped checks, and total duration. The report omits command output content and repository paths.
6. If a check fails, inspect its real output by rerunning the specific project check when authorized. Diagnose and fix the underlying engineering issue; do not repeatedly rerun the whole suite without a reason.
7. Report what passed, failed, timed out, or was unavailable. Distinguish local checks from hosted CI and never claim more coverage than ran.

## Guardrails

- This command runs project-declared npm scripts or explicitly configured verification commands; it does not modify application code or automatically repair failures.
- Commands run without shell interpolation, from the selected project root, with a per-step timeout.
- Do not run package install, migrations, release, publish, or destructive tasks as part of verification unless separately authorized.
- Never copy raw stdout/stderr, secrets, or private task output into persistent memory or benchmark fixtures.
- Ask before expanding the selected check scope or changing project configuration.

## Verification

Use the recorded engineering-task result and current project state as evidence. Report timings and skipped checks alongside pass/fail status.
