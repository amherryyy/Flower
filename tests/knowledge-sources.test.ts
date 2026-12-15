import { describe, expect, it } from "vitest";
import { listTechnicalSources, TECHNICAL_SOURCES } from "../packages/cli/src/technical-sources.js";

describe("version-aware official technical sources", () => {
  it("provides primary sources and version selectors for the four priority language toolchains", () => {
    expect(new Set(TECHNICAL_SOURCES.map(({ language }) => language))).toEqual(new Set(["csharp", "python", "rust", "typescript"]));
    for (const source of TECHNICAL_SOURCES) {
      expect(source.authority).toBe("official");
      expect(source.url).toMatch(/^https:\/\//);
      expect(source.publisher.trim()).not.toBe("");
      expect(source.versionSource.trim()).not.toBe("");
      expect(["match-project", "rolling-upstream"]).toContain(source.versionPolicy);
    }
  });

  it("filters by language without mutating the canonical catalog", () => {
    const typescript = listTechnicalSources("typescript");
    expect(typescript.length).toBeGreaterThan(0);
    expect(typescript.every(({ language }) => language === "typescript")).toBe(true);
    typescript.pop();
    expect(listTechnicalSources("typescript").length).toBeGreaterThan(0);
    expect(listTechnicalSources()).toHaveLength(TECHNICAL_SOURCES.length);
  });

  it("rejects unknown language filters instead of returning an empty evidence set", () => {
    expect(() => listTechnicalSources("go" as never)).toThrow(/Unsupported technical source language/);
  });
});
