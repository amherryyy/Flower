import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { readFileSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { spawn, spawnSync } from "node:child_process";

const repositoryRoot = path.resolve(import.meta.dirname, "..");
const temporaryRoot = await mkdtemp(path.join(tmpdir(), "flower-package-smoke-"));
const tarballDirectory = path.join(temporaryRoot, "tarballs");
const installDirectory = path.join(temporaryRoot, "install");
const projectDirectory = path.join(temporaryRoot, "sample-project");
const pythonProjectDirectory = path.join(temporaryRoot, "python-project");
const rustProjectDirectory = path.join(temporaryRoot, "rust-project");
const dotnetProjectDirectory = path.join(temporaryRoot, "dotnet-project");
const updateDirectory = path.join(temporaryRoot, "update-project");
const npmCache = path.join(temporaryRoot, "npm-cache");
const npmCli = process.env.npm_execpath;

function tarballPath(packageMetadata) {
  const filename = `${packageMetadata.name.replace(/^@/, "").replaceAll("/", "-")}-${packageMetadata.version}.tgz`;
  return path.join(tarballDirectory, filename);
}

function run(command, args, cwd) {
  const environment = { ...process.env };
  if (command === "dotnet") delete environment.Platform;
  const result = spawnSync(command, args, {
    cwd,
    env: environment,
    encoding: "utf8",
    windowsHide: true
  });
  if (result.error || result.status !== 0) {
    throw new Error([
      `${command} ${args.join(" ")} failed${result.status === null ? "" : ` with exit code ${result.status}`}`,
      result.stdout,
      result.stderr,
      result.error?.message
    ].filter(Boolean).join("\n"));
  }
  return result.stdout.trim();
}

function runNpm(args, cwd) {
  if (!npmCli) throw new Error("The package smoke check must run through npm so npm_execpath is available.");
  return run(process.execPath, [npmCli, ...args], cwd);
}

function attempt(check, operation, failures) {
  try {
    return operation();
  } catch (error) {
    failures.push(`${check}: ${error instanceof Error ? error.message : String(error)}`);
    return undefined;
  }
}

async function freePort() {
  const server = createServer();
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Could not reserve a local smoke-test port.");
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  return address.port;
}

async function smokePythonApplication(projectRoot) {
  const port = await freePort();
  const child = spawn("uv", ["run", "--no-managed-python", "python", "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", String(port)], {
    cwd: projectRoot,
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"]
  });
  let output = "";
  child.stdout.setEncoding("utf8").on("data", (chunk) => { output += chunk; });
  child.stderr.setEncoding("utf8").on("data", (chunk) => { output += chunk; });
  try {
    const deadline = Date.now() + 15000;
    let lastError;
    while (Date.now() < deadline) {
      if (child.exitCode !== null) throw new Error(`Python app exited early (${child.exitCode}).\n${output}`);
      try {
        const response = await fetch(`http://127.0.0.1:${port}/health`, { signal: AbortSignal.timeout(1000) });
        const body = await response.json();
        if (!response.ok || body.status !== "ok") throw new Error(`Unexpected health response: ${response.status} ${JSON.stringify(body)}`);
        return;
      } catch (error) {
        lastError = error;
        await new Promise((resolve) => setTimeout(resolve, 200));
      }
    }
    throw new Error(`Python app did not become healthy: ${lastError?.message ?? "startup timed out"}\n${output}`);
  } finally {
    if (child.exitCode === null) {
      if (process.platform === "win32" && child.pid !== undefined) {
        spawnSync("taskkill.exe", ["/PID", String(child.pid), "/T", "/F"], { windowsHide: true, stdio: "ignore" });
      } else {
        child.kill();
      }
    }
    await new Promise((resolve) => {
      if (child.exitCode !== null || child.signalCode !== null) return resolve();
      child.once("exit", resolve);
      setTimeout(resolve, 3000).unref();
    });
  }
}

try {
  runNpm(["run", "build"], repositoryRoot);
  run(process.execPath, ["-e", "require('node:fs').mkdirSync(process.argv[1], { recursive: true })", tarballDirectory], repositoryRoot);
  const kernelPackage = JSON.parse(await readFile(path.join(repositoryRoot, "packages/kernel/package.json"), "utf8"));
  const cliPackage = JSON.parse(await readFile(path.join(repositoryRoot, "packages/cli/package.json"), "utf8"));
  const packagePrefix = ["--cache", npmCache];
  runNpm([...packagePrefix, "pack", "--workspace", kernelPackage.name, "--pack-destination", tarballDirectory], repositoryRoot);
  runNpm([...packagePrefix, "pack", "--workspace", cliPackage.name, "--pack-destination", tarballDirectory], repositoryRoot);
  run(process.execPath, ["-e", "require('node:fs').mkdirSync(process.argv[1], { recursive: true })", installDirectory], repositoryRoot);

  runNpm([
    ...packagePrefix,
    "install",
    "--prefix", installDirectory,
    "--no-audit",
    "--no-fund",
    tarballPath(kernelPackage),
    tarballPath(cliPackage)
  ], repositoryRoot);

  const cli = path.join(installDirectory, "node_modules", "@amher", "cli", "dist", "index.js");
  run(process.execPath, [cli, "--version"], installDirectory);
  const initOutput = run(process.execPath, [cli, "init", projectDirectory, "--name", "Package Smoke", "--skip-install"], installDirectory);
  const projectManifestPath = path.join(projectDirectory, ".flower", "project.json");
  let projectManifestBeforeAdd;
  try {
    projectManifestBeforeAdd = await readFile(projectManifestPath, "utf8");
  } catch (error) {
    throw new Error(`Packed CLI init did not leave a readable project manifest. Output: ${initOutput}\n${error instanceof Error ? error.message : String(error)}`);
  }
  run(process.execPath, [cli, "validate", projectDirectory], installDirectory);
  const addOutput = run(process.execPath, [cli, "add", "auth", "--project", projectDirectory], installDirectory);

  let addedProject;
  try {
    addedProject = JSON.parse(await readFile(projectManifestPath, "utf8"));
  } catch (error) {
    throw new Error(`Packed CLI add removed the project manifest. Before add: ${projectManifestBeforeAdd}\nAdd output: ${addOutput}\n${error instanceof Error ? error.message : String(error)}`);
  }
  const addedAuthSource = await readFile(path.join(projectDirectory, "src", "flower", "auth.ts"), "utf8");
  if (addedProject.modules?.auth !== "1.0.0" || !addedAuthSource.includes("flowerAuthModule")) {
    throw new Error("Packed CLI did not apply the auth module to the fixture project.");
  }

  const updateFixture = path.join(repositoryRoot, "tests", "upgrade-scenarios", "0.1-to-0.2", "source");
  await cp(updateFixture, updateDirectory, { recursive: true });

  const releasePackage = path.join(repositoryRoot, "releases", "0.2.0");
  const planOutput = JSON.parse(run(process.execPath, [
    cli, "update", "--plan", "--release-package", releasePackage, "--project", updateDirectory, "--json"
  ], installDirectory));
  if (planOutput.plan?.state !== "apply") throw new Error("Packed CLI did not produce an applicable update plan.");
  run(process.execPath, [
    cli, "update", "--apply", planOutput.plan.planId, "--approve", "framework-update", "--project", updateDirectory, "--json"
  ], installDirectory);
  const updatedProject = JSON.parse(await readFile(path.join(updateDirectory, ".flower", "project.json"), "utf8"));
  const updatedLock = JSON.parse(await readFile(path.join(updateDirectory, ".flower", "lock.json"), "utf8"));
  const updatedAuth = JSON.parse(await readFile(path.join(updateDirectory, ".flower", "auth.json"), "utf8"));
  const updatedRuntime = await readFile(path.join(updateDirectory, "src", "flower", "runtime.ts"), "utf8");
  if (
    updatedProject.flower?.version !== "0.2.0" || updatedProject.modules?.auth !== "2.0.0" ||
    updatedLock.flowerVersion !== "0.2.0" || updatedLock.modules?.auth !== "2.0.0" ||
    updatedAuth.magicLink !== true || !updatedRuntime.includes('frameworkVersion = "0.2.0"') ||
    !updatedRuntime.includes('projectBanner = "customized by the project"')
  ) throw new Error("Packed CLI did not transactionally apply the release fixture update and preserve project-owned content.");

  run(process.execPath, [cli, "init", pythonProjectDirectory, "--name", "Python Package Smoke", "--id", "python-package-smoke", "--template", "python-fastapi", "--git"], installDirectory);
  run("git", ["add", "-A"], pythonProjectDirectory);
  run("git", ["-c", "user.name=Flower Package Smoke", "-c", "user.email=flower-package-smoke@example.invalid", "commit", "-m", "fixture"], pythonProjectDirectory);
  run(process.execPath, [cli, "knowledge", "index", "--project", pythonProjectDirectory], installDirectory);
  const knowledgeSearch = JSON.parse(run(process.execPath, [cli, "knowledge", "search", "--project", pythonProjectDirectory, "--query", "FastAPI health endpoint", "--json"], installDirectory));
  if (
    knowledgeSearch.stale !== false ||
    !knowledgeSearch.hits.some(({ path: hitPath, excerpt }) => hitPath === "app/main.py" && excerpt.includes('@app.get("/health")'))
  ) throw new Error("Packed CLI did not index the Python template and return a fresh, source-cited health endpoint result.");
  run(process.execPath, [cli, "skills", "sync", "--project", pythonProjectDirectory], installDirectory);
  const installedCodexSkill = await readFile(path.join(pythonProjectDirectory, ".agents", "skills", "flower-implement-feature", "SKILL.md"), "utf8");
  const installedProjectUnderstanding = await readFile(path.join(pythonProjectDirectory, ".agents", "skills", "flower-understand-project", "SKILL.md"), "utf8");
  const installedProjectKnowledge = await readFile(path.join(pythonProjectDirectory, ".agents", "skills", "flower-project-knowledge", "SKILL.md"), "utf8");
  const installedRetrievalEvaluation = await readFile(path.join(pythonProjectDirectory, ".agents", "skills", "flower-evaluate-retrieval", "SKILL.md"), "utf8");
  const installedCodeIntelligence = await readFile(path.join(pythonProjectDirectory, ".agents", "skills", "flower-code-intelligence", "SKILL.md"), "utf8");
  const installedEngineeringAutomation = await readFile(path.join(pythonProjectDirectory, ".agents", "skills", "flower-engineering-automation", "SKILL.md"), "utf8");
  const installedSecurityReview = await readFile(path.join(pythonProjectDirectory, ".agents", "skills", "flower-security-review", "SKILL.md"), "utf8");
  const installedWebDesign = await readFile(path.join(pythonProjectDirectory, ".agents", "skills", "flower-web-design", "SKILL.md"), "utf8");
  const installedDesignIntelligence = await readFile(path.join(pythonProjectDirectory, ".agents", "skills", "flower-web-design", "references", "design-intelligence.md"), "utf8");
  const installedRetrievalEvaluator = path.join(pythonProjectDirectory, ".agents", "skills", "flower-evaluate-retrieval", "scripts", "evaluate-retrieval.mjs");
  const skillState = JSON.parse(await readFile(path.join(pythonProjectDirectory, ".flower", "generated", "agent-skills.json"), "utf8"));
  const expectedSkillIds = [
    "flower-fix-bug",
    "flower-implement-feature",
    "flower-project-knowledge",
    "flower-test-and-verify",
    "flower-evaluate-retrieval",
    "flower-code-intelligence",
    "flower-engineering-automation",
    "flower-security-review",
    "flower-understand-project",
    "flower-web-design"
  ].sort();
  if (
    !installedCodexSkill.includes("# Implement a Feature") ||
    !installedCodexSkill.includes("Do not use for a one-file change with an obvious implementation") ||
    !installedProjectUnderstanding.includes("flower adopt . --inspect --json") ||
    !installedProjectUnderstanding.includes(".flower/project.json") ||
    !installedProjectUnderstanding.includes(".flower/adoption.json") ||
    !installedRetrievalEvaluation.includes("recall@k") ||
    !installedRetrievalEvaluation.includes("unsupported questions") ||
    !installedCodeIntelligence.includes("Trace Code with Language Intelligence") ||
    !installedEngineeringAutomation.includes("# Run Engineering Tasks Safely") ||
    !installedEngineeringAutomation.includes("flower engineering verify --project . --json") ||
    !installedSecurityReview.includes("Review Application Security") ||
    !installedSecurityReview.includes("exploit path") ||
    !installedWebDesign.includes("Design and Verify Web Interfaces") ||
    !installedDesignIntelligence.includes("Common patterns and familiar typefaces are allowed when they fit the audience and improve comprehension.") ||
    !installedProjectKnowledge.includes("flower knowledge search") ||
    JSON.stringify(skillState.skills.map(({ id }) => id)) !== JSON.stringify(expectedSkillIds)
  ) {
    throw new Error("Packed CLI did not install the verified Codex skill set into the Python fixture project.");
  }
  const retrievalGold = path.join(temporaryRoot, "retrieval-gold.jsonl");
  const retrievalCurrent = path.join(temporaryRoot, "retrieval-current.jsonl");
  const retrievalBaseline = path.join(temporaryRoot, "retrieval-baseline.jsonl");
  await Promise.all([
    writeFile(retrievalGold, [
      JSON.stringify({ queryId: "paraphrase", category: "paraphrase", relevantSourceIds: ["source-b"] }),
      JSON.stringify({ queryId: "unsupported", category: "negative", relevantSourceIds: [] })
    ].join("\n") + "\n"),
    writeFile(retrievalCurrent, [
      JSON.stringify({ queryId: "paraphrase", retrievedSourceIds: ["source-b"] }),
      JSON.stringify({ queryId: "unsupported", retrievedSourceIds: ["source-x"] })
    ].join("\n") + "\n"),
    writeFile(retrievalBaseline, [
      JSON.stringify({ queryId: "paraphrase", retrievedSourceIds: ["source-x"] }),
      JSON.stringify({ queryId: "unsupported", retrievedSourceIds: [] })
    ].join("\n") + "\n")
  ]);
  const retrievalArguments = [
    "--gold", retrievalGold,
    "--run", retrievalCurrent,
    "--baseline", retrievalBaseline,
    "--k", "1",
    "--json"
  ];
  const retrievalEvaluatorUrl = pathToFileURL(installedRetrievalEvaluator).href;
  const retrievalEvaluatorInvocation = `import { main } from ${JSON.stringify(retrievalEvaluatorUrl)}; process.exitCode = await main(${JSON.stringify(retrievalArguments)});`;
  const retrievalReport = JSON.parse(run(process.execPath, [
    "--input-type=module",
    "--eval",
    retrievalEvaluatorInvocation
  ], pythonProjectDirectory));
  if (
    retrievalReport.candidate.overall.recallAtK !== 1 ||
    retrievalReport.candidate.overall.noEvidenceFalseHitRate !== 1 ||
    retrievalReport.baseline.overall.recallAtK !== 0 ||
    retrievalReport.delta.overall.recallAtK !== 1
  ) throw new Error("Packed retrieval evaluation skill did not execute and compare labeled source rankings correctly.");
  const doctor = JSON.parse(run(process.execPath, [cli, "doctor", pythonProjectDirectory, "--json"], installDirectory));
  const runtimeChecks = new Map(doctor.checks.map(({ id, status }) => [id, status]));
  if (runtimeChecks.get("runtime.package-manager") !== "pass" || runtimeChecks.get("runtime.python") !== "pass") {
    throw new Error("Packed CLI did not validate uv and the system Python runtime for the Python template.");
  }
  const verification = JSON.parse(run(process.execPath, [cli, "verify", pythonProjectDirectory, "--profile", "standard", "--json"], installDirectory));
  const checkStatuses = new Map(verification.checks.map(({ id, status }) => [id, status]));
  for (const check of ["tests", "typecheck", "lint"]) {
    if (checkStatuses.get(check) !== "passed") throw new Error(`Packed Python template ${check} check did not pass.`);
  }
  run("uv", ["run", "--no-managed-python", "python", "-m", "build"], pythonProjectDirectory);
  run(process.execPath, [cli, "validate", pythonProjectDirectory], installDirectory);
  await smokePythonApplication(pythonProjectDirectory);

  const languageFailures = [];
  for (const [template, projectRoot, expectedRuntimeCheck, installCommand, installArgs, buildCommand, buildArgs, command, args] of [
    ["rust-cli", rustProjectDirectory, "runtime.rust", "cargo", ["fetch", "--locked"], "cargo", ["build", "--locked"], "cargo", ["run", "--quiet", "--locked"]],
    ["dotnet-console", dotnetProjectDirectory, "runtime.dotnet", "dotnet", ["restore", "Flower.sln", "--configfile", "NuGet.Config", "--locked-mode"], "dotnet", ["build", "Flower.sln", "--configuration", "Release", "--no-restore", "--warnaserror"], "dotnet", ["run", "--no-build", "--configuration", "Release", "--project", "FlowerApp.csproj"]]
  ]) {
    try {
      run(process.execPath, [cli, "init", projectRoot, "--name", `${template} Package Smoke`, "--id", `${template}-package-smoke`, "--template", template, "--skip-install"], installDirectory);
    } catch (error) {
      languageFailures.push(`${template} initialization: ${error instanceof Error ? error.message : String(error)}`);
      continue;
    }

    attempt(`${template} dependency installation`, () => run(installCommand, installArgs, projectRoot), languageFailures);
    attempt(`${template} doctor`, () => {
      const report = JSON.parse(run(process.execPath, [cli, "doctor", projectRoot, "--json"], installDirectory));
      const checks = new Map(report.checks.map(({ id, status }) => [id, status]));
      if (checks.get("runtime.package-manager") !== "pass" || checks.get(expectedRuntimeCheck) !== "pass") {
        throw new Error("The package manager or language runtime check did not pass.");
      }
    }, languageFailures);
    attempt(`${template} Flower verification`, () => {
      const report = JSON.parse(run(process.execPath, [cli, "verify", projectRoot, "--profile", "standard", "--json"], installDirectory));
      const checks = new Map(report.checks.map(({ id, status }) => [id, status]));
      for (const check of ["tests", "typecheck", "lint"]) {
        if (checks.get(check) !== "passed") throw new Error(`${check} did not pass.`);
      }
    }, languageFailures);
    if (template === "rust-cli") attempt("rust-cli formatting", () => run("cargo", ["fmt", "--all", "--", "--check"], projectRoot), languageFailures);
    if (template === "dotnet-console") attempt("dotnet-console test execution count", () => {
      const resultsDirectory = path.join(projectRoot, "TestResults");
      const resultFile = path.join(resultsDirectory, "FlowerApp.Tests.trx");
      rmSync(resultsDirectory, { recursive: true, force: true });
      run("dotnet", [
        "test", "Flower.sln", "--configuration", "Release", "--no-restore",
        "--results-directory", resultsDirectory,
        "--logger", "trx;LogFileName=FlowerApp.Tests.trx"
      ], projectRoot);
      const trx = readFileSync(resultFile, "utf8");
      const countersTag = trx.match(/<Counters\b[^>]*\/?\s*>/i)?.[0];
      if (!countersTag) throw new Error(`TRX result has no test counters: ${resultFile}`);
      const counters = Object.fromEntries(
        [...countersTag.matchAll(/\b([A-Za-z][A-Za-z0-9]*)="([^"]*)"/g)].map(([, name, value]) => [name.toLowerCase(), Number(value)])
      );
      if (
        !Number.isInteger(counters.total) || counters.total < 1 ||
        !Number.isInteger(counters.executed) || counters.executed < 1 ||
        !Number.isInteger(counters.passed) || counters.passed < 1 ||
        counters.failed !== 0 || counters.error !== 0
      ) {
        throw new Error(`TRX result did not confirm a passing test run: ${countersTag}`);
      }
    }, languageFailures);
    if (template === "dotnet-console") attempt("dotnet-console formatting", () => run("dotnet", ["format", "Flower.sln", "--verify-no-changes", "--no-restore"], projectRoot), languageFailures);
    attempt(`${template} build`, () => run(buildCommand, buildArgs, projectRoot), languageFailures);
    attempt(`${template} runtime`, () => {
      const greeting = run(command, args, projectRoot);
      if (greeting !== "Hello from Flower") throw new Error(`Unexpected application output: ${greeting}`);
    }, languageFailures);
    attempt(`${template} Flower validation`, () => run(process.execPath, [cli, "validate", projectRoot], installDirectory), languageFailures);
  }

  if (languageFailures.length > 0) {
    throw new Error(`Packed language smoke checks failed:\n${languageFailures.map((failure) => `- ${failure}`).join("\n")}`);
  }

  process.stdout.write("Packed CLI installed cleanly, applied a module, transactionally updated a disposable fixture, and initialized, verified, and ran the Python, Rust, and C# templates.\n");
} finally {
  await rm(temporaryRoot, { recursive: true, force: true });
}
