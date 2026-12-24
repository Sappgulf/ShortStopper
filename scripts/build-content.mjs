import { build } from "esbuild";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const output = new URL("adapters/chrome/generated/content.js", root);
const result = await build({
  absWorkingDir: fileURLToPath(root),
  entryPoints: ["adapters/chrome/content.js"],
  format: "iife",
  target: ["chrome121", "safari18"],
  bundle: true,
  // Left readable on purpose: store reviewers read this file.
  minify: false,
  legalComments: "inline",
  banner: { js: "// Generated from adapters/chrome/content.js by npm run build. Do not edit." },
  write: false
});
const bundled = result.outputFiles[0].text;

if (process.argv.includes("--check")) {
  if ((await readFile(output, "utf8")) !== bundled) throw Error("Content script is stale. Run npm run build.");
} else {
  await mkdir(new URL(".", output), { recursive: true });
  await writeFile(output, bundled);
}
