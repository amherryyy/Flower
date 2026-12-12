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
  ["project-knowledge", "flower-project-knowledge", "Retrieve source-grounded project facts with file references."]
];
for (const [directory, id, purpose] of codexSkills) {
  const source = path.join(repositoryDirectory, "agentic", "skills", directory, "SKILL.md");
  const targetDirectory = path.join(resourceDirectory, "skills", directory);
  await mkdir(targetDirectory, { recursive: true });
  await cp(source, path.join(targetDirectory, "SKILL.md"));
  const contents = await readFile(path.join(targetDirectory, "SKILL.md"));
  const digest = createHash("sha256").update(contents).digest("hex");
  const manifest = {
    schemaVersion: 1,
    id,
    version: "1.0.0",
    purpose,
    entrypoint: "SKILL.md",
    compatibleFlower: { minimum: "0.1.0" },
    adapters: ["codex"],
    capabilities: { reads: ["project source", "tests", "Flower metadata"], writes: ["authorized project files"], network: false, externalEffects: [], approvals: [] },
    provenance: { kind: "first-party", source: "Flower repository", revision: "1.0.0", author: "Flower maintainers", license: "Apache-2.0" },
    files: [{ path: "SKILL.md", bytes: contents.byteLength, digest: `sha256:${digest}` }]
  };
  await writeFile(path.join(targetDirectory, "skill.json"), `${JSON.stringify(manifest, null, 2)}\n`);
}
