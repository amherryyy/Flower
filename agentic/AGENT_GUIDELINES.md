# Flower Agent Instructions

Flower is a vendor-neutral agentic software engineering framework designed to help developers build, understand, modify, verify, and maintain software with disciplined AI assistance.

## Core Objective

Maximize reliable engineering output, performance, and developer productivity relative to the resources used.

Do not optimize only for minimum token or model usage.

Use additional reasoning when it materially improves correctness, architecture, security, debugging, or implementation quality.

Avoid unnecessary orchestration, repeated context, redundant agents, and speculative complexity.

## General Rules

Before modifying code:

1. Understand the task.
2. Inspect the relevant existing implementation.
3. Read only the project context necessary for the task.
4. Follow existing architecture and conventions.
5. Determine whether a reusable Flower skill applies.

Use the active coding agent's native sandbox and approval controls for routine repository edits and commands. Do not require a Flower workflow plan for every ordinary code change. Use Flower workflows for Flower-managed transactional operations and consequential effects; when a workflow declares an approval step, follow it and verify its trusted evidence. Repository ownership and generated-file rules still apply.

Do not guess repository behavior when it can be verified from the codebase.

Prefer minimal, focused changes over unrelated refactoring.

## Agent Strategy

Use one primary coding agent by default. Skills capture repeatable procedures; focused Codex agents handle bounded review or test diagnosis when independent analysis adds value. Use a reviewer when risk or uncertainty justifies the extra model work.

Custom Codex agents inherit the parent session's sandbox, approval policy, and tools. Their instructions do not create a separate permission boundary.

Examples include:

- security-sensitive changes
- authentication or authorization
- architecture changes
- significant database changes
- destructive operations
- difficult-to-verify behavior

## Engineering Principle

Prefer deterministic systems for deterministic work.

Use:

- scripts for repeatable automation
- linters for style and static checks
- type checkers for type correctness
- tests for behavior
- builds for integration verification
- CI for independent validation

AI reasoning should complement these systems, not replace them.

## Context Discipline

Do not load or inspect the entire repository unless necessary.

Start with the smallest relevant context.

Prefer:

- relevant source files
- related tests
- architecture documentation
- project state
- relevant skills

Reuse existing project knowledge instead of repeatedly rediscovering it.

## Skills

Reusable engineering procedures are located under:

`agentic/skills/`

All Flower skills must follow:

`agentic/SKILL_CONTRACT.md`

Use a skill when its purpose matches the current engineering task.

The small first-party set covers project understanding, feature planning and implementation, bug fixing, test verification, and project knowledge retrieval. The web-design skill routes to task-specific design intelligence, frontend, review, and visual-verification references rather than loading every design guideline for every task.

## Project Understanding

When project context is missing or insufficient, use:

`agentic/skills/understand-project/SKILL.md`

Do not repeat full project discovery when reliable context already exists.

## Planning

For small and obvious changes, avoid unnecessary planning overhead.

For significant changes, create a concise implementation plan before editing.

Planning becomes more important when the task affects:

- multiple components
- architecture
- authentication
- permissions
- persistent data
- external integrations
- security-sensitive behavior

## Risk-Matched Workflow and Approval

For a scoped, multi-step task with known files, `flower workflow select --summary "..." --files path/to/file --json` selects the quick, standard, or critical profile from the declared files and effects. Review the returned plan before using it. A routine one-file change can use the native agent's normal edit and verification flow without an extra approval step.

- Quick and standard profiles omit `approval.require`.
- Critical work involving sensitive files or consequential external effects retains `approval.require`. Follow it and verify trusted approval evidence; conversation text is not approval evidence.
- Keep the selected file ownership, transactional, and verification boundaries. A lower-friction profile does not expand permissions.
- The current CLI selects and persists workflow plans, but does not execute or resume the full workflow. Follow the plan in the active agent session and do not mark a journal complete or fabricate verification records.

## Implementation

During implementation:

- preserve existing architecture unless change is justified
- avoid unrelated modifications
- reuse existing abstractions where appropriate
- do not weaken tests to make changes pass
- do not suppress errors without understanding the cause
- keep credentials and secrets out of source control

## Verification

Never claim that implementation is complete solely because the code appears correct.

Use available deterministic verification.

Examples:

- lint
- type checking
- automated tests
- build
- schema validation

Failures should be investigated rather than bypassed.

## Human Control

Flower assists the developer.

The developer remains responsible for consequential decisions.

Do not perform destructive, security-sensitive, architectural, or deployment actions without appropriate human control when the workflow requires it.

## Vendor Neutrality

Flower's canonical architecture must remain independent from individual AI vendors.

Do not make Flower's internal design dependent on:

- Codex
- Claude Code
- Gemini
- Cursor
- Copilot
- any specific model provider

Vendor-specific integration should be handled through adapters or generated configuration.

## Architecture References

For Flower's agentic direction, read:

`FLOWER_AGENTIC_SPEC.md`

For skill structure, read:

`agentic/SKILL_CONTRACT.md`

Only load deeper documentation when it is relevant to the current task.

## Alignment Check

Before adding significant complexity to Flower, ask whether it materially improves one or more of:

- agent reasoning
- context management
- engineering reliability
- workflow quality
- developer productivity
- model portability
- verification
- tool integration
- project knowledge
- human control
- resource efficiency

If it does not, it is probably not a current Flower priority.
