import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { inspectCodeIntelligence, navigateTypeScriptSymbol } from "../packages/cli/src/code-intelligence.js";

async function temporaryProject(): Promise<string> {
  return mkdtemp(path.join(tmpdir(), "flower-code-intelligence-"));
}

async function typescriptFixture(): Promise<string> {
  const project = await mkdtemp(path.join(tmpdir(), "flower-code-intelligence-typescript-"));
  await mkdir(path.join(project, "src"), { recursive: true });
  await mkdir(path.join(project, "node_modules"), { recursive: true });
  await symlink(path.join(process.cwd(), "node_modules", "typescript"), path.join(project, "node_modules", "typescript"), "junction");
  await writeFile(path.join(project, "package.json"), JSON.stringify({ name: "code-intelligence-fixture", private: true }));
  await writeFile(path.join(project, "tsconfig.json"), JSON.stringify({
    compilerOptions: { target: "ES2022", module: "commonjs", moduleResolution: "node", strict: true },
    include: ["src/**/*.ts"]
  }));
  await writeFile(path.join(project, "src", "greet.ts"), "export function greet(name: string): string {\n  return `Hello, ${name}`;\n}\n");
  await writeFile(path.join(project, "src", "index.ts"), "import { greet } from \"./greet\";\nexport const message = greet(\"Flower\");\n");
  return project;
}

describe("read-only code intelligence diagnostics", () => {
  it("reports the project-pinned TypeScript service and optional servers found on PATH", async () => {
    const project = await temporaryProject();
    try {
      const typescriptRoot = path.join(project, "node_modules", "typescript");
      await mkdir(path.join(typescriptRoot, "lib"), { recursive: true });
      await writeFile(path.join(typescriptRoot, "lib", "tsserver.js"), "// tsserver");
      await writeFile(path.join(typescriptRoot, "lib", "typescript.js"), "module.exports = {};\n");
      await writeFile(path.join(typescriptRoot, "package.json"), JSON.stringify({ name: "typescript", version: "6.0.3", main: "lib/typescript.js" }));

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

  it("uses the project TypeScript language service to find a symbol definition", async () => {
    const project = await typescriptFixture();
    try {
      const report = navigateTypeScriptSymbol({
        projectRoot: project,
        file: "src/index.ts",
        line: 2,
        character: 25
      });

      expect(report).toMatchObject({
        command: "code-intelligence-navigate",
        action: "definition",
        language: "typescript",
        status: "found",
        file: "src/index.ts",
        symbol: "greet"
      });
      expect(report.locations).toEqual([
        expect.objectContaining({ file: "src/greet.ts", line: 1, character: 17, name: "greet", kind: "function" })
      ]);
    } finally {
      await rm(project, { recursive: true, force: true });
    }
  });

  it("returns semantic references and marks the declaration", async () => {
    const project = await typescriptFixture();
    try {
      const report = navigateTypeScriptSymbol({
        projectRoot: project,
        file: "src/index.ts",
        line: 2,
        character: 25,
        references: true
      });

      expect(report.action).toBe("references");
      expect(report.status).toBe("found");
      expect(report.locations.some(({ file, isDefinition }) => file === "src/greet.ts" && isDefinition)).toBe(true);
      expect(report.locations.some(({ file, line, isDefinition }) => file === "src/index.ts" && line === 2 && !isDefinition)).toBe(true);
    } finally {
      await rm(project, { recursive: true, force: true });
    }
  });

  it("rejects paths outside the project and invalid source positions", async () => {
    const project = await typescriptFixture();
    try {
      expect(() => navigateTypeScriptSymbol({ projectRoot: project, file: "../outside.ts", line: 1, character: 1 })).toThrow("inside the project root");
      expect(() => navigateTypeScriptSymbol({ projectRoot: project, file: "src/index.ts", line: 0, character: 1 })).toThrow("positive, 1-based integers");
      expect(() => navigateTypeScriptSymbol({ projectRoot: project, file: "src/index.ts", line: 99, character: 1 })).toThrow("outside the source file");
    } finally {
      await rm(project, { recursive: true, force: true });
    }
  });

  it("reports missing project TypeScript or tsconfig instead of pretending to navigate", async () => {
    const project = await temporaryProject();
    try {
      await mkdir(path.join(project, "src"), { recursive: true });
      await writeFile(path.join(project, "src", "index.ts"), "export const value = 1;\n");
      await writeFile(path.join(project, "package.json"), JSON.stringify({ name: "without-typescript" }));

      expect(() => navigateTypeScriptSymbol({ projectRoot: project, file: "src/index.ts", line: 1, character: 14 }))
        .toThrow("requires the project's installed TypeScript package");
    } finally {
      await rm(project, { recursive: true, force: true });
    }
  });
});
