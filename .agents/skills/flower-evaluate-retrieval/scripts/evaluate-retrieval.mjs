#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

function parseJsonl(text, label) {
  const rows = [];
  for (const [index, line] of text.split(/\r?\n/).entries()) {
    if (!line.trim()) continue;
    try {
      rows.push(JSON.parse(line));
    } catch (error) {
      throw new Error(`${label}:${index + 1} is not valid JSON: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  return rows;
}

function requireId(value, field, rowIndex) {
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`Row ${rowIndex + 1} must have a non-empty ${field}.`);
  }
  return value.trim();
}

function requireIds(value, field, rowIndex) {
  if (!Array.isArray(value)) throw new Error(`Row ${rowIndex + 1} must have an array ${field}.`);
  const ids = value.map((entry, index) => requireId(entry, `${field}[${index}]`, rowIndex));
  if (new Set(ids).size !== ids.length) throw new Error(`Row ${rowIndex + 1} has duplicate IDs in ${field}.`);
  return ids;
}

function indexByQueryId(rows, kind) {
  const indexed = new Map();
  for (const [rowIndex, row] of rows.entries()) {
    if (!row || typeof row !== "object" || Array.isArray(row)) {
      throw new Error(`${kind} row ${rowIndex + 1} must be a JSON object.`);
    }
    const queryId = requireId(row.queryId, "queryId", rowIndex);
    if (indexed.has(queryId)) throw new Error(`${kind} contains duplicate queryId '${queryId}'.`);
    indexed.set(queryId, row);
  }
  return indexed;
}

function rankedResultsFor(row, rowIndex, kind) {
  const hasIds = Object.hasOwn(row, "retrievedSourceIds");
  const hasRanked = Object.hasOwn(row, "rankedResults");
  if (hasIds === hasRanked) {
    throw new Error(`${kind} row ${rowIndex + 1} must provide exactly one of retrievedSourceIds or rankedResults.`);
  }
  if (hasIds) return requireIds(row.retrievedSourceIds, "retrievedSourceIds", rowIndex).map((sourceId) => ({ sourceId }));
  if (!Array.isArray(row.rankedResults)) throw new Error(`${kind} row ${rowIndex + 1} must have an array rankedResults.`);
  const ranked = row.rankedResults.map((result, index) => {
    if (!result || typeof result !== "object" || Array.isArray(result)) {
      throw new Error(`${kind} row ${rowIndex + 1} rankedResults[${index}] must be an object.`);
    }
    const sourceId = requireId(result.sourceId, `rankedResults[${index}].sourceId`, rowIndex);
    if (typeof result.score !== "number" || !Number.isFinite(result.score)) {
      throw new Error(`${kind} row ${rowIndex + 1} rankedResults[${index}].score must be a finite number.`);
    }
    return { sourceId, score: result.score };
  });
  if (new Set(ranked.map(({ sourceId }) => sourceId)).size !== ranked.length) {
    throw new Error(`${kind} row ${rowIndex + 1} has duplicate IDs in rankedResults.`);
  }
  return ranked;
}

function mean(values) {
  return values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length;
}

function summarizeQueries(rows, k) {
  const answerable = rows.filter((row) => row.relevantSourceIds.length > 0);
  const noEvidence = rows.filter((row) => row.relevantSourceIds.length === 0);
  const precisions = [];
  const recalls = [];
  const reciprocalRanks = [];
  let answerableHits = 0;
  for (const row of answerable) {
    const relevant = new Set(row.relevantSourceIds);
    const hits = row.topK.filter((sourceId) => relevant.has(sourceId));
    precisions.push(hits.length / k);
    recalls.push(hits.length / relevant.size);
    const rank = row.topK.findIndex((sourceId) => relevant.has(sourceId));
    reciprocalRanks.push(rank < 0 ? 0 : 1 / (rank + 1));
    if (rank >= 0) answerableHits += 1;
  }
  const falseHits = noEvidence.filter((row) => row.topK.length > 0).length;
  return {
    queries: rows.length,
    answerableQueries: answerable.length,
    noEvidenceQueries: noEvidence.length,
    precisionAtK: mean(precisions),
    recallAtK: mean(recalls),
    mrrAtK: mean(reciprocalRanks),
    hitRateAtK: answerable.length === 0 ? null : answerableHits / answerable.length,
    noEvidenceFalseHits: falseHits,
    noEvidenceFalseHitRate: noEvidence.length === 0 ? null : falseHits / noEvidence.length
  };
}

/** Evaluate ranked source IDs against pre-labeled evidence. No search or generation is performed. */
export function evaluateRetrievalRun(goldRows, runRows, k = 5) {
  if (!Number.isInteger(k) || k < 1 || k > 100) throw new Error("k must be an integer from 1 through 100.");
  if (!Array.isArray(goldRows) || goldRows.length === 0) throw new Error("Gold labels must contain at least one query.");
  if (!Array.isArray(runRows)) throw new Error("Run output must contain a query array.");
  for (const [rowIndex, row] of runRows.entries()) {
    if (!row || typeof row !== "object" || Array.isArray(row)) throw new Error(`Run output row ${rowIndex + 1} must be a JSON object.`);
  }
  const scoreMode = runRows.length > 0 && Object.hasOwn(runRows[0], "rankedResults");
  if (runRows.some((row) => Object.hasOwn(row, "rankedResults") !== scoreMode)) {
    throw new Error("Run output must use rankedResults with scores consistently for every query, or retrievedSourceIds for every query.");
  }
  const gold = indexByQueryId(goldRows, "Gold labels");
  const run = indexByQueryId(runRows, "Run output");
  for (const queryId of gold.keys()) {
    if (!run.has(queryId)) throw new Error(`Run output is missing queryId '${queryId}'. Use an empty retrievedSourceIds list when there are no candidates.`);
  }
  for (const queryId of run.keys()) {
    if (!gold.has(queryId)) throw new Error(`Run output contains unknown queryId '${queryId}'.`);
  }

  const queries = [];
  for (const [rowIndex, [queryId, label]] of [...gold.entries()].entries()) {
    const relevantSourceIds = requireIds(label.relevantSourceIds, "relevantSourceIds", rowIndex);
    const rankedResults = rankedResultsFor(run.get(queryId), rowIndex, "Run output");
    const topK = rankedResults.slice(0, k).map(({ sourceId }) => sourceId);
    const relevant = new Set(relevantSourceIds);
    const relevantRank = topK.findIndex((sourceId) => relevant.has(sourceId));
    const category = typeof label.category === "string" && label.category.trim() ? label.category.trim() : "uncategorized";
    queries.push({
      queryId,
      category,
      relevantSourceIds,
      rankedResults,
      topK,
      ...(relevantRank >= 0 ? { firstRelevantRank: relevantRank + 1 } : {}),
      relevantHitsAtK: topK.filter((sourceId) => relevant.has(sourceId)).length,
      isNoEvidence: relevantSourceIds.length === 0,
      noEvidenceFalseHit: relevantSourceIds.length === 0 && topK.length > 0
    });
  }

  const categories = [...new Set(queries.map(({ category }) => category))].sort();
  const byCategory = Object.fromEntries(categories.map((category) => [
    category,
    summarizeQueries(queries.filter((query) => query.category === category), k)
  ]));
  const hasScores = scoreMode;
  const scoreThresholdSweep = hasScores ? [
    { minimumScore: null, abstainAll: true },
    ...[...new Set(queries.flatMap(({ rankedResults: results }) => results.map(({ score }) => score)))].sort((left, right) => right - left)
      .map((minimumScore) => ({ minimumScore, abstainAll: false }))
  ].map(({ minimumScore, abstainAll }) => {
    const filtered = queries.map((query) => ({
      ...query,
      topK: abstainAll ? [] : query.rankedResults.filter(({ score }) => score >= minimumScore).slice(0, k).map(({ sourceId }) => sourceId)
    }));
    const summary = summarizeQueries(filtered, k);
    return {
      minimumScore,
      abstainAll,
      answerableHitRate: summary.hitRateAtK,
      recallAtK: summary.recallAtK,
      noEvidenceFalseHits: summary.noEvidenceFalseHits,
      noEvidenceFalseHitRate: summary.noEvidenceFalseHitRate
    };
  }) : undefined;
  return {
    k,
    totalQueries: queries.length,
    overall: summarizeQueries(queries, k),
    byCategory,
    ...(scoreThresholdSweep ? { scoreThresholdSweep } : {}),
    queries
  };
}

function numericDeltas(candidate, baseline) {
  const deltas = {};
  for (const [key, value] of Object.entries(candidate)) {
    const previous = baseline?.[key];
    if (typeof value === "number" && typeof previous === "number") deltas[key] = value - previous;
  }
  return deltas;
}

function compareEvaluations(candidate, baseline) {
  const categories = [...new Set([...Object.keys(candidate.byCategory), ...Object.keys(baseline.byCategory)])].sort();
  return {
    overall: numericDeltas(candidate.overall, baseline.overall),
    byCategory: Object.fromEntries(categories.map((category) => [
      category,
      numericDeltas(candidate.byCategory[category] ?? {}, baseline.byCategory[category] ?? {})
    ]))
  };
}

function parseArgs(argv) {
  const values = new Map();
  const flags = new Set();
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--json" || argument === "--help" || argument === "-h") {
      flags.add(argument);
      continue;
    }
    if (!["--gold", "--run", "--baseline", "--k"].includes(argument)) {
      throw new Error(`Unknown option '${argument}'. Use --help for usage.`);
    }
    const value = argv[index + 1];
    if (!value || value.startsWith("--")) throw new Error(`Option '${argument}' requires a value.`);
    if (values.has(argument)) throw new Error(`Option '${argument}' may only be supplied once.`);
    values.set(argument, value);
    index += 1;
  }
  return { values, flags };
}

async function readJsonlFile(filePath, label) {
  return parseJsonl(await readFile(path.resolve(filePath), "utf8"), label);
}

function usage() {
  return [
    "Usage:",
    "  node evaluate-retrieval.mjs --gold <labels.jsonl> --run <results.jsonl> [--baseline <previous.jsonl>] [--k 5] [--json]",
    "",
    "Gold rows: {\"queryId\":\"q1\",\"category\":\"paraphrase\",\"relevantSourceIds\":[\"source-a\"]}",
    "Run rows:  {\"queryId\":\"q1\",\"retrievedSourceIds\":[\"source-b\",\"source-a\"]}",
    "Scored run rows: {\"queryId\":\"q1\",\"rankedResults\":[{\"sourceId\":\"source-a\",\"score\":0.82}]}",
    "Use an empty relevantSourceIds list for no-evidence queries and an explicit empty result list when no candidates were returned. Scores must be finite; larger scores mean stronger matches."
  ].join("\n");
}

function printHumanReport(report) {
  const { overall } = report.candidate ?? report;
  process.stdout.write(`Retrieval evaluation at k=${report.k}\n`);
  if (report.baseline) {
    for (const metric of ["precisionAtK", "recallAtK", "mrrAtK", "hitRateAtK", "noEvidenceFalseHitRate"]) {
      const before = report.baseline.overall[metric];
      const after = report.candidate.overall[metric];
      const delta = report.delta.overall[metric];
      const label = metric.replace(/([A-Z])/g, " $1").toLowerCase();
      process.stdout.write(`${label}: ${before ?? "n/a"} -> ${after ?? "n/a"} (${delta === undefined ? "n/a" : `${delta >= 0 ? "+" : ""}${delta.toFixed(3)}`})\n`);
    }
  } else {
    process.stdout.write(`queries: ${overall.queries}; answerable: ${overall.answerableQueries}; no-evidence: ${overall.noEvidenceQueries}\n`);
    process.stdout.write(`precision@k: ${overall.precisionAtK ?? "n/a"}; recall@k: ${overall.recallAtK ?? "n/a"}; MRR@k: ${overall.mrrAtK ?? "n/a"}; hit rate@k: ${overall.hitRateAtK ?? "n/a"}\n`);
    process.stdout.write(`no-evidence false hits: ${overall.noEvidenceFalseHits}/${overall.noEvidenceQueries} (${overall.noEvidenceFalseHitRate ?? "n/a"})\n`);
  }
  if (report.scoreThresholdSweep?.length) {
    process.stdout.write("score threshold sweep (selection guide, not calibrated confidence):\n");
    for (const result of report.scoreThresholdSweep) {
      process.stdout.write(`  ${result.abstainAll ? "abstain all" : `score >= ${result.minimumScore}`}: answerable hit rate ${result.answerableHitRate ?? "n/a"}; no-evidence false hits ${result.noEvidenceFalseHits}/${report.overall.noEvidenceQueries}\n`);
    }
  }
  for (const [category, summary] of Object.entries(report.candidate?.byCategory ?? report.byCategory)) {
    process.stdout.write(`${category}: ${summary.queries} queries, recall@k ${summary.recallAtK ?? "n/a"}, no-evidence false-hit rate ${summary.noEvidenceFalseHitRate ?? "n/a"}\n`);
  }
}

export async function main(argv = process.argv.slice(2)) {
  const { values, flags } = parseArgs(argv);
  if (flags.has("--help") || flags.has("-h")) {
    process.stdout.write(`${usage()}\n`);
    return 0;
  }
  const goldPath = values.get("--gold");
  const runPath = values.get("--run");
  if (!goldPath || !runPath) throw new Error("Both --gold and --run are required.");
  const kValue = values.get("--k") ?? "5";
  if (!/^\d+$/.test(kValue)) throw new Error("--k must be an integer from 1 through 100.");
  const k = Number(kValue);
  const goldRows = await readJsonlFile(goldPath, "gold");
  const runRows = await readJsonlFile(runPath, "run");
  const candidate = evaluateRetrievalRun(goldRows, runRows, k);
  let report = candidate;
  const baselinePath = values.get("--baseline");
  if (baselinePath) {
    const baselineRows = await readJsonlFile(baselinePath, "baseline");
    const baseline = evaluateRetrievalRun(goldRows, baselineRows, k);
    report = { k, baseline, candidate, delta: compareEvaluations(candidate, baseline) };
  }
  if (flags.has("--json")) process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  else printHumanReport(report);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((error) => {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 2;
  });
}
