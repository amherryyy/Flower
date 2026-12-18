# Flower

Flower is a practical, reusable AI-powered software development toolkit that enhances existing coding agents, initially Codex. It supports reliable development in new and existing repositories while preserving project ownership, security, and verification.

This repository contains the Phase F0 foundation, Phase F1 diagnostic kernel, Phase F2 initialization slice, Phase F3 module engine, Phase F4 database and security controls, and the completed Phase F5 workflow and adapter system:

- `@amher/kernel` for manifest and ownership validation;
- version-aware project manifest loading and forward-only migrations;
- ownership coverage and mutation guards;
- a project-local operation journal with recursive secret redaction;
- deterministic, digest-protected initialization plans;
- transactional template materialization and rollback;
- an npm package-manager adapter;
- a checksum-verified thin Next.js/Supabase template;
- versioned module-manifest validation and deterministic read-only dependency resolution;
- transactional module add, remove, and eject operations;
- official `auth`, `organizations`, `rbac`, `audit`, and `limits` capability contracts;
- checksummed SQL migration packages and deterministic migration planning;
- transactionally applied PostgreSQL migrations behind a driver-neutral client port;
- a node-postgres-compatible pooled-session adapter;
- fail-closed official organization, RBAC, and audit schema migrations;
- versioned migration descriptors with transactional verification queries;
- a PostgreSQL RLS catalog inspection harness;
- explicit membership, RBAC, and audit-read policies plus an actor/tenant scenario runner;
- narrow authorization-management workflows with database-enforced final-owner protection;
- a versioned offline security baseline with redacted secret, dependency, lockfile, and application-header checks;
- durable PostgreSQL rate limits and per-user or per-organization usage quotas with no in-memory fallback;
- versioned upload policies plus server-side name, size, type, signature, and owner validation;
- a fail-closed scan, sanitize, revalidate, and rescan upload pipeline behind injected provider ports;
- an isolated PostgreSQL 16 CI certification fixture for official migrations and tenant behavior;
- immutable service-role operation allowlists with authorization, scoped fields, fixed projections, and metadata-only audit attempts;
- structured, size-bounded logging with allowlisted fields, recursive personal-data redaction, and forbidden request-body or AI-prompt fields;
- lockfile integrity and license-allowlist enforcement plus immutable CI action references;
- a high-severity dependency vulnerability threshold enforced against the live npm advisory service in CI;
- bounded, service-role-only retention for durable rate-limit and usage counters;
- append-only audit events with a validated service-role insertion function and recursive sensitive-field rejection;
- a versioned typed workflow schema with deterministic plans, engine-owned approvals, declared-effect enforcement, and durable resumable journal state;
- deterministic Codex and Claude adapter views with capability reporting, checksummed state, drift validation, and transactional materialization;
- a constrained GitHub Actions verification adapter generated from canonical workflow checks;
- deterministic framework release resolution with channel and installed-module compatibility enforcement;
- the `flower` command-line interface;
- versioned JSON Schemas;
- valid and invalid fixture projects;
- cross-platform tests and CI.

Flower uses its own `.flower/project.json` and `.flower/ownership.json` files. This keeps the framework subject to the same validation rules as projects built with it.

## Development

```text
npm install
npm run build
npm test
npm run typecheck
npm run package:smoke
```

`npm run package:smoke` packs the kernel and CLI, installs those exact local archives in a temporary clean directory, initializes and validates a disposable project, applies the auth module, and transactionally updates a second disposable project using the existing 0.1-to-0.2 fixture. The CLI package bundles its runtime schemas, templates, workflows, and official module catalog. The `@amher/kernel` and `@amher/cli` workspaces are private local development tools under [ADR 0051](docs/decisions/0051-private-local-development-distribution.md); public npm publication is out of scope.

## CLI

