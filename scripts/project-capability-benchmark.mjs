import { readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { performance } from "node:perf_hooks";
import { createProjectKnowledgeSearchSession } from "../packages/cli/dist/knowledge.js";
import { evaluateRetrievalRun } from "../agentic/skills/evaluate-retrieval/scripts/evaluate-retrieval.mjs";

function parseJsonl(text, label) {
  return text.split(/\r?\n/).filter((line) => line.trim()).map((line, index) => {
    try { return JSON.parse(line); }
    catch (error) { throw new Error(`${label}:${index + 1} is invalid JSON: ${error.message}`); }
  });
}

async function readJsonl(filePath, label) {
  return parseJsonl(await readFile(path.resolve(filePath), "utf8"), label);
}

function validateQueries(queries) {
  if (!Array.isArray(queries) || queries.length === 0) throw new Error("Queries must contain at least one row.");
  const seen = new Set();
  for (const [index, row] of queries.entries()) {
    if (!row || typeof row.queryId !== "string" || !row.queryId.trim() || typeof row.query !== "string" || !row.query.trim()) {
      throw new Error(`Query row ${index + 1} requires non-empty queryId and query fields.`);
    }
    if (seen.has(row.queryId)) throw new Error(`Duplicate queryId '${row.queryId}'.`);
    seen.add(row.queryId);
  }
}

function summary(report) {
  return {
    queries: report.totalQueries,
    answerableQueries: report.overall.answerableQueries,
    unsupportedQueries: report.overall.noEvidenceQueries,
    hitRateAtK: report.overall.hitRateAtK,
    recallAtK: report.overall.recallAtK,
    mrrAtK: report.overall.mrrAtK,
    unsupportedFalseHitRate: report.overall.noEvidenceFalseHitRate,
    unsupportedFalseHits: report.overall.noEvidenceFalseHits,
    byCategory: report.byCategory,
    scoreThresholdSweepPoints: report.scoreThresholdSweep?.length ?? 0
  };
}

/**
 * Compare source-grounded Flower retrieval with a supplied no-Flower baseline.
 * Query and gold files stay local to the caller; the report deliberately omits
 * query text and project paths so private project facts are not copied out.
 */
export async function runProjectCapabilityBenchmark({
  projectRoot,
  queries,
  gold,
  baseline,
  includeUntrackedPaths = [],
  k = 5
}) {
  validateQueries(queries);
  if (!Number.isInteger(k) || k < 1 || k > 100) throw new Error("k must be an integer from 1 through 100.");
  const ids = queries.map(({ queryId }) => queryId);
  const goldIds = gold.map(({ queryId }) => queryId);
  if (ids.length !== goldIds.length || ids.some((id, index) => id !== goldIds[index])) {
    throw new Error("Queries and gold labels must contain the same query IDs in the same order.");
  }
  if (baseline) {
    const baselineIds = baseline.map(({ queryId }) => queryId);
    if (ids.length !== baselineIds.length || ids.some((id, index) => id !== baselineIds[index])) {
      throw new Error("Queries and baseline results must contain the same query IDs in the same order.");
    }
  }
  if (!Array.isArray(includeUntrackedPaths) || includeUntrackedPaths.some((item) => typeof item !== "string")) {
    throw new Error("includeUntrackedPaths must be an explicit list of relative file paths.");
  }

  const indexStartedAt = performance.now();
  const session = await createProjectKnowledgeSearchSession(projectRoot, { includeUntrackedPaths });
  const indexMs = performance.now() - indexStartedAt;
  const latencies = [];
  const run = queries.map(({ queryId, query }) => {
    const startedAt = performance.now();
    const hits = session.search(query, { limit: 50 }).hits;
    latencies.push(performance.now() - startedAt);
    return {
      queryId,
      rankedResults: hits.map(({ path: sourceId, score }) => ({ sourceId, score }))
    };
  });
  const candidate = evaluateRetrievalRun(gold, run, k);
  const previous = baseline ? evaluateRetrievalRun(gold, baseline, k) : undefined;
  return {
    corpus: {
      trackedAndExplicitFiles: session.files,
      chunks: session.chunks,
      skippedFiles: session.skippedFiles,
      indexedBytes: session.indexedBytes,
      explicitUntrackedPathCount: includeUntrackedPaths.length
    },
    snapshot: { branch: session.branch, commit: session.commit },
    k,
    indexingMs: Number(indexMs.toFixed(2)),
    queryLatencyMs: {
      median: Number([...latencies].sort((a, b) => a - b)[Math.floor(latencies.length / 2)].toFixed(2)),
      max: Number(Math.max(...latencies).toFixed(2))
    },
    candidate: summary(candidate),
    ...(previous ? { baseline: summary(previous) } : {}),
    queries: summarizeBenchmarkQueries(candidate.queries, latencies)
  };
}

/** Omit source IDs because repository-relative paths can disclose private project structure. */
export function summarizeBenchmarkQueries(results, latencies) {
  return results.map((result, index) => ({
    queryId: result.queryId,
    category: result.category,
    firstRelevantRank: result.firstRelevantRank ?? null,
    unsupportedFalseHit: result.noEvidenceFalseHit,
    latencyMs: Number(latencies[index].toFixed(2))
  }));
}

function parseArgs(argv) {
  const values = new Map();
  const paths = [];
  let json = false;
  let help = false;
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--json") { json = true; continue; }
    if (arg === "--help" || arg === "-h") { help = true; continue; }
    if (arg === "--include-untracked-path") {
      const value = argv[++index];
      if (!value || value.startsWith("--")) throw new Error("--include-untracked-path requires one relative file path.");
      paths.push(value);
      continue;
    }
    if (!["--project", "--queries", "--gold", "--baseline", "--k"].includes(arg)) throw new Error(`Unknown option '${arg}'.`);
    if (values.has(arg)) throw new Error(`Option '${arg}' may only be supplied once.`);
    const value = argv[++index];
    if (!value || value.startsWith("--")) throw new Error(`Option '${arg}' requires a value.`);
    values.set(arg, value);
  }
  return { values, paths, json, help };
}

