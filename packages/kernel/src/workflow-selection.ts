import type { WorkflowDefinition } from "./types.js";
import { verificationChecks } from "./verification.js";

export type WorkflowRisk = "quick" | "standard" | "critical";

export interface WorkflowSelectionInput {
  summary: string;
  files?: string[];
  externalEffects?: string[];
}

export interface WorkflowSelection {
  risk: WorkflowRisk;
  workflowId: `feature-${WorkflowRisk}`;
  reasons: string[];
  sensitiveFiles: string[];
}

const SENSITIVE_PATH = /(?:^|\/)(?:\.flower|\.github\/workflows|migrations?|database|db|schema|auth(?:entication)?|authorization|security|secrets?|billing|payments?|tenancy|roles?)(?:\/|\.|$)|(?:^|\/)(?:\.env(?:\.|$)|.*(?:secret|credential|permission|policy).*(?:\.|\/))/i;

function normalizeFile(value: string): string {
  return value.replaceAll("\\", "/").replace(/^\.\//, "").trim();
}

export function selectTaskWorkflow(input: WorkflowSelectionInput): WorkflowSelection {
  if (input.summary.trim().length === 0) throw new Error("Task summary must not be empty");
  const files = [...new Set((input.files ?? []).map(normalizeFile).filter(Boolean))].sort((left, right) => left.localeCompare(right));
  const externalEffects = (input.externalEffects ?? []).map((effect) => effect.trim()).filter(Boolean);
  const sensitiveFiles = files.filter((file) => SENSITIVE_PATH.test(file));
  const reasons: string[] = [];

  if (sensitiveFiles.length > 0) reasons.push("The task touches Flower metadata, deployment, data, authentication, or security paths.");
  if (externalEffects.length > 0) reasons.push("The task declares external effects.");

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

export function workflowForRisk(base: WorkflowDefinition, risk: WorkflowRisk): WorkflowDefinition {
  const steps = base.steps
    .filter((step) => risk === "critical" || (risk === "standard" && step.action !== "approval.require") ||
      (risk === "quick" && step.action !== "approval.require" && step.action !== "feature.plan"))
    .map((step) => step.action === "checks.run"
      ? { ...structuredClone(step), checks: verificationChecks(risk) }
      : structuredClone(step));
  return {
    ...structuredClone(base),
    id: `feature-${risk}`,
    description: `${base.description} (${risk} risk profile)`,
    steps
  };
}
