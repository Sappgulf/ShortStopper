// Builds the extension's content script, the homepage's script and the site's
// privacy page. --check fails when one of them is out of date.
import { build } from "esbuild";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const BUNDLES = [
  // Left readable on purpose: store reviewers read this file.
  { from: "adapters/chrome/content.js", to: "adapters/chrome/generated/content.js", minify: false },
  { from: "site-src/checker.js", to: "site/app.js", minify: true }
];

async function put(to, text) {
  const output = new URL(to, root);
  if (process.argv.includes("--check")) {
    if ((await readFile(output, "utf8")) !== text) throw Error(`${to} is stale. Run npm run build.`);
  } else {
    await mkdir(new URL(".", output), { recursive: true });
    await writeFile(output, text);
  }
}

/** Enough Markdown for PRIVACY.md: headings, paragraphs, lists and tables. */
function toHtml(markdown) {
  const inline = (text) => text
    .replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/https:\/\/[^\s)]+[^\s).]/g, (url) => `<a href="${url}">${url}</a>`);
  return markdown.trim().split(/\n{2,}/).map((block) => {
    const heading = block.match(/^(#+) (.*)$/);
    if (heading) return `<h${heading[1].length}>${inline(heading[2])}</h${heading[1].length}>`;
    const lines = block.split("\n");
    if (block.startsWith("- ")) return `<ul>${lines.map((line) => `<li>${inline(line.slice(2))}</li>`).join("")}</ul>`;
    if (block.startsWith("|")) {
      const cells = (line, tag) => `<tr>${line.split("|").slice(1, -1).map((cell) => `<${tag}>${inline(cell.trim())}</${tag}>`).join("")}</tr>`;
      return `<table><thead>${cells(lines[0], "th")}</thead><tbody>${lines.slice(2).map((line) => cells(line, "td")).join("")}</tbody></table>`;
    }
    return `<p>${inline(block)}</p>`;
  }).join("\n");
}

const policy = toHtml(await readFile(new URL("PRIVACY.md", root), "utf8"));
await put("site/privacy.html", (await readFile(new URL("site-src/privacy.html", root), "utf8")).replace("<!-- policy -->", () => policy));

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
  await put(to, result.outputFiles[0].text);
}
