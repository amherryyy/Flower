import { cp, mkdir, rm } from "node:fs/promises";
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