function usage() {
  return [
    "Usage:",
    "  node scripts/project-capability-benchmark.mjs --project <root> --queries <queries.jsonl> --gold <gold.jsonl> [--baseline <run.jsonl>] [--include-untracked-path <relative-file>]... [--k 5] [--json]",
    "",
    "Query rows: {\"queryId\":\"q1\",\"query\":\"question text\"}",
    "Gold rows:  {\"queryId\":\"q1\",\"category\":\"paraphrase\",\"relevantSourceIds\":[\"path/to/source\"]}",
    "Baseline rows: {\"queryId\":\"q1\",\"retrievedSourceIds\":[\"path/to/source\"]}",
    "Use an empty relevantSourceIds array for unsupported questions. Explicit untracked paths are read in-memory and are never cached."
  ].join("\n");
}

export async function main(argv = process.argv.slice(2)) {
  const { values, paths, json, help } = parseArgs(argv);
  if (help) { process.stdout.write(`${usage()}\n`); return 0; }
  for (const key of ["--project", "--queries", "--gold"]) if (!values.has(key)) throw new Error(`Missing required option '${key}'.`);
  const queries = await readJsonl(values.get("--queries"), "queries");
  const gold = await readJsonl(values.get("--gold"), "gold");
  const baseline = values.has("--baseline") ? await readJsonl(values.get("--baseline"), "baseline") : undefined;
  const kValue = values.get("--k") ?? "5";
  if (!/^\d+$/.test(kValue)) throw new Error("--k must be an integer from 1 through 100.");
  const report = await runProjectCapabilityBenchmark({
    projectRoot: path.resolve(values.get("--project")),
    queries,
    gold,
    baseline,
    includeUntrackedPaths: paths,
    k: Number(kValue)
  });
  if (json) process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  else {
    process.stdout.write(`Project retrieval benchmark: ${queries.length} queries; ${report.corpus.trackedAndExplicitFiles} files, ${report.corpus.chunks} chunks; index ${report.indexingMs} ms; median search ${report.queryLatencyMs.median} ms.\n`);
    if (report.baseline) process.stdout.write(`hit@${report.k} ${report.baseline.hitRateAtK} -> ${report.candidate.hitRateAtK}; MRR ${report.baseline.mrrAtK} -> ${report.candidate.mrrAtK}; unsupported false hits ${report.baseline.unsupportedFalseHits} -> ${report.candidate.unsupportedFalseHits}.\n`);
    else process.stdout.write(`hit@${report.k}: ${report.candidate.hitRateAtK}; MRR: ${report.candidate.mrrAtK}; unsupported false hits: ${report.candidate.unsupportedFalseHits}/${report.candidate.unsupportedQueries}.\n`);
  }
  return report;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((error) => {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  });
}
