import { createHash } from "node:crypto";
import { lstat, realpath } from "node:fs/promises";
import path from "node:path";
import { packageManager, type CommandInvocation, type CommandResult } from "@amher/kernel";

export const ENGINEERING_CHECKS = ["tests", "typecheck", "lint", "build", "security"] as const;
export type EngineeringCheck = typeof ENGINEERING_CHECKS[number];
export type EngineeringTask = "verify" | EngineeringCheck;
export const DEFAULT_ENGINEERING_STEP_TIMEOUT_MS = 15 * 60 * 1000;
const MAX_ENGINEERING_STEP_TIMEOUT_MS = 30 * 60 * 1000;

const SCRIPT_FOR_CHECK: Record<EngineeringCheck, string> = {
  tests: "test",
  typecheck: "typecheck",
  lint: "lint",
  build: "build",
  security: "flower:security"
};

export interface EngineeringCheckCommand {
  executable: string;
  args: string[];
}

export type EngineeringConfiguredChecks = Partial<Record<EngineeringCheck, EngineeringCheckCommand>>;

export interface EngineeringTaskConfiguration {
  task: EngineeringTask;
  packageManagerId: "npm";
  packageScripts: Record<string, unknown>;
  configuredChecks?: EngineeringConfiguredChecks;
  timeoutMs?: number;
}

export interface EngineeringTaskStepPlan {
  id: EngineeringCheck;
  source: "verification-config" | "package-script" | "missing";
  available: boolean;
  required: boolean;
  timeoutMs: number;
  commandDigest?: string;
}

export interface EngineeringTaskPlan {
  schemaVersion: 1;
  command: "engineering-task";
  task: EngineeringTask;
  planId: string;
  digest: string;
  configDigest: string;
  timeoutMs: number;
  steps: EngineeringTaskStepPlan[];
}

export type EngineeringTaskCommandRunner = (
  invocation: CommandInvocation,
  options: { signal: AbortSignal }
) => Promise<CommandResult>;

export interface EngineeringTaskStepResult {
  id: EngineeringCheck;
  status: "passed" | "failed" | "skipped";
  elapsedMs: number;
  exitCode?: number;
  stdoutBytes?: number;
  stderrBytes?: number;
  timedOut?: boolean;
  failure?: "process-error" | "timeout" | "nonzero-exit";
}

export interface EngineeringTaskResult {
  schemaVersion: 1;
  command: "engineering-task-result";
  task: EngineeringTask;
  planId: string;
  planDigest: string;
  configDigest: string;
  status: "passed" | "failed" | "blocked";
  durationMs: number;
  steps: EngineeringTaskStepResult[];
  summary: {
    passed: number;
    failed: number;
    skipped: number;
  };
}

function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return "[" + value.map(canonicalJson).join(",") + "]";
  if (value && typeof value === "object") {
    const object = value as Record<string, unknown>;
    return "{" + Object.keys(object).sort().map((key) => JSON.stringify(key) + ":" + canonicalJson(object[key])).join(",") + "}";
  }
  return JSON.stringify(value);
}

function digest(value: unknown): string {
  return "sha256:" + createHash("sha256").update(canonicalJson(value)).digest("hex");
}

function commandFor(check: EngineeringCheck, configuration: EngineeringTaskConfiguration): {
  source: EngineeringTaskStepPlan["source"];
  invocation?: Omit<CommandInvocation, "cwd">;
} {
  const configured = configuration.configuredChecks?.[check];
  if (configured) {
    if (!isSafeCommand(configured)) throw new Error("Configured " + check + " command is invalid.");
    return { source: "verification-config", invocation: { executable: configured.executable, args: [...configured.args] } };
  }
  const script = configuration.packageScripts[SCRIPT_FOR_CHECK[check]];
  if (typeof script !== "string" || script.trim().length === 0) return { source: "missing" };
  const invocation = packageManager(configuration.packageManagerId).runScript(".", SCRIPT_FOR_CHECK[check]);
  return { source: "package-script", invocation: { executable: invocation.executable, args: [...invocation.args] } };
}

function commandDigestFor(
  check: EngineeringCheck,
  configuration: EngineeringTaskConfiguration,
  command: ReturnType<typeof commandFor>
): string | undefined {
  if (!command.invocation) return undefined;
  const scriptDeclaration = command.source === "package-script"
    ? configuration.packageScripts[SCRIPT_FOR_CHECK[check]]
    : undefined;
  return digest({ source: command.source, invocation: command.invocation, scriptDeclaration });
}

function isSafeCommand(command: EngineeringCheckCommand): boolean {
  return Boolean(
    command && typeof command.executable === "string" && command.executable.length > 0 &&
    !/[\0\r\n]/.test(command.executable) && Array.isArray(command.args) &&
    command.args.every((argument) => typeof argument === "string" && !/[\0\r\n]/.test(argument))
  );
}

function checksFor(task: EngineeringTask): EngineeringCheck[] {
  return task === "verify" ? [...ENGINEERING_CHECKS] : [task];
}

function assertTimeout(timeoutMs: number | undefined): number {
  const value = timeoutMs ?? DEFAULT_ENGINEERING_STEP_TIMEOUT_MS;
  if (!Number.isInteger(value) || value < 1 || value > MAX_ENGINEERING_STEP_TIMEOUT_MS) {
    throw new Error("Engineering task timeout must be an integer from 1 to " + MAX_ENGINEERING_STEP_TIMEOUT_MS + " milliseconds.");
  }
  return value;
}

