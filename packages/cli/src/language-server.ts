import { spawn, type ChildProcess, type SpawnOptions } from "node:child_process";
import { readFile } from "node:fs/promises";
import { existsSync, realpathSync, readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { createMessageConnection, StreamMessageReader, StreamMessageWriter } from "vscode-jsonrpc/node";
import { inspectCodeIntelligence, type CodeIntelligenceOptions, type LanguageServiceId, type TypeScriptNavigationOptions } from "./code-intelligence.js";

export type LspLanguage = Exclude<LanguageServiceId, "typescript">;

export interface LanguageServerNavigationOptions extends TypeScriptNavigationOptions {
  language: LspLanguage;
  /** PATH override for deterministic service discovery. */
  pathValue?: string;
  /** Timeout for each protocol phase, in milliseconds. */
  timeoutMs?: number;
  /** Injectable process launcher, used for protocol tests. */
  spawnProcess?: (executable: string, args: string[], options: SpawnOptions) => ChildProcess;
  /** Injectable server discovery, matching the project's normal capability check. */
  resolveExecutable?: CodeIntelligenceOptions["resolveExecutable"];
}

export interface LanguageServerNavigationLocation {
  file: string;
  line: number;
  character: number;
  endLine: number;
  endCharacter: number;
  name: string;
  kind: string;
  isDefinition?: boolean;
}

export interface LanguageServerNavigationReport {
  schemaVersion: 1;
  command: "code-intelligence-navigate";
  language: LspLanguage;
  action: "definition" | "references";
  projectRoot: string;
  file: string;
  line: number;
  character: number;
  symbol: string;
  status: "found" | "not-found" | "unavailable";
  detail?: string;
  locations: LanguageServerNavigationLocation[];
}

type LspPosition = { line: number; character: number };
type LspRange = { start: LspPosition; end: LspPosition };
type LspLocation = { uri: string; range: LspRange };
type LspLocationLink = {
  targetUri: string;
  targetRange: LspRange;
  targetSelectionRange: LspRange;
};
type LspResult = LspLocation | LspLocationLink | readonly (LspLocation | LspLocationLink)[] | null;

const LANGUAGE_CONFIG: Record<LspLanguage, { names: string[]; args: string[]; label: string; languageId: string }> = {
  python: { names: ["pyright-langserver", "pyright"], args: ["--stdio"], label: "Pyright", languageId: "python" },
  rust: { names: ["rust-analyzer"], args: [], label: "rust-analyzer", languageId: "rust" },
  csharp: {
    names: ["Microsoft.CodeAnalysis.LanguageServer", "roslyn-language-server"],
    args: ["--stdio", "--autoLoadProjects"],
    label: "Roslyn Language Server",
    languageId: "csharp"
  }
};

function assertPosition(line: number, character: number): void {
  if (!Number.isSafeInteger(line) || line < 1 || !Number.isSafeInteger(character) || character < 1) {
    throw new Error("Line and character must be positive, 1-based integers.");
  }
}

function resolveInputFile(projectRootInput: string, fileInput: string): { projectRoot: string; file: string; relativeFile: string } {
  const root = path.resolve(projectRootInput);
  const candidate = path.resolve(root, fileInput);
  const relative = path.relative(root, candidate);
  if (!relative || path.isAbsolute(relative) || relative === ".." || relative.startsWith(`..${path.sep}`)) {
    throw new Error("The code-intelligence file must be inside the project root.");
  }
  let projectRoot: string;
  let file: string;
  try {
    projectRoot = realpathSync(root);
    file = realpathSync(candidate);
  } catch {
    throw new Error(`The requested project file does not exist: ${relative.replaceAll("\\", "/")}`);
  }
  const resolvedRelative = path.relative(projectRoot, file);
  if (!resolvedRelative || path.isAbsolute(resolvedRelative) || resolvedRelative === ".." || resolvedRelative.startsWith(`..${path.sep}`)) {
    throw new Error("The code-intelligence file resolves outside the project root.");
  }
  return { projectRoot, file, relativeFile: resolvedRelative.replaceAll("\\", "/") };
}

function symbolAt(text: string, line: number, character: number): string {
  const lines = text.replaceAll("\r\n", "\n").replaceAll("\r", "\n").split("\n");
  const value = lines[line - 1] ?? "";
  const offset = Math.max(0, Math.min(value.length, character - 1));
  const token = /[\p{L}_$][\p{L}\p{N}_$]*/gu;
  for (const match of value.matchAll(token)) {
    const start = match.index ?? 0;
    const end = start + match[0].length;
    if (start <= offset && offset <= end) return match[0];
  }
  return "";
}

function timeout<T>(promise: Promise<T>, timeoutMs: number, phase: string): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => {
      timer = setTimeout(() => reject(new Error(`The language server timed out during ${phase}.`)), timeoutMs);
      timer.unref?.();
    })
  ]).finally(() => { if (timer) clearTimeout(timer); });
}

