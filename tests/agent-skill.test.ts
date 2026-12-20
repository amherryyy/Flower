import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  AgentSkillError,
  loadAndVerifyAgentSkill
} from "../packages/kernel/src/index.js";

const temporaryDirectories: string[] = [];
const understandProjectRoot = path.resolve("agentic/skills/understand-project");
const bundledUnderstandProjectRoot = path.resolve("packages/cli/resources/skills/understand-project");
const bundledEngineeringAutomationRoot = path.resolve("packages/cli/resources/skills/engineering-automation");
const planFeatureRoot = path.resolve("agentic/skills/plan-feature");
const newSkillRoots = [
  ["flower/understand-project", path.resolve("agentic/skills/understand-project")],
  ["flower/implement-feature", path.resolve("agentic/skills/implement-feature")],
  ["flower/fix-bug", path.resolve("agentic/skills/fix-bug")],
  ["flower/test-and-verify", path.resolve("agentic/skills/test-and-verify")],
  ["flower/evaluate-retrieval", path.resolve("agentic/skills/evaluate-retrieval")],
  ["flower/project-knowledge", path.resolve("agentic/skills/project-knowledge")],
  ["flower/code-intelligence", path.resolve("agentic/skills/code-intelligence")],
  ["flower/engineering-automation", path.resolve("agentic/skills/engineering-automation")],
  ["flower/security-review", path.resolve("agentic/skills/security-review")]
] as const;

afterEach(async () => {
  await Promise.all(temporaryDirectories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })));
});

async function schema(): Promise<object> {
  return JSON.parse(await readFile("schemas/skill/v1.json", "utf8")) as object;
}

async function copyBundledSkill(): Promise<string> {
  const root = await mkdtemp(path.join(tmpdir(), "flower-agent-skill-"));
  temporaryDirectories.push(root);
  await Promise.all([
    copyFile(path.join(understandProjectRoot, "skill.json"), path.join(root, "skill.json")),
    copyFile(path.join(understandProjectRoot, "SKILL.md"), path.join(root, "SKILL.md"))
  ]);
  return root;
}

