// Opens the real sites, signed out, and checks that feeds are still stopped.
// Sites often answer a robot with a login, consent or error page. That says
// nothing about ShortStopper, so it is reported but isn't a failure.
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import { mkdtemp, rm } from "node:fs/promises";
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
const root = process.argv[2] || fileURLToPath(new URL("../", import.meta.url));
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
} finally {
  await browser.close();
  await rm(profile, { recursive: true, force: true });
}
if (failures.length) {
  console.error(`${failures.length} failed`);
  process.exitCode = 1;
}
