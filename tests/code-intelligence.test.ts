import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { inspectCodeIntelligence } from "../packages/cli/src/code-intelligence.js";

async function temporaryProject(): Promise<string> {
  return mkdtemp(path.join(tmpdir(), "flower-code-intelligence-"));
}

describe("read-only code intelligence diagnostics", () => {
  it("reports the project-pinned TypeScript service and optional servers found on PATH", async () => {
    const project = await temporaryProject();
    try {
      const typescriptRoot = path.join(project, "node_modules", "typescript");
      await mkdir(path.join(typescriptRoot, "lib"), { recursive: true });
      await writeFile(path.join(typescriptRoot, "lib", "tsserver.js"), "// tsserver");
      await writeFile(path.join(typescriptRoot, "package.json"), JSON.stringify({ version: "6.0.3" }));

      const report = inspectCodeIntelligence(project, {
        pathValue: "fixture-tools",
        resolveExecutable: (names) => {
          if (names.includes("pyright-langserver")) return "fixture-tools/pyright-langserver";
          if (names.includes("rust-analyzer")) return "fixture-tools/rust-analyzer";
          if (names.includes("Microsoft.CodeAnalysis.LanguageServer")) return "fixture-tools/roslyn-lsp";
          return undefined;
        }
      });

      expect(report).toMatchObject({
        command: "code-intelligence-check",
        available: 4,
        missing: 0
      });
      expect(report.services.map(({ id, status, source }) => ({ id, status, source }))).toEqual([
        { id: "typescript", status: "available", source: "project" },
        { id: "python", status: "available", source: "path" },
        { id: "rust", status: "available", source: "path" },
        { id: "csharp", status: "available", source: "path" }
      ]);
      expect(report.services[0]?.detail).toContain("6.0.3");
    } finally {
      await rm(project, { recursive: true, force: true });
    }
  });

  it("reports missing optional language servers without failing project health or installing tools", async () => {
    const project = await temporaryProject();
    try {
      const report = inspectCodeIntelligence(project, {
        pathValue: "empty-path",
        resolveExecutable: () => undefined
      });

      expect(report.available).toBe(0);
      expect(report.missing).toBe(4);
      expect(report.services.every(({ status, executable }) => status === "missing" && executable === null)).toBe(true);
      expect(report.services.find(({ id }) => id === "python")?.detail).toContain("Pyright was not found");
      expect(report.services.find(({ id }) => id === "rust")?.detail).toContain("Cargo checks remain available");
      expect(report.services.find(({ id }) => id === "csharp")?.detail).toContain("dotnet build and test remain available");
    } finally {
      await rm(project, { recursive: true, force: true });
    }
  });
});
