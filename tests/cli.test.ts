import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { sha256, type ReleasePackageManifest } from "../packages/kernel/src/index.js";
import { createProjectKnowledgeSearchSession } from "../packages/cli/src/knowledge.js";
import { workflowApprovalBodies, workflowPublicationBranch } from "../packages/cli/src/index.js";

const root = path.resolve(import.meta.dirname, "..");
const cli = path.join(root, "packages", "cli", "dist", "index.js");
const temporaryDirectories: string[] = [];

afterEach(() => {
  temporaryDirectories.splice(0).forEach((directory) => rmSync(directory, { recursive: true, force: true }));
});

function temporaryDirectory(): string {
  const directory = mkdtempSync(path.join(tmpdir(), "flower-cli-"));
  temporaryDirectories.push(directory);
  return directory;
}

function temporaryWorkspaceDirectory(prefix: string): string {
  const directory = mkdtempSync(path.join(root, prefix));
  temporaryDirectories.push(directory);
  return directory;
}

function localKnowledgeWorkspace(): string {
  const target = temporaryDirectory();
  mkdirSync(path.join(target, ".flower"), { recursive: true });
  mkdirSync(path.join(target, "docs"), { recursive: true });
  writeFileSync(path.join(target, ".flower", "project.json"), JSON.stringify({ schemaVersion: 1 }));
  writeFileSync(path.join(target, ".flower", "ownership.json"), JSON.stringify({
    version: 1,
    rules: [{ pattern: ".flower/cache/**", owner: "local", policy: "never-commit" }]
  }));
  writeFileSync(path.join(target, ".gitignore"), ".flower/cache/**\n");
  writeFileSync(path.join(target, "docs", "memory-source.md"), "# Verified project fact\n\nThe cache stays private and source linked.\n");
  const git = (args: string[]) => {
    const result = spawnSync("git", ["-C", target, ...args], { encoding: "utf8", windowsHide: true });
    if (result.error || result.status !== 0) throw new Error(result.stderr || result.error?.message || "git fixture command failed");
  };
  git(["init", "-q"]);
  git(["add", ".gitignore", ".flower/project.json", ".flower/ownership.json", "docs/memory-source.md"]);
  git(["-c", "user.name=Flower Test", "-c", "user.email=flower-test@example.invalid", "commit", "-m", "fixture", "-q"]);
  return target;
}

function run(...args: string[]) {
  return spawnSync(process.execPath, [cli, ...args], {
    cwd: root,
    encoding: "utf8"
  });
}

function enableAdapters(projectRoot: string, adapters: Record<string, boolean>): void {
  const manifestPath = path.join(projectRoot, ".flower", "project.json");
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as { adapters?: Record<string, boolean> };
  manifest.adapters = adapters;
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
}

function setProjectFlowerVersion(projectRoot: string, version: string): void {
  const manifestPath = path.join(projectRoot, ".flower", "project.json");
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as { flower: { version: string } };
  manifest.flower.version = version;
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

  const lockPath = path.join(projectRoot, ".flower", "lock.json");
  const lock = JSON.parse(readFileSync(lockPath, "utf8")) as { flowerVersion: string };
  lock.flowerVersion = version;
  writeFileSync(lockPath, `${JSON.stringify(lock, null, 2)}\n`);
}

