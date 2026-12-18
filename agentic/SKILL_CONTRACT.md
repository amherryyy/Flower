# Flower Skill Contract

A Flower skill is a reusable engineering procedure that guides the primary coding agent through a specific type of task.

A skill should answer:

1. When should this skill be used?
2. What information does the agent need?
3. What steps should the agent follow?
4. What should the agent avoid?
5. What output should the agent produce?
6. How should the result be verified?

## Required Structure

Every `SKILL.md` should contain:

```text
Metadata
Purpose
When to Use
Required Context
Procedure
Guardrails
Verification
Expected Output
```

## Metadata

Each skill begins with:

```yaml
---
name: skill-name
description: Short explanation of when this skill should be used.
version: 0.1
---
```

Keep metadata minimal.

Do not add fields unless Flower actually needs them.

## Purpose

Explain what engineering problem the skill solves.

The purpose should be short and specific.

## When to Use

Describe situations where the skill should activate.

Example:

```text
Use when:
- entering an unfamiliar repository
- beginning work on an existing project
- important project context is missing
```

## Required Context

Specify only the context needed by the skill.

Example:

```text
- repository structure
- package manifest
- README
- relevant architecture documentation
```

Do not automatically load the entire repository.

## Procedure

Provide a clear sequence of engineering actions.

The procedure should be deterministic where possible.

Example:

```text
1. Inspect repository root.
2. Identify language and framework.
3. Inspect dependency manifest.
4. Locate source and test directories.
5. Read relevant documentation.
6. Summarize architecture.
```

## Guardrails

State what the agent should not do.

Example:

```text
- Do not modify files.
- Do not guess technologies.
- Do not inspect unrelated files unnecessarily.
```

## Verification

Explain how the agent confirms that the skill was completed properly.

Verification should prefer observable evidence rather than model confidence.

## Expected Output

Define a compact output format.

This prevents the agent from producing unnecessary long explanations.

## Design Rules

Flower skills should follow these principles:

- One skill should solve one meaningful class of engineering work.
- Prefer procedures over long explanations.
- Prefer relevant context over maximum context.
- Prefer deterministic checks over AI judgment.
- Avoid duplicating instructions already defined globally.
- Keep skills portable across AI providers.
- Do not create a new skill until repeated use demonstrates a need for it.