import fs from "node:fs/promises";
import path from "node:path";

const ROOTS = [
  "adapters",
  "content_scripts",
  "core",
  "platform",
  "policy",
  "runtime",
  "storage",
  "ui"
];

const NETWORK_PATTERNS = [
  // Two exceptions: the font files inside the extension itself, and the quick
  // fixes, checked below.
  /fetch\s*\((?!getRuntimeUrl\(`assets\/fonts\/|FIXES_URL, \{ credentials: "omit", referrerPolicy: "no-referrer")/,
  /XMLHttpRequest/,
  /navigator\.sendBeacon/,
  /sendBeacon\s*\(/,
  /WebSocket/,
  /EventSource/,
  /chrome\.runtime\.sendMessageExternal/,
  /chrome\.runtime\.connectExternal/
];

async function listFiles(dir) {
  const out = [];
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...await listFiles(full));
    } else if (entry.isFile() && /\.(js|mjs|html|css)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

async function main() {
  const files = [];
  for (const root of ROOTS) {
    try {
      files.push(...await listFiles(root));
    } catch {}
  }

  const hits = [];
  for (const file of files) {
    const text = await fs.readFile(file, "utf8");
    for (const pattern of NETWORK_PATTERNS) {
      if (pattern.test(text)) {
        hits.push({ file, pattern: pattern.toString() });
      }
    }
  }

  // Quick fixes: one address, one place, after asking whether the switch is on, and off by default.
  const fixes = await fs.readFile("adapters/chrome/fixes.js", "utf8");
  const uses = (await Promise.all(files.map((file) => fs.readFile(file, "utf8")))).join("\n").match(/fetch\s*\(FIXES_URL/g) || [];
  const settings = await fs.readFile("storage/settings.js", "utf8");
  if (uses.length !== 1 ||
      !fixes.includes('const FIXES_URL = "https://short-stopper.vercel.app/fixes.json";') ||
      !(fixes.indexOf("if (!quickFixes) return") > 0 && fixes.indexOf("if (!quickFixes) return") < fixes.indexOf("fetch(")) ||
      !settings.includes("quickFixes: false")) {
    hits.push({ file: "adapters/chrome/fixes.js", pattern: "quick fixes must stay one address, asked for only when switched on" });
  }

  if (hits.length) {
    console.error("privacy-check: unexpected network APIs found");
    hits.forEach((hit) => console.error(`- ${hit.file}: ${hit.pattern}`));
    process.exit(1);
  }

  console.log("privacy-check: ok");
}

main().catch((err) => {
  console.error("privacy-check: failed", err);
  process.exit(1);
});