function releasePackageFixture(): string {
  const directory = temporaryDirectory();
  const migrations = {
    project: `${JSON.stringify({ schemaVersion: 1, operations: [
      { op: "set", path: ["schemaVersion"], value: 2 },
      { op: "set", path: ["flower", "version"], value: "0.2.0" }
    ] }, null, 2)}\n`,
    lock: `${JSON.stringify({ schemaVersion: 1, operations: [
      { op: "set", path: ["lockVersion"], value: 2 },
      { op: "set", path: ["flowerVersion"], value: "0.2.0" }
    ] }, null, 2)}\n`
  };
  mkdirSync(path.join(directory, "migrations"));
  writeFileSync(path.join(directory, "migrations", "project.json"), migrations.project);
  writeFileSync(path.join(directory, "migrations", "lock.json"), migrations.lock);
  const manifest: ReleasePackageManifest = {
    schemaVersion: 1,
    sourceVersion: "0.1.0",
    targetVersion: "0.2.0",
    channel: "stable",
    manifestMigrations: [
      { id: "project-v1-v2", manifest: "project", fromVersion: 1, toVersion: 2, source: "./migrations/project.json", digest: sha256(migrations.project) },
      { id: "lock-v1-v2", manifest: "lock", fromVersion: 1, toVersion: 2, source: "./migrations/lock.json", digest: sha256(migrations.lock) }
    ],
    moduleMigrations: [],
    generatedFiles: [],
    dependencyChanges: [],
    databaseMigrations: [],
    requiredApprovals: [{ id: "framework-update", description: "Apply the reviewed framework update" }],
    verificationCommands: [],
    rollbackLimitations: []
  };
  writeFileSync(path.join(directory, "flower.release.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  return directory;
}

describe("flower CLI", () => {
  it("uses the task milestone marker while retaining exact legacy M8 approval compatibility", () => {
    expect(workflowApprovalBodies("m9-design-web-toolkit", "workflow-example", "sha256:abc")).toEqual([
      "APPROVE M9 workflow-example sha256:abc",
      "APPROVE M8 workflow-example sha256:abc"
    ]);
    expect(workflowApprovalBodies("m8-closeout", "workflow-example", "sha256:abc")[0]).toBe("APPROVE M8 workflow-example sha256:abc");
  });

  it("resumes M9 approvals with their milestone identity and verifies the matching publication branch", () => {
    expect(workflowApprovalBodies("m9-closeout", "workflow-example", "sha256:abc")[0]).toBe("APPROVE M9 workflow-example sha256:abc");
    expect(workflowPublicationBranch("m9-closeout")).toBe("codex/m9-design-intelligence");
    expect(workflowPublicationBranch("m8-closeout")).toBe("codex/m8-stable-toolkit");
    expect(workflowPublicationBranch(undefined)).toBe("codex/m8-stable-toolkit");
  });

  it("prints its version", () => {
    const result = run("--version");
    expect(result.status).toBe(0);
    expect(result.stdout.trim()).toBe("0.2.0-preview.0");
  });

  it("selects a risk-matched workflow and returns a digest-bound plan", () => {
    const quick = run("workflow", "select", "--summary", "Fix copy", "--files", "FLOWER_AGENTIC_SPEC.md", "--json");
    expect(quick.status).toBe(0);
    const quickResult = JSON.parse(quick.stdout) as {
      selection: { risk: string; workflowId: string };
      plan: { workflow: { id: string; digest: string }; planId: string; steps: Array<{ id: string; action: string }> };
      persisted: boolean;
    };
    expect(quickResult.selection).toEqual(expect.objectContaining({ risk: "quick", workflowId: "feature-quick" }));
    expect(quickResult.plan.workflow.id).toBe("feature-quick");
    expect(quickResult.plan.steps.some(({ action }) => action === "approval.require")).toBe(false);
    expect(quickResult.persisted).toBe(true);

    const critical = run("workflow", "select", "--summary", "Change authentication", "--files", "agentic/skills/auth/session.ts", "--json");
    expect(critical.status).toBe(0);
    const criticalPlan = JSON.parse(critical.stdout) as { plan: { steps: Array<{ action: string }> } };
    expect(criticalPlan.plan.steps.some(({ action }) => action === "approval.require")).toBe(true);
  });

  it("exposes digest-bound workflow execution and recovery commands", () => {
    const help = run("--help");
    expect(help.stdout).toContain("workflow resume --plan-id");
    for (const command of ["run", "resume"]) {
      const result = run("workflow", command, "--plan-id", "invalid", "--task-id", "m8", "--summary", "resume a workflow");
      expect(result.status).toBe(2);
      expect(result.stderr).toContain("Usage: flower workflow run --plan-id");
    }
  });

  it("runs only declared scripts and marks missing profile checks as incomplete", () => {
    const target = path.join(temporaryDirectory(), "verification-project");
    mkdirSync(target);
    writeFileSync(path.join(target, "package.json"), JSON.stringify({
      name: "verification-project",
      packageManager: "npm@10.0.0",
      scripts: {
        test: "node -e \"process.exit(0)\"",
        typecheck: "node -e \"process.exit(0)\""
      }
    }));
    const result = run("verify", target, "--profile", "standard", "--json");
    expect(result.status).toBe(1);
    const report = JSON.parse(result.stdout) as {
      status: string;
      checks: Array<{ id: string; status: string; command?: string }>;
    };
    expect(report.status).toBe("incomplete");
    expect(report.checks).toContainEqual(expect.objectContaining({ id: "tests", status: "passed", command: "npm run test" }));
    expect(report.checks).toContainEqual(expect.objectContaining({ id: "typecheck", status: "passed", command: "npm run typecheck" }));
    expect(report.checks).toContainEqual(expect.objectContaining({ id: "lint", status: "skipped" }));
  });

  it("fails verification when a declared test script fails", () => {
    const target = path.join(temporaryDirectory(), "failing-verification-project");
    mkdirSync(target);
    writeFileSync(path.join(target, "package.json"), JSON.stringify({
      name: "failing-verification-project",
      packageManager: "npm@10.0.0",
      scripts: { test: "node -e \"process.exit(4)\"" }
    }));
    const result = run("verify", target, "--profile", "quick", "--json");
    expect(result.status).toBe(1);
    expect(JSON.parse(result.stdout)).toEqual(expect.objectContaining({
      status: "failed",
      checks: [expect.objectContaining({ id: "tests", status: "failed", exitCode: 4 })]
    }));
  });

  it("stores project memory locally with citations and excludes stale entries from search by default", () => {
    const target = localKnowledgeWorkspace();
    const saved = run("memory", "add", "--project", target, "--content", "The local cache stays private.", "--source", "docs/memory-source.md", "--start-line", "3", "--tag", "privacy,verified", "--json");
    expect(saved.status).toBe(0);
    const savedEntry = JSON.parse(saved.stdout) as { entry: { id: string; source: { citation: string } } };
    expect(savedEntry.entry.source.citation).toBe("docs/memory-source.md:3-3");

    const search = run("memory", "search", "--project", target, "--query", "private cache", "--json");
    expect(search.status).toBe(0);
    expect(JSON.parse(search.stdout).hits).toEqual([expect.objectContaining({ source: expect.objectContaining({ citation: "docs/memory-source.md:3-3" }), stale: false })]);
    const memoryCache = readFileSync(path.join(target, ".flower", "cache", "project-memory.json"), "utf8");
    expect(memoryCache).not.toContain("The cache stays private and source linked.");
    const clean = spawnSync("git", ["-C", target, "status", "--porcelain"], { encoding: "utf8", windowsHide: true });
    expect(clean.stdout.trim()).toBe("");

    writeFileSync(path.join(target, "docs", "memory-source.md"), "# Verified project fact\n\nThe cache now changed.\n");
    const staleSearch = run("memory", "search", "--project", target, "--query", "private cache", "--json");
    expect(JSON.parse(staleSearch.stdout).hits).toEqual([]);
    const includeStale = run("memory", "search", "--project", target, "--query", "private cache", "--include-stale", "--json");
    expect(JSON.parse(includeStale.stdout).hits[0]).toMatchObject({ stale: true, source: { citation: "docs/memory-source.md:3-3" } });

    const removed = run("memory", "remove", "--project", target, "--id", savedEntry.entry.id, "--json");
    expect(removed.status).toBe(0);
    expect(JSON.parse(removed.stdout).state).toBe("removed");
  });

  it("plans and executes only declared engineering checks without exposing captured command output", () => {
    const target = temporaryDirectory();
    writeFileSync(path.join(target, "package.json"), JSON.stringify({
      name: "engineering-fixture",
      packageManager: "npm@10.0.0",
      scripts: {
        test: "node -e \"process.stdout.write('private output')\"",
        typecheck: "node -e \"process.exit(0)\""
      }
    }));
    const plan = run("engineering", "plan", "--project", target, "--json");
    expect(plan.status).toBe(0);
    const planReport = JSON.parse(plan.stdout) as { plan: { planId: string; steps: Array<{ id: string; available: boolean }> } };
    expect(planReport.plan.steps).toContainEqual(expect.objectContaining({ id: "tests", available: true }));

    const verify = run("engineering", "verify", "--project", target, "--timeout-ms", "60000", "--json");
    expect(verify.status).toBe(0);
    const report = JSON.parse(verify.stdout) as { status: string; summary: { passed: number; skipped: number }; steps: Array<{ id: string; status: string; stdoutBytes?: number }> };
    expect(report.status).toBe("passed");
    expect(report.summary.passed).toBe(2);
    expect(report.summary.skipped).toBe(3);
    expect(report.steps.find(({ id }) => id === "tests")?.stdoutBytes).toBeGreaterThan(0);
    expect(verify.stdout).not.toContain("private output");
  });

  it("validates a project directory", () => {
    const result = run("validate", "tests/fixtures/valid-project");
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("Flower validation passed.");
  });

  it("returns JSON diagnostics and a failure code", () => {
    const result = run("validate", "tests/fixtures/invalid-project", "--json");
    expect(result.status).toBe(1);
    const output = JSON.parse(result.stdout) as { valid: boolean; diagnostics: unknown[] };
    expect(output.valid).toBe(false);
    expect(output.diagnostics.length).toBeGreaterThan(0);
  });

  it("reports project ownership conflicts", () => {
    const result = run("validate", "tests/fixtures/conflicting-ownership");
    expect(result.status).toBe(1);
    expect(result.stdout).toContain("ownership.patternConflict");
  });

  it("checks the health of the Flower workspace", () => {
    const result = run("doctor", ".", "--json");
    expect(result.status).toBe(0);
    const output = JSON.parse(result.stdout) as {
      healthy: boolean;
      checks: Array<{ id: string; status: string }>;
    };
    expect(output.healthy).toBe(true);
    expect(output.checks).toContainEqual(
      expect.objectContaining({ id: "manifest.validation", status: "pass" })
    );
  });

  it("summarizes project identity and ownership status", () => {
    const result = run("status", ".", "--json");
    expect(result.status).toBe(0);
    const output = JSON.parse(result.stdout) as {
      valid: boolean;
      project: { id: string; mode: string };
      modules: string[];
      ownershipRules: number;
    };
    expect(output.valid).toBe(true);
    expect(output.project).toEqual(expect.objectContaining({ id: "flower-framework", mode: "framework" }));
    expect(output.modules).toEqual(["audit", "auth", "cli", "kernel", "limits", "organizations", "rbac"]);
    expect(output.ownershipRules).toBeGreaterThan(0);
  });

  it("inspects an existing project for adoption without writing Flower metadata", () => {
    const target = temporaryDirectory();
    writeFileSync(path.join(target, "package.json"), `${JSON.stringify({
      name: "existing-app",
      packageManager: "npm@11",
      dependencies: { next: "15.0.0", "@supabase/supabase-js": "2.0.0" }
    })}\n`);
    writeFileSync(path.join(target, "package-lock.json"), "{}\n");
    writeFileSync(path.join(target, "tsconfig.json"), "{}\n");

    const result = run("adopt", target, "--inspect", "--json");
    expect(result.status).toBe(0);
    const output = JSON.parse(result.stdout) as {
      command: string;
      state: string;
      packageManager: { selected?: string };
      stack: { web: string[]; databases: string[] };
    };
    expect(output).toMatchObject({
      command: "adopt-inspect",
      state: "ready",
      packageManager: { selected: "npm" },
      stack: { web: ["nextjs"], databases: ["supabase-postgres"] }
    });
    expect(() => readFileSync(path.join(target, ".flower", "project.json"))).toThrow();
  });

  it("dry-runs a deterministic adoption plan without writing Flower metadata", () => {
    const target = temporaryDirectory();
    writeFileSync(path.join(target, "package.json"), `${JSON.stringify({
      name: "existing-app",
      packageManager: "npm@11",
      dependencies: { next: "15.0.0" }
    })}\n`);
    writeFileSync(path.join(target, "package-lock.json"), "{}\n");
    writeFileSync(path.join(target, "tsconfig.json"), "{}\n");

    const result = run(
      "adopt",
      target,
      "--dry-run",
      "--id",
      "existing-app",
      "--name",
      "Existing App",
      "--modules",
      "rbac,auth",
      "--adapters",
      "codex",
      "--json"
    );
    expect(result.status).toBe(0);
    const output = JSON.parse(result.stdout) as {
      command: string;
      state: string;
      project: { id: string; name: string };
      modules: string[];
      adapters: string[];
      classifications: Array<{ path: string; owner: string; policy: string }>;
    };
    expect(output).toMatchObject({
      command: "adopt",
      state: "apply",
      project: { id: "existing-app", name: "Existing App" },
      modules: ["auth", "rbac"],
      adapters: ["codex"]
    });
    expect(output.classifications).toContainEqual(expect.objectContaining({
      path: "package.json",
      owner: "project",
      policy: "never-overwrite"
    }));
    expect(() => readFileSync(path.join(target, ".flower", "project.json"))).toThrow();
  });

  it("accepts digest-bound adoption path exclusions", () => {
    const target = temporaryDirectory();
    writeFileSync(path.join(target, "package.json"), JSON.stringify({ name: "existing-app", packageManager: "npm@11" }));
    writeFileSync(path.join(target, "package-lock.json"), "{}\n");
    mkdirSync(path.join(target, "output"));
    writeFileSync(path.join(target, "output", "large-local-result.json"), "preserved\n");

    const result = run("adopt", target, "--dry-run", "--exclude", "output", "--json");
    expect(result.status).toBe(0);
    const output = JSON.parse(result.stdout) as { excludedPaths: string[]; classifications: Array<{ path: string }> };
    expect(output.excludedPaths).toEqual(["output"]);
    expect(output.classifications.some(({ path: filePath }) => filePath.startsWith("output/"))).toBe(false);
    expect(readFileSync(path.join(target, "output", "large-local-result.json"), "utf8")).toBe("preserved\n");
    expect(() => readFileSync(path.join(target, ".flower", "project.json"))).toThrow();
  });

  it("transactionally adopts an existing project and repeats as a no-op", () => {
    const target = temporaryDirectory();
    writeFileSync(path.join(target, "package.json"), `${JSON.stringify({
      name: "existing-app",
      packageManager: "npm@11",
      dependencies: { next: "15.0.0" }
    })}\n`);
    writeFileSync(path.join(target, "package-lock.json"), "{}\n");
    const existingPath = path.join(target, "existing.ts");
    writeFileSync(existingPath, "export const existing = true;\n");

    const applied = run("adopt", target, "--id", "existing-app", "--name", "Existing App", "--json");
    expect(applied.status).toBe(0);
    const output = JSON.parse(applied.stdout) as { result: { status: string; changedPaths: string[] } };
    expect(output.result.status).toBe("completed");
    expect(output.result.changedPaths).toContain(".flower/adoption.json");
    expect(readFileSync(existingPath, "utf8")).toBe("export const existing = true;\n");
    expect(JSON.parse(readFileSync(path.join(target, ".flower", "project.json"), "utf8")))
      .toEqual(expect.objectContaining({ mode: "project", project: { id: "existing-app", name: "Existing App" } }));
    expect(run("validate", target).status).toBe(0);

    const repeated = run("adopt", target, "--id", "existing-app", "--name", "Existing App", "--json");
    expect(repeated.status).toBe(0);
    expect((JSON.parse(repeated.stdout) as { result: { status: string } }).result.status).toBe("unchanged");
  });

  it("composes verified modules and a Codex adapter into one adoption", () => {
    const target = temporaryDirectory();
    writeFileSync(path.join(target, "package.json"), `${JSON.stringify({
      name: "composed-app",
      packageManager: "npm@11",
      dependencies: { next: "15.0.0" }
    })}\n`);
    writeFileSync(path.join(target, "package-lock.json"), "{}\n");

    const result = run(
      "adopt",
      target,
      "--id",
      "composed-app",
      "--name",
      "Composed App",
      "--modules",
      "rbac",
      "--adapters",
      "codex",
      "--json"
    );
    expect(result.status).toBe(0);
    const project = JSON.parse(readFileSync(path.join(target, ".flower", "project.json"), "utf8")) as {
      modules: Record<string, string>;
      adapters: Record<string, boolean>;
    };
    expect(project.modules).toEqual({ auth: "1.0.0", organizations: "1.0.0", rbac: "1.0.0" });
    expect(project.adapters).toEqual({ codex: true });
    expect(readFileSync(path.join(target, "src", "flower", "rbac.ts"), "utf8")).toContain("flowerRbacModule");
    expect(readFileSync(path.join(target, "AGENTS.md"), "utf8")).toContain("# Composed App — Codex adapter");
    expect(run("validate", target).status).toBe(0);
  });

  it("returns a blocked dry-run when a requested adapter overlaps existing project files", () => {
    const target = temporaryDirectory();
    writeFileSync(path.join(target, "package.json"), JSON.stringify({ packageManager: "npm@11" }));
    writeFileSync(path.join(target, "package-lock.json"), "{}");
    writeFileSync(path.join(target, "AGENTS.md"), "Existing project instructions\n");

    const result = run("adopt", target, "--dry-run", "--adapters", "codex", "--json");
    expect(result.status).toBe(1);
    const output = JSON.parse(result.stdout) as { state: string; conflicts: Array<{ path: string; reason: string }> };
    expect(output.state).toBe("blocked");
    expect(output.conflicts).toContainEqual(expect.objectContaining({
      path: "AGENTS.md",
      reason: "existing-agent-instructions"
    }));
    expect(() => readFileSync(path.join(target, ".flower", "project.json"))).toThrow();
  });

  it("rejects an unknown adoption adapter", () => {
    const target = temporaryDirectory();
    writeFileSync(path.join(target, "package.json"), JSON.stringify({ packageManager: "npm@11" }));
    writeFileSync(path.join(target, "package-lock.json"), "{}");

    const result = run("adopt", target, "--dry-run", "--adapters", "unknown", "--json");
    expect(result.status).toBe(1);
    expect(JSON.parse(result.stdout)).toEqual(expect.objectContaining({
      state: "blocked",
      code: "adopt.invalidAdapter"
    }));
  });

  it("returns a failure code for blocked adoption inspection", () => {
    const target = temporaryDirectory();
    writeFileSync(path.join(target, "package.json"), JSON.stringify({ packageManager: "npm@11" }));
    writeFileSync(path.join(target, "package-lock.json"), "{}");
    writeFileSync(path.join(target, "pnpm-lock.yaml"), "");

    const result = run("adopt", target, "--inspect", "--json");
    expect(result.status).toBe(1);
    const output = JSON.parse(result.stdout) as { state: string; diagnostics: Array<{ code: string }> };
    expect(output.state).toBe("blocked");
    expect(output.diagnostics).toContainEqual(expect.objectContaining({ code: "adopt.ambiguousPackageManager" }));
  });

  it("validates the bundled template manifest with the template schema", () => {
    const result = run("validate", "templates/next-supabase/flower.template.json");
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("Flower validation passed.");
  });

  it("validates a module manifest with the module schema", () => {
    const result = run("validate", "tests/fixtures/modules/auth/flower.module.json");
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("Flower validation passed.");
  });

  it("validates a migration descriptor with its declared schema", () => {
    const result = run("validate", "modules/organizations/migrations/organizations-001.json");
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("Flower validation passed.");
  });

  it("validates a security baseline with its declared schema", () => {
    const result = run("validate", ".flower/security.json");
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("Flower validation passed.");
  });

  it("validates the template upload policy with its declared schema", () => {
    const result = run("validate", "templates/next-supabase/.flower/uploads.json");
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("Flower validation passed.");
  });

  it("runs the offline security policy gate", () => {
    const result = run("security", "check", "--json");
    expect(result.status).toBe(0);
    const output = JSON.parse(result.stdout) as { secure: boolean; summary: { vulnerabilityDatabase: string } };
    expect(output.secure).toBe(true);
    expect(output.summary.vulnerabilityDatabase).toBe("not-configured");
  });

  it("uses the security-policy exit code for a failing gate", () => {
    const directory = temporaryDirectory();
    writeFileSync(path.join(directory, "package.json"), JSON.stringify({ dependencies: { unsafe: "latest" } }));
    const control = path.join(directory, ".flower");
    mkdirSync(control);
    writeFileSync(path.join(control, "security.json"), JSON.stringify({
      schemaVersion: 1,
      secretScan: { maxFileBytes: 1048576, exclude: [] },
      dependencies: { requireLockfile: true, forbidUnpinnedTags: true, forbidRemoteSources: true },
      headers: { enabled: false, file: "next.config.ts", required: [], forbiddenContentSecurityPolicyTokens: [] },
      uploads: { enabled: false, policyPath: ".flower/uploads.json" },
      logging: {
        enabled: false,
        include: [],
        forbidConsole: true,
        forbiddenKeys: ["body"],
        redactedKeys: ["secret"],
        allowedKeys: ["code"],
        maxAttributeDepth: 8,
        maxEventBytes: 16384
      }
    }));
    const result = run("security", "check", "--project", directory, "--json");
    expect(result.status).toBe(6);
    expect(JSON.parse(result.stdout)).toEqual(expect.objectContaining({ secure: false }));
  });

  it("prints a JSON initialization plan without writing the target", () => {
    const parent = temporaryDirectory();
    const target = path.join(parent, "planned-app");
    const result = run("init", target, "--name", "Planned App", "--dry-run", "--json");
    expect(result.status).toBe(0);
    const output = JSON.parse(result.stdout) as { command: string; project: { id: string }; actions: unknown[] };
    expect(output.command).toBe("init");
    expect(output.project.id).toBe("planned-app");
    expect(output.actions.length).toBeGreaterThan(10);
    expect(() => readFileSync(path.join(target, "package.json"))).toThrow();
  });

  it("initializes a project transactionally when dependency installation is skipped", () => {
    const parent = temporaryDirectory();
    const target = path.join(parent, "created-app");
    const result = run("init", target, "--name", "Created App", "--skip-install", "--json");
    expect(result.status).toBe(0);
    const output = JSON.parse(result.stdout) as { result: { status: string } };
    const project = JSON.parse(readFileSync(path.join(target, ".flower/project.json"), "utf8")) as { project: { name: string } };
    expect(output.result.status).toBe("completed");
    expect(project.project.name).toBe("Created App");
  });

  it("indexes tracked project knowledge locally and returns cited, freshness-aware results", async () => {
    const target = path.join(temporaryDirectory(), "knowledge-project");
    expect(run("init", target, "--name", "Knowledge Project", "--skip-install", "--git").status).toBe(0);
    const notesPath = path.join(target, "docs", "agent-notes.md");
    mkdirSync(path.dirname(notesPath), { recursive: true });
    writeFileSync(notesPath, "# Release evidence\n\nThe verified deployment uses immutable regional artifact attestations and a staged rollback window.\n");
    const auditPath = path.join(target, "design", "current-build-audit.md");
    mkdirSync(path.dirname(auditPath), { recursive: true });
    writeFileSync(auditPath, "# Seed bell transfer audit\n\nA seed bell save write failure leaves the object in place and shows a retry prompt.\n");
    const longReferencePath = path.join(target, "docs", "large-reference.md");
    const longReference = Array.from({ length: 100 }, (_, index) =>
      index === 8 || index === 70
        ? "The immutable regional certificate verifies deployment."
        : `Supporting context line ${index + 1}.`
    ).join("\n");
    writeFileSync(longReferencePath, `# Large reference\n\n${longReference}\n`);
    const symbolSources = [
      ["src/account.ts", "export function getUserProfile(): string {\n  return \"ready\";\n}\n"],
      ["src/account.py", "def get_user_profile():\n    return \"ready\"\n"],
      ["src/account.rs", "fn get_user_profile() -> &'static str {\n    \"ready\"\n}\n"],
      ["src/Account.cs", "public class Account {\n    public static string GetUserProfile() => \"ready\";\n}\n"]
    ] as const;
    for (const [relativePath, source] of symbolSources) {
      const sourcePath = path.join(target, relativePath);
      mkdirSync(path.dirname(sourcePath), { recursive: true });
      writeFileSync(sourcePath, source);
    }
    writeFileSync(path.join(target, "seed_bell_test.gd"), "func test_seed_bell_save_retry() -> void:\n\tassert_true(true)\n\t# seed bell save write failure leaves the object in place\n");
    const add = spawnSync("git", ["-C", target, "add", "-A"], { encoding: "utf8" });
    expect(add.status).toBe(0);
    const commit = spawnSync("git", ["-C", target, "-c", "user.name=Flower Test", "-c", "user.email=flower-test@example.invalid", "commit", "-m", "fixture"], { encoding: "utf8" });
    expect(commit.status).toBe(0);

    const inMemory = await createProjectKnowledgeSearchSession(target);
    expect(inMemory.files).toBeGreaterThan(0);
    expect(inMemory.chunks).toBeGreaterThan(0);
    expect(inMemory.search("immutable regional artifact attestations").hits[0]?.excerpt).toContain("immutable regional artifact attestations");
    expect(existsSync(path.join(target, ".flower", "cache"))).toBe(false);

    const indexed = run("knowledge", "index", "--project", target, "--json");
    expect(indexed.status).toBe(0);
    const indexResult = JSON.parse(indexed.stdout) as { files: number; chunks: number; trackedFilesOnly: boolean };
    expect(indexResult.files).toBeGreaterThan(0);
    expect(indexResult.chunks).toBeGreaterThan(0);
    expect(indexResult.trackedFilesOnly).toBe(true);
    const storedIndex = JSON.parse(readFileSync(path.join(target, ".flower/cache/knowledge-index.json"), "utf8")) as { index: { builderVersion: number } };
    expect(storedIndex.index.builderVersion).toBe(2);

    const searched = run("knowledge", "search", "--project", target, "--query", "immutable regional artifact attestations", "--json");
    expect(searched.status).toBe(0);
    const result = JSON.parse(searched.stdout) as { stale: boolean; hits: Array<{ citation: string; authority: string; excerpt: string }> };
    expect(result.stale).toBe(false);
    expect(result.hits[0]).toEqual(expect.objectContaining({ citation: "docs/agent-notes.md:1-4", authority: "project memory" }));
    expect(result.hits[0]?.excerpt).toContain("immutable regional artifact attestations");

    const authority = run("knowledge", "search", "--project", target, "--query", "seed bell save write failure retry prompt", "--json");
    expect(authority.status).toBe(0);
    const authorityResult = JSON.parse(authority.stdout) as { hits: Array<{ path: string; authority: string }> };
    expect(authorityResult.hits).toEqual(expect.arrayContaining([
      expect.objectContaining({ path: "design/current-build-audit.md", authority: "verification record" }),
      expect.objectContaining({ path: "seed_bell_test.gd", authority: "behavior evidence" })
    ]));

    const codeSymbols = run("knowledge", "search", "--project", target, "--query", "user profile", "--limit", "50", "--json");
    expect(codeSymbols.status).toBe(0);
    const codeResults = JSON.parse(codeSymbols.stdout) as { hits: Array<{ path: string; citation: string }> };
    const symbolHits = new Map(codeResults.hits.map((hit) => [hit.path, hit.citation]));
    for (const [relativePath] of symbolSources) {
      expect(symbolHits.get(relativePath)).toMatch(new RegExp(`^${relativePath.replaceAll("/", "\\/")}:\\d+-\\d+$`));
    }
    const diverse = run("knowledge", "search", "--project", target, "--query", "immutable regional certificate deployment", "--limit", "50", "--json");
    expect(diverse.status).toBe(0);
    const diverseHits = (JSON.parse(diverse.stdout) as { hits: Array<{ path: string }> }).hits;
    expect(diverseHits.some((hit) => hit.path === "docs/large-reference.md")).toBe(true);
    expect(new Set(diverseHits.map((hit) => hit.path)).size).toBe(diverseHits.length);

    writeFileSync(notesPath, "# Release evidence\n\nThe deployment now uses a signed regional artifact attestation and staged rollback window.\n");
    const stale = run("knowledge", "search", "--project", target, "--query", "immutable regional artifact attestations", "--json");
    expect(stale.status).toBe(0);
    expect(JSON.parse(stale.stdout)).toEqual(expect.objectContaining({ stale: true }));

    const fixedMtime = new Date("2020-01-01T00:00:00.000Z");
    utimesSync(notesPath, fixedMtime, fixedMtime);
    const reindexed = run("knowledge", "index", "--project", target, "--json");
    expect(reindexed.status).toBe(0);
    const indexedMtime = statSync(notesPath).mtimeMs;
    const sameLengthEdit = readFileSync(notesPath, "utf8").replace("regional", "terminal");
    expect(sameLengthEdit).not.toBe(readFileSync(notesPath, "utf8"));
    writeFileSync(notesPath, sameLengthEdit);
    utimesSync(notesPath, fixedMtime, fixedMtime);
    expect(statSync(notesPath).mtimeMs).toBe(indexedMtime);
    const sameMetadataStale = run("knowledge", "search", "--project", target, "--query", "signed terminal artifact attestation", "--json");
    expect(sameMetadataStale.status).toBe(0);
    expect(JSON.parse(sameMetadataStale.stdout)).toEqual(expect.objectContaining({ stale: true }));
  }, 30_000);

  it("refuses a non-empty initialization target without changing it", () => {
    const target = temporaryDirectory();
    const sentinel = path.join(target, "keep.txt");
    writeFileSync(sentinel, "keep\n");
    const result = run("init", target, "--skip-install", "--json");
    expect(result.status).toBe(1);
    expect(JSON.parse(result.stdout)).toEqual(expect.objectContaining({ code: "init.targetNotEmpty" }));
    expect(readFileSync(sentinel, "utf8")).toBe("keep\n");
  });

  it("reports language-service availability without making optional servers a project failure", () => {
    const result = run("code-intelligence", "check", "--project", ".", "--json");
    expect(result.status).toBe(0);
    const report = JSON.parse(result.stdout) as {
      command: string;
      services: Array<{ id: string; status: string; detail: string }>;
    };
    expect(report.command).toBe("code-intelligence-check");
    expect(report.services.map(({ id }) => id)).toEqual(["typescript", "python", "rust", "csharp"]);
    expect(report.services.every(({ status, detail }) => ["available", "missing"].includes(status) && detail.length > 0)).toBe(true);
  });

  it("lists authoritative technical sources with their version selectors", () => {
    const result = run("knowledge", "sources", "--language", "typescript", "--json");
    expect(result.status).toBe(0);
    const report = JSON.parse(result.stdout) as {
      command: string;
      language?: string;
      count: number;
      sources: Array<{ language: string; authority: string; versionSource: string; versionPolicy: string }>;
    };
    expect(report.command).toBe("knowledge-sources");
    expect(report.language).toBe("typescript");
    expect(report.count).toBeGreaterThan(0);
    expect(report.sources.every((source) => source.language === "typescript" && source.authority === "official" && source.versionSource.length > 0 && source.versionPolicy.length > 0)).toBe(true);
  });

  it("returns a truthful error for an unknown technical-source language", () => {
    const result = run("knowledge", "sources", "--language", "go", "--json");
    expect(result.status).toBe(2);
    expect(JSON.parse(result.stdout)).toEqual(expect.objectContaining({
      command: "knowledge-sources",
      state: "error",
      code: "knowledge.languageUnsupported",
      message: expect.stringContaining("Supported languages: typescript, python, rust, csharp")
    }));
  });

  it("locates TypeScript definitions and references through the CLI", () => {
    const target = temporaryWorkspaceDirectory(".flower-cli-code-intelligence-");
    mkdirSync(path.join(target, "src"), { recursive: true });
    writeFileSync(path.join(target, "package.json"), JSON.stringify({ name: "cli-code-intelligence-fixture" }));
    writeFileSync(path.join(target, "tsconfig.json"), JSON.stringify({
      compilerOptions: { target: "ES2022", module: "commonjs", moduleResolution: "node", strict: true },
      include: ["src/**/*.ts"]
    }));
    writeFileSync(path.join(target, "src", "value.ts"), "export function readValue(): number { return 7; }\n");
    writeFileSync(path.join(target, "src", "index.ts"), "import { readValue } from \"./value\";\nexport const value = readValue();\n");

    const definition = run("code-intelligence", "locate", "--project", target, "--file", "src/index.ts", "--line", "2", "--character", "22", "--json");
    expect(definition.status).toBe(0);
    expect(JSON.parse(definition.stdout)).toEqual(expect.objectContaining({
      command: "code-intelligence-navigate",
      action: "definition",
      status: "found",
      symbol: "readValue",
      locations: [expect.objectContaining({ file: "src/value.ts", line: 1, name: "readValue" })]
    }));

    const references = run("code-intelligence", "locate", "--project", target, "--file", "src/index.ts", "--line", "2", "--character", "22", "--references", "--json");
    expect(references.status).toBe(0);
    expect(JSON.parse(references.stdout)).toEqual(expect.objectContaining({
      action: "references",
      status: "found",
      locations: expect.arrayContaining([
        expect.objectContaining({ file: "src/value.ts", isDefinition: true }),
        expect.objectContaining({ file: "src/index.ts", line: 2, isDefinition: false })
      ])
    }));
  });

  it("rejects unknown initialization options", () => {
    const result = run("init", path.join(temporaryDirectory(), "unknown-option"), "--adopt");
    expect(result.status).toBe(2);
    expect(result.stderr).toContain("Unknown option: --adopt");
  });

  it("dry-runs and applies a transitive module installation", () => {
    const parent = temporaryDirectory();
    const target = path.join(parent, "module-project");
    expect(run("init", target, "--name", "Module Project", "--skip-install").status).toBe(0);

    const dryRun = run(
      "add",
      "organizations",
      "--project",
      target,
      "--catalog",
      "tests/fixtures/module-catalog",
      "--dry-run",
      "--json"
    );
    expect(dryRun.status).toBe(0);
    const plan = JSON.parse(dryRun.stdout) as { modules: Array<{ id: string }>; files: Array<{ path: string }> };
    expect(plan.modules.map((module) => module.id)).toEqual(["auth", "organizations"]);
    expect(() => readFileSync(path.join(target, "src/flower/auth.ts"))).toThrow();

    const applied = run(
      "add",
      "organizations",
      "--project",
      target,
      "--catalog",
      "tests/fixtures/module-catalog",
      "--json"
    );
    expect(applied.status).toBe(0);
    const project = JSON.parse(readFileSync(path.join(target, ".flower/project.json"), "utf8")) as { modules: Record<string, string> };
    expect(project.modules).toEqual({ auth: "1.0.0", organizations: "1.0.0" });
  });

  it("uses the bundled official module catalog by default", () => {
    const parent = temporaryDirectory();
    const target = path.join(parent, "official-module-project");
    expect(run("init", target, "--name", "Official Module Project", "--skip-install").status).toBe(0);

    const applied = run("add", "rbac", "--project", target, "--json");
    expect(applied.status).toBe(0);
    const project = JSON.parse(readFileSync(path.join(target, ".flower/project.json"), "utf8")) as {
      modules: Record<string, string>;
    };
    expect(project.modules).toEqual({ auth: "1.0.0", organizations: "1.0.0", rbac: "1.0.0" });
    expect(readFileSync(path.join(target, "src/flower/rbac.ts"), "utf8")).toContain("flowerRbacModule");
  });

  it("rejects initialization-only flags for module addition", () => {
    const result = run("add", "auth", "--skip-install");
    expect(result.status).toBe(2);
    expect(result.stderr).toContain("Unsupported option for flower add: --skip-install");
  });

  it("dry-runs and transactionally synchronizes enabled agent adapters", () => {
    const parent = temporaryDirectory();
    const target = path.join(parent, "adapter-project");
    expect(run("init", target, "--name", "Adapter Project", "--skip-install").status).toBe(0);
    enableAdapters(target, { codex: true, claude: true });

    const dryRun = run("adapters", "sync", "--project", target, "--dry-run", "--json");
    expect(dryRun.status).toBe(0);
    const plan = JSON.parse(dryRun.stdout) as {
      command: string;
      state: string;
      actions: Array<{ kind: string; path: string }>;
    };
    expect(plan.command).toBe("adapter-materialize");
    expect(plan.state).toBe("apply");
    expect(plan.actions.map(({ kind, path: actionPath }) => [kind, actionPath])).toEqual([
      ["create", "AGENTS.md"],
      ["create", "CLAUDE.md"],
      ["create", ".flower/generated/agent-adapters.json"]
    ]);
    expect(() => readFileSync(path.join(target, "AGENTS.md"))).toThrow();

    const applied = run("adapters", "sync", "--project", target, "--json");
    expect(applied.status).toBe(0);
    const output = JSON.parse(applied.stdout) as { result: { status: string; changedPaths: string[] } };
    expect(output.result.status).toBe("completed");
    expect(output.result.changedPaths).toContain("AGENTS.md");
    expect(readFileSync(path.join(target, "AGENTS.md"), "utf8")).toContain("# Adapter Project — Codex adapter");
    expect(readFileSync(path.join(target, "CLAUDE.md"), "utf8")).toContain("# Adapter Project — Claude adapter");
    expect(run("validate", target).status).toBe(0);
    expect(run("validate", path.join(target, ".flower/generated/agent-adapters.json")).status).toBe(0);
    expect(run("validate", "workflows/feature.json").status).toBe(0);

    const repeated = run("adapters", "sync", "--project", target, "--json");
    expect(repeated.status).toBe(0);
    expect((JSON.parse(repeated.stdout) as { result: { status: string } }).result.status).toBe("unchanged");
  });

  it("synchronizes the GitHub Actions verification adapter", () => {
    const parent = temporaryDirectory();
    const target = path.join(parent, "ci-adapter-project");
    expect(run("init", target, "--name", "CI Adapter Project", "--skip-install").status).toBe(0);
    enableAdapters(target, { githubActions: true });

    const dryRun = run("adapters", "sync", "--project", target, "--dry-run", "--json");
    expect(dryRun.status).toBe(0);
    const plan = JSON.parse(dryRun.stdout) as { actions: Array<{ kind: string; path: string }> };
    expect(plan.actions.map(({ kind, path: actionPath }) => [kind, actionPath])).toEqual([
      ["create", ".github/workflows/flower-generated.yml"],
      ["create", ".flower/generated/agent-adapters.json"]
    ]);

    const applied = run("adapters", "sync", "--project", target, "--json");
    expect(applied.status).toBe(0);
    const workflow = readFileSync(path.join(target, ".github/workflows/flower-generated.yml"), "utf8");
    expect(workflow).toContain("name: Flower generated verification");
    expect(workflow).toContain("run: npm audit --audit-level=high");
    expect(workflow).not.toContain("agent.delegate");
    expect(run("validate", target).status).toBe(0);
  });

  it("reports modified adapter output through sync and project validation", () => {
    const parent = temporaryDirectory();
    const target = path.join(parent, "adapter-drift-project");
    expect(run("init", target, "--name", "Adapter Drift Project", "--skip-install").status).toBe(0);
    enableAdapters(target, { codex: true });
    expect(run("adapters", "sync", "--project", target).status).toBe(0);
    writeFileSync(path.join(target, "AGENTS.md"), "manual edit\n");

    const sync = run("adapters", "sync", "--project", target, "--json");
    expect(sync.status).toBe(1);
    expect(JSON.parse(sync.stdout)).toEqual(expect.objectContaining({ code: "adapter.modified" }));

    const validation = run("validate", target, "--json");
    expect(validation.status).toBe(1);
    const result = JSON.parse(validation.stdout) as { diagnostics: Array<{ code: string; path: string }> };
    expect(result.diagnostics).toContainEqual(expect.objectContaining({ code: "adapter.modified", path: "AGENTS.md" }));
  });

  it("rejects invalid adapter CLI forms", () => {
    const missingSubcommand = run("adapters");
    expect(missingSubcommand.status).toBe(2);
    expect(missingSubcommand.stderr).toContain("flower adapters sync");

    const unsupportedFlag = run("adapters", "sync", "--skip-install");
    expect(unsupportedFlag.status).toBe(2);
    expect(unsupportedFlag.stderr).toContain("Unsupported option for flower adapters sync: --skip-install");
  });

  it("persists and applies an exact current-release update plan", () => {
    const target = path.join(temporaryDirectory(), "update-project");
    expect(run("init", target, "--name", "Update Project", "--skip-install").status).toBe(0);

    const planned = run("update", "--plan", "--project", target, "--json");
    expect(planned.status).toBe(0);
    const output = JSON.parse(planned.stdout) as {
      plan: { planId: string; state: string; currentVersion: string; targetVersion: string };
      persisted: boolean;
      persistedPath: string;
    };
    expect(output.persisted).toBe(true);
    expect(output.plan).toEqual(expect.objectContaining({
      state: "unchanged",
      currentVersion: "0.2.0-preview.0",
      targetVersion: "0.2.0-preview.0"
    }));
    expect(readFileSync(output.persistedPath, "utf8")).toContain(output.plan.planId);

    const applied = run("update", "--apply", output.plan.planId, "--project", target, "--json");
    expect(applied.status).toBe(0);
    expect(JSON.parse(applied.stdout)).toEqual(expect.objectContaining({
      result: expect.objectContaining({ status: "unchanged", planId: output.plan.planId })
    }));
  });

  it("does not persist dry-run update plans and reports missing identities", () => {
    const target = path.join(temporaryDirectory(), "update-dry-run");
    expect(run("init", target, "--name", "Update Dry Run", "--skip-install").status).toBe(0);

    const planned = run("update", "--plan", "--project", target, "--dry-run", "--json");
    expect(planned.status).toBe(0);
    const output = JSON.parse(planned.stdout) as { plan: { planId: string }; persisted: boolean };
    expect(output.persisted).toBe(false);
    expect(() => readFileSync(path.join(target, ".flower", "cache", "update-plans", `${output.plan.planId}.json`))).toThrow();

    const applied = run("update", "--apply", output.plan.planId, "--project", target, "--json");
    expect(applied.status).toBe(1);
    expect(JSON.parse(applied.stdout)).toEqual(expect.objectContaining({ code: "update.planNotFound" }));
  });

  it("plans, caches, approves, and applies an exact verified release package", () => {
    const target = path.join(temporaryDirectory(), "package-update-project");
    const release = releasePackageFixture();
    expect(run("init", target, "--name", "Package Update", "--skip-install").status).toBe(0);
    setProjectFlowerVersion(target, "0.1.0");

    const planned = run("update", "--plan", "--release-package", release, "--project", target, "--json");
    expect(planned.status).toBe(0);
    const output = JSON.parse(planned.stdout) as {
      plan: { planId: string; state: string; preconditions: { releasePackageDigest: string } };
      persisted: boolean;
      cachedPackagePath: string;
    };
    expect(output.persisted).toBe(true);
    expect(output.plan.state).toBe("apply");
    expect(output.plan.preconditions.releasePackageDigest).toMatch(/^sha256:[a-f0-9]{64}$/);
    expect(readFileSync(path.join(output.cachedPackagePath, "flower.release.json"), "utf8")).toContain('"targetVersion": "0.2.0"');

    const unapproved = run("update", "--apply", output.plan.planId, "--project", target, "--json");
    expect(unapproved.status).toBe(1);
    expect(JSON.parse(unapproved.stdout)).toEqual(expect.objectContaining({ code: "update.approvalMissing" }));

    const applied = run("update", "--apply", output.plan.planId, "--approve", "framework-update", "--project", target, "--json");
    expect(applied.status).toBe(0);
    expect(JSON.parse(applied.stdout)).toEqual(expect.objectContaining({
      result: expect.objectContaining({ status: "completed", planId: output.plan.planId })
    }));
    const project = JSON.parse(readFileSync(path.join(target, ".flower", "project.json"), "utf8")) as {
      schemaVersion: number;
      flower: { version: string };
    };
    expect(project.schemaVersion).toBe(2);
    expect(project.flower.version).toBe("0.2.0");
  });

  it("keeps release-package dry runs ephemeral and fails closed when the cached package is missing", () => {
    const dryRunTarget = path.join(temporaryDirectory(), "package-dry-run");
    const release = releasePackageFixture();
    expect(run("init", dryRunTarget, "--name", "Package Dry Run", "--skip-install").status).toBe(0);
    setProjectFlowerVersion(dryRunTarget, "0.1.0");
    const dryRun = run("update", "--plan", "--release-package", release, "--project", dryRunTarget, "--dry-run", "--json");
    expect(dryRun.status).toBe(0);
    expect(JSON.parse(dryRun.stdout)).toEqual(expect.objectContaining({ persisted: false }));
    expect(existsSync(path.join(dryRunTarget, ".flower", "cache"))).toBe(false);

    const target = path.join(temporaryDirectory(), "package-missing-cache");
    expect(run("init", target, "--name", "Package Missing Cache", "--skip-install").status).toBe(0);
    setProjectFlowerVersion(target, "0.1.0");
    const planned = JSON.parse(run("update", "--plan", "--release-package", release, "--project", target, "--json").stdout) as {
      plan: { planId: string };
      cachedPackagePath: string;
    };
    rmSync(planned.cachedPackagePath, { recursive: true, force: true });
    const applied = run("update", "--apply", planned.plan.planId, "--approve", "framework-update", "--project", target, "--json");
    expect(applied.status).toBe(1);
    expect(JSON.parse(applied.stdout)).toEqual(expect.objectContaining({ code: "update.packageNotFound" }));
  });

  it("rejects a cached release package changed after planning", () => {
    const target = path.join(temporaryDirectory(), "package-corrupt-cache");
    const release = releasePackageFixture();
    expect(run("init", target, "--name", "Package Corrupt Cache", "--skip-install").status).toBe(0);
    setProjectFlowerVersion(target, "0.1.0");
    const planned = JSON.parse(run("update", "--plan", "--release-package", release, "--project", target, "--json").stdout) as {
      plan: { planId: string };
      cachedPackagePath: string;
    };
    writeFileSync(path.join(planned.cachedPackagePath, "migrations", "project.json"), "changed\n");
    const applied = run("update", "--apply", planned.plan.planId, "--approve", "framework-update", "--project", target, "--json");
    expect(applied.status).toBe(1);
    expect(JSON.parse(applied.stdout)).toEqual(expect.objectContaining({ code: "update.releaseDigestMismatch" }));
  });

  it("rejects stale and tampered persisted update plans", () => {
    const target = path.join(temporaryDirectory(), "update-integrity");
    expect(run("init", target, "--name", "Update Integrity", "--skip-install").status).toBe(0);

    const first = JSON.parse(run("update", "--plan", "--project", target, "--json").stdout) as {
      plan: { planId: string };
      persistedPath: string;
    };
    const projectPath = path.join(target, ".flower", "project.json");
    writeFileSync(projectPath, `${readFileSync(projectPath, "utf8")}\n`);
    const stale = run("update", "--apply", first.plan.planId, "--project", target, "--json");
    expect(stale.status).toBe(1);
    expect(JSON.parse(stale.stdout)).toEqual(expect.objectContaining({ code: "update.projectChanged" }));

    writeFileSync(projectPath, readFileSync(projectPath, "utf8").trimEnd() + "\n");
    const second = JSON.parse(run("update", "--plan", "--project", target, "--json").stdout) as {
      plan: { planId: string };
      persistedPath: string;
    };
    const envelope = JSON.parse(readFileSync(second.persistedPath, "utf8")) as { plan: { targetVersion: string } };
    envelope.plan.targetVersion = "9.9.9";
    writeFileSync(second.persistedPath, `${JSON.stringify(envelope, null, 2)}\n`);
    const tampered = run("update", "--apply", second.plan.planId, "--project", target, "--json");
    expect(tampered.status).toBe(1);
    expect(JSON.parse(tampered.stdout)).toEqual(expect.objectContaining({ code: "update.planCorrupt" }));
  });

  it("requires exactly one update mode", () => {
    const missingMode = run("update", "--json");
    expect(missingMode.status).toBe(2);
    expect(missingMode.stderr).toContain("flower update --plan");

    const conflictingModes = run("update", "--plan", "--apply", "update-0123456789abcdef");
    expect(conflictingModes.status).toBe(2);
    expect(conflictingModes.stderr).toContain("flower update --plan");

    const wrongCommand = run("status", "--apply", "update-0123456789abcdef");
    expect(wrongCommand.status).toBe(2);
    expect(wrongCommand.stderr).toContain("Unsupported option for flower status: --apply");
  });

  it("removes and ejects installed modules through the CLI", () => {
    const parent = temporaryDirectory();
    const target = path.join(parent, "disposition-project");
    const catalog = "tests/fixtures/module-catalog";
    expect(run("init", target, "--name", "Disposition Project", "--skip-install").status).toBe(0);
    expect(run("add", "organizations", "--project", target, "--catalog", catalog).status).toBe(0);

    const removed = run("remove", "organizations", "--project", target, "--catalog", catalog, "--json");
    expect(removed.status).toBe(0);
    expect(() => readFileSync(path.join(target, "src/flower/organizations.ts"))).toThrow();

    const ejected = run("eject", "auth", "--project", target, "--catalog", catalog, "--json");
    expect(ejected.status).toBe(0);
    expect(readFileSync(path.join(target, "src/flower/auth.ts"), "utf8")).toContain("authModule");
    const ownership = JSON.parse(readFileSync(path.join(target, ".flower/ownership.json"), "utf8")) as {
      rules: Array<{ pattern: string; owner: string }>;
    };
    expect(ownership.rules).toContainEqual(expect.objectContaining({ pattern: "src/flower/auth.ts", owner: "project" }));
    expect(run("validate", target).status).toBe(0);
  });
});
