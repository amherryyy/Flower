import { spawn } from "node:child_process";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import { navigateLanguageServerSymbol } from "../packages/cli/src/language-server.js";

async function projectWithPythonFiles(): Promise<string> {
  const project = await mkdtemp(path.join(tmpdir(), "flower-lsp-fixture-"));
  await mkdir(path.join(project, "src"), { recursive: true });
  await writeFile(path.join(project, "src", "input.py"), "from target import answer\nprint(answer)\n");
  await writeFile(path.join(project, "src", "target.py"), "answer = 42\n");
  return project;
}

function fakeServer(project: string, outsideUri?: string): string {
  const definitionUri = outsideUri ?? pathToFileURL(path.join(project, "src", "target.py")).toString();
  const referenceUri = pathToFileURL(path.join(project, "src", "input.py")).toString();
  return `
    let input = Buffer.alloc(0);
    const definitionUri = ${JSON.stringify(definitionUri)};
    const referenceUri = ${JSON.stringify(referenceUri)};
    function send(message) {
      const body = Buffer.from(JSON.stringify(message));
      process.stdout.write("Content-Length: " + body.length + "\\r\\n\\r\\n");
      process.stdout.write(body);
    }
    process.stdin.on("data", chunk => {
      input = Buffer.concat([input, chunk]);
      while (true) {
        const split = input.indexOf("\\r\\n\\r\\n");
        if (split < 0) break;
        const header = input.subarray(0, split).toString();
        const size = Number((header.match(/Content-Length: (\\d+)/i) || [])[1]);
        if (!Number.isFinite(size) || input.length < split + 4 + size) break;
        const message = JSON.parse(input.subarray(split + 4, split + 4 + size).toString());
        input = input.subarray(split + 4 + size);
        if (message.method === "initialize") {
          send({ jsonrpc: "2.0", id: message.id, result: { capabilities: { definitionProvider: true, referencesProvider: true, textDocumentSync: 1 } } });
        } else if (message.method === "textDocument/definition") {
          send({ jsonrpc: "2.0", id: message.id, result: { uri: definitionUri, range: { start: { line: 0, character: 0 }, end: { line: 0, character: 6 } } } });
        } else if (message.method === "textDocument/references") {
          send({ jsonrpc: "2.0", id: message.id, result: [
            { uri: definitionUri, range: { start: { line: 0, character: 0 }, end: { line: 0, character: 6 } } },
            { uri: referenceUri, range: { start: { line: 1, character: 6 }, end: { line: 1, character: 12 } } }
          ] });
        } else if (message.method === "shutdown") {
          send({ jsonrpc: "2.0", id: message.id, result: null });
        } else if (message.method === "exit") {
          process.exit(0);
        }
      }
    });
  `;
}

describe("LSP code intelligence", () => {
  it("uses an installed server for definitions and references with project-relative locations", async () => {
    const project = await projectWithPythonFiles();
    try {
      const options = {
        projectRoot: project,
        file: "src/input.py",
        line: 2,
        character: 8,
        language: "python" as const,
        pathValue: "fake-server-path",
        resolveExecutable: () => process.execPath,
        spawnProcess: (_executable: string, _args: string[], spawnOptions: import("node:child_process").SpawnOptions) =>
          spawn(process.execPath, ["-e", fakeServer(project)], spawnOptions)
      };

      const definition = await navigateLanguageServerSymbol(options);
      expect(definition).toMatchObject({
        language: "python",
        action: "definition",
        symbol: "answer",
        status: "found",
        locations: [expect.objectContaining({ file: "src/target.py", line: 1, character: 1, name: "answer" })]
      });

      const references = await navigateLanguageServerSymbol({ ...options, references: true });
      expect(references.action).toBe("references");
      expect(references.status).toBe("found");
      expect(references.locations).toEqual([
        expect.objectContaining({ file: "src/input.py", line: 2, isDefinition: false }),
        expect.objectContaining({ file: "src/target.py", line: 1, isDefinition: true })
      ]);
    } finally {
      await rm(project, { recursive: true, force: true });
    }
  });

  it("rejects files outside the project root and unsupported extensions", async () => {
    const project = await projectWithPythonFiles();
    try {
      await expect(navigateLanguageServerSymbol({
        projectRoot: project,
        file: "../outside.py",
        line: 1,
        character: 1,
        language: "python",
        resolveExecutable: () => process.execPath,
        spawnProcess: () => { throw new Error("the server should not start"); }
      })).rejects.toThrow("inside the project root");
      await expect(navigateLanguageServerSymbol({
        projectRoot: project,
        file: "src/input.py",
        line: 1,
        character: 1,
        language: "rust",
        resolveExecutable: () => undefined
      })).rejects.toThrow("does not support .py files");
    } finally {
      await rm(project, { recursive: true, force: true });
    }
  });

  it("reports an unavailable language server without claiming navigation succeeded", async () => {
    const project = await projectWithPythonFiles();
    try {
      const report = await navigateLanguageServerSymbol({
        projectRoot: project,
        file: "src/input.py",
        line: 2,
        character: 8,
        language: "python",
        resolveExecutable: () => undefined
      });
      expect(report).toMatchObject({
        status: "unavailable",
        detail: expect.stringContaining("Pyright was not found"),
        symbol: "answer",
        locations: []
      });
    } finally {
      await rm(project, { recursive: true, force: true });
    }
  });

  it("does not return language-server locations outside the workspace", async () => {
    const project = await projectWithPythonFiles();
    const outside = await mkdtemp(path.join(tmpdir(), "flower-lsp-outside-"));
    try {
      const outsideFile = path.join(outside, "private.py");
      await writeFile(outsideFile, "private = True\n");
      const report = await navigateLanguageServerSymbol({
        projectRoot: project,
        file: "src/input.py",
        line: 2,
        character: 8,
        language: "python",
        resolveExecutable: () => process.execPath,
        spawnProcess: (_executable, _args, spawnOptions) =>
          spawn(process.execPath, ["-e", fakeServer(project, pathToFileURL(outsideFile).toString())], spawnOptions)
      });
      expect(report.status).toBe("not-found");
      expect(report.locations).toEqual([]);
    } finally {
      await rm(project, { recursive: true, force: true });
      await rm(outside, { recursive: true, force: true });
    }
  });

  it("bounds stalled language-server requests and terminates the child", async () => {
    const project = await projectWithPythonFiles();
    try {
      const started = Date.now();
      await expect(navigateLanguageServerSymbol({
        projectRoot: project,
        file: "src/input.py",
        line: 2,
        character: 8,
        language: "python",
        timeoutMs: 250,
        resolveExecutable: () => process.execPath,
        spawnProcess: (_executable, _args, spawnOptions) => spawn(process.execPath, ["-e", "process.stdin.resume()"], spawnOptions)
      })).rejects.toThrow("timed out during initialize");
      expect(Date.now() - started).toBeLessThan(3_000);
    } finally {
      await rm(project, { recursive: true, force: true });
    }
  });
});
