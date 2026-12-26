// Opens the real sites, signed out, and checks that feeds are still stopped.
// Sites often answer a robot with a login, consent or error page. That says
// nothing about ShortStopper, so it is reported but isn't a failure.
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { classifyRoute } from "../policy/route_policy.js";
import { siteFromHost } from "../policy/shortform.js";

const FEEDS = [
  "https://www.youtube.com/shorts",
  "https://www.instagram.com/reels/",
  "https://www.tiktok.com/foryou",
  "https://www.facebook.com/reel/",
  "https://www.snapchat.com/spotlight",
  "https://www.pinterest.com/watch/"
];
// Chrome's question about an optional site can't be answered here, so a copy has the access from the start.
const root = await mkdtemp(join(tmpdir(), "shortstopper-copy-"));
await cp(process.argv[2] || fileURLToPath(new URL("../", import.meta.url)), root, { recursive: true, filter: (path) => !/[\\/](node_modules|\.git|dist|site)$/.test(path) });
const manifest = JSON.parse(await readFile(join(root, "manifest.json"), "utf8"));
manifest.host_permissions.push(...manifest.optional_host_permissions.splice(0));
await writeFile(join(root, "manifest.json"), JSON.stringify(manifest));
const profile = await mkdtemp(join(tmpdir(), "shortstopper-live-"));
const browser = await chromium.launchPersistentContext(profile, {
  channel: "chromium",
  headless: true,
  args: [`--disable-extensions-except=${root}`, `--load-extension=${root}`]
});
const failures = [];
const note = (result, what, why) => {
  console.log(`${result.padEnd(8)} ${what}: ${why}`);
  if (result === "FAILED") failures.push(what);
};
try {
  const page = await browser.newPage();
  const open = (url) => page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 }).catch((e) => (/ERR_ABORTED|interrupted/.test(e.message) ? null : e));
  for (const url of FEEDS) {
    const result = await open(url);
    await page.waitForTimeout(4000);
    const now = new URL(page.url());
    const site = siteFromHost(now.hostname);
    if (result instanceof Error) note("skipped", url, "the site didn't answer");
    else if (result?.status() >= 400) note("skipped", url, `the site answered ${result.status()}`);
    else if (await page.locator("#ns-block-overlay").count()) note("ok", url, "covered");
    else if (!site) note("skipped", url, `sent to ${now.hostname}`);
    else if (classifyRoute(site, now.href).action === "block") note("FAILED", url, `still open at ${now.pathname}`);
    else note("ok", url, `went to ${now.pathname}`);
  }

  await open("https://www.youtube.com/results?search_query=cooking+shorts");
  await page.waitForTimeout(5000);
  const videos = await page.locator('a[href^="/watch"]:visible').count();
  const shorts = await page.locator('a[href^="/shorts/"]:visible').count();
  if (!videos) note("skipped", "YouTube search", "no results shown");
  else note(shorts ? "FAILED" : "ok", "YouTube search", `${videos} links to videos, ${shorts} to Shorts`);

  // Posts with a video, on the optional sites that show their pages signed out
  const worker = browser.serviceWorkers()[0] ?? await browser.waitForEvent("serviceworker", { timeout: 12000 });
  await worker.evaluate(() => chrome.storage.sync.set({ blockTwitchClips: true, blockTumblrVideos: true }));
  await page.waitForTimeout(1500);
  for (const [url, selector] of [
    ["https://www.twitch.tv/directory/category/minecraft/clips?range=7d", 'article:has(a[href*="/clip/"])'],
    ["https://www.tumblr.com/explore/trending", "article:has(video)"]
  ]) {
    await open(url);
    await page.waitForTimeout(6000);
    const all = await page.locator(selector).count();
    const seen = await page.locator(`${selector}:visible`).count();
    const on = await page.locator('html[data-ns-hide-videos="true"]').count();
    if (!on && !(await page.locator("article").count())) note("skipped", url, "no page shown");
    else note(seen || !on ? "FAILED" : "ok", url, `now at ${new URL(page.url()).pathname}, ${all} video posts, ${seen} visible`);
  }
} finally {
  await browser.close();
  await rm(root, { recursive: true, force: true });
  await rm(profile, { recursive: true, force: true });
}
if (failures.length) {
  console.error(`${failures.length} failed`);
  process.exitCode = 1;
}
