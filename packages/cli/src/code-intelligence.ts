import { accessSync, existsSync, readFileSync, realpathSync, statSync } from "node:fs";
import { constants } from "node:fs";
import { createRequire } from "node:module";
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

export interface TypeScriptNavigationOptions {
  projectRoot: string;
  file: string;
  line: number;
  character: number;
  references?: boolean;
}

export interface TypeScriptNavigationLocation {
  file: string;
  line: number;
  character: number;
  endLine: number;
  endCharacter: number;
  name: string;
  kind: string;
  isDefinition?: boolean;
}

export interface TypeScriptNavigationReport {
  schemaVersion: 1;
  command: "code-intelligence-navigate";
  language: "typescript";
  action: "definition" | "references";
  projectRoot: string;
  file: string;
  line: number;
  character: number;
  symbol: string;
  status: "found" | "not-found";
  locations: TypeScriptNavigationLocation[];
}

type TypeScriptApi = typeof import("typescript");

function assertProjectFile(projectRootInput: string, fileInput: string): { projectRoot: string; fileName: string; relativeFile: string } {
  const projectRoot = path.resolve(projectRootInput);
  const fileName = path.resolve(projectRoot, fileInput);
  const relativeFile = path.relative(projectRoot, fileName);
  if (!relativeFile || path.isAbsolute(relativeFile) || relativeFile === ".." || relativeFile.startsWith(`..${path.sep}`)) {
    throw new Error("The code-intelligence file must be inside the project root.");
  }
  let resolvedRoot: string;
  let resolvedFile: string;
  try {
    resolvedRoot = realpathSync(projectRoot);
    resolvedFile = realpathSync(fileName);
  } catch {
    throw new Error(`The requested project file does not exist: ${relativeFile.replaceAll("\\", "/")}`);
  }
  const resolvedRelative = path.relative(resolvedRoot, resolvedFile);
  if (path.isAbsolute(resolvedRelative) || resolvedRelative === ".." || resolvedRelative.startsWith(`..${path.sep}`)) {
    throw new Error("The code-intelligence file resolves outside the project root.");
  }
  return { projectRoot: resolvedRoot, fileName: resolvedFile, relativeFile: resolvedRelative.replaceAll("\\", "/") };
}

function loadProjectTypeScript(projectRoot: string): TypeScriptApi {
  if (!findProjectTypeScript(projectRoot)) {
    throw new Error("TypeScript navigation requires the project's installed TypeScript package under node_modules/typescript.");
  }
  try {
    const projectRequire = createRequire(path.join(projectRoot, "package.json"));
    return projectRequire("typescript") as TypeScriptApi;
  } catch (error) {
    throw new Error(`Could not load the project TypeScript language service: ${error instanceof Error ? error.message : "module resolution failed"}`);
  }
}

function typeScriptDiagnosticsText(ts: TypeScriptApi, diagnostics: readonly import("typescript").Diagnostic[]): string {
  return ts.formatDiagnostics(diagnostics, {
    getCanonicalFileName: (fileName) => fileName,
    getCurrentDirectory: () => process.cwd(),
    getNewLine: () => "\n"
  }).trim();
}

