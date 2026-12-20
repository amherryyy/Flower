---
name: web-design
description: Shape and verify web interfaces using the current project’s visual identity and only the design guidance relevant to the task.
version: 1.1
---

# Design and Verify Web Interfaces

## Route by task

Read this entrypoint first. Do not load every reference automatically.

- For a new product, unclear visual direction, or a request to make the UI feel distinctive, read `references/design-intelligence.md`.
- For implementing a page, component, or responsive flow, read `references/frontend-design.md`.
- For reviewing existing UI, read `references/design-review.md`.
- For browser checks, screenshots, and accessibility automation, read `references/visual-verification.md`.
- For motion, touch interaction, icon selection, realistic stress testing, or incorporating confirmed design corrections, read `references/interaction-design.md`.
- Combine only the references needed for the current task.

Use the repository’s `DESIGN.md`, existing components, content, and user brief as the product’s visual authority. If none exists, make a task-specific proposal and state the assumptions; do not impose a universal Flower aesthetic. Never reproduce another product pixel-for-pixel or copy assets without documented rights.

## Evidence and iteration

Inspect the current route and implementation first. Make a coherent, purposeful composition; keep responsive layout, keyboard behavior, visible focus, semantic structure, contrast, loading, empty, error, and success states in scope. Use the project’s available browser and accessibility tools. Capture representative screenshots, inspect them at narrow and wide viewports, correct visible defects, and report which checks ran. Automated accessibility checks do not replace visual inspection or assistive-technology testing.

Avoid default-looking compositions and generic filler by making choices from the actual product: its audience, content, workflow, and existing identity. These are prompts to investigate, not rules that ban familiar patterns, colors, typography, or common layouts when they fit the brief.

## Limits

- Do not install browser tooling unless it is declared by the project or the user authorizes the installation.
- Do not send source code, screenshots, prompts, or private content to remote design services.
- Do not claim visual quality, WCAG conformance, productivity savings, or complete screen-reader coverage from a single automated result.
- Preserve existing ownership, security, and approval rules.