function buildCore(configuration: EngineeringTaskConfiguration) {
  if (!configuration || !["verify", ...ENGINEERING_CHECKS].includes(configuration.task)) {
    throw new Error("Engineering task must be verify, tests, typecheck, lint, build, or security.");
  }
  if (configuration.packageManagerId !== "npm") throw new Error("Engineering task execution currently supports npm projects only.");
  const timeoutMs = assertTimeout(configuration.timeoutMs);
  const steps = checksFor(configuration.task).map((id): EngineeringTaskStepPlan => {
    const command = commandFor(id, configuration);
    const commandDigest = commandDigestFor(id, configuration, command);
    return {
      id,
      source: command.source,
      available: Boolean(command.invocation),
      required: command.source !== "missing",
      timeoutMs,
      ...(commandDigest ? { commandDigest } : {})
    };
  });
  const configDigest = digest({
    packageManagerId: configuration.packageManagerId,
    steps: steps.map((step) => ({
      id: step.id,
      source: step.source,
      commandDigest: step.commandDigest ?? null
    }))
  });
  return { task: configuration.task, timeoutMs, configDigest, steps };
}

export function createEngineeringTaskPlan(configuration: EngineeringTaskConfiguration): EngineeringTaskPlan {
  const core = buildCore(configuration);
  const planBody = { schemaVersion: 1 as const, command: "engineering-task" as const, ...core };
  const planDigest = digest(planBody);
  return {
    ...planBody,
    planId: "engineering-" + planDigest.slice(7, 19),
    digest: planDigest
  };
}

function validatePlan(plan: EngineeringTaskPlan, configuration: EngineeringTaskConfiguration): void {
  const expected = createEngineeringTaskPlan(configuration);
  if (
    !plan || plan.schemaVersion !== 1 || plan.command !== "engineering-task" ||
    plan.planId !== expected.planId || plan.digest !== expected.digest ||
    plan.configDigest !== expected.configDigest || canonicalJson(plan.steps) !== canonicalJson(expected.steps)
  ) {
    throw new Error("Engineering task plan is invalid or stale; prepare a fresh plan from the current project configuration.");
  }
}

function byteLength(value: string): number {
  return Buffer.byteLength(value, "utf8");
}

export async function executeEngineeringTask(
  plan: EngineeringTaskPlan,
  options: {
    projectRoot: string;
    configuration: Omit<EngineeringTaskConfiguration, "task">;
    runCommand: EngineeringTaskCommandRunner;
    now?: () => number;
  }
): Promise<EngineeringTaskResult> {
  validatePlan(plan, { ...options.configuration, task: plan.task });
  const requestedRoot = path.resolve(options.projectRoot);
  const rootStat = await lstat(requestedRoot);
  if (!rootStat.isDirectory() || rootStat.isSymbolicLink()) throw new Error("Engineering task project root must be a regular, non-symlink directory.");
  const projectRoot = await realpath(requestedRoot);
  const now = options.now ?? (() => performance.now());
  const startedAt = now();
  const results: EngineeringTaskStepResult[] = [];

  for (const step of plan.steps) {
    if (!step.available) {
      results.push({ id: step.id, status: "skipped", elapsedMs: 0 });
      continue;
    }
    const command = commandFor(step.id, { ...options.configuration, task: plan.task });
    if (!command.invocation || commandDigestFor(step.id, { ...options.configuration, task: plan.task }, command) !== step.commandDigest) {
      throw new Error("Engineering task command drifted after plan creation: " + step.id + ".");
    }
    const controller = new AbortController();
    let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
    let timedOut = false;
    const stepStart = now();
    try {
      const timeoutPromise = new Promise<never>((_resolve, reject) => {
        timeoutHandle = setTimeout(() => {
          timedOut = true;
          controller.abort();
          reject(new Error("engineering-task-timeout"));
        }, step.timeoutMs);
      });
      const invocation: CommandInvocation = {
        executable: command.invocation.executable,
        args: [...command.invocation.args],
        cwd: projectRoot
      };
      const outcome = await Promise.race([
        options.runCommand(invocation, { signal: controller.signal }),
        timeoutPromise
      ]);
      const elapsedMs = Math.max(0, Math.round(now() - stepStart));
      results.push({
        id: step.id,
        status: outcome.exitCode === 0 ? "passed" : "failed",
        elapsedMs,
        exitCode: outcome.exitCode,
        stdoutBytes: byteLength(outcome.stdout),
        stderrBytes: byteLength(outcome.stderr),
        ...(outcome.exitCode === 0 ? {} : { failure: "nonzero-exit" as const })
      });
    } catch (error) {
      const elapsedMs = Math.max(0, Math.round(now() - stepStart));
      const timeout = timedOut || (error instanceof Error && error.message === "engineering-task-timeout");
      results.push({
        id: step.id,
        status: "failed",
        elapsedMs,
        ...(timeout ? { timedOut: true, failure: "timeout" as const } : { failure: "process-error" as const })
      });
    } finally {
      if (timeoutHandle) clearTimeout(timeoutHandle);
      controller.abort();
    }
  }

  const passed = results.filter((step) => step.status === "passed").length;
  const failed = results.filter((step) => step.status === "failed").length;
  const skipped = results.filter((step) => step.status === "skipped").length;
  return {
    schemaVersion: 1,
    command: "engineering-task-result",
    task: plan.task,
    planId: plan.planId,
    planDigest: plan.digest,
    configDigest: plan.configDigest,
    status: failed > 0 ? "failed" : passed > 0 ? "passed" : "blocked",
    durationMs: Math.max(0, Math.round(now() - startedAt)),
    steps: results,
    summary: { passed, failed, skipped }
  };
}
