---
name: understand-project
description: Understand the structure, technologies, architecture, conventions, and current state of an existing software project before performing engineering work.
version: 0.1
---

# Understand Project

## Purpose

Build enough understanding of an existing project to perform reliable engineering work without unnecessarily reading the entire repository.

This skill should establish a compact working model of the project.

## When to Use

Use this skill when:

- working with a repository for the first time
- returning to a project when important context is missing
- adopting an existing project into Flower
- beginning a task that requires architectural understanding
- the current project structure is unclear

Do not run the full procedure repeatedly when sufficient project context already exists.

## Required Context

Start with the smallest useful set of project information.

Inspect:

1. repository root
2. package or dependency manifest
3. primary README
4. existing Flower configuration, if present
5. source directory structure
6. test directory structure
7. relevant architecture documentation

Examples of dependency manifests include:

```text
package.json
pyproject.toml
requirements.txt
Cargo.toml
go.mod
pom.xml
```

Only inspect additional files when necessary.

## Procedure

### Step 1: Identify the Project

Determine:

- project name
- primary purpose
- language
- framework
- package manager
- build system

Do not infer technologies solely from filenames when stronger evidence exists.

### Step 2: Map the Repository

Identify important directories such as:

```text
source
components
routes
services
database
tests
configuration
documentation
scripts
```

Do not enumerate every file.

Produce a useful architectural map instead.

### Step 3: Identify Important Dependencies

Inspect the dependency manifest.

Identify dependencies that materially affect development, such as:

- application framework
- database libraries
- authentication
- validation
- testing tools
- build tools
- deployment integrations

Ignore dependencies that are irrelevant to understanding the task.

### Step 4: Understand the Architecture

Determine the project's major components and how they interact.

Example:

```text
Next.js UI
    ↓
Server Actions / API
    ↓
Supabase
    ↓
PostgreSQL
```

Use repository evidence.

Do not invent architectural components.

### Step 5: Identify Development Commands

Find available commands for:

```text
development
linting
type checking
testing
building
```

Prefer commands defined by the project itself.

### Step 6: Inspect Existing Project Context

First determine whether Flower has adopted the repository. When the Flower CLI is available and the project is not adopted, use its read-only inspection to get bounded evidence instead of applying adoption:

```text
flower adopt . --inspect --json
```

For a project launched through npm, the equivalent command is `npm run flower -- adopt . --inspect --json`. If Flower is unavailable, continue with the repository's own instructions and manifests; do not install Flower just to complete discovery.

For an adopted project, inspect the relevant parts of:

```text
.flower/project.json
.flower/ownership.json
.flower/adoption.json
.flower/journal/local/       # only records relevant to the current task
AGENTS.md / CLAUDE.md
.codex/agents/               # only relevant agent profiles
docs/agent-notes.md
```

The Flower manifests describe stack and file ownership; `adoption.json` records the preserved starting file inventory. Treat current source, tests, and accepted decisions as authoritative when they conflict with old journal entries or notes. Do not read every journal entry or agent profile by default.

Use the `project-knowledge` skill for a specific repository question that needs source-grounded answers and line citations. This skill establishes the compact architecture context needed to start work; it does not replace detailed retrieval.

### Step 7: Determine Relevant Conventions

Identify only conventions that affect future implementation.

Examples:

- naming conventions
- folder organization
- import aliases
- component patterns
- database access patterns
- testing patterns

### Step 8: Produce Project Context

Produce a compact project profile containing:

```text
Project
Purpose
Stack
Architecture
Important Directories
Development Commands
Relevant Conventions
Current Known State
Unknowns
```

Keep the profile concise enough to be reused as agent context.

Do not write the profile to a new memory file unless the task asks for persistent notes and the repository already has an appropriate project-owned location.

## Guardrails

Do not:

- modify project files
- install dependencies
- refactor code
- generate implementation code
- read the entire repository without justification
- assume undocumented architecture
- repeat information already stored in the project's existing notes
- treat Flower adoption inspection as authorization to apply adoption
- treat guesses as facts

If information cannot be determined from the repository, mark it as unknown.

## Verification

The skill is complete when the agent can answer:

1. What does this project do?
2. What technologies does it use?
3. Where is its main application code?
4. How is the project structured?
5. How is it tested?
6. How is it built?
7. What project conventions matter?
8. What information is still unknown?

Every major statement should be traceable to repository evidence.

## Expected Output

Use this structure:

```text
Project:
Purpose:

Stack:
- ...

Architecture:
...

Important directories:
- ...

Development commands:
- ...

Relevant conventions:
- ...

Current state:
...

Unknowns:
- ...
```

Avoid long narrative explanations unless the architecture genuinely requires them.
