---
name: evaluate-retrieval
description: Measure source-grounded retrieval quality, productivity, and unsupported-result behavior against a baseline.
version: 1.0
---

# Evaluate Engineering Retrieval

## Purpose

Measure whether repository retrieval returns current, authoritative evidence for engineering work and whether it rejects unsupported questions.

## Procedure

1. Inspect the actual Flower indexing and search path, source filters, version metadata, freshness handling, and existing held-out benchmark.
2. Define answerable and unsupported questions and their source labels before running the candidate system. Keep tuning queries separate from held-out queries.
3. Compare the production lexical retrieval path with the plain repository-search baseline on the same corpus and labels. Record any rejected semantic experiment with its measured quality, indexing cost, query latency, and reason for retention or removal.
4. For real engineering tasks, record task completion, elapsed time, command/check evidence, retrieval quality, citation correctness, and unsupported-result behavior. Do not infer productivity gains from retrieval metrics alone.
5. Report hit@k or recall@k, reciprocal rank, answerable-query coverage, unsupported false hits, stale-source choices, indexing time, query latency, and task outcomes. Use precision@k only when labels are exhaustive.
6. Inspect representative misses and classify them as vocabulary, chunking, metadata/filtering, source freshness, ranking, absent evidence, or unsupported-answer failure.
7. Change only what repeated, held-out evidence supports, then rerun the same candidate and baseline. Report mixed or negative results plainly.

## Guardrails

- Use mature retrieval components only when held-out measurements justify their computational and dependency costs.
- Never upload repository text, prompts, queries, or private task output to hosted search or embedding services.
- Do not commit private project data, secrets, personal data, or copied external documentation in fixtures.
- Do not treat a small benchmark as statistically conclusive or a score threshold as calibrated confidence.
- Do not use retrieval rankings as proof or conflate retrieval errors with answer-generation errors.

## Verification

Reproduce the run from the exact corpus revision, held-out labels, and baseline. Confirm every result row came from the real production retrieval path.
