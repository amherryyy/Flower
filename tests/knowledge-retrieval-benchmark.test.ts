import { describe, expect, it } from "vitest";
import { evaluateRetrievalRun } from "../agentic/skills/evaluate-retrieval/scripts/evaluate-retrieval.mjs";
import { readFile } from "node:fs/promises";
import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createProjectKnowledgeSearchSession } from "../packages/cli/src/knowledge.js";
import { summarizeBenchmarkQueries } from "../scripts/project-capability-benchmark.mjs";

async function jsonl(file: string) {
  return (await readFile(file, "utf8")).split(/\r?\n/).filter((line) => line.trim()).map((line) => JSON.parse(line));
}

describe("held-out Flower retrieval evidence", () => {
  it("omits repository source paths from benchmark query reports", () => {
    const report = summarizeBenchmarkQueries([{
      queryId: "q1",
      category: "project-memory",
      firstRelevantRank: 2,
      noEvidenceFalseHit: false,
      candidateSourceIds: ["private/customer-name/design/secret-roadmap.md"]
    }], [1.25]);
    expect(JSON.stringify(report)).not.toContain("private/customer-name");
    expect(report[0]).toEqual({
      queryId: "q1",
      category: "project-memory",
      firstRelevantRank: 2,
      unsupportedFalseHit: false,
      latencyMs: 1.25
    });
  });
  it("keeps the frozen paraphrase and unsupported-query baseline reproducible", async () => {
    const [queries, gold, baseline] = await Promise.all([
      jsonl("tests/fixtures/retrieval/heldout-queries.jsonl"),
      jsonl("tests/fixtures/retrieval/heldout-gold.jsonl"),
      jsonl("tests/fixtures/retrieval/heldout-baseline.jsonl")
    ]);
    expect(queries).toHaveLength(24);
    expect(gold.map(({ queryId }: { queryId: string }) => queryId)).toEqual(queries.map(({ queryId }) => queryId));
    expect(baseline.map(({ queryId }: { queryId: string }) => queryId)).toEqual(queries.map(({ queryId }) => queryId));
    const report = evaluateRetrievalRun(gold, baseline, 5);
    const reportAtEight = evaluateRetrievalRun(gold, baseline, 8);
    expect(report.overall.answerableQueries).toBe(19);
    expect(report.overall.noEvidenceQueries).toBe(5);
    expect(report.overall.hitRateAtK).toBeCloseTo(7 / 19);
    expect(report.overall.noEvidenceFalseHitRate).toBe(1);
    expect(reportAtEight.overall.hitRateAtK).toBeCloseTo(10 / 19);
    expect(reportAtEight.overall.mrrAtK).toBeCloseTo(0.2592731829, 8);
  });

  it("keeps a broader M6 set of source-grounded and unsupported questions reproducible", async () => {
    const [queries, gold, baseline] = await Promise.all([
      jsonl("tests/fixtures/retrieval/m6-heldout-queries.jsonl"),
      jsonl("tests/fixtures/retrieval/m6-heldout-gold.jsonl"),
      jsonl("tests/fixtures/retrieval/m6-heldout-baseline.jsonl")
    ]);
    expect(queries).toHaveLength(45);
    expect(gold.map(({ queryId }: { queryId: string }) => queryId)).toEqual(queries.map(({ queryId }) => queryId));
    expect(baseline.map(({ queryId }: { queryId: string }) => queryId)).toEqual(queries.map(({ queryId }) => queryId));
    const report = evaluateRetrievalRun(gold, baseline, 5);
    expect(report.overall.answerableQueries).toBe(37);
    expect(report.overall.noEvidenceQueries).toBe(8);
    expect(report.byCategory.unsupported.queries).toBe(8);
  });

  it("indexes only explicitly named untracked notes in an in-memory session", async () => {
    const root = mkdtempSync(path.join(os.tmpdir(), "flower-knowledge-session-"));
    const outside = mkdtempSync(path.join(os.tmpdir(), "flower-knowledge-outside-"));
    try {
      mkdirSync(path.join(root, ".flower"), { recursive: true });
      writeFileSync(path.join(root, ".flower", "project.json"), JSON.stringify({ schemaVersion: 1 }));
      writeFileSync(path.join(root, ".flower", "ownership.json"), JSON.stringify({ version: 1, rules: [] }));
      writeFileSync(path.join(root, "README.md"), "# Public project\n\nThe baseline contains ordinary tracked documentation.\n");
      mkdirSync(path.join(root, "tests", "fixtures", "retrieval"), { recursive: true });
      writeFileSync(path.join(root, "tests", "fixtures", "retrieval", "m7-heldout-queries.md"), "# Held-out benchmark query\n\nThe test-only turquoise kestrel sentinel must not enter retrieval candidates.\n");
      const git = (args: string[]) => {
        const result = spawnSync("git", ["-C", root, ...args], { encoding: "utf8", windowsHide: true });
        if (result.status !== 0) throw new Error(result.stderr || result.error?.message || `git ${args[0]} failed`);
      };
      git(["init", "-q"]);
      git(["add", "README.md", "tests/fixtures/retrieval/m7-heldout-queries.md"]);
      git(["-c", "user.name=Flower Test", "-c", "user.email=flower-test@example.invalid", "commit", "-m", "fixture", "-q"]);
      mkdirSync(path.join(root, "design"), { recursive: true });
      writeFileSync(path.join(root, "design", "approved-local-note.md"), "# Approved local note\n\nThe upstream voice calibration token is emerald harbor 731.\n");
      writeFileSync(path.join(root, "design", "other-local-note.md"), "# Other note\n\nThe unselected content is amber meadow 284.\n");
      mkdirSync(path.join(root, "design", "directory.md"));

      const trackedOnly = await createProjectKnowledgeSearchSession(root);
      expect(trackedOnly.search("emerald harbor 731").hits).toHaveLength(0);
      const benchmarkOnly = await createProjectKnowledgeSearchSession(root, {
        excludePaths: ["tests/fixtures/retrieval/m7-heldout-queries.md"]
      });
      expect(trackedOnly.search("turquoise kestrel sentinel").hits[0]?.path).toContain("m7-heldout-queries.md");
      expect(benchmarkOnly.search("turquoise kestrel sentinel").hits).toHaveLength(0);
      const selected = await createProjectKnowledgeSearchSession(root, { includeUntrackedPaths: ["design/approved-local-note.md"] });
      expect(selected.search("emerald harbor 731").hits[0]?.path).toBe("design/approved-local-note.md");
      expect(selected.search("amber meadow 284").hits).toHaveLength(0);
      const selectedSourceState = await selected.sourceStateDigest();
      writeFileSync(path.join(root, "design", "unrelated-local-note.md"), "This unrelated untracked file must not make the selected source snapshot stale.\n");
      expect(await selected.sourceStateDigest()).toBe(selectedSourceState);
      expect(existsSync(path.join(root, ".flower", "cache"))).toBe(false);
      await expect(createProjectKnowledgeSearchSession(root, { includeUntrackedPaths: ["../outside.md"] }))
        .rejects.toThrow(/eligible relative source file/);
      await expect(createProjectKnowledgeSearchSession(root, { includeUntrackedPaths: [".env.local"] }))
        .rejects.toThrow(/eligible relative source file/);
      await expect(createProjectKnowledgeSearchSession(root, { includeUntrackedPaths: ["design/directory.md"] }))
        .rejects.toThrow(/regular non-symlink file/);

      writeFileSync(path.join(outside, "outside.md"), "# Outside note\n\nThis file is outside the project root and must never be indexed.\n");
      let fileSymlinkCreated = false;
      let directorySymlinkCreated = false;
      try {
        symlinkSync(path.join(outside, "outside.md"), path.join(root, "design", "file-link.md"), "file");
        fileSymlinkCreated = true;
      } catch (error) {
        const code = (error as NodeJS.ErrnoException).code;
        if (code !== "EPERM" && code !== "EACCES" && code !== "ENOSYS") throw error;
      }
      try {
        symlinkSync(outside, path.join(root, "design", "directory-link"), "junction");
        directorySymlinkCreated = true;
      } catch (error) {
        const code = (error as NodeJS.ErrnoException).code;
        if (code !== "EPERM" && code !== "EACCES" && code !== "ENOSYS") throw error;
      }
      if (fileSymlinkCreated) {
        await expect(createProjectKnowledgeSearchSession(root, { includeUntrackedPaths: ["design/file-link.md"] }))
          .rejects.toThrow(/regular non-symlink file/);
      }
      if (directorySymlinkCreated) {
        await expect(createProjectKnowledgeSearchSession(root, { includeUntrackedPaths: ["design/directory-link/outside.md"] }))
          .rejects.toThrow(/regular non-symlink file/);
      }
    } finally {
      rmSync(root, { recursive: true, force: true });
      rmSync(outside, { recursive: true, force: true });
    }
  });
});
