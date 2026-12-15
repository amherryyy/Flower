import { readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createProjectKnowledgeSearchSession } from "../packages/cli/dist/knowledge.js";
import { evaluateRetrievalRun } from "../agentic/skills/evaluate-retrieval/scripts/evaluate-retrieval.mjs";

const fixtureRoot = path.resolve("tests/fixtures/retrieval");

function reportableMetrics(summary) {
  return {
    queries: summary.queries,
    answerableQueries: summary.answerableQueries,
    noEvidenceQueries: summary.noEvidenceQueries,
    targetHitRateAtK: summary.hitRateAtK,
    mrrAtK: summary.mrrAtK,
    unsupportedCandidateRate: summary.noEvidenceFalseHitRate,
    unsupportedCandidateCount: summary.noEvidenceFalseHits
  };
}

async function readJsonl(filePath) {
  const text = await readFile(filePath, "utf8");
  return text.split(/\r?\n/).filter((line) => line.trim()).map((line, index) => {
    try { return JSON.parse(line); }
    catch (error) { throw new Error(`${filePath}:${index + 1} is invalid JSON: ${error.message}`); }
  });
}

export async function runKnowledgeRetrievalBenchmark(projectRoot = process.cwd(), k = 5, dataset = "heldout") {
  if (!["heldout", "m6"].includes(dataset)) throw new Error("dataset must be 'heldout' or 'm6'.");
  const suffix = dataset === "m6" ? "m6-heldout" : "heldout";
  const [queries, gold, baseline] = await Promise.all([
    readJsonl(path.join(fixtureRoot, `${suffix}-queries.jsonl`)),
    readJsonl(path.join(fixtureRoot, `${suffix}-gold.jsonl`)),
    readJsonl(path.join(fixtureRoot, `${suffix}-baseline.jsonl`))
  ]);
  if (queries.length !== gold.length || gold.length !== baseline.length) {
    throw new Error("Held-out queries, labels, and baseline rows must have matching lengths.");
  }

  const session = await createProjectKnowledgeSearchSession(projectRoot);
  const current = queries.map(({ queryId, query }) => {
    const result = session.search(query, { limit: 50 });
    return { queryId, retrievedSourceIds: [...new Set(result.hits.map(({ path: sourceId }) => sourceId))] };
  });
  const candidateReport = evaluateRetrievalRun(gold, current, k);
  const baselineReport = evaluateRetrievalRun(gold, baseline, k);
  const categories = Object.fromEntries(Object.entries(candidateReport.byCategory)
    .map(([category, summary]) => [category, reportableMetrics(summary)]));
  return {
    corpus: { files: session.files, chunks: session.chunks, skippedFiles: session.skippedFiles, indexedBytes: session.indexedBytes },
    k,
    totalQueries: queries.length,
    baseline: reportableMetrics(baselineReport.overall),
    candidate: reportableMetrics(candidateReport.overall),
    noEvidenceCandidateRate: candidateReport.overall.noEvidenceFalseHitRate,
    byCategory: categories
  };
}

export async function main(argv = process.argv.slice(2)) {
  const projectIndex = argv.indexOf("--project");
  const kIndex = argv.indexOf("--k");
  const json = argv.includes("--json");
  const datasetIndex = argv.indexOf("--dataset");
  const dataset = datasetIndex >= 0 ? argv[datasetIndex + 1] : "heldout";
  const projectRoot = projectIndex >= 0 ? path.resolve(argv[projectIndex + 1] ?? "") : process.cwd();
  const kValue = kIndex >= 0 ? argv[kIndex + 1] : "5";
  if (argv.some((value, index) => value === "--project" && (!argv[index + 1] || argv[index + 1].startsWith("--"))) ||
      argv.some((value, index) => value === "--dataset" && (!argv[index + 1] || argv[index + 1].startsWith("--"))) ||
      !/^\d+$/.test(kValue) || Number(kValue) < 1 || Number(kValue) > 100 ||
      argv.some((value) => !["--project", "--k", "--dataset", "--json"].includes(value) && value.startsWith("--"))) {
    throw new Error("Usage: node scripts/knowledge-retrieval-benchmark.mjs [--project <path>] [--dataset heldout|m6] [--k <1-100>] [--json]");
  }
  const report = await runKnowledgeRetrievalBenchmark(projectRoot, Number(kValue), dataset);
  if (json) process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  else {
    const { baseline, candidate } = report;
    process.stdout.write(`Knowledge retrieval benchmark: ${report.totalQueries} queries over ${report.corpus.files} files / ${report.corpus.chunks} chunks at k=${report.k}\n`);
    process.stdout.write(`target hit@k ${baseline.targetHitRateAtK} -> ${candidate.targetHitRateAtK}; MRR@k ${baseline.mrrAtK} -> ${candidate.mrrAtK}; unsupported candidate rate ${baseline.unsupportedCandidateRate} -> ${candidate.unsupportedCandidateRate}\n`);
  }
  return report;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((error) => {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  });
}
