# ADR 0051: Private Local Development Distribution

## Status

Accepted.

## Context

Flower is currently intended for the owner's personal development and commissioned projects. There is no current goal to publish Flower for general npm consumption. Public registry release work introduced namespace and account-authentication tasks without helping this intended workflow.

Flower already runs from its repository checkout, and its private npm workspaces support deterministic local builds and package-boundary smoke checks.

## Decision

- Keep the kernel and CLI as private npm workspaces under their current local package names.
- Use Flower from its repository checkout or local workspace; do not require a public npm registry package for project creation, adoption, validation, or verification.
- Keep build, package smoke, diagnostics, and cross-platform local verification in F8. Public publication, registry trusted publishers, and public-release provenance are out of scope for the current roadmap.
- Preserve the first certified application profile as TypeScript, Next.js, npm, Supabase, GitHub Actions, and Vercel.
- Allow projects to declare direct verification commands for tests, type checking, lint, and build in `.flower/verification.json`. This is a generic command interface, not a claim that Flower initializes or certifies every stack.
- Keep Flower's project model stack-neutral, but do not build broad language adapters until a real project needs them. Add each additional language/framework profile with its own template, module compatibility, and conformance evidence.
- Revisit public distribution only through a future decision based on an explicit need to use Flower outside its private development environment.

## Consequences

- No npm organization publisher, public release workflow, or registry credentials are needed for current Flower use.
- The private workspace guard prevents accidental registry publication while preserving local packing and installation tests.
- F8 can be completed against local project use rather than public release milestones.
- Project-declared commands extend verification to other languages, while the first certified web profile remains the only integrated initialization path.

## Supersedes

This decision supersedes the public publication and registry-distribution requirements for F8 in ADR 0041, ADR 0046, and ADR 0050. It does not change their historical findings, the first certified stack, or F9's hosted Supabase and deployment scope.

## Review triggers

Review when Flower must be used from a machine or project that cannot access the local repository, when another developer needs an independently versioned CLI, or when a concrete non-TypeScript project demonstrates a language-profile requirement.
