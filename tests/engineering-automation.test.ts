import { mkdtemp, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createEngineeringTaskPlan,
  executeEngineeringTask,
  type EngineeringTaskConfiguration
} from "../packages/cli/src/engineering-automation.js";

const temporaryDirectories: string[] = [];

afterEach(async () => {
  vi.useRealTimers();
  await Promise.all(temporaryDirectories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })));
});

function configuration(overrides: Partial<EngineeringTaskConfiguration> = {}): EngineeringTaskConfiguration {
  return {
    task: "verify",
    packageManagerId: "npm",
    packageScripts: {
      test: "vitest run",
      typecheck: "tsc --noEmit",
      build: "tsc && copy resources",
      "flower:security": "flower security check"
    },
    timeoutMs: 1000,
    ...overrides
  };
}

async function temporaryProject(): Promise<string> {
  const root = await mkdtemp(path.join(tmpdir(), "flower-engineering-task-"));
  temporaryDirectories.push(root);
  return root;
}

describe("digest-bound engineering task automation", () => {
  it("plans only declared checks and serializes command digests instead of command contents", () => {
    const plan = createEngineeringTaskPlan(configuration());

    expect(plan.task).toBe("verify");
    expect(plan.steps.map(({ id, available }) => [id, available])).toEqual([
      ["tests", true],
      ["typecheck", true],
      ["lint", false],
      ["build", true],
      ["security", true]
    ]);
    expect(plan.steps.filter((step) => step.available).every((step) => /^sha256:[a-f0-9]{64}$/.test(step.commandDigest ?? ""))).toBe(true);
    expect(JSON.stringify(plan)).not.toContain("vitest run");
    expect(JSON.stringify(plan)).not.toContain("flower security check");
  });

  it("invalidates a plan when the declared scripts change", async () => {
    const plan = createEngineeringTaskPlan(configuration());
    const projectRoot = await temporaryProject();
    const changed = configuration({ packageScripts: { ...configuration().packageScripts, test: "vitest run --changed" } });

    await expect(executeEngineeringTask(plan, {
      projectRoot,
      configuration: changed,
      runCommand: async () => ({ exitCode: 0, stdout: "", stderr: "" })
    })).rejects.toThrow("invalid or stale");
  });

  it("runs each planned command sequentially from the real project root and omits output contents", async () => {
    const projectRoot = await temporaryProject();
    const canonicalProjectRoot = await realpath(projectRoot);
    const plan = createEngineeringTaskPlan(configuration());
    const invocations: Array<{ executable: string; args: string[]; cwd: string }> = [];
    let clock = 0;
    const result = await executeEngineeringTask(plan, {
      projectRoot,
      configuration: configuration(),
      now: () => clock,
      runCommand: async (invocation) => {
        invocations.push(invocation);
        clock += 12;
        return {
          exitCode: invocation.args.includes("build") ? 2 : 0,
          stdout: "project output that must not be returned",
          stderr: "private stderr must not be returned"
        };
      }
    });

    expect(invocations).toHaveLength(4);
    expect(invocations.every((invocation) => invocation.cwd === canonicalProjectRoot)).toBe(true);
    expect(invocations.every((invocation) => !("shell" in invocation))).toBe(true);
    expect(result.status).toBe("failed");
    expect(result.summary).toEqual({ passed: 3, failed: 1, skipped: 1 });
    expect(result.steps.find((step) => step.id === "build")).toMatchObject({
      status: "failed",
      failure: "nonzero-exit",
      stdoutBytes: expect.any(Number),
      stderrBytes: expect.any(Number)
    });
    const serialized = JSON.stringify(result);
    expect(serialized).not.toContain("project output");
    expect(serialized).not.toContain("private stderr");
    expect(serialized).not.toContain(projectRoot);
    expect(result.durationMs).toBeGreaterThan(0);
  });

  it("aborts a timed-out step and continues to other declared checks", async () => {
    const projectRoot = await temporaryProject();
    const config = configuration({ task: "verify", timeoutMs: 10 });
    const plan = createEngineeringTaskPlan(config);
    let commandsStarted = 0;
    const result = await executeEngineeringTask(plan, {
      projectRoot,
      configuration: config,
      runCommand: async (_invocation, { signal }) => {
        commandsStarted += 1;
        if (commandsStarted === 1) {
          return await new Promise((_resolve, reject) => {
            signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
          });
        }
        return { exitCode: 0, stdout: "", stderr: "" };
      }
    });

    expect(commandsStarted).toBe(4);
    expect(result.steps[0]).toMatchObject({ id: "tests", status: "failed", failure: "timeout", timedOut: true });
    expect(result.status).toBe("failed");
  });

  it("fails closed for malformed configured commands and bounds timeouts", () => {
    expect(() => createEngineeringTaskPlan(configuration({
      configuredChecks: { tests: { executable: "node", args: ["-e", "bad\ncommand"] } }
    }))).toThrow("command is invalid");
    expect(() => createEngineeringTaskPlan(configuration({ timeoutMs: 30 * 60 * 1000 + 1 }))).toThrow("timeout must be");
  });

  it("reports a blocked result when no check is configured", async () => {
    const projectRoot = await temporaryProject();
    const config = configuration({ packageScripts: {} });
    const plan = createEngineeringTaskPlan(config);
    const result = await executeEngineeringTask(plan, {
      projectRoot,
      configuration: config,
      runCommand: async () => ({ exitCode: 0, stdout: "", stderr: "" })
    });

    expect(result.status).toBe("blocked");
    expect(result.summary).toEqual({ passed: 0, failed: 0, skipped: 5 });
  });
});
