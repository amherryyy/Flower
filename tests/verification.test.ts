import { describe, expect, it } from "vitest";
import { createVerificationReport, verificationChecks } from "../packages/kernel/src/index.js";

describe("verification profiles", () => {
  it("uses small, standard, and expanded registered check sets", () => {
    expect(verificationChecks("quick")).toEqual(["tests"]);
    expect(verificationChecks("standard")).toEqual(["tests", "typecheck", "lint"]);
    expect(verificationChecks("critical")).toEqual(["tests", "typecheck", "lint", "build", "architecture", "security"]);
  });

  it("reports pass, fail, and skipped outcomes without claiming incomplete success", () => {
    const passed = createVerificationReport("quick", [{ id: "tests", status: "passed", command: "npm run test", exitCode: 0 }]);
    expect(passed.status).toBe("passed");

    const failed = createVerificationReport("quick", [{ id: "tests", status: "failed", exitCode: 1 }]);
    expect(failed.status).toBe("failed");

    const incomplete = createVerificationReport("standard", [{ id: "tests", status: "passed", exitCode: 0 }]);
    expect(incomplete.status).toBe("incomplete");
    expect(incomplete.checks).toContainEqual(expect.objectContaining({ id: "typecheck", status: "skipped" }));
  });

  it("rejects duplicate or out-of-profile results", () => {
    expect(() => createVerificationReport("quick", [
      { id: "tests", status: "passed" },
      { id: "tests", status: "passed" }
    ])).toThrow("was reported more than once");
    expect(() => createVerificationReport("quick", [{ id: "lint", status: "passed" }])).toThrow("not part of the quick profile");
  });
});
