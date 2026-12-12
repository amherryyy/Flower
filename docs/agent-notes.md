# Project Notes for Coding Agents

These notes preserve operational facts that are easy to rediscover incorrectly. Canonical requirements remain in the linked sources.

- Flower is a local toolkit that enhances existing coding agents. ADR 0051 defines the private local distribution policy; ADR 0052 holds the active M0–M6 direction.
- `AGENTS.md`, `.github/workflows/flower-generated.yml`, and `.flower/generated/agent-adapters.json` are generated. Change `packages/kernel/src/agent-adapter.ts`, then run `node packages/cli/dist/index.js adapters sync --project .` and validate the project.
- Skill packages under `agentic/skills/` are digest-verified instruction bundles. Keep their declared file bytes and SHA-256 digests synchronized; skill text does not grant write, network, or approval authority.
- `flower skills sync --project <path>` verifies the four bundled Codex skills and installs them under `.agents/skills/` only when ownership marks that path generated. It records managed digests in `.flower/generated/agent-skills.json`, refuses edited or unmanaged files, and can be rerun safely.
- Adoption inspection recognizes Godot projects from `project.godot` plus GDScript evidence without invoking Godot. Inspection is read-only; adoption remains a separate reviewed operation.
- Godot adoption does not require a package manager. The generated `.godot/` cache is excluded from adoption snapshots; authored project files remain digest-protected, with streamed hashing and bounded 256 MiB per-file / 1 GiB total limits.
- Template and skill digests must match the bytes used by a clean Git checkout. The repository normalizes text to LF; compare a mismatch with canonical Git blob bytes before changing content.
- Project knowledge belongs in existing source, tests, accepted decisions, and this short note file. Search with `rg` or `git grep`, cite the source path and line, and avoid a separate index until measured use shows search is inadequate.