describe("bounded agent skill packages", () => {
  it("keeps feature guidance selective and preserves approval boundaries", async () => {
    const engineering = await readFile("packages/cli/resources/skills/engineering-automation/SKILL.md", "utf8");
    const implementation = await readFile("packages/cli/resources/skills/implement-feature/SKILL.md", "utf8");
    const guidelines = await readFile("agentic/AGENT_GUIDELINES.md", "utf8");

    expect(engineering).toContain("flower engineering plan --project . --json");
    expect(engineering).not.toContain("--task verify");
    expect(implementation).toContain("Do not use for a one-file change with an obvious implementation and existing acceptance tests.");
    expect(implementation).toContain("For consequential Flower effects, follow the selected workflow");
    expect(implementation).toContain("chat text is not evidence");
    expect(guidelines).toContain("does not execute or resume the full workflow");
  });

  it("keeps code tracing inspect-only and digest-verified", async () => {
    const skill = await loadAndVerifyAgentSkill(
      path.resolve("agentic/skills/code-intelligence"),
      await schema(),
      "0.2.0-preview.0",
      "codex"
    );
    const instructions = await readFile(skill.files[0]!.sourcePath, "utf8");

    expect(skill.manifest.id).toBe("flower/code-intelligence");
    expect(skill.manifest.capabilities.writes).toEqual([]);
    expect(skill.manifest.capabilities.network).toBe(false);
    expect(skill.manifest.capabilities.externalEffects).toEqual(["process.execute"]);
    expect(skill.manifest.capabilities.approvals).toEqual([]);
    expect(skill.digest).toMatch(/^sha256:[a-f0-9]{64}$/);
    expect(instructions).toContain("Pyright");
    expect(instructions).toContain("rust-analyzer");
    expect(instructions).toContain("Roslyn Language Server");
    expect(instructions).toContain("declared language, framework, and SDK versions");
  });

  it("keeps security review bounded, read-only, and evidence-based", async () => {
    const skill = await loadAndVerifyAgentSkill(
      path.resolve("agentic/skills/security-review"),
      await schema(),
      "0.2.0-preview.0",
      "codex"
    );
    const instructions = await readFile(skill.files[0]!.sourcePath, "utf8");

    expect(skill.manifest.id).toBe("flower/security-review");
    expect(skill.manifest.capabilities.writes).toEqual([]);
    expect(skill.manifest.capabilities.network).toBe(false);
    expect(skill.manifest.capabilities.externalEffects).toEqual([]);
    expect(skill.manifest.capabilities.approvals).toEqual([]);
    expect(instructions).toContain("A missing test alone is not proof");
    expect(instructions).toContain("exploit path");
  });

  it("loads the bundled inspect-only project understanding skill", async () => {
    const skill = await loadAndVerifyAgentSkill(understandProjectRoot, await schema(), "0.1.0", "codex");

    expect(skill.manifest.id).toBe("flower/understand-project");
    expect(skill.manifest.capabilities).toEqual(expect.objectContaining({
      writes: [],
      network: false,
      externalEffects: [],
      approvals: []
    }));
    expect(skill.files.map((file) => file.path)).toEqual(["SKILL.md"]);
    expect(skill.digest).toMatch(/^sha256:[a-f0-9]{64}$/);
  });

  it("bundles current-version project discovery with Flower's real metadata paths", async () => {
    const skill = await loadAndVerifyAgentSkill(bundledUnderstandProjectRoot, await schema(), "0.2.0-preview.0", "codex");
    const instructions = await readFile(skill.files[0]!.sourcePath, "utf8");

    expect(skill.manifest.id).toBe("flower-understand-project");
    expect(instructions).toContain("flower adopt . --inspect --json");
    expect(instructions).toContain(".flower/project.json");
    expect(instructions).toContain(".flower/ownership.json");
    expect(instructions).toContain(".flower/adoption.json");
    expect(instructions).not.toContain(".flower/project.yml");
    expect(instructions).not.toContain(".flower/state.md");
  });

  it("loads retrieval evaluation without granting project writes or network access", async () => {
    const skill = await loadAndVerifyAgentSkill(
      path.resolve("agentic/skills/evaluate-retrieval"),
      await schema(),
      "0.2.0-preview.0",
      "codex"
    );
    const instructions = await readFile(skill.files[0]!.sourcePath, "utf8");

    expect(skill.manifest.id).toBe("flower/evaluate-retrieval");
    expect(skill.manifest.capabilities.writes).toEqual([]);
    expect(skill.manifest.capabilities.externalEffects).toEqual(["process.execute"]);
    expect(skill.manifest.capabilities.network).toBe(false);
    expect(instructions).toContain("recall@k");
    expect(instructions).toContain("unsupported false hits");
    expect(instructions).toContain("held-out evidence");
  });

  it("grounds version-sensitive technical research in declared versions and official sources", async () => {
    const skill = await loadAndVerifyAgentSkill(
      path.resolve("agentic/skills/project-knowledge"),
      await schema(),
      "0.2.0-preview.0",
      "codex"
    );
    const instructions = await readFile(skill.files[0]!.sourcePath, "utf8");

    expect(instructions).toContain("Read external versions from project manifests and lockfiles");
    expect(instructions).toContain("official version-matched references");
    expect(instructions).toContain("technical-doc-researcher");
    expect(skill.manifest.capabilities.network).toBe(false);
  });

  it("loads the bundled inspect-only feature planning skill", async () => {
    const skill = await loadAndVerifyAgentSkill(planFeatureRoot, await schema(), "0.1.0", "claude");

    expect(skill.manifest.id).toBe("flower/plan-feature");
    expect(skill.manifest.capabilities).toEqual(expect.objectContaining({
      writes: [],
      network: false,
      externalEffects: [],
      approvals: []
    }));
    expect(await readFile(skill.files[0]!.sourcePath, "utf8")).toContain("QUICK, STANDARD, or CRITICAL");
  });

  it("bundles the bounded engineering automation skill with process execution declared", async () => {
    const skill = await loadAndVerifyAgentSkill(
      bundledEngineeringAutomationRoot,
      await schema(),
      "0.2.0-preview.0",
      "codex"
    );

    expect(skill.manifest.id).toBe("flower-engineering-automation");
    expect(skill.manifest.capabilities).toEqual(expect.objectContaining({
      reads: ["**"],
      writes: [],
      network: false,
      externalEffects: ["process.execute"],
      approvals: []
    }));
    expect(await readFile(skill.files[0]!.sourcePath, "utf8")).toContain("flower engineering verify");
  });

  it("loads the reusable implementation, debugging, verification, and knowledge skills with bounded capabilities", async () => {
    const processSkills = new Set([
      "flower/evaluate-retrieval",
      "flower/project-knowledge",
      "flower/code-intelligence",
      "flower/engineering-automation"
    ]);
    for (const [id, root] of newSkillRoots) {
      const skill = await loadAndVerifyAgentSkill(root, await schema(), "0.2.0-preview.0", "codex");
      expect(skill.manifest.id).toBe(id);
      expect(skill.manifest.capabilities).toEqual(expect.objectContaining({
        writes: id === "flower/project-knowledge"
          ? [".flower/cache/project-memory.json"]
          : [],
        network: false,
        externalEffects: processSkills.has(id) ? ["process.execute"] : [],
        approvals: []
      }));
      expect(skill.files.map((file) => file.path)).toEqual(
        id === "flower/evaluate-retrieval" ? ["SKILL.md", "scripts/evaluate-retrieval.mjs"] : ["SKILL.md"]
      );
    }
  });

  it("rejects content drift and undeclared files", async () => {
    const drifted = await copyBundledSkill();
    await writeFile(path.join(drifted, "SKILL.md"), "changed instructions\n");
    await expect(loadAndVerifyAgentSkill(drifted, await schema(), "0.1.0", "claude"))
      .rejects.toMatchObject<Partial<AgentSkillError>>({ code: "skill.digestMismatch" });

    const expanded = await copyBundledSkill();
    await mkdir(path.join(expanded, "resources"));
    await writeFile(path.join(expanded, "resources", "hidden.md"), "undeclared\n");
    await expect(loadAndVerifyAgentSkill(expanded, await schema(), "0.1.0"))
      .rejects.toMatchObject<Partial<AgentSkillError>>({ code: "skill.fileSetInvalid" });
  });

  it("rejects incompatible Flower versions before exposing instructions", async () => {
    await expect(loadAndVerifyAgentSkill(understandProjectRoot, await schema(), "0.2.0", "codex"))
      .rejects.toMatchObject<Partial<AgentSkillError>>({ code: "skill.incompatibleFlower" });
  });
});