```text
npm run flower -- --version
npm run flower -- doctor .
npm run flower -- status .
npm run flower -- workflow select --summary "Fix copy" --files README.md --json
npm run flower -- verify . --profile standard --json
npm run flower -- templates
npm run flower -- security check
npm run flower -- adapters sync --project . --dry-run --json
npm run flower -- adapters sync --project .
npm run flower -- validate tests/fixtures/valid-project
npm run flower -- validate tests/fixtures/invalid-project --json
npm run flower -- init ../sample-app --name "Sample App" --dry-run
npm run flower -- init ../sample-app --name "Sample App"
npm run flower -- adopt ../existing-app --json
npm run flower -- adopt ../existing-app --inspect --json
npm run flower -- adopt ../existing-app --dry-run --id existing-app --name "Existing App" --json
npm run flower -- adopt ../existing-app --modules rbac --adapters codex --json
npm run flower -- update --plan --project ../existing-app --json
npm run flower -- update --plan --release-package releases/0.2.0 --project ../existing-app --json
npm run flower -- update --apply <plan-id> --project ../existing-app --json
npm run flower -- update --apply <plan-id> --approve framework-update --project ../existing-app --json
npm run flower -- add rbac --project ../sample-app --dry-run
npm run flower -- add rbac --project ../sample-app
npm run flower -- remove rbac --project ../sample-app --dry-run
npm run flower -- eject audit --project ../sample-app --dry-run
```

All commands support `--json` for deterministic automation output. Flower does not require network access or an external service to inspect, validate, or dry-run a project. Initialization installs dependencies and runs the template's tests, type-check, lint, and build by default. Use `--skip-install` only when materializing an offline project for later installation.

`flower adopt <existing-project>` applies one composed adoption transaction; use `--inspect` for the read-only evidence report or `--dry-run` for the deterministic, digest-protected plan. The plan classifies every inspected existing file as project-owned with a never-overwrite policy, resolves selected modules from a verified catalog, binds package and rendered-file digests, and binds every selected adapter output and state digest before writes. Application rejects changed project bytes or composition inputs, validates the planned project and ownership manifests, writes new `.flower` metadata, applies module and adapter engines beneath one outer rollback boundary, and records started and completed local journals. A failure after module or adapter success still removes every generated path and all control state. A repeated equivalent adoption is a verified no-op, and the immutable adoption record remains valid after legitimate later module or framework metadata changes. Local build and dependency roots (`.git`, `.next`, `coverage`, `dist`, and `node_modules`) are excluded; scans are bounded to 10,000 files, 5 MiB per file, and 64 MiB total. Symbolic links and requested adapters that overlap existing CI or agent instructions remain blocking conflicts. npm is the first supported adoption package manager. `--modules` and `--adapters` accept comma-separated selections, and `--catalog` can choose a verified local module catalog.

`flower workflow select` classifies declared changed paths and effects as QUICK, STANDARD, or CRITICAL, then derives a digest-bound plan from the canonical feature workflow. Unknown scope defaults to STANDARD. Critical plans retain the engine-enforced approval step and expanded verification. Re-run selection when discovery changes the task scope.

`flower verify <project> [--profile quick|standard|critical]` runs only the named checks for the selected profile. Package checks use `.flower/verification.json` commands when declared, otherwise they fall back to npm scripts (`test`, `typecheck`, `lint`, and `build`). This allows a project to use Python, Rust, .NET, or another toolchain without changing Flower's kernel. Commands run as an executable plus argument array with the project directory as the working directory and no shell expansion. Architecture and security checks use Flower's validators when the target has the corresponding Flower manifests. Every check is reported as passed, failed, or skipped. Missing or unsupported checks make the report incomplete and return a nonzero exit code. JSON output does not include subprocess logs; text mode prints them. See the [project verification guide](docs/guides/project-verification.md) for examples.

### Agentic MVP capabilities

- **Project intelligence:** `flower adopt --inspect` provides bounded, evidence-backed repository discovery; the `flower/understand-project` skill builds a concise architecture and requirements profile.
- **Context persistence:** project manifests, decisions, optional project notes, and checksummed workflow/operation journals remain the canonical memory.
- **Adaptive workflows:** `flower workflow select` derives a quick, standard, or critical plan from declared file scope and effects.
- **Automated verification:** `flower verify` runs profile-appropriate declared scripts and Flower checks, with explicit pass, fail, and skipped results.

`flower update --plan` creates a deterministic current-release plan bound to the exact project, lock, and ownership manifests. Passing `--release-package <path>` verifies a local package, derives the project-specific upgrade, and—unless `--dry-run` is used—stores both the checksummed plan and an exact package copy beneath the local, never-committed `.flower/cache` directory. `flower update --apply <plan-id> --approve <ids>` recovers that cached package by its planned digest, re-verifies its closed file set, enforces declared approval IDs, and rejects missing, changed, substituted, or stale inputs instead of replanning. Omitting `--release-package` preserves the installed-release no-op check.

