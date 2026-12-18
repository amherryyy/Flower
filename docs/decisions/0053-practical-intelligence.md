# 0053: Practical intelligence and measurable engineering productivity

## Status

Accepted for M7 under the digest-bound authorization in GitHub issue #39.

## Context

M6 established source-grounded lexical retrieval, version-aware technical references, TypeScript navigation, and a held-out retrieval benchmark. The measured M6 result improved MRR but missed one answerable hit at k=5 and returned candidates for every unsupported query. Multi-language navigation was still detection-only outside TypeScript. Durable project memory remained editorial notes rather than searchable, source-linked records.

M7 needs practical search and code-navigation improvements without sending repository content to hosted services, inventing language intelligence, or claiming productivity gains that have not been measured.

## Decisions

1. Keep project memory source-linked and project-owned. Durable notes and decisions remain readable text. Optional machine-maintained records and indexes live only under `.flower/cache/**`, which is already local-owned and never committed. Search results retain their source path and line range. Indexing reuses the bounded, symlink-safe, secret-excluding M6 scanner and reports stale state rather than serving silently outdated results.
2. Evaluate semantic search only as a local, held-out experiment. Keep it out of the shipped CLI unless its measured answerable-query gains justify indexing time, query latency, dependency size, and license-policy impact. Preserve MiniSearch as the production retrieval path and retain cited-source verification.
3. Use the Microsoft `vscode-jsonrpc` implementation to speak the existing Language Server Protocol over stdio. Use TypeScript's project Language Service for TypeScript and discover installed Pyright, rust-analyzer, and Roslyn servers for Python, Rust, and C#. Do not silently install language servers. Each server is bounded by a timeout, shut down reliably, rooted in the selected project, and reported unavailable when not installed or not functional.
4. Make engineering automation execute only commands discovered from project package scripts or explicitly configured verification checks. Plans bind to the detected configuration, use argv rather than shell strings, run from the validated project root, apply per-step timeouts, and record exit status and duration without storing command output.
5. Teach skills and agents to make source-backed changes, use native Codex tools, run relevant verification, and report concrete evidence and measured limits. Skills must not claim a service is available merely because the language is supported in principle.
6. Evaluate retrieval and engineering workflows with fixed held-out fixtures. Report answerable task success, MRR, hit@k, unsupported-query false hits, indexing time, and query latency. Compare to a frozen non-Flower baseline. Do not turn retrieval metrics into a human-time saving claim; productivity improvements are claimed only for measured automated task outcomes and durations.

## Verification and privacy

Memory and retrieval tests use temporary project roots. The semantic experiment ran locally against an immutable public model revision and a held-out corpus; benchmark output contained aggregate counts and timings, not query text, excerpts, result paths, or project content. No model or index is required by the shipped CLI or CI.

## Consequences

The M7 semantic experiment reached hit@5 1/5 versus 0/5 for the frozen lexical run and reduced reciprocal rank only from 0 to 0.05. It still returned an unsupported result, required 141,704 ms to index the 364-file corpus, and took 756 ms p50 per query versus 14 ms for lexical search. That improvement did not justify its cost or transitive license findings, so the Transformers.js/LanceDB implementation and dependencies were removed from the shipped CLI without changing the protected license policy. The experiment's results are preserved in the M7 readiness audit. LSP coverage depends on each user's installed language servers and project configuration; unavailable or broken servers are reported truthfully.

## References

- [LanceDB JavaScript SDK](https://lancedb.github.io/lancedb/js/) documents embedded storage and vector, full-text, and hybrid search, with Windows, Linux, and macOS native packages.
- [Transformers.js environment options](https://huggingface.co/docs/transformers.js/en/api/env) support a local cache and disabling remote models.
- [Pinned embedding model](https://huggingface.co/onnx-community/all-MiniLM-L6-v2-ONNX/tree/aff7a1dc4e8a1ea593e6ea21e95c22ef0a25966) is an ONNX feature-extraction model marked Apache-2.0.
- [Microsoft vscode-jsonrpc](https://github.com/microsoft/vscode-languageserver-node) provides the JSON-RPC transport used by the Language Server Protocol.
