# Flower CLI

The Flower CLI creates, inspects, validates, and updates Flower-managed software projects.

This package includes the versioned schemas, templates, module catalog, and workflow definitions required by the CLI at runtime.

## Source-grounded project search

In a Flower-managed Git project, build a local index and search for repository evidence:

```powershell
flower knowledge index --project .
flower knowledge search --project . --query "where is the health endpoint tested?"
```

Search returns ranked passages with path/line citations, an authority label, and a stale-index indicator. The default index covers tracked source and documentation files; `--include-untracked` opts into work in progress. Flower keeps the integrity-checked index under `.flower/cache/`, which project ownership and template Git ignores classify as local data. Search is lexical with prefix matching; `--fuzzy` tolerates small spelling errors, not conceptual paraphrases. Open and verify cited sources before relying on a result.

`@amher/cli` is a private workspace package for Flower development. Use it through this repository's npm workspace; public registry publication is not part of the current project goal.
