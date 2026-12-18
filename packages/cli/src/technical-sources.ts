/** Curated official references for version-sensitive engineering answers. */
export type TechnicalLanguage = "csharp" | "python" | "rust" | "typescript";

export interface TechnicalSource {
  id: string;
  language: TechnicalLanguage;
  title: string;
  publisher: string;
  url: string;
  authority: "official";
  versionSource: string;
  versionPolicy: "match-project" | "rolling-upstream";
  notes: string;
}

export const TECHNICAL_SOURCES: readonly TechnicalSource[] = [
  {
    id: "typescript-language-service",
    language: "typescript",
    title: "Using the Language Service API",
    publisher: "Microsoft TypeScript",
    url: "https://github.com/microsoft/TypeScript/wiki/Using-the-Language-Service-API",
    authority: "official",
    versionSource: "package.json:dependencies or devDependencies.typescript",
    versionPolicy: "match-project",
    notes: "Check API support against the TypeScript package installed by the project; the wiki may describe the current upstream API."
  },
  {
    id: "typescript-compiler-api",
    language: "typescript",
    title: "Using the Compiler API",
    publisher: "Microsoft TypeScript",
    url: "https://github.com/microsoft/TypeScript/wiki/Using-the-Compiler-API",
    authority: "official",
    versionSource: "package.json:dependencies or devDependencies.typescript",
    versionPolicy: "match-project",
    notes: "Use the compiler version selected by the project lockfile; examples on the wiki can reflect a different release."
  },
  {
    id: "python-language-reference",
    language: "python",
    title: "Python Language Reference",
    publisher: "Python Software Foundation",
    url: "https://docs.python.org/3/",
    authority: "official",
    versionSource: "pyproject.toml:project.requires-python and the active interpreter",
    versionPolicy: "match-project",
    notes: "Replace the documentation version segment with the project's supported Python minor version when a versioned page exists."
  },
  {
    id: "pyright-installation",
    language: "python",
    title: "Pyright installation and language-server options",
    publisher: "Microsoft Pyright",
    url: "https://github.com/microsoft/pyright/blob/main/docs/installation.md",
    authority: "official",
    versionSource: "pyproject.toml tool configuration or the installed pyright package version",
    versionPolicy: "match-project",
    notes: "The upstream guide is rolling; verify options against the project's installed Pyright version."
  },
  {
    id: "rust-book",
    language: "rust",
    title: "The Rust Programming Language",
    publisher: "The Rust Project",
    url: "https://doc.rust-lang.org/stable/book/",
    authority: "official",
    versionSource: "rust-toolchain.toml or rust-toolchain and Cargo.toml:rust-version",
    versionPolicy: "match-project",
    notes: "The stable book is rolling documentation; use the project's toolchain and MSRV to check feature availability."
  },
  {
    id: "cargo-book",
    language: "rust",
    title: "The Cargo Book",
    publisher: "The Rust Project",
    url: "https://doc.rust-lang.org/cargo/",
    authority: "official",
    versionSource: "rust-toolchain.toml or rust-toolchain and the installed Cargo version",
    versionPolicy: "match-project",
    notes: "Use the Cargo version from the selected Rust toolchain; this documentation follows the current stable release."
  },
  {
    id: "rust-analyzer-manual",
    language: "rust",
    title: "rust-analyzer Manual",
    publisher: "rust-analyzer project",
    url: "https://rust-analyzer.github.io/book/",
    authority: "official",
    versionSource: "rust-analyzer executable or editor-managed server version",
    versionPolicy: "rolling-upstream",
    notes: "Confirm editor/server installation and version before relying on a feature described by the current manual."
  },
  {
    id: "dotnet-10-overview",
    language: "csharp",
    title: ".NET 10 overview",
    publisher: "Microsoft Learn",
    url: "https://learn.microsoft.com/en-us/dotnet/core/whats-new/dotnet-10/overview",
    authority: "official",
    versionSource: "global.json, target framework in the project file, and dotnet --version",
    versionPolicy: "match-project",
    notes: "Use the project's SDK selection and target framework; do not infer runtime support from an installed SDK alone."
  },
  {
    id: "roslyn-language-server",
    language: "csharp",
    title: "Roslyn Language Server",
    publisher: "Microsoft Roslyn",
    url: "https://github.com/dotnet/roslyn/tree/main/src/LanguageServer/roslyn-language-server",
    authority: "official",
    versionSource: "global.json, target framework, and the selected Roslyn language-server package",
    versionPolicy: "match-project",
    notes: "The repository documentation is rolling; check the selected SDK and server release for supported features."
  }
];

export function listTechnicalSources(language?: TechnicalLanguage): TechnicalSource[] {
  const languages = new Set<TechnicalLanguage>(["csharp", "python", "rust", "typescript"]);
  if (language && !languages.has(language)) throw new Error(`Unsupported technical source language: ${String(language)}.`);
  return TECHNICAL_SOURCES
    .filter((source) => !language || source.language === language)
    .map((source) => ({ ...source }));
}
