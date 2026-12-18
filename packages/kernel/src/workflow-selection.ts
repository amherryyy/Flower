import type { OwnershipKind, WorkflowDefinition } from "./types.js";
import { verificationChecks } from "./verification.js";

export type WorkflowRisk = "quick" | "standard" | "critical";

export interface WorkflowSelectionInput {
  summary: string;
  files?: string[];
  externalEffects?: string[];
  owners?: OwnershipKind[];
}

export interface WorkflowSelection {
  risk: WorkflowRisk;
  workflowId: `feature-${WorkflowRisk}`;
  reasons: string[];
  sensitiveFiles: string[];
}

const SENSITIVE_PATH = /(?:^|\/)(?:\.flower|\.github\/workflows|migrations?|database|db|schema|auth(?:entication)?|authorization|security|secrets?|billing|payments?|tenancy|roles?)(?:\/|\.|$)|(?:^|\/)(?:\.env(?:\.|$)|.*(?:secret|credential|permission|policy).*(?:\.|\/))/i;
const SENSITIVE_GENERATED_NAME = /(?:^|\/)[^/]*(?:security|secret|credential|permission|policy)[^/]*(?:\/|$)/i;

function normalizeFile(value: string): string {
  return value.replaceAll("\\", "/").replace(/^\.\//, "").trim();
}

function isSensitivePath(file: string): boolean {
  // Ordinary generated state is protected by its ownership rule and digest checks;
  // keep critical escalation for sensitive names inside that generated directory.
  const generatedPath = file.match(/^\.flower\/generated\/(.+)$/i);
  if (generatedPath) {
    return SENSITIVE_PATH.test(generatedPath[1]!) || SENSITIVE_GENERATED_NAME.test(generatedPath[1]!);
  }
  return SENSITIVE_PATH.test(file);
}

export function selectTaskWorkflow(input: WorkflowSelectionInput): WorkflowSelection {
  if (input.summary.trim().length === 0) throw new Error("Task summary must not be empty");
  const files = [...new Set((input.files ?? []).map(normalizeFile).filter(Boolean))].sort((left, right) => left.localeCompare(right));
  const externalEffects = (input.externalEffects ?? []).map((effect) => effect.trim()).filter(Boolean);
  const sensitiveFiles = files.filter(isSensitivePath);
  const reasons: string[] = [];

  if (sensitiveFiles.length > 0) reasons.push("The task touches Flower metadata, deployment, data, authentication, or security paths.");
  const consequentialEffects = externalEffects.filter((effect) => !["agent.invoke", "process.execute"].includes(effect));
  if (consequentialEffects.length > 0) reasons.push("The task declares consequential external effects.");

  if (reasons.length > 0) {
    return { risk: "critical", workflowId: "feature-critical", reasons, sensitiveFiles };
  }
  if (files.length === 1) {
    return {
      risk: "quick",
      workflowId: "feature-quick",
      reasons: ["The task is limited to one identified, non-sensitive file with no declared external effects."],
      sensitiveFiles
    };
  }
  return {
    risk: "standard",
    workflowId: "feature-standard",
    reasons: [files.length === 0
      ? "Changed files are not known yet, so the standard workflow keeps discovery and planning in scope."
      : "The task spans multiple non-sensitive files."],
    sensitiveFiles
  };
}

export function workflowForRisk(base: WorkflowDefinition, risk: WorkflowRisk, binding: Partial<WorkflowSelectionInput> = {}): WorkflowDefinition {
  const steps = base.steps
    .filter((step) => risk === "critical" || (risk === "standard" && step.action !== "approval.require") ||
      (risk === "quick" && step.action !== "approval.require" && step.action !== "feature.plan"))
    .map((step) => step.action === "checks.run"
      ? { ...structuredClone(step), checks: verificationChecks(risk) }
      : structuredClone(step));
  const exactFiles = [...new Set((binding.files ?? []).map(normalizeFile).filter(Boolean))].sort();
  const exactOwners = [...new Set(binding.owners ?? [])].sort();
  const exactEffects = [...new Set(binding.externalEffects ?? [])].sort();
  for (const step of steps) {
    if (step.action === "agent.delegate" && exactFiles.length > 0) {
      step.writes = exactFiles;
      step.ownership = { allow: exactOwners };
      step.externalEffects = ["agent.invoke"];
    }
    if (step.action === "checks.run") step.externalEffects = ["process.execute"];
  }
  return {
    ...structuredClone(base),
    id: `feature-${risk}`,
    description: `${base.description} (${risk} risk profile)`,
    steps: exactEffects.some((effect) => !["agent.invoke", "process.execute"].includes(effect))
      ? [...steps.slice(0, -1), {
          id: "external-effects",
          action: "external.perform",
          reads: ["**"],
          writes: [],
          externalEffects: exactEffects.filter((effect) => !["agent.invoke", "process.execute"].includes(effect))
        }, steps.at(-1)!]
      : steps
  };
}