function asLocations(result: LspResult): Array<{ uri: string; range: LspRange }> {
  const values = result === null ? [] : Array.isArray(result) ? result : [result];
  return values.flatMap((value) => {
    if (!value || typeof value !== "object") return [];
    if ("targetUri" in value) return [{ uri: value.targetUri, range: value.targetSelectionRange ?? value.targetRange }];
    if ("uri" in value && "range" in value) return [{ uri: value.uri, range: value.range }];
    return [];
  });
}

function locationKey(location: { uri: string; range: LspRange }): string {
  return `${location.uri}:${location.range.start.line}:${location.range.start.character}:${location.range.end.line}:${location.range.end.character}`;
}

async function locationsForProject(
  projectRoot: string,
  locations: readonly { uri: string; range: LspRange }[],
  symbol: string,
  definitions: ReadonlySet<string>,
  references: boolean
): Promise<LanguageServerNavigationLocation[]> {
  const unique = new Map<string, LanguageServerNavigationLocation>();
  for (const location of locations) {
    let file: string;
    try {
      const url = new URL(location.uri);
      if (url.protocol !== "file:") continue;
      const resolved = realpathSync(fileURLToPath(url));
      const relative = path.relative(projectRoot, resolved);
      if (!relative || path.isAbsolute(relative) || relative === ".." || relative.startsWith(`..${path.sep}`)) continue;
      file = relative.replaceAll("\\", "/");
    } catch {
      continue;
    }
    const range = location.range;
    if (!range || !Number.isSafeInteger(range.start?.line) || !Number.isSafeInteger(range.start?.character) ||
        !Number.isSafeInteger(range.end?.line) || !Number.isSafeInteger(range.end?.character) ||
        range.start.line < 0 || range.start.character < 0 || range.end.line < 0 || range.end.character < 0) continue;
    const item: LanguageServerNavigationLocation = {
      file,
      line: range.start.line + 1,
      character: range.start.character + 1,
      endLine: range.end.line + 1,
      endCharacter: range.end.character + 1,
      name: symbol || path.basename(file),
      kind: "symbol",
      ...(references ? { isDefinition: definitions.has(locationKey(location)) } : {})
    };
    const key = `${item.file}:${item.line}:${item.character}:${item.endLine}:${item.endCharacter}`;
    unique.set(key, item);
  }
  return [...unique.values()].sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line || a.character - b.character);
}

function closeChild(child: ChildProcess): Promise<void> {
  if (child.exitCode !== null || child.signalCode !== null) return Promise.resolve();
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      resolve();
    }, 750);
    timer.unref?.();
    child.once("exit", () => { clearTimeout(timer); resolve(); });
    child.kill();
  });
}

