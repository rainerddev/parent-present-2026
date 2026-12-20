import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const publicRoot = join(repositoryRoot, "public");
const dataRoot = join(repositoryRoot, "data");
const siteRoot = join(repositoryRoot, "site");

const eventSnapshot = (await readdir(dataRoot))
  .filter((file) => /^events-.+\.json$/.test(file))
  .sort()
  .at(-1);

if (!eventSnapshot) {
  throw new Error("No event snapshot was found in data/.");
}

await rm(siteRoot, { recursive: true, force: true });
await mkdir(siteRoot, { recursive: true });
await cp(publicRoot, siteRoot, { recursive: true });
await cp(dataRoot, join(siteRoot, "data"), { recursive: true });
await cp(join(repositoryRoot, "pictures"), join(siteRoot, "pictures"), {
  recursive: true,
});

const appPath = join(siteRoot, "app.js");
const appSource = await readFile(appPath, "utf8");
const updatedAppSource = appSource.replace(
  /data\/events-[^"]+\.json/,
  `data/${eventSnapshot}`,
);
await writeFile(appPath, updatedAppSource, "utf8");

console.log(`Built static site in ${siteRoot} using ${eventSnapshot}.`);
