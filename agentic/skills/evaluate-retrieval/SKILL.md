---
name: evaluate-retrieval
description: Measure an existing search or RAG pipeline against source-grounded queries and diagnose retrieval failures without replacing the project's stack.
---

# Evaluate Retrieval Quality

## Purpose

Find out whether a project's retrieval system returns the right evidence for real user questions, including paraphrases and questions that have no supported answer.

## When to Use

- A project uses search, RAG, reranking, or document retrieval and needs a quality check.
- Users report missed evidence, weak ranking, stale sources, or unsupported answers.
- A retrieval change needs a small, reproducible benchmark.

Use `project-knowledge` to answer a repository question. Use this skill to evaluate the repository's retrieval pipeline itself.

## Procedure

1. Inspect the existing query path, corpus/source IDs, ranking and filtering, model/version configuration, and the project's current evaluation command. Reuse the real pipeline and test fixtures.
2. Build a small query set from actual product needs. Include exact terminology, paraphrases or synonyms, multi-part questions, authoritative-versus-stale evidence, and negative questions whose answer is absent. Define expected source or passage IDs before running it.
3. Run the current pipeline with its real configuration. Capture the query IDs, ranked source IDs, scores when available, and corpus/index version. Do not substitute mocked search results for pipeline evidence.
4. When convenient, save the gold labels and run output as JSONL and use the bundled `scripts/evaluate-retrieval.mjs` tool. Gold rows use `queryId`, `category`, and `relevantSourceIds`; run rows use either ranked `retrievedSourceIds` or score-bearing `rankedResults` entries with `sourceId` and a finite `score`. Larger scores must mean stronger matches. Empty relevance lists mark no-evidence queries, and every query must have a run row (use an empty list when the system returned no candidates). Example:

   ```text
   node .agents/skills/flower-evaluate-retrieval/scripts/evaluate-retrieval.mjs --gold gold.jsonl --run current.jsonl --baseline previous.jsonl --k 5 --json
   ```

   The tool compares the candidate and baseline on the same labels. It scores IDs only; it does not run or mock the project's retrieval pipeline. When scores are provided, it also sweeps observed thresholds and reports answerable-query coverage against no-evidence false hits. This is a diagnostic curve, not calibrated confidence or a production threshold recommendation. Use the same `--gold` labels and `--k` for each comparison, and keep the query text and source labels in the project's existing benchmark location.
5. Compare results to expected evidence. Report recall@k and reciprocal rank when expected sources are known; use precision@k only when relevance labels are complete. Separately count no-evidence false hits, stale-source selections, and citation/source-ID mismatches. Do not imply statistical certainty from a small sample.
6. Classify each miss: vocabulary mismatch, chunk boundaries, metadata/filtering, source freshness, ranking, or missing corpus evidence. Separate retrieval errors from answer-generation errors.
7. Recommend the smallest change supported by misses, then rerun the same query set. Keep baseline outputs and failed examples in the project's existing test or benchmark location.

## Guardrails

- Preserve the project's current retrieval stack and public interfaces unless the evidence shows a repeated, material limitation.
- Do not add a vector database, embedding model, hosted service, or second knowledge store just to improve a benchmark score.
- Prefer authoritative, version-matched source documents. Label generated, historical, and project-authored sources so ranking can reflect their authority.
- Keep benchmark queries and evidence free of secrets and personal data. Do not copy restricted source documents into fixtures.
- Do not claim a retrieval improvement from answer fluency alone; verify the retrieved evidence and citations.

## Expected Output

Give the command and environment used, query-set size and categories, measured results, representative misses with expected and returned sources, likely causes, and the next minimal correction. When scores exist, show the threshold/coverage trade-off and state that the sweep is not confidence calibration. Link to existing benchmark or test files and state limits of the sample.
