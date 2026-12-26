// Draws the App Store pictures for iPhone and iPad, in every language, from the
// app's own pages with sample numbers. They land in dist/app-store.
import { chromium } from "playwright";
import { createServer } from "node:http";
import { mkdir, readFile, rm } from "node:fs/promises";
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
await rm(join(root, "dist/app-store"), { recursive: true, force: true });

async function draw(which, { width, height, scale = 1, scheme = "light", css = "", lang = "en" }) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, colorScheme: scheme, locale: lang.replace("_", "-") });
  page.on("pageerror", (error) => { throw error; });
  await page.goto(`${scene}?s=${which}&lang=${lang}`);
  if (css) await page.addStyleTag({ content: css });
  await page.waitForTimeout(1200);
  return page;
}
// The largest sizes App Store Connect takes: 6.9-inch iPhone and 13-inch iPad.
const DEVICES = { iphone: { width: 440, height: 956, scale: 3 }, ipad: { width: 1032, height: 1376, scale: 2 } };
try {
  for (const lang of ["en", "es", "fr", "de", "pt_BR"]) {
    for (const [device, size] of Object.entries(DEVICES)) {
      const folder = join(root, "dist/app-store", lang, device);
      await mkdir(folder, { recursive: true });
      for (const n of [1, 2, 3, 4, 5]) {
        const page = await draw(`app${n}`, { ...size, lang });
        await page.screenshot({ path: join(folder, `${n}.png`) });
        await page.close();
      }
    }
    console.log(`App Store pictures, ${lang}: done`);
  }
} finally {
  await browser.close();
  server.close();
}
