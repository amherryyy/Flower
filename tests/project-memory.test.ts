import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { addProjectMemory, listProjectMemory, removeProjectMemory, searchProjectMemory } from "../packages/cli/src/project-memory.js";

function fixture() {
  const root = mkdtempSync(path.join(os.tmpdir(), "flower-project-memory-"));
  mkdirSync(path.join(root, ".flower"), { recursive: true });
  mkdirSync(path.join(root, "docs"), { recursive: true });
  writeFileSync(path.join(root, ".flower", "project.json"), JSON.stringify({ schemaVersion: 1 }));
  writeFileSync(path.join(root, ".flower", "ownership.json"), JSON.stringify({
    version: 1,
    rules: [{ pattern: ".flower/cache/**", owner: "local", policy: "never-commit" }]
  }));
  writeFileSync(path.join(root, ".gitignore"), ".flower/cache/**\n");
  writeFileSync(path.join(root, "docs", "decision.md"), "# Verified decision\n\nThe service requires a durable retry queue before acknowledging work.\n");
  const git = (args: string[]) => {
    const result = spawnSync("git", ["-C", root, ...args], { encoding: "utf8", windowsHide: true });
    if (result.error || result.status !== 0) throw new Error(result.stderr || result.error?.message || `git ${args[0]} failed`);
  };
  git(["init", "-q"]);
  git(["add", ".gitignore", "docs/decision.md"]);
  git(["-c", "user.name=Flower Test", "-c", "user.email=flower-test@example.invalid", "commit", "-m", "fixture", "-q"]);
  return { root, cleanup: () => rmSync(root, { recursive: true, force: true }) };
}

describe("persistent source-linked project memory", () => {
  it("stores compact memory locally, cites its tracked source, and returns it across sessions", async () => {
    const project = fixture();
    try {
      const input = {
        content: "Keep retries durable before acknowledging an operation.",
        source: { path: "docs/decision.md", startLine: 3 },
        tags: ["architecture", "queue"]
      };
      const first = await addProjectMemory(project.root, input);
      const duplicate = await addProjectMemory(project.root, input);
      expect(duplicate.id).toBe(first.id);
      expect(first.source.citation).toBe("docs/decision.md:3-3");
      expect(first.source.digest).toMatch(/^sha256:/);
      expect(existsSync(path.join(project.root, ".flower", "cache", "project-memory.json"))).toBe(true);
      expect((await searchProjectMemory(project.root, "durable retry queue"))[0]).toMatchObject({
        id: first.id,
        stale: false,
        source: { citation: "docs/decision.md:3-3" }
      });
      const git = spawnSync("git", ["-C", project.root, "status", "--short", "--ignored"], { encoding: "utf8", windowsHide: true });
      expect(git.stdout).toContain("!! .flower/cache/");
      expect(await listProjectMemory(project.root)).toHaveLength(1);
    } finally {
      project.cleanup();
    }
  });

  it("marks source-linked entries stale after their cited file changes and hides them by default", async () => {
    const project = fixture();
    try {
      const entry = await addProjectMemory(project.root, {
        content: "Retries must be durable before acknowledgement.",
        source: { path: "docs/decision.md", startLine: 3 }
      });
      writeFileSync(path.join(project.root, "docs", "decision.md"), "# Revised decision\n\nAcknowledgement happens only after a durable event is stored.\n");
      expect((await listProjectMemory(project.root))[0]?.stale).toBe(true);
      expect(await searchProjectMemory(project.root, "durable acknowledgement")).toHaveLength(0);
      expect((await searchProjectMemory(project.root, "durable acknowledgement", { includeStale: true }))[0]?.id).toBe(entry.id);
    } finally {
      project.cleanup();
    }
  });

  it("rejects untracked, secret, symlink, out-of-range, and oversized memory sources", async () => {
    const project = fixture();
    try {
      writeFileSync(path.join(project.root, "docs", "draft.md"), "Unreviewed content that must not become a durable project memory source.\n");
      writeFileSync(path.join(project.root, ".env.local"), "secret-value\n");
      const content = "Remember that only approved project decisions should become durable memory.";
      await expect(addProjectMemory(project.root, { content, source: { path: "docs/draft.md", startLine: 1 } })).rejects.toThrow(/tracked project files/);
      await expect(addProjectMemory(project.root, { content, source: { path: ".env.local", startLine: 1 } })).rejects.toThrow(/safe, project-relative/);
      await expect(addProjectMemory(project.root, { content, source: { path: "docs/decision.md", startLine: 50 } })).rejects.toThrow(/extends beyond/);
      let symlinkCreated = false;
      try {
        writeFileSync(path.join(project.root, "outside.md"), "External content must not be cited from this project.");
        const link = path.join(project.root, "docs", "external.md");
        const result = spawnSync("cmd", ["/c", "mklink", link, path.join(project.root, "outside.md")], { encoding: "utf8", windowsHide: true });
        symlinkCreated = result.status === 0;
      } catch {
        symlinkCreated = false;
      }
      if (symlinkCreated) {
        const git = spawnSync("git", ["-C", project.root, "add", "docs/external.md"], { encoding: "utf8", windowsHide: true });
        if (git.status === 0) {
          const commit = spawnSync("git", ["-C", project.root, "-c", "user.name=Flower Test", "-c", "user.email=flower-test@example.invalid", "commit", "-m", "symlink", "-q"], { encoding: "utf8", windowsHide: true });
          if (commit.status === 0) await expect(addProjectMemory(project.root, { content, source: { path: "docs/external.md", startLine: 1 } })).rejects.toThrow(/regular file/);
        }
      }
    } finally {
      project.cleanup();
    }
  });

  it("rejects credential-like note content before it reaches local persistent memory", async () => {
    const project = fixture();
    try {
      const sampleCredential = ["sk-proj-", "abcdefghijklmnopqrstuvwxyz0123456789"].join("");
      await expect(addProjectMemory(project.root, {
        content: `Use this api_key=${sampleCredential} for the test environment.`,
        source: { path: "docs/decision.md", startLine: 3 }
      })).rejects.toThrow(/credential or private key/);
      expect(await listProjectMemory(project.root)).toHaveLength(0);
    } finally {
      project.cleanup();
    }
  });

  it("detects tampering and supports removal without exposing local memory in tracked files", async () => {
    const project = fixture();
    try {
      const entry = await addProjectMemory(project.root, {
        content: "Use a bounded queue for repeatable event delivery.",
        source: { path: "docs/decision.md", startLine: 3 }
      });
      const memoryPath = path.join(project.root, ".flower", "cache", "project-memory.json");
      const envelope = JSON.parse(readFileSync(memoryPath, "utf8"));
      envelope.memory.entries[0].content = "tampered local note";
      writeFileSync(memoryPath, JSON.stringify(envelope));
      expect(envelope.digest).not.toBe(`sha256:${createHash("sha256").update(JSON.stringify(envelope.memory)).digest("hex")}`);
      await expect(listProjectMemory(project.root)).rejects.toThrow(/integrity check/);
      const fresh = fixture();
      try {
        const removable = await addProjectMemory(fresh.root, {
          content: "Use a bounded queue for repeatable event delivery.",
          source: { path: "docs/decision.md", startLine: 3 }
        });
        expect(await removeProjectMemory(fresh.root, removable.id)).toBe(true);
        expect(await removeProjectMemory(fresh.root, removable.id)).toBe(false);
        expect(await listProjectMemory(fresh.root)).toHaveLength(0);
      } finally {
        fresh.cleanup();
      }
      expect(entry.id).toBeTruthy();
    } finally {
      project.cleanup();
    }
  });
});