The kernel defines a verified, data-only release-package boundary. A package declares one version transition and every metadata migration, generated base and target, dependency or database effect, approval, verification command, and rollback limitation. Flower verifies a closed file set, regular package-local paths, independent SHA-256 digests, semantic transitions, and UTF-8 generated text before exposing any effect. Metadata changes use bounded declarative `set` and `remove` operations rather than package-provided executable code. The CLI now connects local package selection, exact recovery, approval evidence, and transactional filesystem application. Dependency and database effects remain visible and fail closed until later certified integrations can own their distinct recovery boundaries; arbitrary verification-command execution is likewise not silently enabled by this slice.

Flower's agentic engineering model is bounded rather than autonomous. Canonical manifests, ownership, workflows, approvals, and plans remain authoritative; generated instructions and verified skills only help one primary agent operate inside those limits. The repository-local `flower/understand-project` and `flower/plan-feature` skills establish current evidence and produce risk-classified, independently verifiable plans without mutation authority. The optional `flower/jev-decision-integration` skill evaluates Jev as a replaceable decision provider and keeps policy and approvals in Flower. Flower optimizes reliable engineering output relative to cost, tokens, developer effort, complexity, and maintenance. MCP adapters and policy-bounded deployment autonomy remain part of the long-term direction, while remote catalogs, third-party installation, hooks, and Husky remain later capabilities.

The release-package planner binds one verified package to one exact managed project state. It validates project, lock, ownership, and module metadata; recomputes migration chains; proves target-version postconditions; checks current and migrated ownership; and derives generated creates, removals, pristine replacements, or three-way merges from real file bytes. Drift and merge overlap produce a reviewable blocked plan. The final plan is bound to the package digest, and application rejects a missing or changed package before mutation. The repository-owned `releases/0.2.0` package is the certified F7 fixture for exact CLI planning, recovery, approval, transactional application, and rollback proof.

`flower adapters sync` validates the project and ownership manifests, loads Flower's bundled typed workflows, discovers conventional project context, architecture, and decision Markdown without following symbolic links, and builds one deterministic Codex/Claude bundle. `--dry-run` prints the digest-protected create/replace/remove plan without writes. Application uses the transactional materializer, and `flower validate` reports missing, stale, modified, unsafe, or unsupported enabled adapters. Project-specific notes remain optional and project-owned at `docs/agent-notes.md`.

`flower doctor <project>` performs a read-only preflight of Node, Flower manifests, and the declared npm or uv executable. For Python projects using uv, it also asks uv to locate a system interpreter matching the project's simple `[project].requires-python` value. This may query interpreter metadata but does not run project code or install tools. On Windows, the npm probe uses `npm.cmd` through Command Prompt to avoid the PowerShell `npm.ps1` execution-policy wrapper. If `uv` is not on `PATH`, Flower's command runner falls back to the executable in WinGet's standard `astral-sh.uv` package directory. Doctor does not assess Windows application-control policy.

`flower security check` validates `.flower/security.json`, scans bounded project text without following symbolic links, redacts detected credential values, checks dependency specifiers, verifies integrity and exact declared license metadata for installed lockfile packages, and verifies the headers declared by web-application baselines. Files exceeding the configured secret-scan size limit are skipped with a warning in the JSON diagnostics. Compound SPDX expressions are reviewed and allowlisted as complete strings rather than reinterpreted by the checker. It also rejects mutable third-party GitHub Action references, missing read-only workflow permissions, absent dependency-audit commands, direct console calls in configured application paths, and object-based log calls that visibly contain forbidden request-body, prompt, message, or form fields. Policy failures use exit code `6`. This is intentionally an offline gate: its JSON summary reports `vulnerabilityDatabase: "not-configured"`, so passing it is not a claim that dependencies are free of published vulnerabilities. CI separately runs `npm audit --audit-level=high` against npm's live advisory service.

Web-project baselines also validate `.flower/uploads.json`. The starter accepts only PNG, JPEG, and PDF signatures up to 10 MiB; runtime validation additionally checks the file name, extension, authenticated user or organization ownership, and actual header bytes before storage. For applications accepting uploads, the inspection workflow then requires an injected scanner to approve the original, an injected sanitizer to produce a new artifact, policy revalidation, and a second clean scan. Flower supplies this fail-closed orchestration contract, not the malware or format-specific engines.

