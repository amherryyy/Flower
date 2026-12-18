import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import {
  createWorkflowPlan,
  selectTaskWorkflow,
  verificationChecks,
  workflowForRisk,
  type WorkflowDefinition
} from "../packages/kernel/src/index.js";

async function featureWorkflow(): Promise<WorkflowDefinition> {
  return JSON.parse(await readFile("packages/cli/resources/workflows/feature.json", "utf8")) as WorkflowDefinition;
}

describe("adaptive task workflow selection", () => {
  it("selects quick only for one identified, non-sensitive file", () => {
    expect(selectTaskWorkflow({ summary: "Fix copy", files: ["README.md"] })).toEqual({
      risk: "quick",
      workflowId: "feature-quick",
      reasons: ["The task is limited to one identified, non-sensitive file with no declared external effects."],
      sensitiveFiles: []
    });
  });

  it("defaults unknown and multi-file scope to standard", () => {
    expect(selectTaskWorkflow({ summary: "Add a report" }).risk).toBe("standard");
    expect(selectTaskWorkflow({ summary: "Add a report", files: ["src/report.ts", "tests/report.test.ts"] }).risk)
      .toBe("standard");
  });

  it("escalates sensitive files and declared external effects", () => {
    const sensitive = selectTaskWorkflow({ summary: "Change login", files: ["src/auth/session.ts"] });
    expect(sensitive.workflowId).toBe("feature-critical");
    expect(sensitive.sensitiveFiles).toEqual(["src/auth/session.ts"]);
    expect(selectTaskWorkflow({ summary: "Routine", externalEffects: ["agent.invoke", "process.execute"] }).risk).toBe("standard");
    expect(selectTaskWorkflow({ summary: "Publish", externalEffects: ["network.publish"] }).risk).toBe("critical");
  });

  it("keeps digest-managed generated Flower state routine without downgrading sensitive metadata", () => {
    const generated = selectTaskWorkflow({
      summary: "Sync Codex skills",
      files: [".agents/skills/flower-understand-project/SKILL.md", ".flower/generated/agent-skills.json"]
    });
    expect(generated.risk).toBe("standard");
    expect(generated.sensitiveFiles).toEqual([]);

    for (const file of [
      ".flower/generated/security-report.json",
      ".flower/generated/auth.json",
      ".flower/generated/database.json",
      ".flower/generated/provider-credentials.json",
      ".flower/generated/agent-permissions.json",
      ".flower/project.json",
      ".flower/ownership.json",
      ".flower/security.json",
      ".flower/journal/workflows/workflow-1234.json"
    ]) {
      const selection = selectTaskWorkflow({ summary: "Update Flower state", files: [file] });
      expect(selection.risk, file).toBe("critical");
      expect(selection.sensitiveFiles).toContain(file);
    }
  });

  it("keeps broad routine changes standard and rejects empty summaries", () => {
    const files = Array.from({ length: 11 }, (_, index) => `src/file-${index}.ts`);
    expect(selectTaskWorkflow({ summary: "Broad refactor", files }).risk).toBe("standard");
    expect(() => selectTaskWorkflow({ summary: " " })).toThrow("Task summary must not be empty");
  });

  it("derives profiles from the canonical workflow and keeps critical approval", async () => {
    const base = await featureWorkflow();
    const quick = workflowForRisk(base, "quick");
    const standard = workflowForRisk(base, "standard");
    const critical = workflowForRisk(base, "critical");
    const ids = (workflow: WorkflowDefinition) => workflow.steps.map(({ id }) => id);

    expect(quick.id).toBe("feature-quick");
    expect(ids(quick)).not.toContain("plan");
    expect(ids(quick)).not.toContain("approve");
    expect(quick.steps.find(({ action }) => action === "checks.run")?.checks).toEqual(verificationChecks("quick"));
    expect(ids(standard)).toContain("plan");
    expect(ids(standard)).not.toContain("approve");
    expect(critical.steps.find(({ id }) => id === "approve")).toBeDefined();
    expect(critical.steps.find(({ action }) => action === "checks.run")?.checks).toEqual(verificationChecks("critical"));
  });

  it("binds the selected tier into the existing deterministic workflow plan", async () => {
    const base = await featureWorkflow();
    const schema = JSON.parse(await readFile("schemas/workflow/v1.json", "utf8")) as object;
    const selection = selectTaskWorkflow({ summary: "Update auth", files: ["src/auth.ts"] });
    const workflow = workflowForRisk(base, selection.risk, { files: ["src/auth.ts"], owners: ["framework"], externalEffects: ["network.publish"] });
    const plan = createWorkflowPlan(
      schema,
      workflow,
      { taskId: "FLOWER-100", summary: "Update auth" },
      ["project.validate", "feature.plan", "approval.require", "agent.delegate", "checks.run", "verification.write", "external.perform"]
    );
    expect(plan.workflow.id).toBe(selection.workflowId);
    expect(plan.steps.some(({ action }) => action === "approval.require")).toBe(true);
    expect(plan.steps.find(({ id }) => id === "implement")?.writes).toEqual(["src/auth.ts"]);
    expect(plan.steps.find(({ id }) => id === "implement")?.ownership?.allow).toEqual(["framework"]);
    expect(plan.steps.find(({ id }) => id === "external-effects")?.externalEffects).toEqual(["network.publish"]);
  });
});
