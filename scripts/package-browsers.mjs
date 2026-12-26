// Builds the packages for other browsers from the Chrome Web Store package, so
// every browser gets the same tested files. Only the manifest differs.
//   node scripts/package-browsers.mjs            Edge and Firefox ZIPs, and the folder Safari is built from
import { execFileSync } from "node:child_process";
import { copyFile, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { forFirefox, forSafari } from "./manifests.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const run = (command, args, cwd = root) => execFileSync(command, args, { cwd, stdio: ["ignore", "ignore", "inherit"] });
const { version } = JSON.parse(await readFile(`${root}manifest.json`, "utf8"));
const chrome = `${root}dist/ShortStopper-${version}-store.zip`;

run("bash", ["scripts/package-chrome.sh", "--store"]);
// Edge takes Chrome's package as it is.
await copyFile(chrome, `${root}dist/ShortStopper-${version}-edge.zip`);

for (const [name, change] of Object.entries({ firefox: forFirefox, safari: forSafari })) {
  const folder = `${root}dist/${name}`;
  await rm(folder, { recursive: true, force: true });
  await mkdir(folder, { recursive: true });
  run("unzip", ["-q", chrome, "-d", folder]);
  const manifest = JSON.parse(await readFile(`${folder}/manifest.json`, "utf8"));
  await writeFile(`${folder}/manifest.json`, `${JSON.stringify(change(manifest), null, 2)}\n`);
}
const firefox = `${root}dist/ShortStopper-${version}-firefox.zip`;
await rm(firefox, { force: true });
run("zip", ["-q", "-X", "-r", firefox, "."], `${root}dist/firefox`);
console.log(`Built Edge and Firefox ${version} in dist/, and dist/safari for scripts/safari.sh`);
