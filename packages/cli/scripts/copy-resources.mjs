import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const packageDirectory = path.resolve(scriptDirectory, "..");
const repositoryDirectory = path.resolve(packageDirectory, "../..");
const resourceDirectory = path.join(packageDirectory, "resources");
const bundledDirectories = ["modules", "schemas", "templates", "workflows"];

await rm(resourceDirectory, { recursive: true, force: true });
await mkdir(resourceDirectory, { recursive: true });

for (const directory of bundledDirectories) {
  await cp(
    path.join(repositoryDirectory, directory),
    path.join(resourceDirectory, directory),
    { recursive: true, force: true }
  );
}

const codexSkills = [
  ["understand-project", "flower-understand-project", "Understand an existing repository and its canonical Flower context before engineering work."],
  ["implement-feature", "flower-implement-feature", "Implement a scoped feature with meaningful verification."],
  ["fix-bug", "flower-fix-bug", "Diagnose and correct a demonstrated software defect."],
  ["test-and-verify", "flower-test-and-verify", "Choose and run relevant checks, then report their evidence."],
  ["engineering-automation", "flower-engineering-automation", "Plan and run bounded project verification with digest-bound commands, timeouts, and measured results."],
  ["evaluate-retrieval", "flower-evaluate-retrieval", "Measure source-grounded lexical retrieval quality and unsupported-result behavior against a baseline."],
  ["project-knowledge", "flower-project-knowledge", "Retrieve source-grounded project facts with file references."],
  ["code-intelligence", "flower-code-intelligence", "Trace a concrete code path through implementation, callers, tests, and configuration."],
  ["security-review", "flower-security-review", "Review bounded code paths for actionable, source-verified security defects."],
  ["web-design", "flower-web-design", "Design and verify web interfaces using relevant project-specific guidance, rendered evidence, and accessibility checks."]
];

function safeSkillPath(value) {
  if (typeof value !== "string" || value.length === 0 || value.includes("\\") || path.posix.isAbsolute(value)) {
    throw new Error(`Invalid skill resource path: ${String(value)}`);
  }
  const parts = value.split("/");
  if (parts.some((part) => part.length === 0 || part === "." || part === "..") || path.posix.normalize(value) !== value) {
    throw new Error(`Invalid skill resource path: ${value}`);
  }
  return value;
}

for (const [directory, id, purpose] of codexSkills) {
  const sourceDirectory = path.join(repositoryDirectory, "agentic", "skills", directory);
  const targetDirectory = path.join(resourceDirectory, "skills", directory);
  await mkdir(targetDirectory, { recursive: true });
  const sourceManifest = JSON.parse(await readFile(path.join(sourceDirectory, "skill.json"), "utf8"));
  if (!Array.isArray(sourceManifest.files) || sourceManifest.files.length === 0) {
    throw new Error(`Skill '${directory}' must declare at least one packaged file.`);
  }
  const declaredPaths = sourceManifest.files.map(({ path: filePath }) => safeSkillPath(filePath));
  if (!declaredPaths.includes(sourceManifest.entrypoint) || new Set(declaredPaths).size !== declaredPaths.length) {
    throw new Error(`Skill '${directory}' has an invalid entrypoint or duplicate file path.`);
  }
  const files = [];
  for (const filePath of declaredPaths) {
    const source = path.join(sourceDirectory, ...filePath.split("/"));
    const target = path.join(targetDirectory, ...filePath.split("/"));
    await mkdir(path.dirname(target), { recursive: true });
    await cp(source, target);
    const contents = await readFile(target);
    const digest = createHash("sha256").update(contents).digest("hex");
    files.push({ path: filePath, bytes: contents.byteLength, digest: `sha256:${digest}` });
  }
  const manifest = {
    schemaVersion: 1,
    id,
    version: sourceManifest.version,
    purpose,
    entrypoint: sourceManifest.entrypoint,
    compatibleFlower: sourceManifest.compatibleFlower,
    adapters: ["codex"],
    capabilities: sourceManifest.capabilities,
    provenance: sourceManifest.provenance,
    files
  };
  await writeFile(path.join(targetDirectory, "skill.json"), `${JSON.stringify(manifest, null, 2)}\n`);
}