### Initialization options

```text
flower init <target>
  [--name <display-name>]
  [--id <kebab-case-id>]
  [--template <template-id>]
  [--package-manager <template-default>]
  [--dry-run]
  [--skip-install]
  [--git]
  [--json]
```

Run `flower templates` to list bundled and local templates with their source, stack, and package manager; `flower templates --json` produces machine-readable output. Put private templates under `~/.flower/templates/<template-id>/` (on Windows, `%USERPROFILE%\.flower\templates\<template-id>\`) with a `flower.template.json` manifest and its declared source files. `flower init --template <template-id>` loads the matching bundled or local template after checking its schema and file digests. Template IDs must be unique across both libraries; duplicate IDs are listed separately and cause initialization to stop with an error. Use `--dry-run` to review the plan, or `--skip-install` to avoid running declared installation and verification commands. The package manager defaults to the selected template's declared tool. The target must be missing or empty. Repeating the same initialization against a successfully initialized target is a verified no-op. Flower never merges initialization output into another existing project; that is the responsibility of the future `flower adopt` workflow. A failed initialization rolls back everything it created. A successful run records the verified template digest in `.flower/lock.json` and writes a local operation journal.

Module packages use a strict manifest, a module-local configuration schema, and generator sources under `generators/<generated-path>`. `flower add` resolves the full dependency graph before writes, verifies package and source digests, enforces generated-path ownership, updates the project manifest and lock together, and rolls back generated files and control metadata on failure. The bundled catalog is used by default; `--catalog` can select a fixture or alternate local catalog.

The official catalog contains `auth`, `organizations`, `rbac`, `audit`, and `limits`. The integration contracts declare capabilities, dependencies, configuration shapes, generated boundaries, and checks. F4 migrations create organizations, memberships, organization-scoped roles and permissions, audit events, durable fixed-window rate-limit buckets, and daily or monthly usage counters. Read policies expose organization and RBAC data only to explicit members; audit reads additionally require `audit.read`. Ordinary application roles receive no policy for security-state writes, audit insertion, or limit-counter access.

The F4 migration layer maps each manifest migration id to one non-empty `migrations/<id>.sql` file and one schema-validated `migrations/<id>.json` descriptor. SQL and descriptor digests participate in module package identity. Descriptors declare provider, transaction support, destructive classification, migration dependencies, rollback guidance, verification queries, and RLS expectations. Plans order migrations by the module graph and declared dependencies; destructive actions require explicit per-migration approval.

PostgreSQL execution uses an injected client, a transaction-scoped advisory lock, and the internal `flower_internal.schema_migrations` history table. The executor rechecks the plan, package sources, descriptors, and locked database history before applying SQL. Every declared verification query must return one scalar equal to its expected value before the history row is inserted; any mismatch rolls back the whole plan. Migration and verification SQL cannot contain their own transaction-control statements. The node-postgres-compatible adapter checks out one pool client for the entire operation and discards it after failure. Connection configuration remains application-owned.

The RLS inspection harness reads PostgreSQL catalogs and checks every descriptor-owned table for existence, RLS enablement, public `SELECT`/`INSERT`/`UPDATE`/`DELETE` privileges, and the expected policy mode. The official descriptors now require policies. A separate behavior runner executes each actor/tenant case in its own rolled-back transaction, sets a validated database role and Supabase user claim, and supports both scalar visibility assertions and expected SQLSTATE authorization failures.

Authorization-state tables still have no direct application-role write policies. Instead, private security-definer workflows atomically create an organization with its owner, create roles, manage permissions and memberships, and assign roles after checking explicit organization permissions. Deferred constraint triggers protect direct privileged mutations too: an organization cannot commit without at least one membership whose role carries `organization.owner`.

Audit records use one service-role-only append function; direct mutation privileges are revoked and triggers reject updates, deletes, and truncation. Both the kernel and database recursively reject credential, request-body, prompt, and message fields before persistence. This is defense in depth against application mistakes, not cryptographic tamper evidence against a database owner.

The `limits` module exposes service-role-only security-definer functions for rate limits and usage quotas. Counter updates lock one deterministic bucket row, so concurrent application instances share the same decision. Rate-limit subjects are HMAC-SHA-256 digests produced with a server-only secret; raw IP addresses or tokens are not stored. The kernel fails closed on storage errors and deliberately has no in-memory fallback. A separate batch-limited pruning function removes expired counters under validated retention windows without adding maintenance to the request path. Applications choose policy values, map denials to their HTTP or job protocol, and schedule retention calls.

Privileged application data access goes through an immutable service-role operation registry. Every operation fixes the table, action, returned columns, allowed filters and writes, tenant column, authorization callback, and metadata-only audit attempt. The executor never exposes the raw privileged client and projects adapter results back to the registered columns. Next.js adapters holding the credential must use `import "server-only"`; the starter creates no service-role client by default.

Structured logging uses stable event names and explicit attribute allowlists. Request bodies, raw bodies, AI prompts, message collections, and form data are rejected at any depth rather than merely masked. Configured secret and personal-data keys are recursively redacted, recognizable credentials and contact values are scrubbed from strings, and sanitized events are immutable and size-bounded before reaching an injected sink. Static source checks complement this runtime contract but do not replace data-flow-aware linting or review of third-party loggers.

The official SQL targets Supabase PostgreSQL and expects `auth.users`, `auth.uid()`, `authenticated`, and the service-role boundary to exist. The GitHub Actions PostgreSQL certification job supplies a minimal isolated equivalent, applies every official migration transactionally, seeds owner/member/outsider actors, and checks tenant visibility, audit permission isolation, final-owner enforcement, and RLS enablement. Local unit tests still use injected clients; a passing hosted certification job is required before claiming live proof for a revision.

`flower remove` refuses modules required by another installed module and deletes only generated files that still match their recorded checksums. `flower eject` has the same dependency guard but deliberately preserves current file contents—including project modifications—and transfers each path to exact project ownership. Both commands support dry-run/JSON plans, project-state preconditions, rollback, and local journals.

Phase F5 workflow definitions are strict data rather than prompt files. Planning validates typed inputs and registered actions, then binds the definition, ordered steps, and inputs into a deterministic digest. Every step declares its read patterns, write patterns, and external-effect identifiers. Approval steps require plan- and step-bound GitHub comment evidence checked by a trusted verifier; the checksummed journal stores the evidence reference and revalidates it on resume. A bare step name and an unauthenticated local journal cannot satisfy approval. The kernel does not ship a GitHub credential client or a workflow run/resume CLI; a host integration must inject a verifier that checks the live comment, repository owner identity, plan digest, and approval step. Delegated-agent writes also require the project's ownership manifest and must remain within the step's ownership allowlist. The local store persists checksummed, revisioned state under `.flower/journal/workflows`, replaces it atomically under a per-plan lock, and rejects corruption, stale writers, unsafe paths, and symbolic-link journal files. Journals contain no raw inputs or handler output. The first canonical `workflows/feature.json` definition is adapter-neutral. A deterministic generator derives opt-in Codex and Claude views plus a GitHub Actions verification projection, records their input and output digests, reports unsupported capabilities as blocking, and distinguishes modified output from stale generation. The CI projection maps only registered `checks.run` identifiers to framework-owned commands; it never executes approvals, delegation, writes, or arbitrary workflow data. Its workflow uses read-only repository permissions and immutable action pins. The materializer produces digest-protected dry-run plans, writes state last, refuses untracked or manually modified files, removes disabled pristine adapters, and rolls back the complete operation on failure. `flower adapters sync` assembles validated canonical inputs and applies that transaction, while `flower validate` reports adapter drift.

## Current boundary

Flower is a private local development toolkit. The verified M0–M7 implementation adds Codex skills, persistent source-linked memory, cited lexical retrieval, multi-language code navigation, and bounded engineering verification to the transactional project and release tooling. M6 and M7 are still represented by open, chained pull requests; their hosted checks passed, but they have not been merged into `main`. M8 is preparing a tested integration baseline and evaluating the toolkit in PPTy and Mito. See the [M8 stable toolkit audit](docs/audits/m8-stable-toolkit-baseline.md) for branch, verification, and practical-use evidence.

The F7 adoption and update boundary remains in force: existing project bytes are preserved, and consequential dependency or database effects fail closed. Quick and standard workflows omit unnecessary approval steps; critical work keeps explicit approval requirements. Flower remains `private` and at preview version `0.2.0-preview.0`; M8 does not authorize a public package release.
