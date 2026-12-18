import type { WorkflowRisk } from "./workflow-selection.js";

export type VerificationCheckId = "tests" | "typecheck" | "lint" | "build" | "architecture" | "security";
export type VerificationCheckStatus = "passed" | "failed" | "skipped";

export interface VerificationCheckResult {
  id: VerificationCheckId;
  status: VerificationCheckStatus;
  command?: string;
  exitCode?: number;
  message?: string;
}

export interface VerificationReport {
  schemaVersion: 1;
  profile: WorkflowRisk;
  status: "passed" | "failed" | "incomplete";
  checks: VerificationCheckResult[];
}

const PROFILE_CHECKS: Readonly<Record<WorkflowRisk, readonly VerificationCheckId[]>> = {
  quick: ["tests"],
  standard: ["tests", "typecheck", "lint"],
  critical: ["tests", "typecheck", "lint", "build", "architecture", "security"]
};

export function verificationChecks(profile: WorkflowRisk): VerificationCheckId[] {
  return [...PROFILE_CHECKS[profile]];
}

export function createVerificationReport(
  profile: WorkflowRisk,
  results: readonly VerificationCheckResult[]
): VerificationReport {
  const expected = verificationChecks(profile);
  const byId = new Map<VerificationCheckId, VerificationCheckResult>();
  for (const result of results) {
    if (!expected.includes(result.id)) throw new Error(`Verification check '${result.id}' is not part of the ${profile} profile`);
    if (byId.has(result.id)) throw new Error(`Verification check '${result.id}' was reported more than once`);
    byId.set(result.id, result);
  }
  const checks = expected.map((id) => byId.get(id) ?? {
    id,
    status: "skipped" as const,
    message: "The check did not produce a result."
  });
  const status = checks.some(({ status: value }) => value === "failed")
    ? "failed"
    : checks.some(({ status: value }) => value === "skipped")
      ? "incomplete"
      : "passed";
  return { schemaVersion: 1, profile, status, checks };
}