/** Resolve a TypeScript symbol through the project's own compiler and tsconfig. */
export function navigateTypeScriptSymbol(options: TypeScriptNavigationOptions): TypeScriptNavigationReport {
  if (!Number.isSafeInteger(options.line) || options.line < 1 || !Number.isSafeInteger(options.character) || options.character < 1) {
    throw new Error("Line and character must be positive, 1-based integers.");
  }
  const { projectRoot, fileName, relativeFile } = assertProjectFile(options.projectRoot, options.file);
  const ts = loadProjectTypeScript(projectRoot);
  const configPath = ts.findConfigFile(projectRoot, ts.sys.fileExists, "tsconfig.json");
  if (!configPath) throw new Error("TypeScript navigation requires a project tsconfig.json.");
  const config = ts.readConfigFile(configPath, ts.sys.readFile);
  if (config.error) throw new Error(typeScriptDiagnosticsText(ts, [config.error]));
  const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, path.dirname(configPath), undefined, configPath);
  if (parsed.errors.length > 0) throw new Error(typeScriptDiagnosticsText(ts, parsed.errors));

  const sourceText = ts.sys.readFile(fileName);
  if (sourceText === undefined) throw new Error(`Could not read the requested TypeScript file: ${relativeFile}`);
  const scriptExtension = path.extname(fileName).toLowerCase();
  if (![".ts", ".tsx", ".mts", ".cts", ".js", ".jsx", ".mjs", ".cjs"].includes(scriptExtension)) {
    throw new Error("TypeScript navigation supports TypeScript and JavaScript source files only.");
  }
  const sourceFile = ts.createSourceFile(fileName, sourceText, ts.ScriptTarget.Latest, true);
  const lineStarts = sourceFile.getLineStarts();
  if (options.line > lineStarts.length) {
    throw new Error("The requested line is outside the source file.");
  }
  const lineStart = lineStarts[options.line - 1]!;
  let lineEnd = options.line < lineStarts.length ? lineStarts[options.line]! - 1 : sourceText.length;
  if (lineEnd > lineStart && sourceText.charCodeAt(lineEnd - 1) === 13) lineEnd -= 1;
  const characterOffset = options.character - 1;
  if (characterOffset > lineEnd - lineStart) throw new Error("The requested character is outside the source line.");
  const lineOffset = lineStart + characterOffset;

  const rootNames = [...new Set([...parsed.fileNames, fileName].map((name) => path.resolve(name)))];
  const host: import("typescript").LanguageServiceHost = {
    getCompilationSettings: () => parsed.options,
    getScriptFileNames: () => rootNames,
    getScriptVersion: () => "1",
    getScriptSnapshot: (name) => {
      const content = ts.sys.readFile(name);
      return content === undefined ? undefined : ts.ScriptSnapshot.fromString(content);
    },
    getCurrentDirectory: () => projectRoot,
    getDefaultLibFileName: (settings) => ts.getDefaultLibFilePath(settings),
    fileExists: ts.sys.fileExists,
    readFile: ts.sys.readFile,
    readDirectory: ts.sys.readDirectory,
    directoryExists: ts.sys.directoryExists,
    getDirectories: ts.sys.getDirectories,
    ...(ts.sys.realpath ? { realpath: ts.sys.realpath } : {}),
    useCaseSensitiveFileNames: () => ts.sys.useCaseSensitiveFileNames
  };
  const service = ts.createLanguageService(host, ts.createDocumentRegistry());
  try {
    const definitions = service.getDefinitionAndBoundSpan(fileName, lineOffset)?.definitions ?? [];
    const quickInfo = service.getQuickInfoAtPosition(fileName, lineOffset);
    const tokenSpan = quickInfo?.textSpan ?? service.getDefinitionAndBoundSpan(fileName, lineOffset)?.textSpan;
    const symbol = tokenSpan ? sourceText.slice(tokenSpan.start, tokenSpan.start + tokenSpan.length) : "";
    const action = options.references ? "references" as const : "definition" as const;
    const selected = options.references
      ? [
          ...definitions.map((definition) => ({
            fileName: definition.fileName,
            textSpan: definition.textSpan,
            name: definition.name,
            kind: definition.kind,
            isDefinition: true
          })),
          ...(service.findReferences(fileName, lineOffset) ?? []).flatMap((group) => group.references.map((reference) => ({
            fileName: reference.fileName,
            textSpan: reference.textSpan,
            name: group.definition.name,
            kind: group.definition.kind,
            isDefinition: reference.isDefinition
          })))
        ]
      : definitions.map((definition) => ({
          fileName: definition.fileName,
          textSpan: definition.textSpan,
          name: definition.name,
          kind: definition.kind
        }));
    const locations = selected.map((location): TypeScriptNavigationLocation | undefined => {
      const source = service.getProgram()?.getSourceFile(location.fileName);
      const start = source?.getLineAndCharacterOfPosition(location.textSpan.start);
      const end = source?.getLineAndCharacterOfPosition(location.textSpan.start + location.textSpan.length);
      const relative = path.relative(projectRoot, location.fileName).replaceAll("\\", "/");
      if (path.isAbsolute(relative) || relative === ".." || relative.startsWith("../")) {
        return undefined;
      }
      return {
        file: relative,
        line: (start?.line ?? 0) + 1,
        character: (start?.character ?? 0) + 1,
        endLine: (end?.line ?? start?.line ?? 0) + 1,
        endCharacter: (end?.character ?? start?.character ?? 0) + 1,
        name: location.name,
        kind: location.kind,
        ...(options.references ? { isDefinition: "isDefinition" in location && location.isDefinition === true } : {})
      };
    }).filter((location): location is TypeScriptNavigationLocation => location !== undefined);
    const uniqueByLocation = new Map<string, TypeScriptNavigationLocation>();
    for (const location of locations) {
      const key = `${location.file}:${location.line}:${location.character}:${location.endLine}:${location.endCharacter}`;
      const existing = uniqueByLocation.get(key);
      uniqueByLocation.set(key, existing?.isDefinition || location.isDefinition
        ? { ...location, isDefinition: true }
        : location);
    }
    const uniqueLocations = [...uniqueByLocation.values()];
    return {
      schemaVersion: 1,
      command: "code-intelligence-navigate",
      language: "typescript",
      action,
      projectRoot,
      file: relativeFile,
      line: options.line,
      character: options.character,
      symbol,
      status: uniqueLocations.length > 0 ? "found" : "not-found",
      locations: uniqueLocations
    };
  } finally {
    service.dispose();
  }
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
  let resolvedModule: string;
  try {
    const projectRequire = createRequire(path.join(projectRoot, "package.json"));
    resolvedModule = projectRequire.resolve("typescript");
  } catch {
    return undefined;
  }
  let packageRoot = path.dirname(resolvedModule);
  while (packageRoot !== path.dirname(packageRoot)) {
    try {
      const metadata = JSON.parse(readFileSync(path.join(packageRoot, "package.json"), "utf8")) as { name?: unknown };
      if (metadata.name === "typescript") break;
    } catch {
      // Keep walking toward the project root until the TypeScript package manifest is found.
    }
    packageRoot = path.dirname(packageRoot);
  }
  const serverPath = path.join(packageRoot, "lib", "tsserver.js");
  if (!existsSync(serverPath)) return undefined;
  let version: string | undefined;
  try {
    const packagePath = path.join(packageRoot, "package.json");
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