/** Resolve the standard .NET global-tool shim directly, without starting cmd.exe. */
function resolveWindowsToolShim(executable: string, platform: NodeJS.Platform): string {
  if (platform !== "win32" || !/\.cmd$/i.test(executable)) return executable;
  let contents: string;
  try {
    contents = readFileSync(executable, "utf8");
  } catch {
    throw new Error("The Windows language-server command shim could not be read.");
  }
  const match = contents.match(/^\s*"%~dp0(\.store\\[^"\r\n]+\.exe)"\s+%\*\s*$/im);
  if (!match?.[1]) throw new Error("The Windows language-server shim is not a supported .NET tool launcher.");
  const relativeTarget = match[1];
  const target = path.resolve(path.dirname(executable), relativeTarget.replaceAll("\\", path.sep));
  const storeRoot = path.resolve(path.dirname(executable), ".store") + path.sep;
  if (!target.toLowerCase().startsWith(storeRoot.toLowerCase()) || !existsSync(target)) {
    throw new Error("The Windows language-server shim target is missing or outside its tool store.");
  }
  return target;
}

/** Navigate through an installed language server, without downloading or installing one. */
export async function navigateLanguageServerSymbol(options: LanguageServerNavigationOptions): Promise<LanguageServerNavigationReport> {
  assertPosition(options.line, options.character);
  const language = options.language;
  const config = LANGUAGE_CONFIG[language];
  if (!config) throw new Error(`Unsupported language server language: ${String(language)}.`);
  const { projectRoot, file, relativeFile } = resolveInputFile(options.projectRoot, options.file);
  const extension = path.extname(file).toLowerCase();
  const allowedExtensions: Record<LspLanguage, string[]> = {
    python: [".py", ".pyi"],
    rust: [".rs"],
    csharp: [".cs"]
  };
  if (!allowedExtensions[language].includes(extension)) {
    throw new Error(`${config.label} navigation does not support ${extension || "extensionless"} files.`);
  }
  const source = await readFile(file, "utf8");
  if (Buffer.byteLength(source, "utf8") > 4 * 1024 * 1024) {
    throw new Error("The code-intelligence source file exceeds the 4 MiB navigation limit.");
  }
  const lineText = source.replaceAll("\r\n", "\n").replaceAll("\r", "\n").split("\n")[options.line - 1];
  if (lineText === undefined || options.character - 1 > lineText.length) {
    throw new Error("The requested line or character is outside the source file.");
  }
  const pathValue = options.pathValue ?? process.env.PATH ?? "";
  const inspected = inspectCodeIntelligence(projectRoot, {
    pathValue,
    ...(options.resolveExecutable ? { resolveExecutable: options.resolveExecutable } : {})
  });
  const service = inspected.services.find((candidate) => candidate.id === language);
  const symbol = symbolAt(source, options.line, options.character);
  if (!service || service.status !== "available" || !service.executable) {
    return {
      schemaVersion: 1,
      command: "code-intelligence-navigate",
      language,
      action: options.references ? "references" : "definition",
      projectRoot,
      file: relativeFile,
      line: options.line,
      character: options.character,
      symbol,
      status: "unavailable",
      detail: service?.detail ?? `${config.label} is not available on PATH.`,
      locations: []
    };
  }

  const command = options.spawnProcess ?? spawn;
  const executable = resolveWindowsToolShim(service.executable, process.platform);
  const child = command(executable, config.args, {
    cwd: projectRoot,
    windowsHide: true,
    shell: false,
    stdio: ["pipe", "pipe", "pipe"]
  });
  const timeoutMs = Math.max(250, Math.min(options.timeoutMs ?? 8_000, 30_000));
  const connection = createMessageConnection(new StreamMessageReader(child.stdout!), new StreamMessageWriter(child.stdin!));
  connection.listen();
  // Drain server diagnostics without copying potentially sensitive source paths/content into logs.
  child.stderr?.on("data", () => undefined);
  const rootUri = pathToFileURL(projectRoot + path.sep).toString();
  connection.onRequest("workspace/configuration", (params: { items?: Array<{ section?: string }> }) =>
    (params.items ?? []).map((item) => item.section === "python" || item.section === "python.analysis"
      ? { analysis: { diagnosticMode: "openFilesOnly" } }
      : null));
  connection.onRequest("workspace/workspaceFolders", () => [{ uri: rootUri, name: path.basename(projectRoot) }]);
  connection.onRequest("window/workDoneProgress/create", () => null);
  connection.onRequest("client/registerCapability", () => null);
  let closed = false;
  child.once("error", () => { closed = true; });
  child.once("exit", () => { closed = true; });
  // A server can exit between responding and the client's shutdown/exit writes.
  // Handle the resulting broken pipe so it cannot become an unhandled rejection.
  child.stdin?.on("error", () => { closed = true; });
  try {
    const initialization = await timeout(connection.sendRequest("initialize", {
      processId: process.pid,
      clientInfo: { name: "Flower", version: "0.2.0" },
      locale: "en",
      rootUri,
      workspaceFolders: [{ uri: rootUri, name: path.basename(projectRoot) }],
      capabilities: {
        workspace: { workspaceFolders: true, configuration: true },
        textDocument: {
          definition: { dynamicRegistration: false, linkSupport: true },
          references: { dynamicRegistration: false },
          synchronization: { didOpen: true, didClose: true }
        }
      },
      initializationOptions: language === "python" ? { diagnosticMode: "openFilesOnly" } : undefined
    }), timeoutMs, "initialize") as { capabilities?: { definitionProvider?: boolean | object; referencesProvider?: boolean | object } };
    if (!initialization.capabilities?.definitionProvider) {
      throw new Error(`${config.label} did not advertise definition navigation.`);
    }
    if (options.references && !initialization.capabilities.referencesProvider) {
      throw new Error(`${config.label} did not advertise reference navigation.`);
    }
    await connection.sendNotification("initialized", {});
    const documentUri = pathToFileURL(file).toString();
    await connection.sendNotification("textDocument/didOpen", {
      textDocument: { uri: documentUri, languageId: config.languageId, version: 1, text: source }
    });
    // rust-analyzer completes Cargo project loading asynchronously after didOpen.
    if (language === "rust") await new Promise((resolve) => setTimeout(resolve, 300));
    const position = { line: options.line - 1, character: options.character - 1 };
    const definitionResult = await timeout(connection.sendRequest<LspResult>("textDocument/definition", {
      textDocument: { uri: documentUri },
      position
    }), timeoutMs, "definition");
    const definitionLocations = asLocations(definitionResult);
    const definitionKeys = new Set(definitionLocations.map(locationKey));
    const action = options.references ? "references" as const : "definition" as const;
    const rawLocations = options.references
      ? [
          ...definitionLocations,
          ...asLocations(await timeout(connection.sendRequest<LspResult>("textDocument/references", {
            textDocument: { uri: documentUri },
            position,
            context: { includeDeclaration: true }
          }), timeoutMs, "references"))
        ]
      : definitionLocations;
    const locations = await locationsForProject(projectRoot, rawLocations, symbol, definitionKeys, options.references === true);
    return {
      schemaVersion: 1,
      command: "code-intelligence-navigate",
      language,
      action,
      projectRoot,
      file: relativeFile,
      line: options.line,
      character: options.character,
      symbol,
      status: locations.length > 0 ? "found" : "not-found",
      locations
    };
  } catch (error) {
    if (closed) throw new Error(`${config.label} exited before navigation completed.`);
    throw error instanceof Error ? error : new Error(`${config.label} navigation failed.`);
  } finally {
    if (!closed) {
      try {
        await timeout(connection.sendRequest("shutdown"), Math.min(timeoutMs, 1_000), "shutdown");
        // Servers commonly close their input immediately after shutdown, racing
        // this final lifecycle notification and rejecting its write promise.
        await connection.sendNotification("exit").catch(() => { closed = true; });
      } catch {
        // A language server may have exited after answering its request.
      }
    }
    connection.dispose();
    await closeChild(child);
  }
}
