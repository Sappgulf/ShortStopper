// Builds the extension's content script, the homepage in every language, its
// script and the site's privacy page. --check fails when one of them is out of date.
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

/** The homepage once for each language: / is English, /es Spanish and so on. */
const read = async (path) => readFile(new URL(path, root), "utf8");
const texts = JSON.parse(await read("site-src/texts.json"));
const page = await read("site-src/index.html");
const { version } = JSON.parse(await read("manifest.json"));
const SITE = "https://short-stopper.vercel.app";
const languages = Object.keys(texts);
const alternates = [...languages.map((lang) => `<link rel="alternate" hreflang="${lang}" href="${SITE}${texts[lang].path}">`), `<link rel="alternate" hreflang="x-default" href="${SITE}/">`].join("\n  ");
for (const lang of languages) {
  const own = JSON.parse(await read(`_locales/${lang === "pt-br" ? "pt_BR" : lang}/messages.json`));
  const suffix = lang === "en" ? "" : `-${lang}`;
  const popup = await readFile(new URL(`site/assets/popup-light${suffix}.png`, root)).catch(() => null);
  const values = {
    ...texts[lang],
    ...Object.fromEntries(Object.entries(texts[lang].script).map(([key, text]) => [`script.${key}`, text])),
    version, suffix,
    popupHeight: popup ? popup.readUInt32BE(20) / 2 : 493,
    demoBlocked: own.blockTitle.message.replace("$1", "TikTok"),
    demoLead: own.swapLead.message,
    demoBack: own.blockBack.message
  };
  const hints = Object.fromEntries(languages.filter((other) => other !== lang).map((other) => [other, texts[other].hint]));
  const fill = (text) => text.replace(/\{\{([\w.]+)\}\}/g, (_, key) => {
    if (!(key in values)) throw Error(`${lang}: the homepage has no text for ${key}`);
    return fill(String(values[key]));
  });
  await put(`site/${lang === "en" ? "index" : lang}.html`, fill(page)
    .replace("<!-- languages -->", () => alternates)
    .replace("<!-- texts -->", () => JSON.stringify({ ...texts[lang].script, hints }).replace(/</g, "\\u003c"))
    .replace("<!-- language links -->", () => languages.map((other) => `<a href="${texts[other].path}" hreflang="${other}" lang="${other}"${other === lang ? ' aria-current="page"' : ""}>${texts[other].langName}</a>`).join("")));
}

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
