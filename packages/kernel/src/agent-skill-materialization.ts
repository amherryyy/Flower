import { randomUUID } from "node:crypto";
import { lstat, mkdir, readFile, realpath, rename, rm, rmdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { classifyPath, normalizeProjectPath } from "./ownership.js";
import { sha256 } from "./template.js";
import type { OwnershipManifest, VerifiedAgentSkillPackage } from "./types.js";

export const CODEX_SKILL_STATE_PATH = ".flower/generated/agent-skills.json";

interface SkillState {
  schemaVersion: 1;
  digest: string;
  skills: Array<{
    id: string;
    digest: string;
    files: Array<{ path: string; digest: string }>;
  }>;
}

interface WriteAction {
  path: string;
  contents: Buffer;
  digest: string;
}

export interface AgentSkillMaterializationResult {
  status: "completed" | "unchanged";
  skills: string[];
  changedPaths: string[];
}

export class AgentSkillMaterializationError extends Error {
  readonly code: string;

  constructor(message: string, code: string) {
    super(message);
    this.name = "AgentSkillMaterializationError";
    this.code = code;
  }
}

function assertGenerated(ownership: OwnershipManifest, relative: string): void {
  const owner = classifyPath(ownership, relative);
  if (owner.conflict || owner.rule?.owner !== "generated") {
    throw new AgentSkillMaterializationError(
      `Codex skill output '${relative}' is not classified as generated`,
      "skill.ownershipDenied"
    );
  }
}

function skillDirectory(id: string): string {
  const normalized = id.replaceAll("/", "-");
  if (!/^flower-[a-z0-9-]+$/.test(normalized)) {
    throw new AgentSkillMaterializationError(`Skill id '${id}' is unsafe for Codex installation`, "skill.unsafePath");
  }
  return `.agents/skills/${normalized}`;
}

function stateDigest(skills: SkillState["skills"]): string {
  return sha256(JSON.stringify({ schemaVersion: 1, skills }));
}

function encodeState(skills: SkillState["skills"]): Buffer {
  const sorted = skills
    .map((skill) => ({ ...skill, files: [...skill.files].sort((a, b) => a.path.localeCompare(b.path)) }))
    .sort((a, b) => a.id.localeCompare(b.id));
  const state: SkillState = { schemaVersion: 1, digest: stateDigest(sorted), skills: sorted };
  return Buffer.from(`${JSON.stringify(state, null, 2)}\n`, "utf8");
}

function decodeState(bytes: Buffer): SkillState {
  let value: unknown;
  try {
    value = JSON.parse(bytes.toString("utf8")) as unknown;
  } catch {
    throw new AgentSkillMaterializationError("Generated Codex skill state is not valid JSON", "skill.stateInvalid");
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new AgentSkillMaterializationError("Generated Codex skill state is invalid", "skill.stateInvalid");
  }
  const state = value as Partial<SkillState>;
  if (state.schemaVersion !== 1 || typeof state.digest !== "string" || !Array.isArray(state.skills) ||
      state.skills.some((skill) => !skill || typeof skill.id !== "string" || typeof skill.digest !== "string" ||
        !Array.isArray(skill.files) || skill.files.some((file) =>
          !file || typeof file.path !== "string" || typeof file.digest !== "string"))) {
    throw new AgentSkillMaterializationError("Generated Codex skill state has an invalid shape", "skill.stateInvalid");
  }
  const normalized = state.skills.map((skill) => ({
    ...skill,
    files: [...skill.files].sort((a, b) => a.path.localeCompare(b.path))
  })).sort((a, b) => a.id.localeCompare(b.id));
  if (state.digest !== stateDigest(normalized)) {
    throw new AgentSkillMaterializationError("Generated Codex skill state digest does not match", "skill.stateInvalid");
  }
  return { schemaVersion: 1, digest: state.digest, skills: normalized };
}

function contained(root: string, target: string): boolean {
  const relative = path.relative(root, target);
  return !path.isAbsolute(relative) && relative !== ".." && !relative.startsWith(`..${path.sep}`);
}

async function assertSafeDirectory(root: string): Promise<string> {
  const details = await lstat(root);
  if (!details.isDirectory() || details.isSymbolicLink()) {
    throw new AgentSkillMaterializationError("Project root is not a regular directory", "skill.unsafePath");
  }
  return realpath(root);
}

async function readManagedFile(root: string, realRoot: string, relative: string): Promise<Buffer | undefined> {
  const normalized = normalizeProjectPath(relative);
  if (normalized !== relative) throw new AgentSkillMaterializationError(`Skill output path is not canonical: ${relative}`, "skill.unsafePath");
  const absolute = path.resolve(root, normalized);
  if (!contained(root, absolute)) throw new AgentSkillMaterializationError(`Skill output escapes the project: ${relative}`, "skill.unsafePath");
  let current = root;
  for (const segment of normalized.split("/").slice(0, -1)) {
    current = path.join(current, segment);
    try {
      const details = await lstat(current);
      if (details.isSymbolicLink() || !details.isDirectory()) {
        throw new AgentSkillMaterializationError(`Skill output has an unsafe parent: ${relative}`, "skill.unsafePath");
      }
    } catch (error) {
      if (error instanceof AgentSkillMaterializationError) throw error;
      if ((error as NodeJS.ErrnoException).code === "ENOENT") break;
      throw error;
    }
  }
  try {
    const details = await lstat(absolute);
    if (details.isSymbolicLink() || !details.isFile()) {
      throw new AgentSkillMaterializationError(`Skill output is not a regular file: ${relative}`, "skill.unsafePath");
    }
    const resolved = await realpath(absolute);
    if (!contained(realRoot, resolved)) throw new AgentSkillMaterializationError(`Skill output escaped the project: ${relative}`, "skill.unsafePath");
    return readFile(absolute);
  } catch (error) {
    if (error instanceof AgentSkillMaterializationError) throw error;
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw error;
  }
}

async function atomicWrite(filePath: string, contents: Buffer): Promise<void> {
  const temporary = `${filePath}.${randomUUID()}.tmp`;
  const backup = `${filePath}.${randomUUID()}.bak`;
  await writeFile(temporary, contents, { flag: "wx" });
  let backedUp = false;
  try {
    try {
      await rename(filePath, backup);
      backedUp = true;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
    await rename(temporary, filePath);
    if (backedUp) await rm(backup, { force: true });
  } catch (error) {
    await rm(temporary, { force: true });
    if (backedUp) {
      try {
        await rm(filePath, { force: true });
        await rename(backup, filePath);
      } catch {
        // The caller reports a failed transaction; the original file is preserved when restoration succeeds.
      }
    }
    throw error;
  }
}

async function cleanEmptyDirectories(root: string, paths: string[]): Promise<void> {
  const directories = new Set<string>();
  for (const relative of paths) {
    let directory = path.dirname(path.resolve(root, relative));
    while (directory !== root && contained(root, directory)) {
      directories.add(directory);
      directory = path.dirname(directory);
    }
  }
  for (const directory of [...directories].sort((a, b) => b.length - a.length)) {
    try {
      await rmdir(directory);
    } catch (error) {
      if (!["ENOENT", "ENOTEMPTY"].includes((error as NodeJS.ErrnoException).code ?? "")) throw error;
    }
  }
}

export async function materializeCodexSkills(
  projectRootInput: string,
  ownership: OwnershipManifest,
  packages: readonly VerifiedAgentSkillPackage[]
): Promise<AgentSkillMaterializationResult> {
  const root = path.resolve(projectRootInput);
  const realRoot = await assertSafeDirectory(root);
  const ids = new Set<string>();
  const desired = new Map<string, Buffer>();
  const nextSkills: SkillState["skills"] = [];
  for (const skill of packages) {
    if (!skill.manifest.adapters.includes("codex") || ids.has(skill.manifest.id)) {
      throw new AgentSkillMaterializationError(`Skill package is duplicate or not Codex-compatible: ${skill.manifest.id}`, "skill.packageInvalid");
    }
    ids.add(skill.manifest.id);
    const directory = skillDirectory(skill.manifest.id);
    const files = [];
    for (const file of skill.files) {
      const relative = normalizeProjectPath(`${directory}/${file.path}`);
      assertGenerated(ownership, relative);
      const contents = await readFile(file.sourcePath);
      if (contents.byteLength !== file.bytes || sha256(contents) !== file.digest) {
        throw new AgentSkillMaterializationError(`Verified skill changed before installation: ${skill.manifest.id}/${file.path}`, "skill.digestMismatch");
      }
      desired.set(relative, contents);
      files.push({ path: relative, digest: sha256(contents) });
    }
    nextSkills.push({ id: skill.manifest.id, digest: skill.digest, files });
  }

  const statePath = CODEX_SKILL_STATE_PATH;
  assertGenerated(ownership, statePath);
  const stateBytes = encodeState(nextSkills);
  const state = decodeState(stateBytes);
  const previousBytes = await readManagedFile(root, realRoot, statePath);
  const previous = previousBytes ? decodeState(previousBytes) : undefined;
  const priorByPath = new Map((previous?.skills.flatMap((skill) => skill.files) ?? []).map((file) => [file.path, file.digest]));
  const actions: WriteAction[] = [];
  const outputPaths = new Set(desired.keys());
  for (const [relative, contents] of desired) {
    const current = await readManagedFile(root, realRoot, relative);
    const expected = sha256(contents);
    if (!current) {
      actions.push({ path: relative, contents, digest: expected });
      continue;
    }
    const actual = sha256(current);
    if (actual === expected) continue;
    if (priorByPath.get(relative) !== actual) {
      throw new AgentSkillMaterializationError(`Refusing to overwrite an untracked or modified Codex skill: ${relative}`, "skill.outputModified");
    }
    actions.push({ path: relative, contents, digest: expected });
  }
  for (const prior of previous?.skills.flatMap((skill) => skill.files) ?? []) {
    if (outputPaths.has(prior.path)) continue;
    const current = await readManagedFile(root, realRoot, prior.path);
    if (!current) continue;
    if (sha256(current) !== prior.digest) {
      throw new AgentSkillMaterializationError(`Refusing to remove a modified Codex skill: ${prior.path}`, "skill.outputModified");
    }
  }
  if (!previousBytes || sha256(previousBytes) !== sha256(stateBytes)) {
    actions.push({ path: statePath, contents: stateBytes, digest: sha256(stateBytes) });
  }
  if (actions.length === 0) return { status: "unchanged", skills: state.skills.map((skill) => skill.id), changedPaths: [] };

  const snapshots = new Map<string, Buffer | undefined>();
  for (const action of actions) snapshots.set(action.path, await readManagedFile(root, realRoot, action.path));
  const removedPaths = (previous?.skills.flatMap((skill) => skill.files) ?? [])
    .filter((file) => !outputPaths.has(file.path))
    .map((file) => file.path);
  for (const relative of removedPaths) snapshots.set(relative, await readManagedFile(root, realRoot, relative));
  const changed: string[] = [];
  try {
    for (const relative of removedPaths) {
      await rm(path.join(root, relative));
      changed.push(relative);
    }
    for (const action of actions) {
      const absolute = path.join(root, action.path);
      await mkdir(path.dirname(absolute), { recursive: true });
      await atomicWrite(absolute, action.contents);
      changed.push(action.path);
    }
  } catch (error) {
    let rollbackComplete = true;
    for (const relative of [...changed].reverse()) {
      try {
        const snapshot = snapshots.get(relative);
        const absolute = path.join(root, relative);
        if (snapshot) await atomicWrite(absolute, snapshot);
        else await rm(absolute, { force: true });
      } catch {
        rollbackComplete = false;
      }
    }
    await cleanEmptyDirectories(root, changed).catch(() => { rollbackComplete = false; });
    throw new AgentSkillMaterializationError(
      `Codex skill installation failed; rollback ${rollbackComplete ? "completed" : "was incomplete"}: ${error instanceof Error ? error.message : "unknown failure"}`,
      rollbackComplete ? "skill.transactionFailed" : "skill.rollbackIncomplete"
    );
  }
  return { status: "completed", skills: state.skills.map((skill) => skill.id), changedPaths: changed.sort() };
}
