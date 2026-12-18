import { describe, expect, it } from "vitest";
import { evaluateRetrievalRun } from "../agentic/skills/evaluate-retrieval/scripts/evaluate-retrieval.mjs";

describe("source-grounded retrieval evaluator", () => {
  it("reports answerable ranking metrics separately from no-evidence false hits", () => {
    const report = evaluateRetrievalRun([
      { queryId: "paraphrase-1", category: "paraphrase", relevantSourceIds: ["passage-a", "passage-b"] },
      { queryId: "exact-1", category: "exact", relevantSourceIds: ["passage-c"] },
      { queryId: "negative-1", category: "negative", relevantSourceIds: [] }
    ], [
      { queryId: "paraphrase-1", retrievedSourceIds: ["passage-x", "passage-b"] },
      { queryId: "exact-1", retrievedSourceIds: ["passage-c", "passage-d"] },
      { queryId: "negative-1", retrievedSourceIds: ["passage-x"] }
    ], 2);

    expect(report.overall).toEqual({
      queries: 3,
      answerableQueries: 2,
      noEvidenceQueries: 1,
      precisionAtK: 0.5,
      recallAtK: 0.75,
      mrrAtK: 0.75,
      hitRateAtK: 1,
      noEvidenceFalseHits: 1,
      noEvidenceFalseHitRate: 1
    });
    expect(report.byCategory.negative.noEvidenceFalseHitRate).toBe(1);
    expect(report.queries[0].firstRelevantRank).toBe(2);
    expect(report.queries[2].isNoEvidence).toBe(true);
  });

  it("requires one explicit run row per labeled query and rejects duplicate source IDs", () => {
    const gold = [{ queryId: "q1", relevantSourceIds: ["source-a"] }];
    expect(() => evaluateRetrievalRun(gold, [], 5)).toThrow(/missing queryId 'q1'/);
    expect(() => evaluateRetrievalRun(gold, [{ queryId: "q1", retrievedSourceIds: ["a", "a"] }], 5))
      .toThrow(/duplicate IDs/);
  });

  it("sweeps scored rankings to show answerable coverage against no-evidence false hits", () => {
    const report = evaluateRetrievalRun([
      { queryId: "supported", category: "exact", relevantSourceIds: ["passage-a"] },
      { queryId: "paraphrase", category: "paraphrase", relevantSourceIds: ["passage-b"] },
      { queryId: "unsupported", category: "negative", relevantSourceIds: [] }
    ], [
      { queryId: "supported", rankedResults: [{ sourceId: "passage-a", score: 0.9 }] },
      { queryId: "paraphrase", rankedResults: [{ sourceId: "passage-x", score: 0.8 }, { sourceId: "passage-b", score: 0.5 }] },
      { queryId: "unsupported", rankedResults: [{ sourceId: "passage-y", score: 0.8 }] }
    ], 2);

    expect(report.scoreThresholdSweep).toEqual([
      { minimumScore: null, abstainAll: true, answerableHitRate: 0, recallAtK: 0, noEvidenceFalseHits: 0, noEvidenceFalseHitRate: 0 },
      { minimumScore: 0.9, abstainAll: false, answerableHitRate: 0.5, recallAtK: 0.5, noEvidenceFalseHits: 0, noEvidenceFalseHitRate: 0 },
      { minimumScore: 0.8, abstainAll: false, answerableHitRate: 0.5, recallAtK: 0.5, noEvidenceFalseHits: 1, noEvidenceFalseHitRate: 1 },
      { minimumScore: 0.5, abstainAll: false, answerableHitRate: 1, recallAtK: 1, noEvidenceFalseHits: 1, noEvidenceFalseHitRate: 1 }
    ]);
  });

  it("rejects mixed score formats and non-finite retrieval scores", () => {
    const labels = [{ queryId: "q1", relevantSourceIds: [] }];
    expect(() => evaluateRetrievalRun(labels, [
      { queryId: "q1", rankedResults: [] },
      { queryId: "q2", retrievedSourceIds: [] }
    ])).toThrow(/use rankedResults with scores consistently/);
    expect(() => evaluateRetrievalRun(labels, [
      { queryId: "q1", rankedResults: [{ sourceId: "source-a", score: Number.NaN }] }
    ])).toThrow(/finite number/);
  });

  it("rejects unsafe or meaningless cutoffs", () => {
    expect(() => evaluateRetrievalRun([{ queryId: "q1", relevantSourceIds: [] }], [{ queryId: "q1", retrievedSourceIds: [] }], 0))
      .toThrow(/k must be an integer/);
  });
});
