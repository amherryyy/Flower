#!/usr/bin/env node

import { access, lstat, readFile, readdir } from "node:fs/promises";
import { realpathSync } from "node:fs";
import { spawn, spawnSync } from "node:child_process";
import { homedir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  FLOWER_VERSION,
  AdoptionApplicationError,
  AdoptionPlanError,
  AdoptionInspectionError,
  AgentAdapterMaterializationError,
  InitializationError,
  LATEST_PROJECT_SCHEMA_VERSION,
  LocalReleasePackageStore,
  LocalWorkflowJournalStore,
  LocalUpdatePlanStore,
  ModuleAddError,
  ModuleDispositionError,
  ReleasePackageError,
  ReleasePackageStoreError,
  ReleaseUpdatePlanningError,
  UpdateApplicationError,
  UpdatePlanStoreError,
  applyModuleDispositionPlan,
  applyModuleAddPlan,
  applyAgentAdapterMaterializationPlan,
  applyAdoptionPlan,
  applyInitPlan,
  applyUpdatePlan,
  checkProjectSecurity,
  classifyPath,
  combineValidationResults,
  createInitPlan,
  createAdoptionPlan,
  createAdoptionMetadataDocuments,
  createModuleAddPlan,
  createModuleDispositionPlan,
  createReleasePackageUpdatePlan,
  createUpdatePlan,
  createAgentAdapterMaterializationPlan,
  createVerificationReport,
  createWorkflowPlan,
  executeWorkflow,
  loadPersistedWorkflowPlan,
  inspectAdoptionProject,
  loadAppliedAdoptionPlan,
  loadModuleCatalog,
  loadAndVerifyReleasePackage,
  loadAndVerifyAgentSkill,
  materializeCodexSkills,
  loadAndVerifyTemplate,
  normalizeAdoptionExcludedPaths,
  projectSchemaVersion,
  packageManager,
  resolveFrameworkVersion,
  selectTaskWorkflow,
  sha256,
  spawnCommand,
  verificationChecks,
  workflowForRisk,
  validateDocument,
  validateModuleManifest,
  validateOwnershipManifest,
  type Diagnostic,
  type AdoptionInspectionResult,
  type AdoptionPlan,
  type OwnershipManifest,
  type ProjectManifest,
  type SecurityCheckResult,
  type UpdatePlan,
  type ValidationResult,
  type WorkflowDefinition,
  type WorkflowApprovalEvidence,
  type WorkflowActionHandler,
  type WorkflowRisk,
  type VerificationCheckResult
} from "@amher/kernel";
import { loadAgentAdapterAdoptionContext, loadAgentAdapterCliContext, validateProjectAgentAdapters } from "./agent-adapters.js";
import { indexProjectKnowledge, searchProjectKnowledge } from "./knowledge.js";
import { listTechnicalSources, type TechnicalLanguage } from "./technical-sources.js";
import { inspectCodeIntelligence, navigateTypeScriptSymbol } from "./code-intelligence.js";
import { navigateLanguageServerSymbol, type LspLanguage } from "./language-server.js";
import { addProjectMemory, listProjectMemory, removeProjectMemory, searchProjectMemory } from "./project-memory.js";
import { createEngineeringTaskPlan, executeEngineeringTask, DEFAULT_ENGINEERING_STEP_TIMEOUT_MS, type EngineeringTaskConfiguration, type EngineeringTaskCommandRunner } from "./engineering-automation.js";

const EXIT = {
  success: 0,
  failure: 1,
  invalidArguments: 2,
  securityPolicy: 6,
  partial: 8
} as const;

export function workflowApprovalBodies(taskId: string | undefined, planId: string, digest: string): readonly [string, string] {
  const milestone = /^m(\d+)(?:-|$)/i.exec(taskId ?? "")?.[1];
  const marker = milestone ? `M${milestone}` : "M8";
  return [`APPROVE ${marker} ${planId} ${digest}`, `APPROVE M8 ${planId} ${digest}`];
}

export function workflowPublicationBranch(taskId: string | undefined): string {
  return taskId === "m9-closeout" ? "codex/m9-design-intelligence" : "codex/m8-stable-toolkit";
}

interface ParsedArguments {
  command?: string;
  target?: string;
  json: boolean;
  version: boolean;
  help: boolean;
  dryRun: boolean;
  plan: boolean;
  inspect: boolean;
  install: boolean;
  initializeGit: boolean;
  fuzzy: boolean;
  references: boolean;
  includeUntracked: boolean;
  includeStale: boolean;
  delegationCompleted: boolean;
  values: Record<string, string>;
  unknownOptions: string[];
}

interface DoctorCheck {
  id: string;
  status: "pass" | "warn" | "fail";
  message: string;
}

function parseArguments(argv: string[]): ParsedArguments {
const valueOptions = new Set(["--name", "--id", "--template", "--package-manager", "--project", "--catalog", "--modules", "--adapters", "--exclude", "--apply", "--release-package", "--approve", "--summary", "--files", "--external-effects", "--task-id", "--plan-id", "--approval-evidence", "--profile", "--target-branch", "--query", "--limit", "--file", "--line", "--character", "--language", "--content", "--source", "--start-line", "--end-line", "--tag", "--timeout-ms"]);
  const flagOptions = new Set(["--json", "--version", "-v", "--help", "-h", "--dry-run", "--inspect", "--skip-install", "--git", "--plan", "--persist", "--fuzzy", "--include-untracked", "--include-stale", "--references", "--delegation-completed"]);
  const values: Record<string, string> = {};
  const positional: string[] = [];
  const unknownOptions: string[] = [];
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index]!;
    if (valueOptions.has(argument)) {
      const value = argv[index + 1];
      if (!value || value.startsWith("-")) throw new Error(`${argument} requires a value`);
      values[argument.slice(2)] = value;
      index += 1;
    } else if (!argument.startsWith("-")) {
      positional.push(argument);
    } else if (!flagOptions.has(argument)) {
      unknownOptions.push(argument);
    }
  }
  const command = positional[0];
  const target = positional[1];
  return {
    ...(command ? { command } : {}),
    ...(target ? { target } : {}),
    json: argv.includes("--json"),
    version: argv.includes("--version") || argv.includes("-v"),
    help: argv.includes("--help") || argv.includes("-h"),
    dryRun: argv.includes("--dry-run"),
    plan: argv.includes("--plan"),
    inspect: argv.includes("--inspect"),
    install: !argv.includes("--skip-install"),
    initializeGit: argv.includes("--git"),
    fuzzy: argv.includes("--fuzzy"),
    references: argv.includes("--references"),
    includeUntracked: argv.includes("--include-untracked"),
    includeStale: argv.includes("--include-stale"),
    delegationCompleted: argv.includes("--delegation-completed"),
    values,
    unknownOptions
  };
}

function resourceRoot(): string {
  const currentFile = fileURLToPath(import.meta.url);
  return path.resolve(path.dirname(currentFile), "../resources");
}

function schemaRoot(): string {
  return path.join(resourceRoot(), "schemas");
}

function workflowRoot(): string {
  return path.join(resourceRoot(), "workflows");
}

function localTemplatesRoot(): string {
  return path.join(homedir(), ".flower", "templates");
}

interface TemplateListingItem {
  id: string;
  version: string;
  description: string;
  source: "bundled" | "local";
  stack: { language: string; runtime: string; web: string; database: string; packageManager: string };
}

async function readTemplateDirectories(root: string, source: TemplateListingItem["source"], schema: object): Promise<TemplateListingItem[]> {
  let entries: import("node:fs").Dirent[];
  try {
    const details = await lstat(root);
    if (!details.isDirectory() || details.isSymbolicLink()) {
      throw new Error(`Template library '${root}' must be a regular directory`);
    }
    entries = await readdir(root, { withFileTypes: true });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT" && source === "local") return [];
    throw error;
  }
  const ids = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
  const templates: TemplateListingItem[] = [];
  for (const id of ids) {
    const rootForTemplate = path.join(root, id);
    const verified = await loadAndVerifyTemplate(rootForTemplate, schema);
    if (verified.manifest.id !== id) {
      throw new Error(`${source} template directory '${id}' contains manifest '${verified.manifest.id}'`);
    }
    const { manifest } = verified;
    templates.push({
      id: manifest.id,
      version: manifest.version,
      description: manifest.description,
      source,
      stack: {
        ...manifest.stack,
        packageManager: manifest.stack.packageManager ?? "npm"
      }
    });
  }
  return templates;
}

async function listAvailableTemplates(): Promise<TemplateListingItem[]> {
  const schema = await loadJson(path.join(schemaRoot(), "template", "v1.json")) as object;
  const [bundled, local] = await Promise.all([
    readTemplateDirectories(path.join(resourceRoot(), "templates"), "bundled", schema),
    readTemplateDirectories(localTemplatesRoot(), "local", schema)
  ]);
  return [...bundled, ...local].sort((left, right) => left.id.localeCompare(right.id) || left.source.localeCompare(right.source));
}

async function hasRegularDirectory(directory: string, missingAllowed: boolean): Promise<boolean> {
  try {
    const details = await lstat(directory);
    if (!details.isDirectory() || details.isSymbolicLink()) {
      throw new Error(`Template directory '${directory}' must be a regular directory`);
    }
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT" && missingAllowed) return false;
    throw error;
  }
}

async function loadAvailableTemplate(templateId: string, schema: object) {
  const bundledRoot = path.join(resourceRoot(), "templates");
  const localRoot = localTemplatesRoot();
  const candidates: Array<{ root: string; source: "bundled" | "local" }> = [];
  if (await hasRegularDirectory(bundledRoot, false) && await hasRegularDirectory(path.join(bundledRoot, templateId), true)) {
    candidates.push({ root: path.join(bundledRoot, templateId), source: "bundled" });
  }
  if (await hasRegularDirectory(localRoot, true) && await hasRegularDirectory(path.join(localRoot, templateId), true)) {
    candidates.push({ root: path.join(localRoot, templateId), source: "local" });
  }
  if (candidates.length === 0) {
    throw new Error(`Template '${templateId}' was not found. Run 'flower templates' to list available templates.`);
  }
  if (candidates.length > 1) {
    throw new Error(`Template id '${templateId}' is present in both bundled and local libraries; rename one template so ids are unique.`);
  }
  const template = await loadAndVerifyTemplate(candidates[0]!.root, schema);
  if (template.manifest.id !== templateId) {
    throw new Error(`${candidates[0]!.source} template directory '${templateId}' contains manifest '${template.manifest.id}'`);
  }
  return template;
}

function defaultModuleCatalogRoot(): string {
  return path.join(resourceRoot(), "modules");
}

