// Bundles the two files a browser loads directly: the extension's content
// script and the homepage's script. --check fails when either is out of date.
import { build } from "esbuild";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const BUNDLES = [
  // Left readable on purpose: store reviewers read this file.
  { from: "adapters/chrome/content.js", to: "adapters/chrome/generated/content.js", minify: false },
  { from: "site-src/checker.js", to: "site/app.js", minify: true }
];

for (const { from, to, minify } of BUNDLES) {
  const result = await build({
    absWorkingDir: fileURLToPath(root),
    entryPoints: [from],
    format: "iife",
    target: ["chrome121", "safari18"],
    bundle: true,
    minify,
    legalComments: "inline",
    banner: { js: `// Generated from ${from} by npm run build. Do not edit.` },
    write: false
  });
  const bundled = result.outputFiles[0].text;
  const output = new URL(to, root);
  if (process.argv.includes("--check")) {
    if ((await readFile(output, "utf8")) !== bundled) throw Error(`${to} is stale. Run npm run build.`);
  } else {
    await mkdir(new URL(".", output), { recursive: true });
    await writeFile(output, bundled);
  }
}
