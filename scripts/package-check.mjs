// Follows every file the manifest, pages, scripts and styles ask for, and fails
// if the package leaves one out.
//   node scripts/package-check.mjs <unzipped folder>
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

const root = resolve(process.argv[2] || ".");
const manifest = JSON.parse(readFileSync(join(root, "manifest.json"), "utf8"));
const seen = new Set();
const missing = [];

function follow(path, from) {
  const file = path.startsWith("/") ? join(root, path) : resolve(from, path);
  if (seen.has(file)) return;
  seen.add(file);
  if (!existsSync(file)) return missing.push(relative(root, file));
  const kind = file.split(".").pop();
  if (!["js", "html", "css"].includes(kind)) return;
  const text = readFileSync(file, "utf8");
  const asked = kind === "js" ? text.matchAll(/(?:\bfrom|\bimport)\s*\(?\s*["'](\.[^"']+)["']/g)
    : kind === "css" ? text.matchAll(/(?:url\(|@import\s+)["']?([^"')\s]+)/g)
      : text.matchAll(/<(?:script|link|img)\b[^>]*?\b(?:src|href)="([^"]+)"/g);
  for (const [, next] of asked) if (!/^(?:data:|https?:|#|chrome-extension:)/.test(next)) follow(next, dirname(file));
  // Pages and files a script opens by their full path in the package.
  if (kind === "js") for (const [, next] of text.matchAll(/["'`]((?:adapters|assets)\/[\w./-]+\.\w+)["'`]/g)) follow(next, root);
}

const background = manifest.background;
for (const path of [
  background.service_worker, ...(background.scripts || []),
  manifest.options_page, manifest.options_ui?.page, manifest.action.default_popup,
  ...Object.values(manifest.action.default_icon), ...Object.values(manifest.icons),
  ...manifest.content_scripts.flatMap(({ js = [], css = [] }) => [...js, ...css]),
  "adapters/chrome/stats/stats.html", "adapters/chrome/welcome/welcome.html",
  `_locales/${manifest.default_locale}/messages.json`
].filter(Boolean)) follow(path, root);

if (missing.length) {
  console.error(`The package leaves out files it needs:\n  ${missing.join("\n  ")}`);
  process.exit(1);
}
console.log(`package check: ok (${seen.size} files)`);
