# Project Verification Commands

Flower can run project-owned checks without assuming that every project uses npm. Add `.flower/verification.json` and map Flower check IDs to executables and argument arrays:

```json
{
  "$schema": "https://flower.dev/schemas/verification/v1.json",
  "schemaVersion": 1,
  "checks": {
    "tests": { "executable": "python", "args": ["-m", "pytest"] },
    "typecheck": { "executable": "mypy", "args": ["."] },
    "lint": { "executable": "ruff", "args": ["check", "."] }
  }
}
```

Select only checks the project actually uses. Example commands for other ecosystems:

```json
{
  "$schema": "https://flower.dev/schemas/verification/v1.json",
  "schemaVersion": 1,
  "checks": {
    "tests": { "executable": "cargo", "args": ["test"] },
    "typecheck": { "executable": "cargo", "args": ["check"] },
    "lint": { "executable": "cargo", "args": ["clippy", "--all-targets", "--all-features"] },
    "build": { "executable": "cargo", "args": ["build"] }
  }
}
```

```json
{
  "$schema": "https://flower.dev/schemas/verification/v1.json",
  "schemaVersion": 1,
  "checks": {
    "tests": { "executable": "dotnet", "args": ["test"] },
    "typecheck": { "executable": "dotnet", "args": ["build", "--no-restore"] },
    "lint": { "executable": "dotnet", "args": ["format", "--verify-no-changes", "--no-restore"] },
    "build": { "executable": "dotnet", "args": ["build"] }
  }
}
```

Run the configured checks from Flower's workspace:

```powershell
npm.cmd run flower -- verify ..\MyProject --profile standard
```

The executable must be available on `PATH`. Flower runs it with the project directory as the working directory, passes arguments directly without shell expansion, and captures the exit status and output. A command takes precedence over a matching npm script; undeclared checks continue to use the existing npm-script fallback when available.

This interface does not generate Python, Rust, or .NET projects and does not certify those stacks. The `critical` profile also includes Flower architecture and security checks; projects without the corresponding Flower manifests report those checks as skipped. Full stack support requires a maintained template and conformance evidence.
