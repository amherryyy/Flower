# Phase F8 Progress

## Status

F8 is closed for private, repository-local use under [ADR 0051](../decisions/0051-private-local-development-distribution.md). The owner accepted Windows-only evidence in the direct, authenticated comment on [issue #36](https://github.com/amherryyy/Flower/issues/36). macOS/Linux verification remains outstanding; no full cross-platform certification is claimed.

## Verified local package behavior

- The CLI and kernel are packed from the current worktree, installed from those exact local archives into a clean temporary directory, and exercised without relying on the installed CLI's source checkout for its bundled schemas, templates, workflows, or module catalog.
- The smoke initializes and validates a disposable project, applies the auth module and checks its generated source, then uses the existing 0.1-to-0.2 fixture to apply a verified local release package transactionally. It checks the project and lock versions, migrated auth metadata, merged runtime version, and preservation of project-owned content.
- `npm run package:smoke` runs the workspace build before packing and removes its temporary directories on completion.
- `.github/workflows/ci.yml` includes this smoke in the Windows, macOS, and Linux matrix. This is configured coverage, not evidence that this uncommitted revision passed on all three platforms.

## Verification evidence

See the [F8 exit review](phase-f8-exit.md) for commands, results, the test concurrency finding, and the accepted cross-platform limitation.

## Security audit coverage

`flower security check` is an offline policy and dependency-integrity check. It reports `vulnerabilityDatabase: "not-configured"`; it does not establish vulnerability-free dependencies. `npm audit --audit-level=high` reported zero vulnerabilities against npm's live advisory service for the current lockfile. This is one thresholded registry check, not a completed vulnerability audit; broader vulnerability verification remains follow-up work.
