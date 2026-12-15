---
name: evaluate-retrieval
description: Benchmark an existing search or RAG pipeline against source-grounded questions, paraphrases, authority conflicts, and unsupported queries.
version: 0.2
---

# Evaluate Retrieval Quality

## Purpose

Measure whether a retrieval pipeline returns current, authoritative evidence for real engineering questions and abstains when the repository does not support an answer.

## When to Use

- Search or RAG misses paraphrases, stale sources, or relevant files.
- A retrieval or ranking change needs an objective comparison.
- The team needs evidence that a search tool improves repository investigation.

Use `project-knowledge` to answer a repository question; use this skill to evaluate the retrieval path itself.

## Required Context

- The real retrieval command/API, index settings, source IDs, and current benchmark.
- A query set with expected evidence labels defined before examining candidate rankings.
- The corpus revision, worktree state, and permitted data boundary.

## Procedure

1. Inspect the production retrieval path, corpus filters, source metadata, ranking, freshness checks, and existing tests. Reuse that path; do not substitute mocked results.
2. Build a held-out query set from real engineering needs. Include exact terms, paraphrases, multi-part questions, authority or freshness conflicts, and negative questions expected to have no supporting evidence. Keep gold labels separate from output and identify every expected source before running retrieval.
3. Compare against a simple baseline such as `rg` or `git grep` on the same permitted corpus. Record the corpus revision, tracked/untracked policy, query text, ranked source IDs, scores where available, and elapsed retrieval/indexing time.
4. When helpful, save safe query/gold/run data as JSONL and use `scripts/evaluate-retrieval.mjs`. Rows use `queryId`, `category`, and `relevantSourceIds`; run rows use `retrievedSourceIds` or ranked `{sourceId, score}` records. Empty relevance lists mean unsupported; every query needs a run row.
5. Report recall@k and reciprocal rank when labels name one or more target sources. Use precision@k only when labels are exhaustive. Separately count unsupported-query false hits, stale-source choices, and citation mismatches. The evaluator's score-threshold sweep is diagnostic, not confidence calibration.
6. Classify misses as vocabulary, chunking, metadata/filtering, source freshness, ranking, absent corpus evidence, or unsupported-answer failure. Distinguish retrieval errors from answer-generation errors.
7. Keep tuning queries separate from a held-out set. Do not tune thresholds against the same small sample used to claim a gain. For a material change, broaden domains and repositories, then rerun both systems on the same labels.
8. Recommend the smallest change supported by the failures, then rerun the fixed evaluation. Preserve the initial baseline and any failed examples in the existing benchmark area.

## Guardrails

- Preserve the existing stack unless repeated, measured evidence justifies a change.
- Do not add embeddings, vector storage, hosted search, a new dependency, or a synonym layer solely to improve one benchmark.
- Never include private project content, secrets, personal data, prompts, or copied external documentation in committed fixtures.
- Do not treat a ranking as proof or imply statistical certainty from a small query set.
- Do not call precision meaningful when relevance labels are incomplete.

## Verification

- Confirm every run row corresponds to the real production retrieval output.
- Use identical gold labels and k values for baseline/candidate comparisons.
- Report benchmark size, categories, corpus state, exact command, results, representative misses, and limitations.

## Expected Output

Give the command/environment, corpus and query-set size, baseline/candidate metrics, unsupported false-hit rate, representative expected-versus-returned evidence, likely causes, and the smallest justified next change.
