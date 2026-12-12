import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { materializeCodexSkills } from "../packages/kernel/src/agent-skill-materialization.js";
import type { OwnershipManifest, VerifiedAgentSkillPackage } from "../packages/kernel/src/types.js";
import { sha256 } from "../packages/kernel/src/template.js";

const roots: string[] = [];
async function project(): Promise<string> {
  const root = await mkdtemp(path.join(os.tmpdir(), "flower-skills-")); roots.push(root);
  await mkdir(path.join(root, ".flower"), { recursive: true });
  return root;
}
const ownership: OwnershipManifest = { schemaVersion: 1, rules: [{ pattern: ".agents/skills/**", owner: "generated", policy: "replace-if-unmodified" }, { pattern: ".flower/generated/**", owner: "generated", policy: "replace-if-unmodified" }, { pattern: "**", owner: "project", policy: "never-overwrite" }] };
const skill = async (root: string, content = "# Skill\n"): Promise<VerifiedAgentSkillPackage> => {
  const sourcePath = path.join(root, "SKILL.md"); await writeFile(sourcePath, content);
  const bytes = Buffer.byteLength(content); const digest = sha256(Buffer.from(content));
  const manifest = { schemaVersion: 1 as const, id: "flower-demo", version: "1.0.0", purpose: "test", entrypoint: "SKILL.md", compatibleFlower: { minimum: "0.1.0" }, adapters: ["codex" as const], capabilities: { reads: [], writes: [], network: false, externalEffects: [], approvals: [] }, provenance: { kind: "first-party" as const, source: "local", revision: "1", author: "Flower", license: "Apache-2.0" }, files: [{ path: "SKILL.md", bytes, digest }] };
  return { root, manifestPath: path.join(root, "skill.json"), manifestDigest: "manifest", manifest, files: [{ path: "SKILL.md", bytes, digest, sourcePath }], digest: "package" };
};
afterEach(async () => { await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true }))); });

describe("Codex skill materialization", () => {
  it("installs verified files, records state, and is idempotent", async () => {
    const root = await project(); const source = await project(); const packages = [await skill(source)];
    const first = await materializeCodexSkills(root, ownership, packages);
    expect(first.status).toBe("completed");
    expect(await readFile(path.join(root, ".agents/skills/flower-demo/SKILL.md"), "utf8")).toContain("# Skill");
    expect(JSON.parse(await readFile(path.join(root, ".flower/generated/agent-skills.json"), "utf8")).skills).toHaveLength(1);
    expect((await materializeCodexSkills(root, ownership, packages)).status).toBe("unchanged");
  });
  it("preserves an untracked or user-modified skill", async () => {
    const root = await project(); const source = await project(); await mkdir(path.join(root, ".agents/skills/flower-demo"), { recursive: true });
    await writeFile(path.join(root, ".agents/skills/flower-demo/SKILL.md"), "user content");
    await expect(materializeCodexSkills(root, ownership, [await skill(source)])).rejects.toMatchObject({ code: "skill.outputModified" });
  });
  it("rejects output paths without generated ownership", async () => {
    const root = await project(); const source = await project();
    await expect(materializeCodexSkills(root, { schemaVersion: 1, rules: [{ pattern: "**", owner: "project", policy: "never-overwrite" }] }, [await skill(source)])).rejects.toMatchObject({ code: "skill.ownershipDenied" });
  });
});