function defaultProjectId(target: string): string {
  return path.basename(path.resolve(target)).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function defaultProjectName(projectId: string): string {
  return projectId.split("-").filter(Boolean).map((word) => `${word[0]?.toUpperCase() ?? ""}${word.slice(1)}`).join(" ");
}

function unsupportedValueOptions(args: ParsedArguments, allowed: string[]): string[] {
  return Object.keys(args.values).filter((option) => !allowed.includes(option)).sort();
}

function commaSeparated(value: string | undefined): string[] {
  if (!value) return [];
  return value.split(",").map((entry) => entry.trim()).filter(Boolean);
}

async function loadJson(filePath: string): Promise<unknown> {
  const content = await readFile(filePath, "utf8");
  return JSON.parse(content) as unknown;
}

async function createCurrentReleaseUpdatePlan(projectRootInput: string): Promise<UpdatePlan> {
  const projectRoot = path.resolve(projectRootInput);
  const controlRoot = path.join(projectRoot, ".flower");
  const [projectBytes, lockBytes, ownershipBytes] = await Promise.all([
    readFile(path.join(controlRoot, "project.json")),
    readFile(path.join(controlRoot, "lock.json")),
    readFile(path.join(controlRoot, "ownership.json"))
  ]);
  const project = JSON.parse(projectBytes.toString("utf8")) as ProjectManifest;
  const resolution = resolveFrameworkVersion({
    currentVersion: project.flower.version,
    requestedVersion: project.flower.version,
    channel: project.flower.channel,
    releases: [{ version: project.flower.version, channel: project.flower.channel }]
  });
  return createUpdatePlan({
    resolution,
    preconditions: {
      projectManifestDigest: sha256(projectBytes),
      lockDigest: sha256(lockBytes),
      ownershipDigest: sha256(ownershipBytes)
    }
  });
}

function sourceDiagnostic(code: string, filePath: string, error: unknown): ValidationResult {
  return {
    valid: false,
    diagnostics: [
      {
        code,
        path: filePath.replaceAll("\\", "/"),
        message: error instanceof Error ? error.message : "Unable to read JSON document",
        severity: "error"
      }
    ]
  };
}

async function validateFile(
  filePath: string,
  schemaPath: string,
  kind: "project" | "ownership" | "template" | "module" | "migration" | "security" | "upload-policy" | "workflow" | "adapter-state" | "verification"
): Promise<ValidationResult> {
  try {
    const [document, schema] = await Promise.all([loadJson(filePath), loadJson(schemaPath)]);
    if (kind === "ownership") return validateOwnershipManifest(schema as object, document);
    if (kind === "module") return validateModuleManifest(schema as object, document);
    return validateDocument(schema as object, document, kind);
  } catch (error) {
    return sourceDiagnostic(`${kind}.read`, filePath, error);
  }
}

async function validateOptionalVerificationFile(filePath: string): Promise<ValidationResult> {
  try {
    const details = await lstat(filePath);
    if (!details.isFile() || details.isSymbolicLink()) throw new Error(`Verification manifest is not a regular file: ${filePath}`);
    return await validateFile(filePath, path.join(schemaRoot(), "verification", "v1.json"), "verification");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return { valid: true, diagnostics: [] };
    return sourceDiagnostic("verification.read", filePath, error);
  }
}

async function validateTarget(targetInput: string): Promise<ValidationResult> {
  const target = path.resolve(targetInput);
  const extension = path.extname(target).toLowerCase();

  if (extension === ".json") {
    const basename = path.basename(target);
    let declaredSchema: string | undefined;
    try {
      const document = await loadJson(target) as { $schema?: unknown };
      if (typeof document.$schema === "string") declaredSchema = document.$schema;
    } catch {
      // validateFile reports the stable read diagnostic below.
    }
    const kind = basename === "ownership.json"
      ? "ownership"
      : basename === "flower.template.json"
        ? "template"
        : basename === "flower.module.json"
          ? "module"
          : declaredSchema === "https://flower.dev/schemas/migration/v1.json"
            ? "migration"
          : declaredSchema === "https://flower.dev/schemas/security/v1.json"
              ? "security"
              : declaredSchema === "https://flower.dev/schemas/upload-policy/v1.json"
                ? "upload-policy"
                : declaredSchema === "https://flower.dev/schemas/workflow/v1.json"
                  ? "workflow"
                  : declaredSchema === "https://flower.dev/schemas/adapter-state/v1.json"
                    ? "adapter-state"
                    : basename === "verification.json" || declaredSchema === "https://flower.dev/schemas/verification/v1.json"
                      ? "verification"
            : "project";
    return validateFile(
      target,
      path.join(schemaRoot(), kind, "v1.json"),
      kind
    );
  }

  const controlDirectory = path.basename(target) === ".flower" ? target : path.join(target, ".flower");
  const [projectResult, ownershipResult] = await Promise.all([
    validateFile(
      path.join(controlDirectory, "project.json"),
      path.join(schemaRoot(), "project", "v1.json"),
      "project"
    ),
    validateFile(
      path.join(controlDirectory, "ownership.json"),
      path.join(schemaRoot(), "ownership", "v1.json"),
      "ownership"
    )
  ]);
  const manifestValidation = combineValidationResults(projectResult, ownershipResult);
  if (!manifestValidation.valid) return manifestValidation;
  const projectRoot = path.dirname(controlDirectory);
  const verificationResult = await validateOptionalVerificationFile(path.join(controlDirectory, "verification.json"));
  return combineValidationResults(manifestValidation, verificationResult, await validateProjectAgentAdapters(projectRoot));
}

function controlDirectoryFor(targetInput: string): string {
  const target = path.resolve(targetInput);
  return path.basename(target) === ".flower" ? target : path.join(target, ".flower");
}

async function isReadable(filePath: string): Promise<boolean> {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function doctorPackageManager(packageManagerId: string, projectRoot: string): Promise<DoctorCheck> {
  let invocation: { executable: string; args: string[]; cwd: string };
  if (packageManagerId === "npm") {
    invocation = process.platform === "win32"
      ? { executable: process.env.ComSpec ?? "cmd.exe", args: ["/d", "/s", "/c", "npm.cmd", "--version"], cwd: projectRoot }
      : { executable: "npm", args: ["--version"], cwd: projectRoot };
  } else if (packageManagerId === "uv") {
    invocation = { executable: "uv", args: ["--version"], cwd: projectRoot };
  } else if (packageManagerId === "cargo") {
    invocation = { executable: "cargo", args: ["--version"], cwd: projectRoot };
  } else if (packageManagerId === "dotnet") {
    invocation = { executable: "dotnet", args: ["--version"], cwd: projectRoot };
  } else {
    return {
      id: "runtime.package-manager",
      status: "warn",
      message: `No availability probe is configured for package manager '${packageManagerId}'.`
    };
  }

  try {
    const result = await spawnCommand(invocation);
    if (result.exitCode === 0) {
      const version = result.stdout.trim() || result.stderr.trim();
      return {
        id: "runtime.package-manager",
        status: "pass",
        message: `${packageManagerId} is available${version ? ` (${version})` : ""}.`
      };
    }
    return {
      id: "runtime.package-manager",
      status: "fail",
      message: packageManagerUnavailableMessage(packageManagerId, `the version command exited with code ${result.exitCode}`)
    };
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    const reason = code ? `the process could not be started (${code})` : "the executable could not be started";
    return {
      id: "runtime.package-manager",
      status: "fail",
      message: packageManagerUnavailableMessage(packageManagerId, reason)
    };
  }
}

function packageManagerUnavailableMessage(packageManagerId: string, reason: string): string {
  if (packageManagerId === "npm") {
    return `npm is unavailable because ${reason}. Install Node.js 22 or newer; in PowerShell, use npm.cmd if npm.ps1 is blocked by execution policy.`;
  }
  if (packageManagerId === "uv") {
    return `uv is unavailable because ${reason}. Confirm 'where.exe uv.exe' returns a path; if uv is not installed, use 'winget install --id astral-sh.uv -e' and open a new terminal.`;
  }
  if (packageManagerId === "cargo") {
    return `Cargo is unavailable because ${reason}. Install stable Rust with rustup, including Cargo, rustfmt, and Clippy, then open a new terminal.`;
  }
  return `.NET SDK is unavailable because ${reason}. Install the project-targeted .NET SDK and open a new terminal.`;
}

async function readRuntimeManifest(projectRoot: string, relativePath: string, label: string): Promise<string | DoctorCheck> {
  const filePath = path.join(projectRoot, relativePath);
  try {
    const details = await lstat(filePath);
    if (!details.isFile() || details.isSymbolicLink() || details.size > 1024 * 1024) {
      return {
        id: "runtime.requirement",
        status: "fail",
        message: `${relativePath} is not a regular file under one MiB; Flower cannot inspect the ${label} requirement.`
      };
    }
    return await readFile(filePath, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return {
        id: "runtime.requirement",
        status: "warn",
        message: `No ${relativePath} was found; Flower cannot determine the ${label} requirement.`
      };
    }
    throw error;
  }
}

function parseNumericVersion(value: string): [number, number, number] | undefined {
  const match = value.match(/(?:^|\s|v)(\d+)\.(\d+)(?:\.(\d+))?/);
  if (!match) return undefined;
  return [Number(match[1]), Number(match[2]), Number(match[3] ?? "0")];
}

async function doctorRustRuntime(projectRoot: string, cargoAvailable: boolean): Promise<DoctorCheck> {
  if (!cargoAvailable) {
    return { id: "runtime.rust", status: "warn", message: "Skipped Rust checks because Cargo is unavailable." };
  }
  const contents = await readRuntimeManifest(projectRoot, "Cargo.toml", "Rust");
  if (typeof contents !== "string") return { ...contents, id: "runtime.rust" };
  const inPackageSection = contents.split(/\r?\n/).reduce<{ active: boolean; requirement?: string }>((state, line) => {
    const trimmed = line.trim();
    if (trimmed.startsWith("[") && trimmed.endsWith("]")) state.active = trimmed === "[package]";
    else if (state.active && state.requirement === undefined) {
      const version = line.match(/^\s*rust-version\s*=\s*(["'])([^"']+)\1\s*(?:#.*)?$/)?.[2];
      if (version !== undefined) state.requirement = version;
    }
    return state;
  }, { active: false });
  if (!inPackageSection.requirement) {
    return { id: "runtime.rust", status: "warn", message: "Cargo.toml has no simple [package].rust-version; Flower cannot check the Rust compiler minimum." };
  }
  const required = parseNumericVersion(inPackageSection.requirement);
  if (!required) {
    return { id: "runtime.rust", status: "fail", message: "Cargo.toml has an unsupported rust-version value." };
  }
  try {
    const [compiler, formatter, clippy] = await Promise.all([
      spawnCommand({ executable: "rustc", args: ["--version"], cwd: projectRoot }),
      spawnCommand({ executable: "cargo", args: ["fmt", "--version"], cwd: projectRoot }),
      spawnCommand({ executable: "cargo", args: ["clippy", "--version"], cwd: projectRoot })
    ]);
    const actual = parseNumericVersion(compiler.stdout.trim());
    if (compiler.exitCode !== 0 || !actual) {
      return { id: "runtime.rust", status: "fail", message: "rustc is unavailable or returned an unrecognized version." };
    }
    const supported = actual[0] > required[0] || (actual[0] === required[0] && actual[1] >= required[1]);
    if (!supported) {
      return { id: "runtime.rust", status: "fail", message: `rustc ${actual.join(".")} is older than the project minimum ${inPackageSection.requirement}.` };
    }
    if (formatter.exitCode !== 0 || clippy.exitCode !== 0) {
      return { id: "runtime.rust", status: "fail", message: "Stable rustfmt and Clippy components are required; install them with 'rustup component add rustfmt clippy'." };
    }
    return { id: "runtime.rust", status: "pass", message: `Rust ${compiler.stdout.trim().replace(/^rustc\s+/, "")} meets rust-version ${inPackageSection.requirement}; Cargo, rustfmt, and Clippy are available.` };
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    return { id: "runtime.rust", status: "fail", message: `Rust toolchain check could not start${code ? ` (${code})` : ""}.` };
  }
}

async function doctorDotnetRuntime(projectRoot: string, dotnetAvailable: boolean): Promise<DoctorCheck> {
  if (!dotnetAvailable) {
    return { id: "runtime.dotnet", status: "warn", message: "Skipped .NET SDK compatibility checks because dotnet is unavailable." };
  }
  const contents = await readRuntimeManifest(projectRoot, "FlowerApp.csproj", ".NET");
  if (typeof contents !== "string") return { ...contents, id: "runtime.dotnet" };
  const target = contents.match(/<TargetFramework>\s*net(\d+)\.(\d+)\s*<\/TargetFramework>/i);
  if (!target) {
    return { id: "runtime.dotnet", status: "warn", message: "FlowerApp.csproj has no simple netX.Y TargetFramework; Flower cannot check SDK compatibility." };
  }
  try {
    const sdk = await spawnCommand({ executable: "dotnet", args: ["--version"], cwd: projectRoot });
    const actual = parseNumericVersion(sdk.stdout.trim());
    if (sdk.exitCode !== 0 || !actual) {
      return { id: "runtime.dotnet", status: "fail", message: "dotnet is unavailable or returned an unrecognized SDK version." };
    }
    const expectedMajor = Number(target[1]);
    if (actual[0] < expectedMajor) {
      return { id: "runtime.dotnet", status: "fail", message: `.NET SDK ${actual.join(".")} is older than target framework net${target[1]}.${target[2]}; install the .NET ${expectedMajor} SDK or newer.` };
    }
    return { id: "runtime.dotnet", status: "pass", message: `.NET SDK ${sdk.stdout.trim()} matches target framework net${target[1]}.${target[2]}.` };
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    return { id: "runtime.dotnet", status: "fail", message: `dotnet SDK check could not start${code ? ` (${code})` : ""}.` };
  }
}

async function doctorGodotRuntime(projectRoot: string): Promise<DoctorCheck> {
  const executable = process.env.GODOT_BIN ?? (process.platform === "win32" ? "godot.exe" : "godot");
  try {
    const result = await spawnCommand({ executable, args: ["--version"], cwd: projectRoot });
    const actual = parseNumericVersion(result.stdout.trim());
    if (result.exitCode !== 0 || !actual) {
      return { id: "runtime.godot", status: "fail", message: "Godot is unavailable or returned an unrecognized version." };
    }
    if (actual[0] < 4) {
      return { id: "runtime.godot", status: "fail", message: `Godot ${actual.join(".")} is older than the supported Godot 4 baseline.` };
    }
    return { id: "runtime.godot", status: "pass", message: `Godot ${result.stdout.trim()} meets the Godot 4 baseline.` };
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    const restricted = code === "EPERM" || code === "EACCES";
    return {
      id: "runtime.godot",
      status: restricted ? "warn" : "fail",
      message: `Godot toolchain check could not start${code ? ` (${code})` : ""}; install Godot 4 and make it available on PATH or set GODOT_BIN.`
    };
  }
}

async function doctorPythonRuntime(projectRoot: string, packageManagerAvailable: boolean): Promise<DoctorCheck> {
  if (!packageManagerAvailable) {
    return {
      id: "runtime.python",
      status: "warn",
      message: "Skipped Python interpreter discovery because uv is unavailable."
    };
  }

  const pyprojectPath = path.join(projectRoot, "pyproject.toml");
  let contents: string;
  try {
    const details = await lstat(pyprojectPath);
    if (!details.isFile() || details.isSymbolicLink() || details.size > 1024 * 1024) {
      return {
        id: "runtime.python",
        status: "fail",
        message: "pyproject.toml is not a regular file under one MiB; Flower cannot inspect the Python requirement."
      };
    }
    contents = await readFile(pyprojectPath, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return { id: "runtime.python", status: "warn", message: "No pyproject.toml was found; Flower cannot determine the supported Python range." };
    }
    throw error;
  }

  const requirement = readPythonRequirement(contents);
  if (!requirement) {
    return {
      id: "runtime.python",
      status: "warn",
      message: "pyproject.toml has no simple [project].requires-python declaration; Flower cannot check interpreter compatibility."
    };
  }
  if (!/^[0-9A-Za-z.,<>!=+*~ -]+$/.test(requirement) || requirement.startsWith("-")) {
    return {
      id: "runtime.python",
      status: "fail",
      message: "The [project].requires-python value contains unsupported characters; Flower did not pass it to uv."
    };
  }

  try {
    const result = await spawnCommand({
      executable: "uv",
      args: ["python", "find", "--system", "--no-managed-python", requirement],
      cwd: projectRoot
    });
    if (result.exitCode === 0) {
      const interpreter = result.stdout.trim().split(/\r?\n/).find(Boolean);
      return {
        id: "runtime.python",
        status: "pass",
        message: `Found system Python ${interpreter ? `at ${interpreter}` : "compatible with"} requires-python '${requirement}'.`
      };
    }
    const detail = (result.stderr.trim() || result.stdout.trim()).slice(0, 300);
    return {
      id: "runtime.python",
      status: "fail",
      message: `No system Python was found for requires-python '${requirement}'.${detail ? ` uv: ${detail}` : " Install a compatible system Python and rerun Doctor."}`
    };
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    return {
      id: "runtime.python",
      status: "fail",
      message: `Python interpreter discovery could not start${code ? ` (${code})` : ""}. Flower did not run project code.`
    };
  }
}

function readPythonRequirement(pyproject: string): string | undefined {
  let inProjectTable = false;
  for (const line of pyproject.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
      inProjectTable = trimmed === "[project]";
      continue;
    }
    if (!inProjectTable) continue;
    const match = line.match(/^\s*requires-python\s*=\s*(["'])([^"']+)\1\s*(?:#.*)?$/);
    if (match) return match[2];
  }
  return undefined;
}

async function doctorTarget(targetInput: string): Promise<{
  healthy: boolean;
  checks: DoctorCheck[];
  diagnostics: Diagnostic[];
}> {
  const controlDirectory = controlDirectoryFor(targetInput);
  const projectPath = path.join(controlDirectory, "project.json");
  const ownershipPath = path.join(controlDirectory, "ownership.json");
  const nodeMajor = Number.parseInt(process.versions.node.split(".")[0] ?? "0", 10);
  const [projectReadable, ownershipReadable] = await Promise.all([
    isReadable(projectPath),
    isReadable(ownershipPath)
  ]);
  const checks: DoctorCheck[] = [
    {
      id: "runtime.node",
      status: nodeMajor >= 22 ? "pass" : "fail",
      message: `Node.js ${process.versions.node} ${nodeMajor >= 22 ? "is supported" : "is unsupported; Flower requires Node.js 22 or newer"}.`
    },
    {
      id: "manifest.project",
      status: projectReadable ? "pass" : "fail",
      message: projectReadable ? "Project manifest is readable." : `Project manifest is missing or unreadable: ${projectPath}`
    },
    {
      id: "manifest.ownership",
      status: ownershipReadable ? "pass" : "fail",
      message: ownershipReadable
        ? "Ownership manifest is readable."
        : `Ownership manifest is missing or unreadable: ${ownershipPath}`
    }
  ];

  if (projectReadable) {
    try {
      const version = projectSchemaVersion(await loadJson(projectPath));
      checks.push({
        id: "manifest.schema-version",
        status: version === LATEST_PROJECT_SCHEMA_VERSION ? "pass" : version < LATEST_PROJECT_SCHEMA_VERSION ? "warn" : "fail",
        message:
          version === LATEST_PROJECT_SCHEMA_VERSION
            ? `Project manifest uses the current schema version (${version}).`
            : version < LATEST_PROJECT_SCHEMA_VERSION
              ? `Project manifest schema version ${version} can be migrated to ${LATEST_PROJECT_SCHEMA_VERSION}.`
              : `Project manifest schema version ${version} is newer than this Flower release supports.`
      });
    } catch (error) {
      checks.push({
        id: "manifest.schema-version",
        status: "fail",
        message: error instanceof Error ? error.message : "Project schema version is invalid."
      });
    }
  }

  const validation = await validateTarget(targetInput);
  checks.push({
    id: "manifest.validation",
    status: validation.valid ? "pass" : "fail",
    message: validation.valid ? "Flower manifests are valid." : "One or more Flower manifests are invalid."
  });
  if (validation.valid && projectReadable) {
    const project = await loadJson(projectPath) as ProjectManifest;
    const projectRoot = path.dirname(controlDirectory);
    if (project.stack.runtime.toLowerCase() === "godot") {
      checks.push(await doctorGodotRuntime(projectRoot));
    }
    const packageManagerCheck = project.stack.packageManager
      ? await doctorPackageManager(project.stack.packageManager, projectRoot)
      : undefined;
    if (packageManagerCheck) checks.push(packageManagerCheck);
    if (packageManagerCheck && project.stack.language.toLowerCase() === "python" && project.stack.packageManager === "uv") {
      checks.push(await doctorPythonRuntime(projectRoot, packageManagerCheck.status === "pass"));
    }
    if (packageManagerCheck && project.stack.language.toLowerCase() === "rust" && project.stack.packageManager === "cargo") {
      checks.push(await doctorRustRuntime(projectRoot, packageManagerCheck.status === "pass"));
    }
    if (packageManagerCheck && project.stack.language.toLowerCase() === "csharp" && project.stack.packageManager === "dotnet") {
      checks.push(await doctorDotnetRuntime(projectRoot, packageManagerCheck.status === "pass"));
    }
  }

  return {
    healthy: checks.every((check) => check.status !== "fail"),
    checks,
    diagnostics: validation.diagnostics
  };
}

async function statusTarget(targetInput: string): Promise<{
  valid: boolean;
  project?: Pick<ProjectManifest["project"], "id" | "name"> & { mode: ProjectManifest["mode"] };
  flowerVersion?: string;
  schemaVersion?: number;
  modules?: string[];
  ownershipRules?: number;
  diagnostics: Diagnostic[];
}> {
  const validation = await validateTarget(targetInput);
  if (!validation.valid) {
    return { valid: false, diagnostics: validation.diagnostics };
  }

  const controlDirectory = controlDirectoryFor(targetInput);
  const [project, ownership] = (await Promise.all([
    loadJson(path.join(controlDirectory, "project.json")),
    loadJson(path.join(controlDirectory, "ownership.json"))
  ])) as [ProjectManifest, OwnershipManifest];

  return {
    valid: true,
    project: {
      id: project.project.id,
      name: project.project.name,
      mode: project.mode
    },
    flowerVersion: project.flower.version,
    schemaVersion: project.schemaVersion,
    modules: Object.keys(project.modules ?? {}).sort(),
    ownershipRules: ownership.rules.length,
    diagnostics: []
  };
}

function formatDiagnostic(diagnostic: Diagnostic): string {
  return `${diagnostic.severity.toUpperCase()} ${diagnostic.code} ${diagnostic.path}: ${diagnostic.message}`;
}

function printValidation(result: ValidationResult, json: boolean): void {
  if (json) {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    return;
  }

  if (result.valid) {
    process.stdout.write("Flower validation passed.\n");
    return;
  }

  process.stdout.write("Flower validation failed.\n");
  result.diagnostics.forEach((diagnostic) => {
    process.stdout.write(`${formatDiagnostic(diagnostic)}\n`);
  });
}

function printDoctor(result: Awaited<ReturnType<typeof doctorTarget>>, json: boolean): void {
  if (json) {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    return;
  }

  process.stdout.write(result.healthy ? "Flower doctor found no blocking problems.\n" : "Flower doctor found blocking problems.\n");
  result.checks.forEach((check) => {
    process.stdout.write(`${check.status.toUpperCase()} ${check.id}: ${check.message}\n`);
  });
  result.diagnostics.forEach((diagnostic) => {
    process.stdout.write(`${formatDiagnostic(diagnostic)}\n`);
  });
}

function printStatus(result: Awaited<ReturnType<typeof statusTarget>>, json: boolean): void {
  if (json) {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    return;
  }

  if (!result.valid || !result.project) {
    process.stdout.write("Flower project status is unavailable because validation failed.\n");
    result.diagnostics.forEach((diagnostic) => {
      process.stdout.write(`${formatDiagnostic(diagnostic)}\n`);
    });
    return;
  }

  process.stdout.write(`${result.project.name} (${result.project.id})\n`);
  process.stdout.write(`Mode: ${result.project.mode}\n`);
  process.stdout.write(`Flower: ${result.flowerVersion}\n`);
  process.stdout.write(`Schema: ${result.schemaVersion}\n`);
  process.stdout.write(`Modules: ${result.modules?.length ? result.modules.join(", ") : "none"}\n`);
  process.stdout.write(`Ownership rules: ${result.ownershipRules}\n`);
}

function printSecurity(result: SecurityCheckResult, json: boolean): void {
  if (json) {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    return;
  }
  process.stdout.write(result.secure ? "Flower security check passed.\n" : "Flower security check failed.\n");
  result.diagnostics.forEach((entry) => process.stdout.write(`${formatDiagnostic(entry)}\n`));
  process.stdout.write(`Scanned ${result.summary.filesScanned} text files, ${result.summary.packageManifestsScanned} package manifests, ${result.summary.lockfilePackagesChecked} locked packages, and ${result.summary.workflowFilesChecked} CI workflows.\n`);
  process.stdout.write("Live vulnerability database: not configured (offline baseline only).\n");
}

function printAdoptionInspection(result: AdoptionInspectionResult, json: boolean): void {
  if (json) {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    return;
  }
  process.stdout.write(
    result.state === "ready"
      ? `Adoption inspection is ready for ${result.projectRoot}.\n`
      : `Adoption inspection is blocked for ${result.projectRoot}.\n`
  );
  process.stdout.write(`Languages: ${result.stack.languages.length ? result.stack.languages.join(", ") : "none detected"}\n`);
  process.stdout.write(`Runtime: ${result.stack.runtimes.length ? result.stack.runtimes.join(", ") : "none detected"}\n`);
  process.stdout.write(`Web: ${result.stack.web.length ? result.stack.web.join(", ") : "none detected"}\n`);
  process.stdout.write(`Database: ${result.stack.databases.length ? result.stack.databases.join(", ") : "none detected"}\n`);
  process.stdout.write(`Package manager: ${result.packageManager.selected ?? result.packageManager.state}\n`);
  process.stdout.write(`CI: ${result.ci.providers.length ? result.ci.providers.join(", ") : "none detected"}\n`);
  process.stdout.write(`Agent instructions: ${result.agentInstructions.length ? result.agentInstructions.join(", ") : "none detected"}\n`);
  process.stdout.write(`Git: ${result.git.present ? `${result.git.repositoryRoot ?? "detected"}${result.git.dirty ? ", dirty" : ", clean"}` : "not detected"}\n`);
  result.diagnostics.forEach((entry) => process.stdout.write(`${formatDiagnostic(entry)}\n`));
}

function printAdoptionPlan(plan: AdoptionPlan, json: boolean): void {
  if (json) {
    process.stdout.write(`${JSON.stringify(plan, null, 2)}\n`);
    return;
  }
  process.stdout.write(`Adoption plan ${plan.planId} is ${plan.state}.\n`);
  process.stdout.write(`Project: ${plan.project.name} (${plan.project.id}) at ${plan.projectRoot}\n`);
  process.stdout.write(`Package manager: ${plan.packageManager ?? "none detected"}\n`);
  process.stdout.write(`Existing project-owned files: ${plan.classifications.length}\n`);
  process.stdout.write(`Explicitly excluded paths: ${plan.excludedPaths?.length ? plan.excludedPaths.join(", ") : "none"}\n`);
  process.stdout.write(`Modules requested: ${plan.modules.length ? plan.modules.join(", ") : "none"}\n`);
  process.stdout.write(`Adapters requested: ${plan.adapters.length ? plan.adapters.join(", ") : "none"}\n`);
  plan.metadata.forEach((document) => process.stdout.write(`- create ${document.path} (${document.digest})\n`));
  plan.conflicts.forEach((conflict) => process.stdout.write(`- conflict ${conflict.path}: ${conflict.message}\n`));
}

function printHelp(): void {
  process.stdout.write(`Flower ${FLOWER_VERSION}\n\n`);
  process.stdout.write("Usage:\n");
  process.stdout.write("  flower --version\n");
  process.stdout.write("  flower validate [project-or-json-path] [--json]\n");
  process.stdout.write("  flower doctor [project-path] [--json]\n");
  process.stdout.write("  flower status [project-path] [--json]\n");
  process.stdout.write("  flower workflow select --summary <text> [--files <paths>] [--external-effects <ids>] [--persist] [--json]\n");
  process.stdout.write("  flower workflow run --plan-id <id> --task-id <id> --summary <text> [--project <path>] [--approval-evidence <json>] [--delegation-completed] [--json]\n");
  process.stdout.write("  flower workflow resume --plan-id <id> [--task-id <id>] [--summary <text>] [--project <path>] [--approval-evidence <json>] [--delegation-completed] [--json]\n");
  process.stdout.write("  flower verify [project-path] [--profile quick|standard|critical] [--json]\n");
  process.stdout.write("  flower update --plan [--release-package <path>] [--project <path>] [--dry-run] [--json]\n");
  process.stdout.write("  flower update --apply <plan-id> [--approve <ids>] [--project <path>] [--json]\n");
  process.stdout.write("  flower adopt <existing-project-path> --inspect [--json]\n");
  process.stdout.write("  flower adopt <existing-project-path> [--name <name>] [--id <id>] [--json]\n");
  process.stdout.write("  flower adopt <existing-project-path> --dry-run [--name <name>] [--id <id>]\n");
  process.stdout.write("               [--modules <ids>] [--adapters <ids>] [--exclude <paths>] [--catalog <path>] [--json]\n");
  process.stdout.write("  flower security check [--project <path>] [--json]\n");
  process.stdout.write("  flower adapters sync [--project <path>] [--dry-run] [--json]\n");
  process.stdout.write("  flower skills sync [--project <path>] [--json]\n");
  process.stdout.write("  flower knowledge index [--project <path>] [--include-untracked] [--json]\n");
  process.stdout.write("  flower knowledge search --query <text> [--project <path>] [--limit <n>] [--fuzzy] [--json]\n");
  process.stdout.write("  flower knowledge sources [--language typescript|python|rust|csharp] [--json]\n");
  process.stdout.write("  flower code-intelligence check [--project <path>] [--json]\n");
  process.stdout.write("  flower code-intelligence locate --project <path> --file <path> --line <n> --character <n> [--references] [--json]\n");
  process.stdout.write("  flower memory add --project <path> --content <text> --source <tracked-path> --start-line <n> [--end-line <n>] [--tag <a,b>] [--json]\n");
  process.stdout.write("  flower memory list|search|remove [--project <path>] [--query <text>] [--id <id>] [--include-stale] [--json]\n");
  process.stdout.write("  flower engineering plan|verify [--project <path>] [--timeout-ms <n>] [--json]\n");
  process.stdout.write("  flower templates [--json]\n");
  process.stdout.write("  flower init <target> [--name <name>] [--id <id>] [--template <id>]\n");
  process.stdout.write("              [--package-manager <id>] [--dry-run] [--skip-install] [--git] [--json]\n");
  process.stdout.write("  flower add <module> [--project <path>] [--catalog <path>] [--dry-run] [--json]\n");
  process.stdout.write("  flower remove <module> [--project <path>] [--catalog <path>] [--dry-run] [--json]\n");
  process.stdout.write("  flower eject <module> [--project <path>] [--catalog <path>] [--dry-run] [--json]\n");
}

const VERIFY_PACKAGE_SCRIPTS: Partial<Record<ReturnType<typeof verificationChecks>[number], string>> = {
  tests: "test",
  typecheck: "typecheck",
  lint: "lint",
  build: "build"
};

async function readOptionalProjectJson(projectRoot: string, relativePath: string): Promise<Record<string, unknown> | undefined> {
  let current = projectRoot;
  const segments = relativePath.split(/[\\/]/).filter(Boolean);
  for (const segment of segments.slice(0, -1)) {
    current = path.join(current, segment);
    try {
      const details = await lstat(current);
      if (!details.isDirectory() || details.isSymbolicLink()) {
        throw new Error(`Verification input directory is unsafe: ${relativePath}`);
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
      throw error;
    }
  }
  const filePath = path.join(current, segments.at(-1)!);
  try {
    const details = await lstat(filePath);
    if (!details.isFile() || details.isSymbolicLink() || details.size > 1024 * 1024) {
      throw new Error(`Verification input is unsafe or exceeds one MiB: ${relativePath}`);
    }
    const value = JSON.parse(await readFile(filePath, "utf8")) as unknown;
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      throw new Error(`Verification input must contain a JSON object: ${relativePath}`);
    }
    return value as Record<string, unknown>;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw error;
  }
}

async function verifyProject(projectRootInput: string, profile: WorkflowRisk, json: boolean) {
  const projectRoot = path.resolve(projectRootInput);
  const rootDetails = await lstat(projectRoot);
  if (!rootDetails.isDirectory() || rootDetails.isSymbolicLink()) throw new Error("Verification target must be a regular directory");
  const [packageDocument, flowerProject, securityPolicy, verificationDocument] = await Promise.all([
    readOptionalProjectJson(projectRoot, "package.json"),
    readOptionalProjectJson(projectRoot, ".flower/project.json"),
    readOptionalProjectJson(projectRoot, ".flower/security.json"),
    readOptionalProjectJson(projectRoot, ".flower/verification.json")
  ]);
  const verificationValidation = await validateOptionalVerificationFile(path.join(projectRoot, ".flower", "verification.json"));
  const configuredChecks = verificationDocument?.checks && typeof verificationDocument.checks === "object" && !Array.isArray(verificationDocument.checks)
    ? verificationDocument.checks as Record<string, { executable: string; args: string[] }>
    : {};
  const scripts = packageDocument?.scripts && typeof packageDocument.scripts === "object" && !Array.isArray(packageDocument.scripts)
    ? packageDocument.scripts as Record<string, unknown>
    : {};
  const stack = flowerProject?.stack && typeof flowerProject.stack === "object" && !Array.isArray(flowerProject.stack)
    ? flowerProject.stack as Record<string, unknown>
    : {};
  const managerDeclaration = typeof stack.packageManager === "string"
    ? stack.packageManager
    : typeof packageDocument?.packageManager === "string"
      ? packageDocument.packageManager.split("@")[0]
      : undefined;
  let packageManagerEvidence = managerDeclaration;
  if (!packageManagerEvidence) {
    try {
      const lock = await lstat(path.join(projectRoot, "package-lock.json"));
      if (lock.isFile() && !lock.isSymbolicLink()) packageManagerEvidence = "npm";
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
  }
  const results: VerificationCheckResult[] = [];
  const requestedChecks = verificationChecks(profile);
  for (const id of requestedChecks) {
    if (!verificationValidation.valid && ["tests", "typecheck", "lint", "build"].includes(id)) {
      results.push({
        id,
        status: "failed",
        message: `Invalid .flower/verification.json: ${verificationValidation.diagnostics.map(({ code }) => code).join(", ")}`
      });
      continue;
    }
    const configuredCommand = configuredChecks[id];
    if (configuredCommand && ["tests", "typecheck", "lint", "build"].includes(id)) {
      const command = [configuredCommand.executable, ...configuredCommand.args].join(" ");
      try {
        const outcome = await spawnCommand({
          executable: configuredCommand.executable,
          args: configuredCommand.args,
          cwd: projectRoot
        });
        if (!json && outcome.stdout) process.stdout.write(outcome.stdout);
        if (!json && outcome.stderr) process.stderr.write(outcome.stderr);
        results.push({
          id,
          status: outcome.exitCode === 0 ? "passed" : "failed",
          command,
          exitCode: outcome.exitCode,
          ...(outcome.exitCode === 0 ? {} : { message: `Command exited with code ${outcome.exitCode}.` })
        });
      } catch (error) {
        results.push({ id, status: "failed", command, message: error instanceof Error ? error.message : "Command could not be started." });
      }
      continue;
    }
    const script = VERIFY_PACKAGE_SCRIPTS[id];
    if (script) {
      if (typeof scripts[script] !== "string") {
        results.push({ id, status: "skipped", message: `No package script named '${script}' is declared.` });
        continue;
      }
      if (packageManagerEvidence !== "npm") {
        results.push({
          id,
          status: "skipped",
          message: packageManagerEvidence
            ? `Package manager '${packageManagerEvidence}' is not supported by this verification runner.`
            : "No npm package-manager declaration or lockfile was found."
        });
        continue;
      }
      const command = "npm run " + script;
      try {
        const outcome = await spawnCommand(packageManager("npm").runScript(projectRoot, script));
        if (!json && outcome.stdout) process.stdout.write(outcome.stdout);
        if (!json && outcome.stderr) process.stderr.write(outcome.stderr);
        results.push({
          id,
          status: outcome.exitCode === 0 ? "passed" : "failed",
          command,
          exitCode: outcome.exitCode,
          ...(outcome.exitCode === 0 ? {} : { message: `Command exited with code ${outcome.exitCode}.` })
        });
      } catch (error) {
        results.push({ id, status: "failed", command, message: error instanceof Error ? error.message : "Command could not be started." });
      }
      continue;
    }

    if (id === "architecture") {
      if (!flowerProject) {
        results.push({ id, status: "skipped", message: "Project has no Flower manifest to validate." });
      } else {
        const validation = await validateTarget(projectRoot);
        results.push({
          id,
          status: validation.valid ? "passed" : "failed",
          command: "flower validate <project>",
          ...(validation.valid ? {} : { message: validation.diagnostics.map(({ code }) => code).join(", ") })
        });
      }
      continue;
    }

    if (id === "security") {
      if (!securityPolicy) {
        results.push({ id, status: "skipped", message: "Project has no Flower security baseline." });
      } else {
        const result = await checkProjectSecurity(
          projectRoot,
          await loadJson(path.join(schemaRoot(), "security", "v1.json")) as object,
          await loadJson(path.join(schemaRoot(), "upload-policy", "v1.json")) as object
        );
        results.push({
          id,
          status: result.secure ? "passed" : "failed",
          command: "flower security check",
          ...(result.secure ? {} : { message: result.diagnostics.map(({ code }) => code).join(", ") })
        });
      }
    }
  }
  const report = createVerificationReport(profile, results);
  return { projectRoot, ...report };
}

const runEngineeringCommand: EngineeringTaskCommandRunner = (invocation, { signal }) => new Promise((resolve, reject) => {
  const child = spawn(invocation.executable, invocation.args, {
    cwd: invocation.cwd,
    shell: false,
    windowsHide: true,
    detached: process.platform !== "win32",
    stdio: ["ignore", "pipe", "pipe"]
  });
  let stdout = "";
  let stderr = "";
  let stdoutSize = 0;
  let stderrSize = 0;
  const outputLimit = 8 * 1024 * 1024;
  child.stdout?.setEncoding("utf8");
  child.stderr?.setEncoding("utf8");
  child.stdout?.on("data", (chunk: string) => {
    stdoutSize += Buffer.byteLength(chunk, "utf8");
    if (Buffer.byteLength(stdout, "utf8") < outputLimit) stdout += chunk;
  });
  child.stderr?.on("data", (chunk: string) => {
    stderrSize += Buffer.byteLength(chunk, "utf8");
    if (Buffer.byteLength(stderr, "utf8") < outputLimit) stderr += chunk;
  });
  const stop = () => {
    if (process.platform === "win32" && child.pid) {
      const tree = spawn("taskkill.exe", ["/PID", String(child.pid), "/T", "/F"], { windowsHide: true, shell: false, stdio: "ignore" });
      tree.unref();
    } else if (child.pid) {
      try { process.kill(-child.pid, "SIGTERM"); } catch { child.kill("SIGTERM"); }
    } else {
      child.kill();
    }
  };
  signal.addEventListener("abort", stop, { once: true });
  child.once("error", (error) => {
    signal.removeEventListener("abort", stop);
    reject(error);
  });
  child.once("close", (code) => {
    signal.removeEventListener("abort", stop);
    if (stdoutSize > outputLimit) stdout = stdout.slice(0, outputLimit) + "\n[output truncated]";
    if (stderrSize > outputLimit) stderr = stderr.slice(0, outputLimit) + "\n[output truncated]";
    resolve({ exitCode: code ?? 1, stdout, stderr });
  });
  if (signal.aborted) stop();
});

async function main(): Promise<number> {
  const args = parseArguments(process.argv.slice(2));

  if (args.unknownOptions.length > 0) {
    process.stderr.write(`Unknown option${args.unknownOptions.length === 1 ? "" : "s"}: ${args.unknownOptions.join(", ")}\n`);
    return EXIT.invalidArguments;
  }

  if (args.version) {
    process.stdout.write(`${FLOWER_VERSION}\n`);
    return EXIT.success;
  }

  if (args.help || !args.command) {
    printHelp();
    return EXIT.success;
  }

  if (args.command === "knowledge") {
    if (args.target === "sources") {
      const languages: TechnicalLanguage[] = ["typescript", "python", "rust", "csharp"];
      const languageInput = args.values.language;
      if (
        unsupportedValueOptions(args, ["language"]).length > 0 ||
        args.dryRun || args.plan || args.inspect || args.initializeGit || !args.install || args.references || args.fuzzy || args.includeUntracked
      ) {
        process.stderr.write("Usage: flower knowledge sources [--language typescript|python|rust|csharp] [--json]\n");
        return EXIT.invalidArguments;
      }
      if (languageInput && !languages.includes(languageInput as TechnicalLanguage)) {
        const message = `Unsupported language '${languageInput}'. Supported languages: ${languages.join(", ")}.`;
        if (args.json) {
          process.stdout.write(`${JSON.stringify({ schemaVersion: 1, command: "knowledge-sources", state: "error", code: "knowledge.languageUnsupported", message }, null, 2)}\n`);
        } else {
          process.stderr.write(`${message}\n`);
        }
        return EXIT.invalidArguments;
      }
      const sources = listTechnicalSources(languageInput as TechnicalLanguage | undefined);
      const report = {
        schemaVersion: 1,
        command: "knowledge-sources",
        ...(languageInput ? { language: languageInput } : {}),
        count: sources.length,
        sources
      };
      if (args.json) process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
      else {
        process.stdout.write(`Official technical sources (${sources.length}):\n`);
        sources.forEach(({ language, title, publisher, url, versionSource, versionPolicy, notes }) => {
          process.stdout.write(`- ${language}: ${title} — ${publisher}\n`);
          process.stdout.write(`  ${url}\n`);
          process.stdout.write(`  Version: ${versionSource} (${versionPolicy}). ${notes}\n`);
        });
      }
      return EXIT.success;
    }
    const projectRoot = path.resolve(args.values.project ?? process.cwd());
    try {
      if (args.target === "index") {
        const unsupported = unsupportedValueOptions(args, ["project"]);
        if (unsupported.length > 0 || args.dryRun || args.plan || args.inspect || args.initializeGit || !args.install || args.fuzzy) {
          process.stderr.write("Usage: flower knowledge index [--project <path>] [--include-untracked] [--json]\n");
          return EXIT.invalidArguments;
        }
        const result = await indexProjectKnowledge(projectRoot, { includeUntracked: args.includeUntracked });
        if (args.json) process.stdout.write(`${JSON.stringify({ schemaVersion: 1, command: "knowledge-index", ...result }, null, 2)}\n`);
        else process.stdout.write(`Indexed ${result.chunks} source-grounded passages from ${result.files} files for ${result.branch}@${result.commit.slice(0, 12)}.\nStored locally at ${result.indexPath}; skipped ${result.skippedFiles} files.\n`);
        return EXIT.success;
      }
      if (args.target === "search") {
        const unsupported = unsupportedValueOptions(args, ["project", "query", "limit"]);
        const query = args.values.query ?? "";
        const limitValue = args.values.limit ?? "8";
        if (unsupported.length > 0 || !query.trim() || !/^\d+$/.test(limitValue) || args.dryRun || args.plan || args.inspect || args.initializeGit || !args.install || args.includeUntracked) {
          process.stderr.write("Usage: flower knowledge search --query <text> [--project <path>] [--limit <n>] [--fuzzy] [--json]\n");
          return EXIT.invalidArguments;
        }
        const result = await searchProjectKnowledge(projectRoot, query, { limit: Number(limitValue), fuzzy: args.fuzzy });
        if (args.json) process.stdout.write(`${JSON.stringify({ schemaVersion: 1, command: "knowledge-search", ...result }, null, 2)}\n`);
        else {
          process.stdout.write(`${result.hits.length} source-grounded results for “${result.query}” (index ${result.indexedCommit.slice(0, 12)}).${result.stale ? " The index is stale; run 'flower knowledge index'." : ""}\n`);
          result.hits.forEach((hit, index) => {
            process.stdout.write(`${index + 1}. ${hit.citation} [${hit.authority}; score ${hit.score.toFixed(3)}]${hit.section ? ` — ${hit.section}` : ""}\n`);
            process.stdout.write(`   ${hit.excerpt.replace(/\s+/g, " ").slice(0, 360)}${hit.excerpt.length > 360 ? "…" : ""}\n`);
          });
        }
        return EXIT.success;
      }
      process.stderr.write("Usage: flower knowledge index|search [options]\n");
      return EXIT.invalidArguments;
    } catch (error) {
      if (args.json) process.stdout.write(`${JSON.stringify({ schemaVersion: 1, command: `knowledge-${args.target ?? "unknown"}`, state: "blocked", message: error instanceof Error ? error.message : "Project knowledge operation failed" }, null, 2)}\n`);
      else process.stderr.write(`${error instanceof Error ? error.message : "Project knowledge operation failed"}\n`);
      return EXIT.failure;
    }
  }

  if (args.command === "code-intelligence") {
    const projectRoot = path.resolve(args.values.project ?? process.cwd());
    const commonInvalid = args.dryRun || args.plan || args.inspect || args.initializeGit || !args.install || args.includeUntracked || args.fuzzy;
    if (args.target === "check") {
      if (unsupportedValueOptions(args, ["project"]).length > 0 || commonInvalid || args.references) {
        process.stderr.write("Usage: flower code-intelligence check [--project <path>] [--json]\n");
        return EXIT.invalidArguments;
      }
      const report = inspectCodeIntelligence(projectRoot);
      if (args.json) process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
      else {
        process.stdout.write(`Code-intelligence services: ${report.available} available, ${report.missing} missing.\n`);
        report.services.forEach(({ language, service, status, detail }) => {
          process.stdout.write(`- ${language}: ${status} — ${service}. ${detail}\n`);
        });
        process.stdout.write("Missing language servers are informational; native build and test tooling may still be available.\n");
      }
      return EXIT.success;
    }
    if (args.target === "locate") {
      const line = args.values.line && /^\d+$/.test(args.values.line) ? Number(args.values.line) : NaN;
      const character = args.values.character && /^\d+$/.test(args.values.character) ? Number(args.values.character) : NaN;
      if (
        unsupportedValueOptions(args, ["project", "file", "line", "character"]).length > 0 || commonInvalid ||
        !args.values.file || !Number.isSafeInteger(line) || !Number.isSafeInteger(character) || line < 1 || character < 1
      ) {
        process.stderr.write("Usage: flower code-intelligence locate --project <path> --file <path> --line <n> --character <n> [--references] [--json]\n");
        return EXIT.invalidArguments;
      }
      try {
        const extension = path.extname(args.values.file).toLowerCase();
        const language: Record<string, LspLanguage> = { ".py": "python", ".pyi": "python", ".rs": "rust", ".cs": "csharp" };
        const report = [".ts", ".tsx", ".mts", ".cts", ".js", ".jsx", ".mjs", ".cjs"].includes(extension)
          ? await navigateTypeScriptSymbol({
              projectRoot,
              file: args.values.file,
              line,
              character,
              references: args.references
            })
          : language[extension]
            ? await navigateLanguageServerSymbol({
                projectRoot,
                file: args.values.file,
                line,
                character,
                references: args.references,
                language: language[extension]!
              })
            : (() => { throw new Error(`Code navigation does not support ${extension || "extensionless"} files.`); })();
        if (args.json) process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
        else if (report.status === "unavailable") process.stdout.write(`${report.language} navigation unavailable: ${report.detail ?? "language server is not available"}\n`);
        else if (report.status === "not-found") process.stdout.write(`No ${"language" in report ? report.language : "TypeScript"} ${report.action} found at ${report.file}:${report.line}:${report.character}.\n`);
        else {
          process.stdout.write(`${report.action === "references" ? "References" : "Definition"} for ${report.symbol || "symbol"}:\n`);
          report.locations.forEach(({ file, line: locationLine, character: locationCharacter, name, kind, isDefinition }) => {
            process.stdout.write(`- ${file}:${locationLine}:${locationCharacter} ${kind} ${name}${isDefinition ? " (definition)" : ""}\n`);
          });
        }
        return EXIT.success;
      } catch (error) {
        if (args.json) process.stdout.write(`${JSON.stringify({ schemaVersion: 1, command: "code-intelligence-navigate", status: "error", message: error instanceof Error ? error.message : "TypeScript navigation failed" }, null, 2)}\n`);
        else process.stderr.write(`${error instanceof Error ? error.message : "TypeScript navigation failed"}\n`);
        return EXIT.failure;
      }
    }
    process.stderr.write("Usage: flower code-intelligence check [--project <path>] [--json]\n       flower code-intelligence locate --project <path> --file <path> --line <n> --character <n> [--references] [--json]\n");
    return EXIT.invalidArguments;
  }

  if (args.command === "memory") {
    const projectRoot = path.resolve(args.values.project ?? process.cwd());
    try {
      if (args.target === "add") {
        const unsupported = unsupportedValueOptions(args, ["project", "content", "source", "start-line", "end-line", "tag"]);
        const startLineText = args.values["start-line"] ?? "";
        const endLineText = args.values["end-line"];
        if (
          unsupported.length > 0 || !args.values.content?.trim() || !args.values.source || !/^\d+$/.test(startLineText) ||
          (endLineText !== undefined && !/^\d+$/.test(endLineText)) || args.dryRun || args.plan || args.inspect || args.initializeGit ||
          !args.install || args.fuzzy || args.references || args.includeUntracked || args.includeStale
        ) {
          process.stderr.write("Usage: flower memory add --project <path> --content <text> --source <tracked-path> --start-line <n> [--end-line <n>] [--tag <a,b>] [--json]\n");
          return EXIT.invalidArguments;
        }
        const result = await addProjectMemory(projectRoot, {
          content: args.values.content,
          source: {
            path: args.values.source,
            startLine: Number(startLineText),
            ...(endLineText ? { endLine: Number(endLineText) } : {})
          },
          tags: args.values.tag ? commaSeparated(args.values.tag) : []
        });
        if (args.json) process.stdout.write(`${JSON.stringify({ schemaVersion: 1, command: "memory-add", state: "saved-locally", entry: result }, null, 2)}\n`);
        else process.stdout.write(`Saved source-linked memory ${result.id} (${result.source.citation}) under local .flower storage.\n`);
        return EXIT.success;
      }
      if (args.target === "list") {
        const unsupported = unsupportedValueOptions(args, ["project"]);
        if (unsupported.length > 0 || args.dryRun || args.plan || args.inspect || args.initializeGit || !args.install || args.fuzzy || args.references || args.includeUntracked) {
          process.stderr.write("Usage: flower memory list [--project <path>] [--json]\n");
          return EXIT.invalidArguments;
        }
        const entries = await listProjectMemory(projectRoot);
        if (args.json) process.stdout.write(`${JSON.stringify({ schemaVersion: 1, command: "memory-list", count: entries.length, entries }, null, 2)}\n`);
        else entries.forEach((entry) => process.stdout.write(`- ${entry.id} ${entry.source.citation}${entry.stale ? " [stale]" : ""}: ${entry.content}\n`));
        if (!args.json && entries.length === 0) process.stdout.write("No project memory entries.\n");
        return EXIT.success;
      }
      if (args.target === "search") {
        const unsupported = unsupportedValueOptions(args, ["project", "query", "limit"]);
        const query = args.values.query ?? "";
        const limitValue = args.values.limit ?? "8";
        if (unsupported.length > 0 || !query.trim() || !/^\d+$/.test(limitValue) || args.dryRun || args.plan || args.inspect || args.initializeGit || !args.install || args.fuzzy || args.references || args.includeUntracked) {
          process.stderr.write("Usage: flower memory search --query <text> [--project <path>] [--limit <n>] [--include-stale] [--json]\n");
          return EXIT.invalidArguments;
        }
        const hits = await searchProjectMemory(projectRoot, query, { limit: Number(limitValue), includeStale: args.includeStale });
        if (args.json) process.stdout.write(`${JSON.stringify({ schemaVersion: 1, command: "memory-search", query, count: hits.length, hits }, null, 2)}\n`);
        else hits.forEach((hit) => process.stdout.write(`- ${hit.source.citation}${hit.stale ? " [stale]" : ""} (score ${hit.score}): ${hit.content}\n`));
        return EXIT.success;
      }
      if (args.target === "remove") {
        const unsupported = unsupportedValueOptions(args, ["project", "id"]);
        if (unsupported.length > 0 || !args.values.id || args.dryRun || args.plan || args.inspect || args.initializeGit || !args.install || args.fuzzy || args.references || args.includeUntracked || args.includeStale) {
          process.stderr.write("Usage: flower memory remove --id <entry-id> [--project <path>] [--json]\n");
          return EXIT.invalidArguments;
        }
        const removed = await removeProjectMemory(projectRoot, args.values.id);
        const report = { schemaVersion: 1, command: "memory-remove", state: removed ? "removed" : "not-found", removed };
        if (args.json) process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
        else process.stdout.write(removed ? "Removed local project memory.\n" : "Project memory entry was not found.\n");
        return removed ? EXIT.success : EXIT.failure;
      }
      process.stderr.write("Usage: flower memory add|list|search|remove [options]\n");
      return EXIT.invalidArguments;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Project memory operation failed.";
      if (args.json) process.stdout.write(`${JSON.stringify({ schemaVersion: 1, command: `memory-${args.target ?? "unknown"}`, state: "blocked", message }, null, 2)}\n`);
      else process.stderr.write(`${message}\n`);
      return EXIT.failure;
    }
  }

  if (args.command === "engineering") {
    const projectRoot = path.resolve(args.values.project ?? process.cwd());
    const timeoutText = args.values["timeout-ms"];
    if (
      !["plan", "verify"].includes(args.target ?? "") || unsupportedValueOptions(args, ["project", "timeout-ms"]).length > 0 ||
      (timeoutText !== undefined && !/^\d+$/.test(timeoutText)) || args.dryRun || args.plan || args.inspect || args.initializeGit || !args.install ||
      args.fuzzy || args.references || args.includeUntracked || args.includeStale
    ) {
      process.stderr.write("Usage: flower engineering plan|verify [--project <path>] [--timeout-ms <n>] [--json]\n");
      return EXIT.invalidArguments;
    }
    try {
      const [packageDocument, flowerProject, verificationDocument] = await Promise.all([
        readOptionalProjectJson(projectRoot, "package.json"),
        readOptionalProjectJson(projectRoot, ".flower/project.json"),
        readOptionalProjectJson(projectRoot, ".flower/verification.json")
      ]);
      const stack = flowerProject?.stack && typeof flowerProject.stack === "object" && !Array.isArray(flowerProject.stack)
        ? flowerProject.stack as Record<string, unknown>
        : {};
      const manager = typeof stack.packageManager === "string"
        ? stack.packageManager.split("@")[0]
        : typeof packageDocument?.packageManager === "string"
          ? packageDocument.packageManager.split("@")[0]
          : await readOptionalProjectJson(projectRoot, "package-lock.json") ? "npm" : undefined;
      if (manager !== "npm") throw new Error("Flower engineering tasks currently require a project with an npm package manager.");
      const packageScripts = packageDocument?.scripts && typeof packageDocument.scripts === "object" && !Array.isArray(packageDocument.scripts)
        ? packageDocument.scripts as Record<string, unknown>
        : {};
      const checkValidation = await validateOptionalVerificationFile(path.join(projectRoot, ".flower", "verification.json"));
      if (!checkValidation.valid) throw new Error(`Invalid .flower/verification.json: ${checkValidation.diagnostics.map(({ code }) => code).join(", ")}`);
      const configuredChecks = verificationDocument?.checks && typeof verificationDocument.checks === "object" && !Array.isArray(verificationDocument.checks)
        ? verificationDocument.checks as EngineeringTaskConfiguration["configuredChecks"]
        : undefined;
      const configuration = {
        packageManagerId: "npm" as const,
        packageScripts,
        ...(configuredChecks ? { configuredChecks } : {}),
        timeoutMs: timeoutText ? Number(timeoutText) : DEFAULT_ENGINEERING_STEP_TIMEOUT_MS
      };
      const plan = createEngineeringTaskPlan({ task: "verify", ...configuration });
      if (args.target === "plan") {
        if (args.json) process.stdout.write(`${JSON.stringify({ schemaVersion: 1, command: "engineering-plan", projectRoot, plan }, null, 2)}\n`);
        else {
          process.stdout.write(`Prepared ${plan.task} plan ${plan.planId} (${plan.digest}).\n`);
          plan.steps.forEach((step) => process.stdout.write(`- ${step.id}: ${step.available ? step.source : "not configured"}, timeout ${step.timeoutMs} ms\n`));
        }
        return EXIT.success;
      }
      const result = await executeEngineeringTask(plan, {
        projectRoot,
        configuration,
        runCommand: runEngineeringCommand
      });
      if (args.json) process.stdout.write(`${JSON.stringify({ projectRoot, ...result }, null, 2)}\n`);
      else {
        process.stdout.write(`Engineering verification ${result.status} in ${result.durationMs} ms (${result.planId}).\n`);
        result.steps.forEach((step) => process.stdout.write(`- ${step.id}: ${step.status} (${step.elapsedMs} ms)${step.timedOut ? " [timeout]" : ""}\n`));
      }
      return result.status === "passed" ? EXIT.success : result.status === "blocked" ? EXIT.partial : EXIT.failure;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Engineering task failed.";
      if (args.json) process.stdout.write(`${JSON.stringify({ schemaVersion: 1, command: `engineering-${args.target}`, state: "blocked", message }, null, 2)}\n`);
      else process.stderr.write(`${message}\n`);
      return EXIT.failure;
    }
  }

  if (args.command === "skills") {
    if (args.target !== "sync" || args.dryRun || args.plan || args.inspect || args.initializeGit || !args.install || Object.keys(args.values).some((key) => key !== "project")) {
      process.stderr.write("Usage: flower skills sync [--project <path>] [--json]\n");
      return EXIT.invalidArguments;
    }
    try {
      const root = path.resolve(args.values.project ?? process.cwd());
      const project = await loadJson(path.join(root, ".flower", "project.json")) as ProjectManifest;
      const ownership = await loadJson(path.join(root, ".flower", "ownership.json")) as OwnershipManifest;
      const skillSchema = await loadJson(path.join(schemaRoot(), "skill", "v1.json")) as object;
      const projectValidation = validateDocument(await loadJson(path.join(schemaRoot(), "project", "v1.json")) as object, project, "project");
      const ownershipValidation = validateDocument(await loadJson(path.join(schemaRoot(), "ownership", "v1.json")) as object, ownership, "ownership");
      if (!projectValidation.valid || !ownershipValidation.valid) throw new Error("Project or ownership metadata is invalid; no Codex skill files were changed.");
      const skillsRoot = path.join(resourceRoot(), "skills");
      const ids = (await readdir(skillsRoot, { withFileTypes: true })).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
      const packages = await Promise.all(ids.map((id) => loadAndVerifyAgentSkill(path.join(skillsRoot, id), skillSchema, FLOWER_VERSION, "codex")));
      const result = await materializeCodexSkills(root, ownership, packages);
      if (args.json) process.stdout.write(`${JSON.stringify({ schemaVersion: 1, command: "skills-sync", state: result.status, skills: result.skills, changedPaths: result.changedPaths }, null, 2)}\n`);
      else process.stdout.write(`${result.status === "unchanged" ? "Codex skills are current" : "Installed Codex skills"}: ${result.skills.join(", ")}\n`);
      return EXIT.success;
    } catch (error) {
      if (args.json) process.stdout.write(`${JSON.stringify({ schemaVersion: 1, command: "skills-sync", state: "blocked", code: (error as { code?: string }).code ?? "skill.syncFailed", message: error instanceof Error ? error.message : "Codex skills could not be installed" }, null, 2)}\n`);
      else process.stderr.write(`${error instanceof Error ? error.message : "Codex skills could not be installed"}\n`);
      return EXIT.failure;
    }
  }

  if (args.command === "templates") {
    if (args.target || Object.keys(args.values).length > 0 || args.dryRun || args.plan || args.inspect || args.initializeGit || !args.install) {
      process.stderr.write("flower templates accepts only the optional --json flag\n");
      return EXIT.invalidArguments;
    }
    try {
      const templates = await listAvailableTemplates();
      if (args.json) process.stdout.write(`${JSON.stringify({ schemaVersion: 1, templates }, null, 2)}\n`);
      else {
        process.stdout.write(`Available templates (${templates.length}):\n`);
        for (const template of templates) {
          process.stdout.write(`- ${template.id}@${template.version} [${template.source}]: ${template.description}\n`);
          process.stdout.write(`  Stack: ${template.stack.language} / ${template.stack.runtime} / ${template.stack.web} / ${template.stack.database}\n`);
          process.stdout.write(`  Package manager: ${template.stack.packageManager}\n`);
        }
      }
      return EXIT.success;
    } catch (error) {
      process.stderr.write(`${error instanceof Error ? error.message : "Unable to list bundled templates"}\n`);
      return EXIT.failure;
    }
  }

  if (args.inspect && args.command !== "adopt") {
    process.stderr.write(`Unsupported option for flower ${args.command}: --inspect\n`);
    return EXIT.invalidArguments;
  }

  if (args.plan && args.command !== "update") {
    process.stderr.write(`Unsupported option for flower ${args.command}: --plan\n`);
    return EXIT.invalidArguments;
  }

  if (args.values.apply !== undefined && args.command !== "update") {
    process.stderr.write(`Unsupported option for flower ${args.command}: --apply\n`);
    return EXIT.invalidArguments;
  }

  if (args.command === "init") {
    if (!args.target) {
      process.stderr.write("flower init requires a target directory\n");
      return EXIT.invalidArguments;
    }
    const unsupported = unsupportedValueOptions(args, ["name", "id", "template", "package-manager"]);
    if (unsupported.length > 0) {
      process.stderr.write(`Unsupported option for flower init: --${unsupported.join(", --")}\n`);
      return EXIT.invalidArguments;
    }
    const templateId = args.values.template ?? "next-supabase";
    const projectId = args.values.id ?? defaultProjectId(args.target);
    const projectName = args.values.name ?? defaultProjectName(projectId);
    const requestedPackageManager = args.values["package-manager"];
    if (!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(templateId)) {
      process.stderr.write("Template id must be a lowercase kebab-case identifier\n");
      return EXIT.invalidArguments;
    }
    try {
      const templateSchema = await loadJson(path.join(schemaRoot(), "template", "v1.json"));
      const template = await loadAvailableTemplate(templateId, templateSchema as object);
      const templatePackageManager = template.manifest.stack.packageManager;
      if (templatePackageManager && requestedPackageManager && requestedPackageManager !== templatePackageManager) {
        throw new InitializationError(
          `Template '${templateId}' requires package manager '${templatePackageManager}'`,
          "init.packageManagerMismatch"
        );
      }
      const packageManagerId = requestedPackageManager ?? templatePackageManager ?? "npm";
      const plan = await createInitPlan({
        target: args.target,
        projectId,
        projectName,
        templateId,
        packageManager: packageManagerId,
        install: args.install,
        initializeGit: args.initializeGit
      }, template);

      if (args.dryRun) {
        if (args.json) process.stdout.write(`${JSON.stringify(plan, null, 2)}\n`);
        else {
          process.stdout.write(`Initialization plan ${plan.planId}\n`);
          process.stdout.write(`Target: ${plan.target}\n`);
          process.stdout.write(`Template: ${plan.template.id}@${plan.template.version} (${plan.template.digest})\n`);
          plan.actions.forEach((action) => process.stdout.write(`- ${action.kind}${action.path ? ` ${action.path}` : ""}${action.command ? `: ${action.command}` : ""}\n`));
        }
        return EXIT.success;
      }

      const result = await applyInitPlan(plan, template, spawnCommand);
      if (args.json) process.stdout.write(`${JSON.stringify({ plan, result }, null, 2)}\n`);
      else {
        process.stdout.write(`Initialized ${projectName} at ${result.target}.\n`);
        process.stdout.write(`Plan: ${result.planId}\n`);
      }
      return EXIT.success;
    } catch (error) {
      if (args.json) {
        process.stdout.write(`${JSON.stringify({
          success: false,
          code: error instanceof InitializationError ? error.code : "init.failed",
          message: error instanceof Error ? error.message : "Initialization failed"
        }, null, 2)}\n`);
      } else {
        process.stderr.write(`${error instanceof Error ? error.message : "Initialization failed"}\n`);
      }
      return error instanceof InitializationError && !error.rollbackComplete ? EXIT.partial : EXIT.failure;
    }
  }

  if (args.command === "add") {
    if (!args.target) {
      process.stderr.write("flower add requires a module id\n");
      return EXIT.invalidArguments;
    }
    const unsupported = unsupportedValueOptions(args, ["project", "catalog"]);
    if (unsupported.length > 0 || !args.install || args.initializeGit) {
      const option = unsupported[0] ? `--${unsupported[0]}` : !args.install ? "--skip-install" : "--git";
      process.stderr.write(`Unsupported option for flower add: ${option}\n`);
      return EXIT.invalidArguments;
    }
    const projectRoot = args.values.project ?? ".";
    const catalogRoot = args.values.catalog ?? defaultModuleCatalogRoot();
    try {
      const [moduleSchema, migrationSchema] = await Promise.all([
        loadJson(path.join(schemaRoot(), "module", "v1.json")),
        loadJson(path.join(schemaRoot(), "migration", "v1.json"))
      ]);
      const catalog = await loadModuleCatalog(catalogRoot, moduleSchema as object, migrationSchema as object);
      const plan = await createModuleAddPlan(projectRoot, [args.target], catalog);
      if (args.dryRun) {
        if (args.json) process.stdout.write(`${JSON.stringify(plan, null, 2)}\n`);
        else {
          process.stdout.write(`Module add plan ${plan.planId}\n`);
          process.stdout.write(`Project: ${plan.projectRoot}\n`);
          process.stdout.write(`Modules: ${plan.modules.length ? plan.modules.map((module) => `${module.id}@${module.version}`).join(", ") : "unchanged"}\n`);
          plan.files.forEach((file) => process.stdout.write(`- generate ${file.path}\n`));
        }
        return EXIT.success;
      }
      const result = await applyModuleAddPlan(plan, catalog);
      if (args.json) process.stdout.write(`${JSON.stringify({ plan, result }, null, 2)}\n`);
      else process.stdout.write(result.status === "unchanged" ? "Requested modules are already installed.\n" : `Installed modules: ${result.installedModules.join(", ")}\n`);
      return EXIT.success;
    } catch (error) {
      if (args.json) {
        process.stdout.write(`${JSON.stringify({
          success: false,
          code: error instanceof ModuleAddError ? error.code : "module.addFailed",
          message: error instanceof Error ? error.message : "Module installation failed",
          diagnostics: error instanceof ModuleAddError ? error.diagnostics : []
        }, null, 2)}\n`);
      } else {
        process.stderr.write(`${error instanceof Error ? error.message : "Module installation failed"}\n`);
      }
      return error instanceof ModuleAddError && !error.rollbackComplete ? EXIT.partial : EXIT.failure;
    }
  }

  if (args.command === "remove" || args.command === "eject") {
    if (!args.target) {
      process.stderr.write(`flower ${args.command} requires a module id\n`);
      return EXIT.invalidArguments;
    }
    const unsupported = unsupportedValueOptions(args, ["project", "catalog"]);
    if (unsupported.length > 0 || !args.install || args.initializeGit) {
      const option = unsupported[0] ? `--${unsupported[0]}` : !args.install ? "--skip-install" : "--git";
      process.stderr.write(`Unsupported option for flower ${args.command}: ${option}\n`);
      return EXIT.invalidArguments;
    }
    const projectRoot = args.values.project ?? ".";
    const catalogRoot = args.values.catalog ?? defaultModuleCatalogRoot();
    try {
      const [moduleSchema, migrationSchema] = await Promise.all([
        loadJson(path.join(schemaRoot(), "module", "v1.json")),
        loadJson(path.join(schemaRoot(), "migration", "v1.json"))
      ]);
      const catalog = await loadModuleCatalog(catalogRoot, moduleSchema as object, migrationSchema as object);
      const plan = await createModuleDispositionPlan(projectRoot, args.target, args.command, catalog);
      if (args.dryRun) {
        if (args.json) process.stdout.write(`${JSON.stringify(plan, null, 2)}\n`);
        else {
          process.stdout.write(`Module ${args.command} plan ${plan.planId}\n`);
          process.stdout.write(`Project: ${plan.projectRoot}\n`);
          process.stdout.write(`Module: ${plan.state === "unchanged" ? "unchanged" : `${plan.module.id}@${plan.module.version}`}\n`);
          plan.files.forEach((file) => process.stdout.write(`- ${args.command === "remove" ? "delete" : "retain as project-owned"} ${file.path}\n`));
        }
        return EXIT.success;
      }
      const result = await applyModuleDispositionPlan(plan, catalog);
      if (args.json) process.stdout.write(`${JSON.stringify({ plan, result }, null, 2)}\n`);
      else process.stdout.write(result.status === "unchanged" ? `Module '${args.target}' is not installed.\n` : `${args.command === "remove" ? "Removed" : "Ejected"} module: ${args.target}\n`);
      return EXIT.success;
    } catch (error) {
      if (args.json) {
        process.stdout.write(`${JSON.stringify({
          success: false,
          code: error instanceof ModuleDispositionError ? error.code : `module.${args.command}Failed`,
          message: error instanceof Error ? error.message : `Module ${args.command} failed`,
          diagnostics: error instanceof ModuleDispositionError ? error.diagnostics : []
        }, null, 2)}\n`);
      } else {
        process.stderr.write(`${error instanceof Error ? error.message : `Module ${args.command} failed`}\n`);
      }
      return error instanceof ModuleDispositionError && !error.rollbackComplete ? EXIT.partial : EXIT.failure;
    }
  }

  if (args.command === "adapters") {
    if (args.target !== "sync") {
      process.stderr.write("Usage: flower adapters sync [--project <path>] [--dry-run] [--json]\n");
      return EXIT.invalidArguments;
    }
    const unsupported = unsupportedValueOptions(args, ["project"]);
    if (unsupported.length > 0 || !args.install || args.initializeGit) {
      const option = unsupported[0] ? `--${unsupported[0]}` : !args.install ? "--skip-install" : "--git";
      process.stderr.write(`Unsupported option for flower adapters sync: ${option}\n`);
      return EXIT.invalidArguments;
    }
    try {
      const context = await loadAgentAdapterCliContext(args.values.project ?? ".");
      const plan = await createAgentAdapterMaterializationPlan(
        context.projectRoot,
        context.bundle,
        context.stateSchema
      );
      if (args.dryRun) {
        if (args.json) process.stdout.write(`${JSON.stringify(plan, null, 2)}\n`);
        else {
          process.stdout.write(`Agent adapter plan ${plan.planId}\n`);
          process.stdout.write(`Project: ${plan.projectRoot}\n`);
          if (plan.actions.length === 0) process.stdout.write("- unchanged\n");
          else plan.actions.forEach((action) => process.stdout.write(`- ${action.kind} ${action.path}\n`));
        }
        return EXIT.success;
      }
      const result = await applyAgentAdapterMaterializationPlan(
        plan,
        context.bundle,
        context.stateSchema
      );
      if (args.json) process.stdout.write(`${JSON.stringify({ plan, result }, null, 2)}\n`);
      else {
        process.stdout.write(result.status === "unchanged"
          ? "Agent adapters are already current.\n"
          : `Materialized agent adapters: ${result.changedPaths.join(", ")}\n`);
      }
      return EXIT.success;
    } catch (error) {
      if (args.json) {
        process.stdout.write(`${JSON.stringify({
          success: false,
          code: error instanceof AgentAdapterMaterializationError ? error.code : "adapter.syncFailed",
          message: error instanceof Error ? error.message : "Agent adapter synchronization failed",
          diagnostics: error instanceof AgentAdapterMaterializationError ? error.diagnostics : []
        }, null, 2)}\n`);
      } else {
        process.stderr.write(`${error instanceof Error ? error.message : "Agent adapter synchronization failed"}\n`);
      }
      return error instanceof AgentAdapterMaterializationError && !error.rollbackComplete ? EXIT.partial : EXIT.failure;
    }
  }

  if (args.command === "update") {
    const planId = args.values.apply;
    const releasePackagePath = args.values["release-package"];
    const approvals = commaSeparated(args.values.approve);
    const unsupported = unsupportedValueOptions(args, ["project", "apply", "release-package", "approve"]);
    if (unsupported.length > 0 || args.target || !args.install || args.initializeGit || (args.plan === Boolean(planId)) ||
        (planId && args.dryRun) || (planId && releasePackagePath) || (args.plan && approvals.length > 0)) {
      const option = unsupported[0]
        ? `--${unsupported[0]}`
        : args.target
          ? args.target
          : !args.install
            ? "--skip-install"
            : args.initializeGit
              ? "--git"
              : planId && args.dryRun
                ? "--dry-run"
                : planId && releasePackagePath
                  ? "--release-package"
                  : args.plan && approvals.length > 0
                    ? "--approve"
                : undefined;
      if (option) process.stderr.write(`Unsupported option for flower update: ${option}\n`);
      else process.stderr.write("Usage: flower update --plan [--release-package <path>] [--project <path>] [--dry-run] [--json]\n       flower update --apply <plan-id> [--approve <ids>] [--project <path>] [--json]\n");
      return EXIT.invalidArguments;
    }
    const projectRoot = args.values.project ?? ".";
    try {
      const store = new LocalUpdatePlanStore(projectRoot);
      const packageStore = new LocalReleasePackageStore(projectRoot);
      if (args.plan) {
        let plan: UpdatePlan;
        let cachedPackagePath: string | undefined;
        if (releasePackagePath) {
          const [releaseSchema, migrationSchema, projectSchema, ownershipSchema] = await Promise.all([
            loadJson(path.join(schemaRoot(), "release-package", "v1.json")),
            loadJson(path.join(schemaRoot(), "update-migration", "v1.json")),
            loadJson(path.join(schemaRoot(), "project", "v1.json")),
            loadJson(path.join(schemaRoot(), "ownership", "v1.json"))
          ]);
          const release = await loadAndVerifyReleasePackage(releasePackagePath, releaseSchema as object, migrationSchema as object);
          plan = await createReleasePackageUpdatePlan(projectRoot, release, {
            projectSchema: projectSchema as object,
            ownershipSchema: ownershipSchema as object
          });
          if (!args.dryRun) {
            cachedPackagePath = await packageStore.save(release);
            const cached = await loadAndVerifyReleasePackage(cachedPackagePath, releaseSchema as object, migrationSchema as object);
            if (cached.digest !== release.digest) {
              throw new ReleasePackageStoreError("Cached release package does not match the planned package", "update.packageCorrupt");
            }
          }
        } else {
          plan = await createCurrentReleaseUpdatePlan(projectRoot);
        }
        const persistedPath = args.dryRun ? undefined : await store.save(plan);
        if (args.json) {
          process.stdout.write(`${JSON.stringify({
            plan,
            persisted: !args.dryRun,
            ...(persistedPath ? { persistedPath } : {}),
            ...(cachedPackagePath ? { cachedPackagePath } : {})
          }, null, 2)}\n`);
        } else {
          process.stdout.write(`Update plan ${plan.planId} is ${plan.state}.\n`);
          process.stdout.write(`Flower: ${plan.currentVersion} -> ${plan.targetVersion}\n`);
          process.stdout.write(args.dryRun
            ? "Dry run: the plan was not persisted.\n"
            : `Persisted: ${persistedPath}\n`);
          if (cachedPackagePath) process.stdout.write(`Cached release package: ${cachedPackagePath}\n`);
        }
        return EXIT.success;
      }

      const plan = await store.load(planId!);
      if (!plan) {
        throw new UpdatePlanStoreError(`Persisted update plan '${planId}' was not found`, "update.planNotFound");
      }
      let release;
      if (plan.preconditions.releasePackageDigest) {
        const cachedRoot = await packageStore.loadRoot(plan.preconditions.releasePackageDigest);
        if (!cachedRoot) {
          throw new ReleasePackageStoreError("The exact release package used for planning is unavailable", "update.packageNotFound");
        }
        const [releaseSchema, migrationSchema] = await Promise.all([
          loadJson(path.join(schemaRoot(), "release-package", "v1.json")),
          loadJson(path.join(schemaRoot(), "update-migration", "v1.json"))
        ]);
        release = await loadAndVerifyReleasePackage(cachedRoot, releaseSchema as object, migrationSchema as object);
        if (release.digest !== plan.preconditions.releasePackageDigest) {
          throw new ReleasePackageStoreError("Cached release package changed after planning", "update.packageCorrupt");
        }
      } else if (plan.state !== "unchanged") {
        throw new UpdatePlanStoreError(
          "This persisted plan requires an update package that is unavailable in the current Flower release",
          "update.packageUnavailable"
        );
      }
      const result = await applyUpdatePlan(plan, {
        projectRoot,
        manifestMigrations: release?.manifestMigrations ?? [],
        moduleMigrations: release?.moduleMigrations ?? [],
        ...(release ? {
          moduleDocuments: release.moduleDocuments,
          generatedSources: release.generatedSources,
          releasePackageDigest: release.digest
        } : {}),
        approvals
      });
      if (args.json) process.stdout.write(`${JSON.stringify({ plan, result }, null, 2)}\n`);
      else process.stdout.write(result.status === "unchanged"
        ? `Project is already at Flower ${plan.targetVersion}; verified persisted plan ${plan.planId}.\n`
        : `Updated project to Flower ${plan.targetVersion} with persisted plan ${plan.planId}.\n`);
      return EXIT.success;
    } catch (error) {
      if (args.json) {
        process.stdout.write(`${JSON.stringify({
          schemaVersion: 1,
          command: "update",
          state: "blocked",
          code: error instanceof UpdateApplicationError || error instanceof UpdatePlanStoreError ||
            error instanceof ReleasePackageError || error instanceof ReleasePackageStoreError ||
            error instanceof ReleaseUpdatePlanningError ? error.code : "update.failed",
          message: error instanceof Error ? error.message : "Update failed"
        }, null, 2)}\n`);
      } else {
        process.stderr.write(`${error instanceof Error ? error.message : "Update failed"}\n`);
      }
      return error instanceof UpdateApplicationError && !error.rollbackComplete ? EXIT.partial : EXIT.failure;
    }
  }

  if (args.command === "validate") {
    const result = await validateTarget(args.target ?? ".");
    printValidation(result, args.json);
    return result.valid ? EXIT.success : EXIT.failure;
  }

  if (args.command === "doctor") {
    const result = await doctorTarget(args.target ?? ".");
    printDoctor(result, args.json);
    return result.healthy ? EXIT.success : EXIT.failure;
  }

  if (args.command === "status") {
    const result = await statusTarget(args.target ?? ".");
    printStatus(result, args.json);
    return result.valid ? EXIT.success : EXIT.failure;
  }

  if (args.command === "workflow") {
    if (args.target === "run" || args.target === "resume") {
      const unsupported = unsupportedValueOptions(args, ["project", "plan-id", "task-id", "summary", "approval-evidence"]);
      const planId = args.values["plan-id"] ?? "";
      const taskId = args.values["task-id"];
      const summary = args.values.summary;
      const resumeAtApproval = args.target === "resume" && !summary;
      if (unsupported.length > 0 || !/^workflow-[a-f0-9]{12}$/.test(planId) ||
          (args.target === "run" && (!taskId || !summary)) ||
          (args.target === "resume" && !resumeAtApproval && (!taskId || !summary)) ||
          args.dryRun || args.initializeGit || !args.install) {
        process.stderr.write("Usage: flower workflow run --plan-id <id> --task-id <id> --summary <text>; resume accepts the original inputs or --plan-id with an optional --task-id when paused at approval.\n");
        return EXIT.invalidArguments;
      }
      const projectRoot = path.resolve(args.values.project ?? process.cwd());
      const workflowCheckResults: Array<{ check: string; status: "passed" | "failed" | "skipped"; exitCode?: number }> = [];
      try {
        const store = new LocalWorkflowJournalStore(projectRoot);
        const persisted = await loadPersistedWorkflowPlan(planId, store);
        if (!persisted) throw new Error(`No persisted workflow plan '${planId}' exists in this project.`);
        let approvalEvidence: WorkflowApprovalEvidence[] = [];
        if (args.values["approval-evidence"]) {
          const raw = JSON.parse(await readFile(path.resolve(args.values["approval-evidence"]), "utf8")) as unknown;
          if (!Array.isArray(raw)) throw new Error("Approval evidence file must contain a JSON array.");
          approvalEvidence = raw as WorkflowApprovalEvidence[];
        }
        const scripts = await readOptionalProjectJson(projectRoot, "package.json");
        const packageScripts = scripts?.scripts && typeof scripts.scripts === "object" && !Array.isArray(scripts.scripts)
          ? scripts.scripts as Record<string, unknown>
          : {};
        const handlers = new Map<string, WorkflowActionHandler>([
          ["project.validate", async () => {
            const result = await validateTarget(projectRoot);
            if (!result.valid) throw new Error("Project validation failed; inspect `flower validate` diagnostics.");
            return { writes: [], externalEffects: [] };
          }],
          ["feature.plan", async () => ({ writes: [], externalEffects: [] })],
          ["agent.delegate", async ({ step }) => {
            if (!args.delegationCompleted) throw new Error("This adapter cannot invoke an agent. Complete the delegated work, then resume with --delegation-completed.");
            const changed = spawnSync("git", ["-C", projectRoot, "diff", "HEAD", "--name-only", "-z"], { encoding: "utf8", windowsHide: true });
            if (changed.error || changed.status !== 0) throw new Error("Could not verify delegated file changes from the local Git worktree.");
            const paths = changed.stdout.split("\0").filter(Boolean).map((file) => file.replaceAll("\\", "/"));
            if (paths.length === 0) throw new Error("No tracked delegated changes were found; refusing to record agent.delegate as complete.");
            const allowed = (file: string) => step.writes.some((pattern) => pattern === "**" || pattern === file || (pattern.endsWith("/**") && file.startsWith(pattern.slice(0, -2))));
            const outOfScope = paths.filter((file) => !allowed(file));
            if (outOfScope.length > 0) throw new Error(`Delegated changes exceed the approved write scope: ${outOfScope.join(", ")}`);
            return { writes: paths, externalEffects: ["agent.invoke"] };
          }],
          ["checks.run", async ({ step }) => {
            const scriptForCheck: Record<string, string> = { tests: "test", typecheck: "typecheck", lint: "lint", build: "build", security: "flower:security" };
            for (const check of step.checks ?? []) {
              const script = scriptForCheck[check];
              if (!script || typeof packageScripts[script] !== "string") {
                workflowCheckResults.push({ check, status: "skipped" });
                process.stderr.write(`Skipping unavailable workflow check '${check}'.\n`);
                continue;
              }
              const invocation = packageManager("npm").runScript(projectRoot, script);
              const command = await runEngineeringCommand(invocation, { signal: AbortSignal.timeout(DEFAULT_ENGINEERING_STEP_TIMEOUT_MS) });
              workflowCheckResults.push({ check, status: command.exitCode === 0 ? "passed" : "failed", exitCode: command.exitCode });
              if (command.exitCode !== 0) throw new Error(`Workflow check '${check}' failed with exit code ${command.exitCode}.`);
            }
            return { writes: [], externalEffects: ["process.execute"] };
          }],
          ["external.perform", async ({ step }) => {
            if (!step.externalEffects.includes("network.publish")) throw new Error("CLI only verifies an approved Flower branch publication effect.");
            const targetBranch = workflowPublicationBranch(taskId);
            const local = spawnSync("git", ["-C", projectRoot, "rev-parse", "HEAD"], { encoding: "utf8", windowsHide: true });
            if (local.error || local.status !== 0) throw new Error("Could not identify the local checkpoint commit.");
            const remoteResponse = await fetch(`https://api.github.com/repos/amherryyy/Flower/git/ref/heads/${targetBranch}`, {
              headers: { accept: "application/vnd.github+json", "x-github-api-version": "2022-11-28" }
            });
            if (!remoteResponse.ok) throw new Error(`Could not verify the approved branch '${targetBranch}' on GitHub.`);
            const remote = await remoteResponse.json() as { object?: { sha?: string }; ref?: string };
            if (remote.ref !== `refs/heads/${targetBranch}` || remote.object?.sha !== local.stdout.trim()) {
              throw new Error(`The approved branch '${targetBranch}' is not published at the current local commit.`);
            }
            return { writes: [], externalEffects: ["network.publish"] };
          }],
          ["verification.write", async () => ({ writes: [], externalEffects: [] })]
        ]);
        const verifyApproval = async (evidence: WorkflowApprovalEvidence): Promise<boolean> => {
          if (evidence.provider !== "github" || evidence.planId !== planId || evidence.planDigest !== persisted.plan.digest || evidence.stepId !== "approve") return false;
          const repository = evidence.repository.split("/");
          if (repository.length !== 2 || repository.some((part) => !/^[A-Za-z0-9_.-]+$/.test(part))) return false;
          const headers = { accept: "application/vnd.github+json", "x-github-api-version": "2022-11-28" };
          const [repoResponse, commentResponse] = await Promise.all([
            fetch(`https://api.github.com/repos/${evidence.repository}`, { headers }),
            fetch(`https://api.github.com/repos/${evidence.repository}/issues/comments/${evidence.commentId}`, { headers })
          ]);
          if (!repoResponse.ok || !commentResponse.ok) return false;
          const repo = await repoResponse.json() as { owner?: { login?: string; id?: number } };
          const comment = await commentResponse.json() as { body?: string; issue_url?: string; user?: { login?: string; id?: number } };
            return repo.owner?.login === evidence.approverLogin && repo.owner.id === evidence.approverId &&
              comment.user?.login === evidence.approverLogin && comment.user.id === evidence.approverId &&
              comment.issue_url?.endsWith(`/issues/${evidence.issueNumber}`) === true &&
              workflowApprovalBodies(taskId, planId, persisted.plan.digest).includes(comment.body?.trim() ?? "");
        };
        const journal = await executeWorkflow(
          persisted.plan,
          persisted.workflow,
          taskId && summary ? { taskId, summary } : {},
          handlers,
          store,
          {
            approvalEvidence,
            verifyApproval,
            ownership: JSON.parse(await readFile(path.join(projectRoot, ".flower", "ownership.json"), "utf8")) as OwnershipManifest,
            ...(resumeAtApproval ? { resumeAtApproval: true } : {})
          }
        );
        if (args.json) process.stdout.write(`${JSON.stringify({ command: `workflow-${args.target}`, ...journal, checks: workflowCheckResults }, null, 2)}\n`);
        else process.stdout.write(`Workflow ${journal.status}; next step ${journal.nextStepIndex + 1}/${journal.steps.length}; plan ${journal.planId}.\n`);
        return journal.status === "completed" ? EXIT.success : journal.status === "awaiting-approval" ? EXIT.partial : EXIT.failure;
      } catch (error) {
        const message = error instanceof Error ? error.message : "Workflow execution failed.";
        if (args.json) process.stdout.write(`${JSON.stringify({ schemaVersion: 1, command: `workflow-${args.target}`, state: "failed", message, checks: workflowCheckResults }, null, 2)}\n`);
        else process.stderr.write(`${message}\n`);
        return EXIT.failure;
      }
    }
    if (args.target !== "select") {
      process.stderr.write("Usage: flower workflow select|run|resume ...\n");
      return EXIT.invalidArguments;
    }
    const unsupported = unsupportedValueOptions(args, ["summary", "files", "external-effects", "task-id", "project"]);
    if (unsupported.length > 0 || !args.values.summary || args.dryRun || !args.install || args.initializeGit) {
      process.stderr.write("flower workflow select requires --summary and accepts --files, --external-effects, --task-id, --project, --persist, and --json\n");
      return EXIT.invalidArguments;
    }
    try {
      const selectedFiles = args.values.files ? commaSeparated(args.values.files) : [];
      const externalEffects = args.values["external-effects"] ? commaSeparated(args.values["external-effects"]) : [];
      const selection = selectTaskWorkflow({
        summary: args.values.summary,
        ...(selectedFiles.length > 0 ? { files: selectedFiles } : {}),
        ...(externalEffects.length > 0 ? { externalEffects } : {})
      });
      const [baseWorkflow, workflowSchema] = await Promise.all([
        loadJson(path.join(workflowRoot(), "feature.json")),
        loadJson(path.join(schemaRoot(), "workflow", "v1.json"))
      ]);
      const projectRoot = path.resolve(args.values.project ?? ".");
      const ownership = JSON.parse(await readFile(path.join(projectRoot, ".flower", "ownership.json"), "utf8")) as OwnershipManifest;
      const owners = [...new Set(selectedFiles.map((file) => {
        const classification = classifyPath(ownership, file);
        if (classification.conflict || !classification.rule) throw new Error(`Selected path has no unambiguous owner: ${file}`);
        return classification.rule.owner;
      }))].sort();
      const workflow = workflowForRisk(baseWorkflow as WorkflowDefinition, selection.risk, { files: selectedFiles, owners, externalEffects });
      const executableActions = new Set(["project.validate", "feature.plan", "approval.require", "agent.delegate", "checks.run", "verification.write", "external.perform"]);
      const executableEffects = new Set(["agent.invoke", "process.execute", "network.publish"]);
      for (const step of workflow.steps) {
        if (!executableActions.has(step.action)) throw new Error(`Workflow action is not executable by this adapter: ${step.action}`);
        const unsupported = step.externalEffects.filter((effect) => !executableEffects.has(effect));
        if (unsupported.length > 0) throw new Error(`Workflow effects are not executable by this adapter: ${unsupported.join(", ")}`);
      }
      const plan = createWorkflowPlan(
        workflowSchema as object,
        workflow,
        { taskId: args.values["task-id"] ?? "local-task", summary: args.values.summary },
        ["project.validate", "feature.plan", "approval.require", "agent.delegate", "checks.run", "verification.write", "external.perform"]
      );
      await new LocalWorkflowJournalStore(projectRoot).savePlan({ schemaVersion: 1, plan, workflow });
      if (args.json) process.stdout.write(`${JSON.stringify({ selection, plan, persisted: true }, null, 2)}\n`);
      else {
        process.stdout.write(`Selected ${selection.risk.toUpperCase()} workflow ${selection.workflowId}.\n`);
        selection.reasons.forEach((reason) => process.stdout.write(`- ${reason}\n`));
        if (selection.sensitiveFiles.length > 0) process.stdout.write(`Sensitive paths: ${selection.sensitiveFiles.join(", ")}\n`);
        process.stdout.write(`Plan: ${plan.planId}\n`);
        process.stdout.write(`Persisted: .flower/journal/workflows/${plan.planId}.plan.json\n`);
        plan.steps.forEach((step, index) => process.stdout.write(`${index + 1}. ${step.id}: ${step.action}${step.checks ? ` [${step.checks.join(", ")}]` : ""}\n`));
      }
      return EXIT.success;
    } catch (error) {
      process.stderr.write(`${error instanceof Error ? error.message : "Workflow selection failed"}\n`);
      return EXIT.failure;
    }
  }

  if (args.command === "verify") {
    const unsupported = unsupportedValueOptions(args, ["profile"]);
    const profile = args.values.profile ?? "standard";
    if (unsupported.length > 0 || !["quick", "standard", "critical"].includes(profile) || args.dryRun || !args.install || args.initializeGit) {
      process.stderr.write("flower verify accepts a project path, --profile quick|standard|critical, and --json\n");
      return EXIT.invalidArguments;
    }
    try {
      const report = await verifyProject(args.target ?? ".", profile as WorkflowRisk, args.json);
      if (args.json) process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
      else {
        process.stdout.write(`Flower verification ${report.status} (${report.profile}).\n`);
        report.checks.forEach(({ id, command, status, exitCode, message }) => {
          process.stdout.write(`- ${id}: ${status}${command ? ` (${command}${exitCode === undefined ? "" : `; exit ${exitCode}`})` : ""}${message ? ` — ${message}` : ""}\n`);
        });
      }
      return report.status === "passed" ? EXIT.success : EXIT.failure;
    } catch (error) {
      process.stderr.write(`${error instanceof Error ? error.message : "Verification failed"}\n`);
      return EXIT.failure;
    }
  }

  if (args.command === "adopt") {
    if (!args.target) {
      process.stderr.write("flower adopt requires an existing project directory\n");
      return EXIT.invalidArguments;
    }
    const allowed = args.inspect ? [] : ["name", "id", "modules", "adapters", "exclude", "catalog"];
    const unsupported = unsupportedValueOptions(args, allowed);
    if (unsupported.length > 0 || (args.inspect && args.dryRun) || !args.install || args.initializeGit) {
      const option = unsupported[0]
        ? `--${unsupported[0]}`
        : args.inspect && args.dryRun ? "--dry-run" : !args.install ? "--skip-install" : "--git";
      process.stderr.write(`Unsupported option for flower adopt: ${option}\n`);
      return EXIT.invalidArguments;
    }
    try {
      const inspection = await inspectAdoptionProject(args.target, spawnCommand);
      if (args.inspect) {
        printAdoptionInspection(inspection, args.json);
        return inspection.state === "ready" ? EXIT.success : EXIT.failure;
      }
      const projectId = args.values.id ?? defaultProjectId(args.target);
      const projectName = args.values.name ?? defaultProjectName(projectId);
      const modules = commaSeparated(args.values.modules);
      const adapters = commaSeparated(args.values.adapters) as ("codex" | "claude" | "github-actions")[];
      const excludedPaths = normalizeAdoptionExcludedPaths(commaSeparated(args.values.exclude));
      if (inspection.alreadyManaged) {
        const plan = await loadAppliedAdoptionPlan(args.target);
        if (plan.project.id !== projectId || plan.project.name !== projectName ||
            JSON.stringify(plan.modules) !== JSON.stringify([...new Set(modules)].sort()) ||
            JSON.stringify(plan.excludedPaths ?? []) !== JSON.stringify([...new Set(excludedPaths)].sort()) ||
            JSON.stringify(plan.adapters) !== JSON.stringify([...new Set(adapters)].sort())) {
          throw new AdoptionApplicationError("A different adoption is already applied", "adopt.alreadyManaged");
        }
        const result = { status: "unchanged" as const, planId: plan.planId, projectRoot: plan.projectRoot, changedPaths: [] };
        if (args.json) process.stdout.write(`${JSON.stringify({ plan, result }, null, 2)}\n`);
        else process.stdout.write(`${plan.project.name} is already adopted by Flower.\n`);
        return EXIT.success;
      }
      if (inspection.state !== "ready") {
        printAdoptionInspection(inspection, args.json);
        return EXIT.failure;
      }
      let moduleCatalog;
      if (modules.length > 0) {
        const [moduleSchema, migrationSchema] = await Promise.all([
          loadJson(path.join(schemaRoot(), "module", "v1.json")),
          loadJson(path.join(schemaRoot(), "migration", "v1.json"))
        ]);
        moduleCatalog = await loadModuleCatalog(
          args.values.catalog ?? defaultModuleCatalogRoot(),
          moduleSchema as object,
          migrationSchema as object
        );
      }
      const preliminaryPlan = await createAdoptionPlan(inspection, {
        projectId,
        projectName,
        flowerVersion: FLOWER_VERSION,
        modules,
        adapters: [],
        ...(excludedPaths.length ? { excludedPaths } : {}),
        ...(moduleCatalog ? { moduleCatalog } : {})
      });
      let adapterContext;
      const adapterOverlap = (adapters.includes("codex") && inspection.agentInstructions.includes("AGENTS.md")) ||
        (adapters.includes("claude") && inspection.agentInstructions.includes("CLAUDE.md")) ||
        (adapters.includes("github-actions") && inspection.ci.providers.includes("github-actions"));
      if (adapters.length > 0 && !adapterOverlap) {
        const source = { ...preliminaryPlan, adapters };
        const metadata = createAdoptionMetadataDocuments(source);
        const project = JSON.parse(metadata.find(({ path: documentPath }) => documentPath === ".flower/project.json")!.contents) as ProjectManifest;
        project.modules = Object.fromEntries(
          (preliminaryPlan.moduleComposition?.packages ?? []).map(({ id, version }) => [id, version])
        );
        const ownership = JSON.parse(metadata.find(({ path: documentPath }) => documentPath === ".flower/ownership.json")!.contents) as OwnershipManifest;
        adapterContext = await loadAgentAdapterAdoptionContext(args.target, project, ownership);
      }
      const plan = adapters.length === 0 ? preliminaryPlan : await createAdoptionPlan(inspection, {
        projectId,
        projectName,
        flowerVersion: FLOWER_VERSION,
        modules,
        adapters,
        ...(excludedPaths.length ? { excludedPaths } : {}),
        ...(moduleCatalog ? { moduleCatalog } : {}),
        ...(adapterContext ? { adapterBundle: adapterContext.bundle } : {})
      });
      if (args.dryRun) {
        printAdoptionPlan(plan, args.json);
        return plan.state === "apply" ? EXIT.success : EXIT.failure;
      }
      const result = await applyAdoptionPlan(plan, {
        projectSchema: await loadJson(path.join(schemaRoot(), "project", "v1.json")) as object,
        ownershipSchema: await loadJson(path.join(schemaRoot(), "ownership", "v1.json")) as object,
        ...(moduleCatalog ? { moduleCatalog } : {}),
        ...(adapterContext ? { adapterBundle: adapterContext.bundle, adapterStateSchema: adapterContext.stateSchema } : {})
      });
      if (args.json) process.stdout.write(`${JSON.stringify({ plan, result }, null, 2)}\n`);
      else process.stdout.write(`Adopted ${plan.project.name} at ${result.projectRoot}.\n`);
      return EXIT.success;
    } catch (error) {
      if (args.json) {
        process.stdout.write(`${JSON.stringify({
          schemaVersion: 1,
          command: args.inspect ? "adopt-inspect" : "adopt",
          state: "blocked",
          code: error instanceof AdoptionInspectionError || error instanceof AdoptionPlanError || error instanceof AdoptionApplicationError
            ? error.code
            : args.inspect ? "adopt.inspectionFailed" : args.dryRun ? "adopt.planFailed" : "adopt.applicationFailed",
          message: error instanceof Error ? error.message : args.inspect ? "Adoption inspection failed" : args.dryRun ? "Adoption planning failed" : "Adoption application failed"
        }, null, 2)}\n`);
      } else {
        process.stderr.write(`${error instanceof Error ? error.message : args.inspect ? "Adoption inspection failed" : args.dryRun ? "Adoption planning failed" : "Adoption application failed"}\n`);
      }
      return error instanceof AdoptionApplicationError && !error.rollbackComplete ? EXIT.partial : EXIT.failure;
    }
  }

  if (args.command === "security") {
    if (args.target !== "check") {
      process.stderr.write("Usage: flower security check [--project <path>] [--json]\n");
      return EXIT.invalidArguments;
    }
    const unsupported = unsupportedValueOptions(args, ["project"]);
    if (unsupported.length > 0 || args.dryRun || !args.install || args.initializeGit) {
      const option = unsupported[0]
        ? `--${unsupported[0]}`
        : args.dryRun
          ? "--dry-run"
          : !args.install
            ? "--skip-install"
            : "--git";
      process.stderr.write(`Unsupported option for flower security check: ${option}\n`);
      return EXIT.invalidArguments;
    }
    const result = await checkProjectSecurity(
      args.values.project ?? ".",
      await loadJson(path.join(schemaRoot(), "security", "v1.json")) as object,
      await loadJson(path.join(schemaRoot(), "upload-policy", "v1.json")) as object
    );
    printSecurity(result, args.json);
    return result.secure ? EXIT.success : EXIT.securityPolicy;
  }

  process.stderr.write(`Unknown command: ${args.command}\n`);
  printHelp();
  return EXIT.invalidArguments;
}

if (process.argv[1] && realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1])) {
  main()
    .then((exitCode) => {
      process.exitCode = exitCode;
    })
    .catch((error: unknown) => {
      process.stderr.write(`${error instanceof Error ? error.message : "Unexpected Flower error"}\n`);
      process.exitCode = EXIT.failure;
    });
}
