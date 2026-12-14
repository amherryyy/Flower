import { describe, expect, it } from "vitest";
import { evaluateRetrievalRun } from "../agentic/skills/evaluate-retrieval/scripts/evaluate-retrieval.mjs";
import { readFile } from "node:fs/promises";

async function jsonl(file: string) {
  return (await readFile(file, "utf8")).split(/\r?\n/).filter((line) => line.trim()).map((line) => JSON.parse(line));
}

describe("held-out Flower retrieval evidence", () => {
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
});
