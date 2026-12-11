import { cp, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const repositoryRoot = path.resolve(import.meta.dirname, "..");
const temporaryRoot = await mkdtemp(path.join(tmpdir(), "flower-package-smoke-"));
const tarballDirectory = path.join(temporaryRoot, "tarballs");
const installDirectory = path.join(temporaryRoot, "install");
const projectDirectory = path.join(temporaryRoot, "sample-project");
const updateDirectory = path.join(temporaryRoot, "update-project");
const npmCache = path.join(temporaryRoot, "npm-cache");
const npmCli = process.env.npm_execpath;

function tarballPath(packageMetadata) {
  const filename = `${packageMetadata.name.replace(/^@/, "").replaceAll("/", "-")}-${packageMetadata.version}.tgz`;
  return path.join(tarballDirectory, filename);
}

function run(command, args, cwd) {
  const result = spawnSync(command, args, {
    cwd,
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
  run(process.execPath, [cli, "init", projectDirectory, "--name", "Package Smoke", "--skip-install"], installDirectory);
  run(process.execPath, [cli, "validate", projectDirectory], installDirectory);
  run(process.execPath, [cli, "add", "auth", "--project", projectDirectory], installDirectory);

  const addedProject = JSON.parse(await readFile(path.join(projectDirectory, ".flower", "project.json"), "utf8"));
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

  process.stdout.write("Packed CLI installed cleanly, applied a module, and transactionally updated a disposable fixture.\n");
} finally {
  await rm(temporaryRoot, { recursive: true, force: true });
}
