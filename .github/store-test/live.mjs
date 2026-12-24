// Opens the six live sites, signed out, with the packaged extension loaded.
import { chromium } from "playwright";
import { mkdtemp, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
const ext = process.argv[2], out = "out/live"; await mkdir(out, { recursive: true });
const ctx = await chromium.launchPersistentContext(await mkdtemp(join(tmpdir(), "live-")), { channel: "chromium", headless: true, viewport: { width: 1280, height: 800 }, locale: "en-US", args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`] });
const sw = ctx.serviceWorkers()[0] ?? await ctx.waitForEvent("serviceworker", { timeout: 15000 });
const note = (t) => console.log(`::notice::${t.replace(/\n/g, " ")}`);
note(`service worker ${new URL(sw.url()).pathname}; permissions ${await sw.evaluate(() => chrome.permissions.getAll().then((p) => p.permissions.join()))}`);
const set = (v) => sw.evaluate((v) => chrome.storage.sync.set(v), v);
const S = {
  youtube: ["https://www.youtube.com/watch?v=jNQXAC9IVRw", "https://www.youtube.com/shorts/jNQXAC9IVRw", "blockYouTubeShorts"],
  youtubeSearch: ["https://www.youtube.com/results?search_query=cats", "https://www.youtube.com/@YouTube/shorts", "blockYouTubeShorts"],
  instagram: ["https://www.instagram.com/instagram/", "https://www.instagram.com/reels/", "blockInstagramReels"],
  facebook: ["https://www.facebook.com/facebook", "https://www.facebook.com/reel/", "blockFacebookReels"],
  tiktok: ["https://www.tiktok.com/@tiktok", "https://www.tiktok.com/", "blockTikTok"],
  snapchat: ["https://www.snapchat.com/", "https://www.snapchat.com/spotlight", "blockSnapchatSpotlight"],
  pinterest: ["https://www.pinterest.com/ideas/", "https://www.pinterest.com/watch/", "blockPinterestWatch"],
};
async function look(url, name) {
  const p = await ctx.newPage(); let status = "";
  try { status = (await p.goto(url, { waitUntil: "domcontentloaded", timeout: 20000 }))?.status(); } catch (e) { status = e.message.split("\n")[0].slice(0, 60); }
  await p.waitForTimeout(4000);
  const r = await p.evaluate(() => ({ on: document.documentElement.dataset.nsEnabled, hidden: document.documentElement.dataset.nsPreblock || "", overlay: !!document.querySelector("#ns-block-overlay[open]"), shelves: [...document.querySelectorAll("ytd-reel-shelf-renderer,grid-shelf-view-model,ytd-rich-shelf-renderer[is-shorts]")].filter((e) => e.offsetHeight > 0).length, shorts: [...document.querySelectorAll('a[href*="/shorts/"]')].filter((e) => e.offsetHeight > 0).length, title: document.title.slice(0, 50), text: (document.body?.innerText || "").replace(/\s+/g, " ").slice(0, 90) })).catch((e) => ({ error: e.message.slice(0, 80) }));
  await p.screenshot({ path: `${out}/${name}.png` }).catch(() => {});
  return { p, line: `${name} | ${status} | ${p.url().slice(0, 110)} | ${JSON.stringify(r)}` };
}
await Promise.all(Object.entries(S).map(async ([id, [normal, blocked]]) => {
  for (const [k, u] of [["normal", normal], ["blocked", blocked]]) { const r = await look(u, `${id}-${k}`);
    if (k === "blocked" && await r.p.locator("#ns-block-allow").isVisible().catch(() => false)) {
      await r.p.locator("#ns-block-allow").click(); await r.p.waitForTimeout(3000);
      r.line += ` | after allow once: ${r.p.url().slice(0, 80)} overlay ${await r.p.locator("#ns-block-overlay").count()} hidden ${await r.p.evaluate(() => document.documentElement.dataset.nsPreblock || "no").catch(() => "?")}`;
      await r.p.screenshot({ path: `${out}/${id}-allowed.png` }).catch(() => {});
    }
    note(r.line); await r.p.close(); }
}));
await set(Object.fromEntries(Object.values(S).map((s) => [s[2], false])));
await Promise.all(Object.entries(S).map(async ([id, [, blocked]]) => { const r = await look(blocked, `${id}-switched-off`); note(r.line); await r.p.close(); }));
note(`counts ${await sw.evaluate(() => chrome.storage.local.get(null).then((x) => JSON.stringify(x).slice(0, 300)))}`);
await ctx.close();
