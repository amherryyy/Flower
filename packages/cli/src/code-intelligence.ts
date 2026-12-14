import { accessSync, existsSync, readFileSync, statSync } from "node:fs";
import { constants } from "node:fs";
import path from "node:path";

export type LanguageServiceId = "typescript" | "python" | "rust" | "csharp";

export interface LanguageServiceStatus {
  id: LanguageServiceId;
  language: string;
  service: string;
  status: "available" | "missing";
  executable: string | null;
  source: "project" | "path" | "none";
  detail: string;
}

export interface CodeIntelligenceReport {
  schemaVersion: 1;
  command: "code-intelligence-check";
  projectRoot: string;
  available: number;
  missing: number;
  services: LanguageServiceStatus[];
}

export interface CodeIntelligenceOptions {
  /** PATH used for optional server discovery. Defaults to the current process PATH. */
  pathValue?: string;
  /** Platform override is useful for deterministic tests. */
  platform?: NodeJS.Platform;
  /** Injectable resolver; return the resolved executable path or undefined. */
  resolveExecutable?: (names: readonly string[], pathValue: string, platform: NodeJS.Platform) => string | undefined;
}

function executableNames(name: string, platform: NodeJS.Platform): string[] {
  if (platform !== "win32" || path.extname(name)) return [name];
  const extensions = (process.env.PATHEXT ?? ".COM;.EXE;.BAT;.CMD")
    .split(";")
    .map((extension) => extension.trim())
    .filter(Boolean);
  return [name, ...extensions.map((extension) => `${name}${extension.toLowerCase()}`), ...extensions.map((extension) => `${name}${extension.toUpperCase()}`)];
}

function isExecutable(filePath: string, platform: NodeJS.Platform): boolean {
  try {
    if (!statSync(filePath).isFile()) return false;
    if (platform === "win32") return true;
    accessSync(filePath, constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

function resolveOnPath(names: readonly string[], pathValue: string, platform: NodeJS.Platform): string | undefined {
  const separator = platform === "win32" ? ";" : path.delimiter;
  const directories = pathValue.split(separator).filter(Boolean);
  for (const name of names) {
    const candidates = executableNames(name, platform);
    for (const directory of directories) {
      for (const candidate of candidates) {
        const resolved = path.resolve(directory, candidate);
        if (isExecutable(resolved, platform)) return resolved;
      }
    }
  }
  return undefined;
}

function findProjectTypeScript(projectRoot: string): { executable: string; version?: string } | undefined {
  const serverPath = path.join(projectRoot, "node_modules", "typescript", "lib", "tsserver.js");
  if (!existsSync(serverPath)) return undefined;
  let version: string | undefined;
  try {
    const packagePath = path.join(projectRoot, "node_modules", "typescript", "package.json");
    const metadata = JSON.parse(readFileSync(packagePath, "utf8")) as { version?: unknown };
    if (typeof metadata.version === "string") version = metadata.version;
  } catch {
    // The language service itself is still useful when optional version metadata is unavailable.
  }
  return { executable: serverPath, ...(version ? { version } : {}) };
}

/**
 * Report language-service availability without starting servers or installing tools.
 * Missing tools are informational and do not make the project invalid.
 */
export function inspectCodeIntelligence(
  projectRootInput: string,
  options: CodeIntelligenceOptions = {}
): CodeIntelligenceReport {
  const projectRoot = path.resolve(projectRootInput);
  const platform = options.platform ?? process.platform;
  const pathValue = options.pathValue ?? process.env.PATH ?? "";
  const resolve = options.resolveExecutable ?? resolveOnPath;
  const tsserver = findProjectTypeScript(projectRoot);

  const services: LanguageServiceStatus[] = [
    tsserver
      ? {
          id: "typescript",
          language: "TypeScript / JavaScript",
          service: "TypeScript Language Service (tsserver)",
          status: "available",
          executable: tsserver.executable,
          source: "project",
          detail: tsserver.version ? `Project TypeScript ${tsserver.version}` : "Project-local tsserver is present"
        }
      : {
          id: "typescript",
          language: "TypeScript / JavaScript",
          service: "TypeScript Language Service (tsserver)",
          status: "missing",
          executable: null,
          source: "none",
          detail: "No project-local TypeScript package was found under node_modules/typescript."
        },
    ...([
      {
        id: "python" as const,
        language: "Python",
        service: "Pyright",
        names: ["pyright-langserver", "pyright"],
        missing: "Pyright was not found on PATH; use the project's configured Python compiler and tests for verification."
      },
      {
        id: "rust" as const,
        language: "Rust",
        service: "rust-analyzer",
        names: ["rust-analyzer"],
        missing: "rust-analyzer was not found on PATH; Cargo checks remain available when Cargo is installed."
      },
      {
        id: "csharp" as const,
        language: "C#",
        service: "Roslyn Language Server",
        names: ["Microsoft.CodeAnalysis.LanguageServer", "roslyn-language-server"],
        missing: "The Roslyn language-server executable was not found on PATH; dotnet build and test remain available when the SDK is installed."
      }
    ] satisfies Array<{
      id: Exclude<LanguageServiceId, "typescript">;
      language: string;
      service: string;
      names: string[];
      missing: string;
    }>).map((candidate): LanguageServiceStatus => {
      const executable = resolve(candidate.names, pathValue, platform);
      return executable
        ? {
            id: candidate.id,
            language: candidate.language,
            service: candidate.service,
            status: "available",
            executable,
            source: "path",
            detail: `Found ${candidate.service} on PATH.`
          }
        : {
            id: candidate.id,
            language: candidate.language,
            service: candidate.service,
            status: "missing",
            executable: null,
            source: "none",
            detail: candidate.missing
          };
    })
  ];

  return {
    schemaVersion: 1,
    command: "code-intelligence-check",
    projectRoot,
    available: services.filter(({ status }) => status === "available").length,
    missing: services.filter(({ status }) => status === "missing").length,
    services
  };
}
