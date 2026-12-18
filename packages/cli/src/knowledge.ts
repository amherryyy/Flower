import { createHash, randomUUID } from "node:crypto";
import { lstat, mkdir, readFile, realpath, rename, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";
import MiniSearch, { type SearchResult } from "minisearch";
import { classifyPath, type OwnershipManifest } from "@amher/kernel";

const INDEX_SCHEMA_VERSION = 2;
const MAX_FILES = 2_000;
const MAX_FILE_BYTES = 512 * 1024;
const MAX_TOTAL_BYTES = 80 * 1024 * 1024;
const CHUNK_LINES = 48;
const CHUNK_OVERLAP = 8;
const ALLOWED_EXTENSIONS = new Set([
  ".c", ".cc", ".cpp", ".cs", ".css", ".go", ".gd", ".h", ".hpp", ".html", ".java", ".js", ".jsx", ".json", ".md", ".mjs", ".mts", ".php", ".py", ".rb", ".rs", ".sql", ".toml", ".ts", ".tsx", ".vue", ".xml", ".yaml", ".yml"
]);
const EXCLUDED_PATH = /(?:^|\/)(?:\.git|node_modules|dist|target|build|coverage|\.next|\.turbo|\.godot|vendor|\.flower\/(?:cache|journal))(?:\/|$)|(?:^|\/)(?:\.env(?:\.|$)|[^/]*(?:secret|credential|private-key)[^/]*$)/i;
const INDEX_FILE = ".flower/cache/knowledge-index.json";

interface KnowledgeDocument {
  id: string;
  path: string;
  title: string;
  section: string;
  content: string;
  startLine: number;
  endLine: number;
  authority: string;
}

interface StoredKnowledgeIndex {
  schemaVersion: 1;
  builderVersion: 2;
  indexedAt: string;
  branch: string;
  commit: string;
  trackedFilesOnly: boolean;
  fileCount: number;
  chunkCount: number;
  skippedFiles: number;
  sourceStateDigest: string;
  fileDigests: Record<string, string>;
  serializedIndex: string;
}

interface KnowledgeIndexEnvelope {
  schemaVersion: 1;
  digest: string;
  index: StoredKnowledgeIndex;
}

interface KnowledgeSearchOptions {
  limit?: number;
  fuzzy?: boolean;
}

interface BuiltKnowledgeIndex {
  searchIndex: MiniSearch<KnowledgeDocument>;
  documents: KnowledgeDocument[];
  fileDigests: Record<string, string>;
  fileCount: number;
  skippedFiles: number;
  indexedBytes: number;
}

function sha256(value: string | Uint8Array): string {
  return `sha256:${createHash("sha256").update(value).digest("hex")}`;
}

function git(root: string, args: string[]): string {
  const result = spawnSync("git", ["-C", root, ...args], { encoding: "utf8", windowsHide: true });
  if (result.error || result.status !== 0) {
    const detail = result.stderr?.trim() || result.error?.message || `exit ${result.status}`;
    throw new Error(`Could not read the local Git worktree (${detail}).`);
  }
  return result.stdout;
}

function miniSearch(): MiniSearch<KnowledgeDocument> {
  return new MiniSearch<KnowledgeDocument>({
    fields: ["title", "path", "section", "content"],
    storeFields: ["path", "title", "section", "content", "startLine", "endLine", "authority"],
    tokenize: codeAwareTokenize,
    searchOptions: {
      boost: { title: 3, path: 2, section: 1.5 },
      combineWith: "OR",
      prefix: true
    }
  });
}

function codeAwareTokenize(value: string): string[] {
  return value
    .replace(/([\p{Ll}\d])([\p{Lu}])/gu, "$1 $2")
    .replace(/([\p{Lu}])([\p{Lu}][\p{Ll}])/gu, "$1 $2")
    .split(/[\n\r\p{Z}\p{P}]+/u)
    .filter(Boolean);
}

function authorityFor(relativePath: string): string {
  const normalized = relativePath.toLowerCase();
  if (normalized === "docs/agent-notes.md" || normalized.includes("/memory/")) return "project memory";
  if (normalized.startsWith("docs/decisions/") || normalized.includes("/adr/")) return "decision record";
  if (normalized.startsWith("tests/") || normalized.includes("/tests/") || /(?:^|\/)[^/]*(?:_test|\.test)\.[^/.]+$/.test(normalized)) return "behavior evidence";
  if (normalized.startsWith("docs/audits/") || /(?:^|\/)[^/]*audit[^/]*$/.test(normalized)) return "verification record";
  if (normalized.endsWith("package.json") || normalized.endsWith("project.json") || normalized.endsWith(".csproj")) return "configuration";
  if (normalized.startsWith("docs/") || normalized.startsWith("design/") || normalized === "agents.md" || normalized.endsWith("readme.md")) return "project documentation";
  return "implementation source";
}

function sectionFor(lines: string[], end: number): string {
  for (let index = Math.min(end, lines.length - 1); index >= 0; index -= 1) {
    const heading = lines[index]?.match(/^\s{0,3}#{1,6}\s+(.+?)\s*#*\s*$/);
    if (heading) return heading[1]!.trim();
  }
  return "";
}

function createDocuments(relativePath: string, text: string): KnowledgeDocument[] {
  const lines = text.replaceAll("\r\n", "\n").replaceAll("\r", "\n").split("\n");
  const documents: KnowledgeDocument[] = [];
  const title = path.posix.basename(relativePath);
  for (let start = 0; start < lines.length; start += CHUNK_LINES - CHUNK_OVERLAP) {
    const end = Math.min(lines.length, start + CHUNK_LINES);
    const content = lines.slice(start, end).join("\n").trim();
    if (content.length < 20) continue;
    const section = sectionFor(lines, start);
    const id = `${relativePath}:${start + 1}-${end}`;
    documents.push({
      id,
      path: relativePath,
      title,
      section,
      content: section ? `${section}\n${content}` : content,
      startLine: start + 1,
      endLine: end,
      authority: authorityFor(relativePath)
    });
    if (end === lines.length) break;
  }
  return documents;
}

async function assertKnowledgeCacheAllowed(projectRoot: string): Promise<string> {
  const projectStat = await lstat(projectRoot);
  if (!projectStat.isDirectory() || projectStat.isSymbolicLink()) throw new Error("The project root must be a regular directory.");
  const flowerRoot = path.join(projectRoot, ".flower");
  const flowerStat = await lstat(flowerRoot);
  if (!flowerStat.isDirectory() || flowerStat.isSymbolicLink()) throw new Error(".flower must be a regular directory.");
  const projectManifest = path.join(flowerRoot, "project.json");
  const ownershipPath = path.join(flowerRoot, "ownership.json");
  const ownership = JSON.parse(await readFile(ownershipPath, "utf8")) as OwnershipManifest;
  await readFile(projectManifest, "utf8");
  const classification = classifyPath(ownership, INDEX_FILE);
  if (classification.conflict || classification.rule?.owner !== "local" || classification.rule.policy !== "never-commit") {
    throw new Error(`${INDEX_FILE} must be classified as local, never-commit storage before indexing.`);
  }
  const ignored = spawnSync("git", ["-C", projectRoot, "check-ignore", "-q", INDEX_FILE], { windowsHide: true });
  if (ignored.error || ignored.status !== 0) {
    throw new Error(`Git must ignore ${INDEX_FILE} before the local knowledge index can be written.`);
  }
  const cacheRoot = path.join(flowerRoot, "cache");
  try {
    const cacheStat = await lstat(cacheRoot);
    if (!cacheStat.isDirectory() || cacheStat.isSymbolicLink()) throw new Error(".flower/cache must be a regular directory.");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    await mkdir(cacheRoot, { recursive: false });
  }
  return path.join(projectRoot, INDEX_FILE);
}

function eligible(relativePath: string): boolean {
  const normalized = relativePath.replaceAll("\\", "/");
  return !EXCLUDED_PATH.test(normalized) && ALLOWED_EXTENSIONS.has(path.posix.extname(normalized).toLowerCase());
}

async function regularWorktreeFile(projectRoot: string, relativePath: string) {
  const realProjectRoot = await realpath(projectRoot);
  const parts = relativePath.replaceAll("\\", "/").split("/");
  let current = projectRoot;
  for (const [index, part] of parts.entries()) {
    current = path.join(current, part);
    const details = await lstat(current);
    if (details.isSymbolicLink()) return undefined;
    if (index < parts.length - 1 && !details.isDirectory()) return undefined;
    if (index === parts.length - 1) {
      if (!details.isFile()) return undefined;
      const realFilePath = await realpath(current);
      const relativeRealPath = path.relative(realProjectRoot, realFilePath);
      if (!relativeRealPath || relativeRealPath === ".." || relativeRealPath.startsWith(`..${path.sep}`) || path.isAbsolute(relativeRealPath)) return undefined;
      return details;
    }
  }
  return undefined;
}

async function sourceStateDigest(
  projectRoot: string,
  fileDigests: Record<string, string>,
  useStoredDigests = false
): Promise<string> {
  const listing: string[] = [];
  let totalBytes = 0;
  for (const file of Object.keys(fileDigests).sort()) {
    try {
      const absolutePath = path.resolve(projectRoot, file);
      if (!absolutePath.startsWith(`${projectRoot}${path.sep}`)) {
        listing.push(`${file}:unsafe-path`);
        continue;
      }
      const details = await regularWorktreeFile(projectRoot, file);
      if (!details) {
        listing.push(`${file}:missing-or-unsafe`);
        continue;
      }
      if (details.size > MAX_FILE_BYTES || totalBytes + details.size > MAX_TOTAL_BYTES) {
        listing.push(`${file}:size-limit`);
        continue;
      }
      totalBytes += details.size;
      const contentDigest = useStoredDigests
        ? fileDigests[file]
        : sha256(await readFile(absolutePath));
      listing.push(`${file}:${contentDigest ?? "missing-digest"}`);
    } catch {
      listing.push(`${file}:missing`);
    }
  }
  // Bind freshness to the actual indexed snapshot. Unrelated untracked or
  // modified files outside this index do not change any returned evidence.
  return sha256(`${git(projectRoot, ["rev-parse", "HEAD"]).trim()}\n${listing.join("\n")}`);
}

function explicitRelativePaths(paths: readonly string[], allowIneligible = false): string[] {
  return [...new Set(paths.map((input) => {
    if (typeof input !== "string") throw new Error("Explicit knowledge paths must be relative file paths.");
    const normalized = input.replaceAll("\\", "/");
    const parts = normalized.split("/");
    if (!normalized || normalized !== normalized.trim() || normalized.startsWith("/") || /^[a-z]:/i.test(normalized) || /[*?]/.test(normalized) || normalized.includes("\0") ||
        parts.some((part) => !part || part === "." || part === "..") || (!allowIneligible && !eligible(normalized))) {
      throw new Error(`Explicit knowledge path is not an eligible relative source file: ${input}`);
    }
    return normalized;
  }))].sort();
}

async function buildKnowledgeIndex(
  projectRoot: string,
  includeUntracked: boolean,
  explicitPaths: readonly string[] = [],
  excludePaths: readonly string[] = []
): Promise<BuiltKnowledgeIndex> {
  const explicit = new Set(explicitRelativePaths(explicitPaths));
  const excluded = new Set(explicitRelativePaths(excludePaths, true));
  const tracked = git(projectRoot, ["ls-files", "-z"]).split("\0").filter(Boolean);
  const untracked = includeUntracked
    ? git(projectRoot, ["ls-files", "--others", "--exclude-standard", "-z"]).split("\0").filter(Boolean)
    : [];
  const sourceFiles = [...new Set([...tracked, ...untracked, ...explicit])]
    .filter((relativePath) => eligible(relativePath) && !excluded.has(relativePath.replaceAll("\\", "/")))
    .sort();
  const searchIndex = miniSearch();
  const indexedDocuments: KnowledgeDocument[] = [];
  const fileDigests: Record<string, string> = {};
  let totalBytes = 0;
  let skippedFiles = 0;
  let fileCount = 0;
  for (const relativePath of sourceFiles) {
    if (fileCount >= MAX_FILES) { skippedFiles += sourceFiles.length - fileCount; break; }
    const absolutePath = path.resolve(projectRoot, relativePath);
    const relativeAbsolutePath = path.relative(projectRoot, absolutePath);
    if (!relativeAbsolutePath || relativeAbsolutePath === ".." || relativeAbsolutePath.startsWith(`..${path.sep}`) || path.isAbsolute(relativeAbsolutePath)) {
      if (explicit.has(relativePath)) throw new Error(`Explicit knowledge path resolves outside the project root: ${relativePath}`);
      skippedFiles += 1;
      continue;
    }
    try {
      const details = await regularWorktreeFile(projectRoot, relativePath);
      if (!details) {
        if (explicit.has(relativePath)) throw new Error(`Explicit knowledge path must resolve under the project root to a regular non-symlink file: ${relativePath}`);
        skippedFiles += 1;
        continue;
      }
      if (details.size > MAX_FILE_BYTES || totalBytes + details.size > MAX_TOTAL_BYTES) {
        if (explicit.has(relativePath)) throw new Error(`Explicit knowledge path exceeds indexing size limits: ${relativePath}`);
        skippedFiles += 1;
        continue;
      }
      const bytes = await readFile(absolutePath);
      const text = bytes.toString("utf8");
      if (text.includes("\u0000")) {
        if (explicit.has(relativePath)) throw new Error(`Explicit knowledge path is not a regular text source: ${relativePath}`);
        skippedFiles += 1;
        continue;
      }
      const documents = createDocuments(relativePath.replaceAll("\\", "/"), text);
      if (documents.length === 0) {
        if (explicit.has(relativePath)) throw new Error(`Explicit knowledge path contains no indexable text: ${relativePath}`);
        skippedFiles += 1;
        continue;
      }
      searchIndex.addAll(documents);
      indexedDocuments.push(...documents);
      fileDigests[relativePath.replaceAll("\\", "/")] = sha256(bytes);
      totalBytes += details.size;
      fileCount += 1;
    } catch (error) {
      if (explicit.has(relativePath)) throw error;
      skippedFiles += 1;
    }
  }
  if (fileCount === 0) throw new Error("No eligible tracked source or documentation files were available to index.");
  return { searchIndex, documents: indexedDocuments, fileDigests, fileCount, skippedFiles, indexedBytes: totalBytes };
}

function uniqueSourceResults<T extends { path: string }>(results: T[], limit: number): T[] {
  const unique: T[] = [];
  const seenPaths = new Set<string>();
  for (const result of results) {
    if (seenPaths.has(result.path)) continue;
    seenPaths.add(result.path);
    unique.push(result);
    if (unique.length >= limit) break;
  }
  return unique;
}

function rankedKnowledgeResults(
  searchIndex: MiniSearch<KnowledgeDocument>,
  query: string,
  options: KnowledgeSearchOptions
): Array<SearchResult & KnowledgeDocument & { id: string; score: number }> {
  return searchIndex.search(query, {
    combineWith: "OR",
    prefix: true,
    ...(options.fuzzy ? { fuzzy: 0.2 } : {})
  }) as Array<SearchResult & KnowledgeDocument & { id: string; score: number }>;
}

function assertValidKnowledgeQuery(query: string, options: KnowledgeSearchOptions): number {
  if (!query.trim()) throw new Error("A non-empty knowledge search query is required.");
  const limit = options.limit ?? 8;
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) throw new Error("Knowledge search limit must be an integer from 1 to 50.");
  return limit;
}

function toKnowledgeHits(results: ReturnType<typeof rankedKnowledgeResults>, limit: number) {
  return uniqueSourceResults(results, limit).map((result) => ({
    id: result.id,
    path: result.path,
    startLine: result.startLine,
    endLine: result.endLine,
    citation: `${result.path}:${result.startLine}-${result.endLine}`,
    title: result.title,
    section: result.section,
    authority: result.authority,
    score: result.score,
    excerpt: result.content
  }));
}

export async function indexProjectKnowledge(projectRootInput: string, options: { includeUntracked?: boolean } = {}) {
  const projectRoot = path.resolve(projectRootInput);
  const indexPath = await assertKnowledgeCacheAllowed(projectRoot);
  const built = await buildKnowledgeIndex(projectRoot, Boolean(options.includeUntracked));
  const serialized = built.searchIndex.toJSON();
  const index: StoredKnowledgeIndex = {
    schemaVersion: 1,
    builderVersion: INDEX_SCHEMA_VERSION,
    indexedAt: new Date().toISOString(),
    branch: git(projectRoot, ["branch", "--show-current"]).trim() || "detached",
    commit: git(projectRoot, ["rev-parse", "HEAD"]).trim(),
    trackedFilesOnly: !options.includeUntracked,
    fileCount: built.fileCount,
    chunkCount: built.searchIndex.documentCount,
    skippedFiles: built.skippedFiles,
    sourceStateDigest: await sourceStateDigest(projectRoot, built.fileDigests, true),
    fileDigests: built.fileDigests,
    serializedIndex: JSON.stringify(serialized)
  };
  const payload = JSON.stringify(index);
  const envelope: KnowledgeIndexEnvelope = { schemaVersion: 1, digest: sha256(payload), index };
  const temporaryPath = `${indexPath}.${randomUUID()}.tmp`;
  await writeFile(temporaryPath, `${JSON.stringify(envelope)}\n`, { flag: "wx" });
  await rename(temporaryPath, indexPath);
  return {
    state: "indexed" as const,
    indexPath: INDEX_FILE,
    branch: index.branch,
    commit: index.commit,
    trackedFilesOnly: index.trackedFilesOnly,
    files: index.fileCount,
    chunks: index.chunkCount,
    skippedFiles: index.skippedFiles,
    indexedBytes: built.indexedBytes
  };
}

/** Build a bounded, read-only knowledge search session without creating the persistent `.flower/cache` index. */
export async function createProjectKnowledgeSearchSession(
  projectRootInput: string,
  options: { includeUntrackedPaths?: readonly string[]; excludePaths?: readonly string[] } = {}
) {
  const projectRoot = path.resolve(projectRootInput);
  const rootStat = await lstat(projectRoot);
  if (!rootStat.isDirectory() || rootStat.isSymbolicLink()) throw new Error("The project root must be a regular directory.");
  const flowerRoot = path.join(projectRoot, ".flower");
  const flowerStat = await lstat(flowerRoot);
  if (!flowerStat.isDirectory() || flowerStat.isSymbolicLink()) throw new Error(".flower must be a regular directory.");
  await readFile(path.join(flowerRoot, "project.json"), "utf8");
  await readFile(path.join(flowerRoot, "ownership.json"), "utf8");
  const explicitPaths = explicitRelativePaths(options.includeUntrackedPaths ?? []);
  const built = await buildKnowledgeIndex(projectRoot, false, explicitPaths, options.excludePaths ?? []);
  const branch = git(projectRoot, ["branch", "--show-current"]).trim() || "detached";
  const commit = git(projectRoot, ["rev-parse", "HEAD"]).trim();
  const indexedStateDigest = await sourceStateDigest(projectRoot, built.fileDigests, true);
  return {
    branch,
    commit,
    files: built.fileCount,
    chunks: built.searchIndex.documentCount,
    skippedFiles: built.skippedFiles,
    indexedBytes: built.indexedBytes,
    documents() {
      return built.documents.map((document) => ({ ...document }));
    },
    sourceStateDigest() {
      return sourceStateDigest(projectRoot, built.fileDigests);
    },
    indexedStateDigest,
    search(query: string, options: KnowledgeSearchOptions = {}) {
      const limit = assertValidKnowledgeQuery(query, options);
      return { query, hits: toKnowledgeHits(rankedKnowledgeResults(built.searchIndex, query, options), limit) };
    }
  };
}

async function loadStoredIndex(projectRoot: string): Promise<StoredKnowledgeIndex> {
  const indexPath = await assertKnowledgeCacheAllowed(projectRoot);
  const envelope = JSON.parse(await readFile(indexPath, "utf8")) as KnowledgeIndexEnvelope;
  if (envelope.schemaVersion !== 1 || !envelope.index || envelope.index.schemaVersion !== 1 || envelope.index.builderVersion !== INDEX_SCHEMA_VERSION) {
    throw new Error("The local knowledge index is incompatible; run 'flower knowledge index' again.");
  }
  if (sha256(JSON.stringify(envelope.index)) !== envelope.digest) throw new Error("The local knowledge index failed its integrity check; run 'flower knowledge index' again.");
  return envelope.index;
}

export async function searchProjectKnowledge(projectRootInput: string, query: string, options: KnowledgeSearchOptions = {}) {
  const projectRoot = path.resolve(projectRootInput);
  const limit = assertValidKnowledgeQuery(query, options);
  const index = await loadStoredIndex(projectRoot);
  const mini = MiniSearch.loadJSON<KnowledgeDocument>(index.serializedIndex, {
    fields: ["title", "path", "section", "content"],
    storeFields: ["path", "title", "section", "content", "startLine", "endLine", "authority"],
    tokenize: codeAwareTokenize
  });
  const results = rankedKnowledgeResults(mini, query, options);
  const currentStateDigest = await sourceStateDigest(projectRoot, index.fileDigests);
  return {
    query,
    branch: index.branch,
    indexedCommit: index.commit,
    indexedAt: index.indexedAt,
    stale: currentStateDigest !== index.sourceStateDigest,
    hits: toKnowledgeHits(results, limit)
  };
}
