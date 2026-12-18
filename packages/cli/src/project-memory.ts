import { createHash, randomUUID } from "node:crypto";
import { lstat, mkdir, readFile, realpath, rename, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { classifyPath, type OwnershipManifest } from "@amher/kernel";

const MEMORY_PATH = ".flower/cache/project-memory.json";
const MEMORY_SCHEMA = 1;
const MAX_ENTRIES = 500;
const MAX_ENTRY_CHARS = 8_000;
const MAX_TAGS = 20;
const MAX_STORE_BYTES = 4 * 1024 * 1024;
const SECRET_PATH = /(?:^|\/)(?:\.env(?:\.|$)|[^/]*(?:secret|credential|private-key|token)[^/]*$)/i;
const SENSITIVE_CONTENT = [
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/i,
  /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/,
  /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/,
  /\bsk-(?:proj-)?[A-Za-z0-9_-]{20,}\b/,
  /\b(?:password|passwd|secret|api[_-]?key|access[_-]?token)\s*[:=]\s*["']?[^\s"']{8,}/i
];
const MEMORY_SOURCE_EXTENSIONS = new Set([".adoc", ".cs", ".css", ".html", ".java", ".js", ".json", ".md", ".mdx", ".mjs", ".php", ".py", ".rb", ".rs", ".rst", ".sql", ".toml", ".ts", ".tsx", ".txt", ".xml", ".yaml", ".yml"]);

export interface ProjectMemorySourceInput {
  path: string;
  startLine: number;
  endLine?: number;
}

export interface ProjectMemoryInput {
  content: string;
  source: ProjectMemorySourceInput;
  tags?: string[];
}

export interface ProjectMemoryEntry {
  id: string;
  content: string;
  createdAt: string;
  source: {
    path: string;
    startLine: number;
    endLine: number;
    digest: string;
    citation: string;
  };
  tags: string[];
}

interface StoredProjectMemory {
  schemaVersion: 1;
  updatedAt: string;
  entries: ProjectMemoryEntry[];
}

interface MemoryEnvelope {
  schemaVersion: 1;
  digest: string;
  memory: StoredProjectMemory;
}

export interface ProjectMemorySearchHit extends ProjectMemoryEntry {
  score: number;
  stale: boolean;
}

function digest(value: string | Uint8Array): string {
  return `sha256:${createHash("sha256").update(value).digest("hex")}`;
}

function git(root: string, args: string[]): string {
  const result = spawnSync("git", ["-C", root, ...args], { encoding: "utf8", windowsHide: true });
  if (result.error || result.status !== 0) {
    const detail = result.stderr?.trim() || result.error?.message || `exit ${result.status}`;
    throw new Error(`Could not validate project memory storage (${detail}).`);
  }
  return result.stdout;
}

function normalizedRelativePath(input: string): string {
  const normalized = input.replaceAll("\\", "/");
  const parts = normalized.split("/");
  if (
    !normalized || normalized !== normalized.trim() || normalized.startsWith("/") || /^[a-z]:/i.test(normalized) ||
    normalized.includes("\0") || parts.some((part) => !part || part === "." || part === "..") ||
    /(?:^|\/)(?:\.git|\.flower|node_modules|vendor|dist|target)(?:\/|$)/i.test(normalized) || SECRET_PATH.test(normalized)
  ) {
    throw new Error("Memory sources must be safe, project-relative, non-secret tracked files.");
  }
  return normalized;
}

async function sourceDetails(projectRoot: string, source: ProjectMemorySourceInput) {
  if (!source || typeof source.path !== "string") throw new Error("A project-relative source citation is required for durable memory.");
  const relativePath = normalizedRelativePath(source.path);
  if (!MEMORY_SOURCE_EXTENSIONS.has(path.posix.extname(relativePath).toLowerCase())) {
    throw new Error("Memory sources must be text documentation or source files.");
  }
  if (!Number.isSafeInteger(source.startLine) || source.startLine < 1) throw new Error("Memory source startLine must be a positive integer.");
  if (source.endLine !== undefined && (!Number.isSafeInteger(source.endLine) || source.endLine < source.startLine)) {
    throw new Error("Memory source endLine must be an integer at or after startLine.");
  }
  const trackedResult = spawnSync("git", ["-C", projectRoot, "ls-files", "--error-unmatch", "--", relativePath], { encoding: "utf8", windowsHide: true });
  if (trackedResult.error || trackedResult.status !== 0 || trackedResult.stdout.trim() !== relativePath) {
    throw new Error("Memory sources must be tracked project files.");
  }

  const realRoot = await realpath(projectRoot);
  let current = projectRoot;
  const parts = relativePath.split("/");
  for (const [index, part] of parts.entries()) {
    current = path.join(current, part);
    const stat = await lstat(current);
    if (stat.isSymbolicLink() || (index < parts.length - 1 && !stat.isDirectory())) {
      throw new Error("Memory source must be a regular file beneath the project root.");
    }
    if (index === parts.length - 1 && (!stat.isFile() || stat.size > 512 * 1024)) {
      throw new Error("Memory source must be a regular text file under 512 KiB.");
    }
  }
  const realFile = await realpath(current);
  const relativeReal = path.relative(realRoot, realFile);
  if (!relativeReal || relativeReal === ".." || relativeReal.startsWith(`..${path.sep}`) || path.isAbsolute(relativeReal)) {
    throw new Error("Memory source resolves outside the project root.");
  }
  const bytes = await readFile(current);
  const text = bytes.toString("utf8");
  if (text.includes("\u0000")) throw new Error("Memory source must be plain text.");
  const lines = text.replaceAll("\r\n", "\n").replaceAll("\r", "\n").split("\n");
  const endLine = source.endLine ?? source.startLine;
  if (endLine > lines.length) throw new Error("Memory source citation extends beyond the source file.");
  return {
    path: relativePath,
    startLine: source.startLine,
    endLine,
    digest: digest(bytes)
  };
}

async function assertStorageAllowed(projectRootInput: string): Promise<{ projectRoot: string; memoryPath: string }> {
  const projectRoot = path.resolve(projectRootInput);
  const rootStat = await lstat(projectRoot);
  if (!rootStat.isDirectory() || rootStat.isSymbolicLink()) throw new Error("Project memory requires a regular project directory.");
  const flowerRoot = path.join(projectRoot, ".flower");
  const flowerStat = await lstat(flowerRoot);
  if (!flowerStat.isDirectory() || flowerStat.isSymbolicLink()) throw new Error("Project memory requires a regular .flower directory.");
  await readFile(path.join(flowerRoot, "project.json"), "utf8");
  const ownership = JSON.parse(await readFile(path.join(flowerRoot, "ownership.json"), "utf8")) as OwnershipManifest;
  const classification = classifyPath(ownership, MEMORY_PATH);
  if (classification.conflict || classification.rule?.owner !== "local" || classification.rule.policy !== "never-commit") {
    throw new Error(`${MEMORY_PATH} must be classified as local, never-commit project storage.`);
  }
  const ignored = spawnSync("git", ["-C", projectRoot, "check-ignore", "-q", MEMORY_PATH], { windowsHide: true });
  if (ignored.error || ignored.status !== 0) throw new Error(`Git must ignore ${MEMORY_PATH} before project memory can be written.`);
  const cacheRoot = path.join(flowerRoot, "cache");
  try {
    const cacheStat = await lstat(cacheRoot);
    if (!cacheStat.isDirectory() || cacheStat.isSymbolicLink()) throw new Error(".flower/cache must be a regular directory.");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    await mkdir(cacheRoot, { recursive: false });
  }
  const memoryPath = path.join(projectRoot, MEMORY_PATH);
  try {
    const memoryStat = await lstat(memoryPath);
    if (!memoryStat.isFile() || memoryStat.isSymbolicLink() || memoryStat.size > MAX_STORE_BYTES) {
      throw new Error("Project memory store is not a safe, bounded regular file.");
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  return { projectRoot, memoryPath };
}

async function readMemory(memoryPath: string): Promise<StoredProjectMemory> {
  try {
    const envelope = JSON.parse(await readFile(memoryPath, "utf8")) as MemoryEnvelope;
    if (envelope.schemaVersion !== 1 || envelope.memory?.schemaVersion !== 1 || !Array.isArray(envelope.memory.entries)) {
      throw new Error("Project memory file has an unsupported schema.");
    }
    if (digest(JSON.stringify(envelope.memory)) !== envelope.digest) throw new Error("Project memory failed its integrity check.");
    if (envelope.memory.entries.length > MAX_ENTRIES) throw new Error("Project memory has exceeded its entry limit.");
    return envelope.memory;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return { schemaVersion: 1, updatedAt: new Date(0).toISOString(), entries: [] };
    throw error;
  }
}

async function writeMemory(memoryPath: string, memory: StoredProjectMemory): Promise<void> {
  const payload = JSON.stringify(memory);
  if (Buffer.byteLength(payload, "utf8") > MAX_STORE_BYTES) throw new Error("Project memory exceeds the 4 MiB local storage limit.");
  const envelope: MemoryEnvelope = { schemaVersion: 1, digest: digest(payload), memory };
  const temporary = `${memoryPath}.${randomUUID()}.tmp`;
  await writeFile(temporary, `${JSON.stringify(envelope)}\n`, { flag: "wx" });
  await rename(temporary, memoryPath);
}

export async function addProjectMemory(projectRootInput: string, input: ProjectMemoryInput): Promise<ProjectMemoryEntry> {
  if (!input || typeof input.content !== "string" || !input.content.trim() || input.content.length > MAX_ENTRY_CHARS || input.content.includes("\u0000")) {
    throw new Error(`Memory content must contain between 1 and ${MAX_ENTRY_CHARS} plain-text characters.`);
  }
  const content = input.content.trim();
  if (SENSITIVE_CONTENT.some((pattern) => pattern.test(content))) {
    throw new Error("Project memory cannot store content that resembles a credential or private key.");
  }
  const { projectRoot, memoryPath } = await assertStorageAllowed(projectRootInput);
  const source = await sourceDetails(projectRoot, input.source);
  const tags = input.tags ?? [];
  if (!Array.isArray(tags) || tags.length > MAX_TAGS || tags.some((tag) => typeof tag !== "string" || !tag.trim() || tag.length > 64)) {
    throw new Error(`Memory tags must contain at most ${MAX_TAGS} non-empty strings of at most 64 characters.`);
  }
  const normalizedTags = [...new Set(tags.map((tag) => tag.trim().toLowerCase()))].sort();
  const memory = await readMemory(memoryPath);
  const duplicate = memory.entries.find((entry) => entry.content === content && entry.source.path === source.path && entry.source.digest === source.digest);
  if (duplicate) return { ...duplicate, source: { ...duplicate.source }, tags: [...duplicate.tags] };
  if (memory.entries.length >= MAX_ENTRIES) throw new Error(`Project memory is limited to ${MAX_ENTRIES} entries.`);
  const entry: ProjectMemoryEntry = {
    id: randomUUID(),
    content,
    createdAt: new Date().toISOString(),
    source: { ...source, citation: `${source.path}:${source.startLine}-${source.endLine}` },
    tags: normalizedTags
  };
  memory.entries.push(entry);
  memory.updatedAt = new Date().toISOString();
  await writeMemory(memoryPath, memory);
  return { ...entry, source: { ...entry.source }, tags: [...entry.tags] };
}

async function entryIsStale(projectRoot: string, entry: ProjectMemoryEntry): Promise<boolean> {
  try {
    const current = await sourceDetails(projectRoot, { path: entry.source.path, startLine: entry.source.startLine, endLine: entry.source.endLine });
    return current.digest !== entry.source.digest;
  } catch {
    return true;
  }
}

export async function listProjectMemory(projectRootInput: string): Promise<Array<ProjectMemoryEntry & { stale: boolean }>> {
  const { projectRoot, memoryPath } = await assertStorageAllowed(projectRootInput);
  const memory = await readMemory(memoryPath);
  const staleByPath = new Map<string, boolean>();
  const entries = await Promise.all(memory.entries.map(async (entry) => {
    if (!staleByPath.has(entry.source.path)) staleByPath.set(entry.source.path, await entryIsStale(projectRoot, entry));
    return { ...entry, source: { ...entry.source }, tags: [...entry.tags], stale: staleByPath.get(entry.source.path)! };
  }));
  return entries;
}

function tokens(text: string): string[] {
  return text.toLocaleLowerCase().split(/[^\p{L}\p{N}_]+/u).filter((token) => token.length > 1);
}

export async function searchProjectMemory(
  projectRootInput: string,
  query: string,
  options: { limit?: number; includeStale?: boolean } = {}
): Promise<ProjectMemorySearchHit[]> {
  if (!query.trim() || query.length > 2_000) throw new Error("A project memory query must contain 1 to 2,000 characters.");
  const limit = options.limit ?? 8;
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) throw new Error("Project memory search limit must be an integer from 1 to 50.");
  const entries = await listProjectMemory(projectRootInput);
  const terms = [...new Set(tokens(query))];
  if (terms.length === 0) return [];
  return entries
    .filter((entry) => options.includeStale || !entry.stale)
    .map((entry) => {
      const searchable = tokens(`${entry.content} ${entry.tags.join(" ")} ${entry.source.path}`).join(" ");
      const matched = terms.reduce((score, term) => score + (searchable.includes(term) ? 1 : 0), 0);
      const phraseBonus = entry.content.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()) ? 1 : 0;
      return { ...entry, score: matched + phraseBonus };
    })
    .filter((entry) => entry.score > 0)
    .sort((left, right) => right.score - left.score || right.createdAt.localeCompare(left.createdAt))
    .slice(0, limit);
}

export async function removeProjectMemory(projectRootInput: string, id: string): Promise<boolean> {
  if (!id.trim()) throw new Error("A project memory id is required.");
  const { memoryPath } = await assertStorageAllowed(projectRootInput);
  const memory = await readMemory(memoryPath);
  const retained = memory.entries.filter((entry) => entry.id !== id);
  if (retained.length === memory.entries.length) return false;
  memory.entries = retained;
  memory.updatedAt = new Date().toISOString();
  await writeMemory(memoryPath, memory);
  return true;
}
