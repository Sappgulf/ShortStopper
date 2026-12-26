// Draws the pictures for the store listing and the homepage from the
// extension's own pages, with sample numbers.
import { chromium } from "playwright";
import { createServer } from "node:http";
import { mkdir, readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".woff2": "font/woff2" };
const server = createServer(async (request, response) => {
  try {
    const path = normalize(new URL(request.url, "http://localhost").pathname);
    const body = await readFile(join(root, path));
    response.writeHead(200, { "content-type": TYPES[extname(path)] || "application/octet-stream" }).end(body);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const scene = `http://127.0.0.1:${server.address().port}/store/scene.html`;
const browser = await chromium.launch({ channel: "chromium" });
await mkdir(join(root, "store/pictures"), { recursive: true });

async function draw(which, { width, height, scale = 1, scheme = "light", css = "", lang = "en" }) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: scheme, locale: lang.replace("_", "-") });
  page.on("pageerror", (error) => { throw error; });
  await page.goto(`${scene}?s=${which}&lang=${lang}`);
  if (css) await page.addStyleTag({ content: css });
  await page.waitForTimeout(1200);
  return page;
}
try {
  for (const [which, width, height] of [["1", 1280, 800], ["2", 1280, 800], ["3", 1280, 800], ["4", 1280, 800], ["5", 1280, 800], ["tile", 440, 280], ["marquee", 1400, 560]]) {
    await (await draw(which, { width, height })).screenshot({ path: join(root, `store/pictures/${which}.png`) });
  }
  const bare = ".frame{transform:none!important;left:0!important;top:0!important;box-shadow:none!important;border-radius:0!important}.copy{display:none}";
  for (const lang of ["en", "es", "fr", "de", "pt_BR"]) {
  const suffix = lang === "en" ? "" : `-${lang.toLowerCase().replace("_", "-")}`;
  for (const scheme of ["light", "dark"]) {
    const page = await draw("3", { width: 1280, height: 800, scale: 2, scheme, lang, css: bare });
    const height = await page.locator("iframe").evaluate((frame) => frame.offsetHeight);
    await page.screenshot({ path: join(root, `site/assets/popup-${scheme}${suffix}.png`), clip: { x: 0, y: 0, width: 348, height } });
    console.log(`popup, ${lang}, ${scheme}: 348 by ${height}`);
  }
  const stats = await draw("4", { width: 1280, height: 800, scale: 1.5, lang, css: `${bare}.frame{width:1180px!important;height:650px!important}` });
  await stats.screenshot({ path: join(root, `site/assets/stats${suffix}.png`), clip: { x: 0, y: 0, width: 1180, height: 626 } });
  }
  const og = await draw("1", { width: 1200, height: 630, css: ".scene{width:1200px!important;height:630px!important}.scene p,.mark{display:none!important}.copy{left:70px!important}.copy h1{font-size:112px!important}.frame{left:790px!important;top:30px!important;transform:scale(1)!important}" });
  await og.screenshot({ path: join(root, "site/assets/og.png") });
} finally {
  await browser.close();
  server.close();
}
