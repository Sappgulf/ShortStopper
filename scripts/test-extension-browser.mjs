// Runs the unpacked extension in a clean Chromium profile. Every supported site
// is answered with a local page, so no login and no network is needed.
//   node scripts/test-extension-browser.mjs [extension folder]
// SHORTSTOPPER_CAPTURE_DIR=folder also saves pictures of each page.
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";

const extension = process.argv[2] || fileURLToPath(new URL("../", import.meta.url));
const captures = process.env.SHORTSTOPPER_CAPTURE_DIR;
const profile = await mkdtemp(join(tmpdir(), "shortstopper-test-"));
const HOSTS = /^https:\/\/([a-z]+\.)?(youtube|instagram|facebook|tiktok|snapchat|pinterest|reddit|x|linkedin|threads|tumblr|twitch)\.(com|tv)\//;

const shell = (body) => `<!DOCTYPE html><title>Local test page</title><main><h1>Normal site content</h1>${body}</main>`;
function pageFor(url) {
  const { hostname, pathname } = new URL(url);
  if (hostname.endsWith("youtube.com")) {
    if (pathname === "/") return shell('<ytd-browse page-subtype="home"><ytd-rich-grid-renderer id="feed">Suggestions</ytd-rich-grid-renderer></ytd-browse>');
    const player = pathname === "/watch" ? '<div class="html5-video-player"><div class="ytp-endscreen-content" id="endscreen">More videos</div><button class="ytp-autonav-toggle-button" aria-checked="true" id="autoplay">Autoplay</button></div><div class="new-shelf" id="slipped">A new kind of shelf</div>' : "";
    const owner = pathname.startsWith("/shorts/friend") ? "@friend" : "@stranger";
    const reel = pathname.startsWith("/shorts/") ? `<yt-reel-channel-bar-view-model><a href="/${owner}">${owner}</a></yt-reel-channel-bar-view-model>` : "";
    const about = pathname.startsWith("/channel/") ? `<script type="application/json">{"metadata":{"channelMetadataRenderer":{"externalId":"UCabcdefghijklmnopqrstuv","vanityChannelUrl":"http://www.youtube.com/@Friend"}}}</script>` : "";
    return shell(`<a class="yt-simple-endpoint" href="/@friend">A subscription in the sidebar</a>${reel}${about}${player}<a href="/watch?v=abcdefghijk">Normal video</a><ytd-reel-shelf-renderer>Local Shorts shelf</ytd-reel-shelf-renderer>`);
  }
  if (hostname === "x.com") return shell('<article id="words">Words</article><article id="clip">Clip<video></video></article>');
  if (hostname === "www.tumblr.com") return shell('<article id="words">Words</article><article id="clip">Clip<video></video></article>');
  if (hostname === "www.twitch.tv") return shell('<article id="words">Live now</article><article id="clip"><a href="/someone/clip/Name">Clip</a></article>');
  if (hostname === "www.threads.com") return shell('<div data-pressable-container="true" id="words">Words</div><div data-pressable-container="true" id="clip">Clip<video></video></div>');
  if (hostname === "www.linkedin.com") return shell('<div data-urn="urn:li:activity:1" id="words">Words</div><div data-urn="urn:li:activity:2" id="clip">Clip<video></video></div>');
  if (hostname === "www.reddit.com") return shell('<shreddit-post post-type="text" id="words">Words</shreddit-post><shreddit-post post-type="video" id="clip">Clip</shreddit-post>');
  if (hostname === "www.tiktok.com" && pathname === "/@friend") return shell('<a id="theirs" href="/@friend/video/1">Theirs</a> <a id="other" href="/@stranger/video/2">Somebody else</a>');
  if (hostname === "www.instagram.com" && pathname === "/friend/") return shell('<a id="theirs" href="/friend/reel/FRIEND1/">Theirs</a>');
  return shell('<a href="/reels/" id="reels">Reels</a> <a href="/reel/ONE/" id="sent">A reel a friend sent</a>');
}

const launch = (folder, data) => chromium.launchPersistentContext(data, {
  channel: "chromium",
  headless: true,
  deviceScaleFactor: captures ? 2 : 1,
  args: [`--disable-extensions-except=${folder}`, `--load-extension=${folder}`]
});
// YouTube's own switch, which a page script would work
const workSwitches = (context) => context.addInitScript(() => addEventListener("click", (event) => {
  const button = /** @type {HTMLElement} */ (event.target);
  if (button.id === "autoplay") button.setAttribute("aria-checked", String(button.getAttribute("aria-checked") !== "true"));
}));
const answerLocally = (context) => context.route(HOSTS, (route) => route.fulfill({
  status: 200,
  headers: { "content-type": "text/html; charset=utf-8", "content-security-policy": "default-src 'self'; style-src 'self'; script-src 'self'" },
  body: pageFor(route.request().url())
}));

/**
 * Chrome's question about an optional site can't be answered from a test. This
 * runs a copy that has the access from the start, so everything after "Allow"
 * is still the real thing.
 */
async function testOptionalSites() {
  const copy = await mkdtemp(join(tmpdir(), "shortstopper-copy-"));
  const data = await mkdtemp(join(tmpdir(), "shortstopper-test-"));
  let context;
  try {
    await cp(extension, copy, { recursive: true, filter: (path) => !/[\\/](node_modules|\.git|dist|site)$/.test(path) });
    const manifest = JSON.parse(await readFile(join(copy, "manifest.json"), "utf8"));
    manifest.host_permissions.push(...manifest.optional_host_permissions);
    delete manifest.optional_host_permissions;
    await writeFile(join(copy, "manifest.json"), JSON.stringify(manifest));

    context = await launch(copy, data);
    await answerLocally(context);
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent("serviceworker", { timeout: 12000 });
    const options = await context.newPage();
    await options.goto(`chrome-extension://${new URL(worker.url()).host}/adapters/chrome/options/options.html`);
    await options.locator("#blockTikTok:checked").waitFor({ state: "attached" });
    const page = await context.newPage();
    page.setDefaultTimeout(7000);
    for (const [key, feed, post] of [
      ["blockXVideos", "https://x.com/home", "https://x.com/nasa/status/1"],
      ["blockThreadsVideos", "https://www.threads.com/", "https://www.threads.com/@nasa/post/abc"],
      ["blockLinkedInVideos", "https://www.linkedin.com/feed/", "https://www.linkedin.com/feed/update/urn:li:activity:2/"],
      ["blockRedditVideos", "https://www.reddit.com/r/videos/", "https://www.reddit.com/r/videos/comments/abc/title/"],
      ["blockTumblrVideos", "https://www.tumblr.com/dashboard", "https://www.tumblr.com/nasa/836825215662260224/title"],
      ["blockTwitchClips", "https://www.twitch.tv/", "https://www.twitch.tv/someone/clip/Name"]
    ]) {
      const [words, clip] = [page.locator("#words"), page.locator("#clip")];
      await page.goto(feed);
      await page.waitForTimeout(300);
      assert.equal(await page.locator("html[data-ns-enabled]").count(), 0, `${feed}: nothing runs while switched off`);
      await options.locator(`#${key}`).click();
      await clip.waitFor({ state: "hidden" }); // the open tab, without a reload
      assert(await words.isVisible(), feed);
      await page.reload();
      await clip.waitFor({ state: "hidden" });
      await page.goto(post);
      await page.locator('html[data-ns-hide-videos="false"]').waitFor({ state: "attached" });
      assert(await clip.isVisible(), `${post} should show its video`);
      await page.goto(feed);
      await clip.waitFor({ state: "hidden" });
      await options.locator(`#${key}`).click();
      await clip.waitFor();
      await options.locator(`#${key}`).click(); // the same tab gets the script a second time
      await clip.waitFor({ state: "hidden" });
      await options.locator(`#${key}`).click();
      await clip.waitFor();
      await page.waitForTimeout(200);
      assert.deepEqual(await worker.evaluate(() => chrome.scripting.getRegisteredContentScripts()), [], "switched off means not running");
    }
  } finally {
    await context?.close();
    for (const folder of [copy, data]) await rm(folder, { recursive: true, force: true });
  }
}

let browser;
try {
  browser = await launch(extension, profile);
  const errors = [];
  const watch = (page) => page.on("pageerror", (e) => errors.push(`${page.url()}: ${e}`));
  browser.pages().forEach(watch);
  browser.on("page", watch);
  await answerLocally(browser);
  await workSwitches(browser);
  // Everything ShortStopper itself asks the internet for
  const fetched = [];
  let fixList = { version: 1, hide: { youtube: [".new-shelf"] }, block: { youtube: ["/hashtag"] } };
  await browser.route("https://short-stopper.vercel.app/**", (route) => {
    fetched.push(route.request());
    return route.fulfill({ status: 200, headers: { "content-type": "application/json", "access-control-allow-origin": "*" }, body: JSON.stringify(fixList) });
  });

  const worker = browser.serviceWorkers()[0] ?? await browser.waitForEvent("serviceworker", { timeout: 12000 });
  const own = `chrome-extension://${new URL(worker.url()).host}/adapters/chrome`;
  const set = (values) => worker.evaluate((v) => chrome.storage.sync.set(v), values);
  const setLocal = (values) => worker.evaluate((v) => chrome.storage.local.set(v), values);
  const getSync = () => worker.evaluate(() => chrome.storage.sync.get(null));
  const getLocal = () => worker.evaluate(() => chrome.storage.local.get(null));
  const shot = async (page, name) => captures && page.screenshot({ path: join(captures, `${name}.png`), fullPage: true });

  // First run
  let welcome = browser.pages().find((p) => p.url().includes("welcome"));
  welcome ??= await browser.waitForEvent("page", { predicate: (p) => p.url().includes("welcome"), timeout: 8000 });
  await welcome.locator("#blockTikTok:checked").waitFor({ state: "attached" });
  assert.equal(await welcome.locator("#hideAds").isChecked(), false, "ads start off");
  assert.equal(await welcome.locator("#blockXVideos").isChecked(), false, "extra sites start off");
  assert.deepEqual(await worker.evaluate(() => chrome.permissions.getAll().then((p) => p.permissions.sort())), ["scripting", "storage"]);
  assert.equal(await worker.evaluate(() => chrome.permissions.contains({ origins: ["https://x.com/*"] })), false, "no access to extra sites");
  console.log("first run: page opens, extras off and without access");

  const p = await browser.newPage();
  p.setDefaultTimeout(7000);
  p.on("console", (m) => { if (m.type() === "error" && /Denying load|violate.*style-src/i.test(m.text())) errors.push(m.text()); });
  const content = p.getByRole("heading", { name: "Normal site content" });
  const cover = p.locator("#ns-block-overlay");
  const go = (url) => p.goto(url, { waitUntil: "commit" }).catch((e) => { if (!/ERR_ABORTED|interrupted/.test(e.message)) throw e; });
  const ready = (on = true) => p.locator(`html[data-ns-enabled="${on}"]`).waitFor({ state: "attached" });
  // The page is allowed to change its own address, which is what sites do.
  const spa = (path) => p.evaluate((to) => history.pushState({}, "", to), path);

  // Blocked pages and pages that stay
  for (const [origin, normal, blocked, target] of [
    ["https://www.youtube.com", "/results?search_query=music", "/shorts/abcdefghijk", "/watch?v=abcdefghijk"],
    ["https://www.instagram.com", "/someone/", "/reels/", "/"],
    ["https://www.facebook.com", "/groups/example", "/reel/1234", "/"],
    ["https://www.snapchat.com", "/add/example", "/spotlight/abc", "/"],
    ["https://www.pinterest.com", "/pin/1234/", "/watch/", "/"],
    ["https://uk.pinterest.com", "/pin/1234/", "/watch/", "/"]
  ]) {
    await go(origin + normal);
    await ready();
    await content.waitFor();
    assert.equal(p.url(), origin + normal);
    await go(origin + blocked);
    await p.waitForURL(origin + target);
    await content.waitFor();
  }
  console.log("feeds blocked, ordinary pages open, country addresses covered");

  for (const path of ["/@example", "/messages", "/upload", "/legal/privacy-policy"]) {
    await go(`https://www.tiktok.com${path}`);
    await ready();
    assert(await content.isVisible(), `TikTok ${path} should stay open`);
  }
  for (const path of ["/", "/foryou", "/following", "/@example/video/1234"]) {
    await go(`https://www.tiktok.com${path}`);
    await cover.waitFor();
    assert.equal(await content.isVisible(), false, `TikTok ${path} should be covered`);
  }
  assert.equal(await p.evaluate(() => document.activeElement.id), "ns-block-title", "no link or button is boxed on arrival");
  await p.waitForFunction(() => document.fonts.check("800 40px 'ShortStopper Board'") && [...document.fonts].some((font) => font.family.includes("ShortStopper Board") && font.status === "loaded"));
  await shot(p, "blocked");
  await cover.getByRole("button", { name: "Allow for 10 minutes" }).click();
  await content.waitFor();
  console.log("TikTok: feeds covered, messages and upload open, allowing works");

  for (const [from, to] of [
    ["https://www.youtube.com/@example/shorts", "https://www.youtube.com/@example"],
    ["https://www.instagram.com/example/reels/", "https://www.instagram.com/example"]
  ]) {
    await p.goto(from).catch(() => {});
    await p.waitForURL(to);
    await content.waitFor();
  }
  console.log("a channel's Shorts tab opens the channel");

  // A site that changes its address without loading a page
  await go("https://www.instagram.com/someone/");
  await ready();
  const spaStart = Date.now();
  await spa("/reels/");
  await p.waitForURL("https://www.instagram.com/");
  assert(Date.now() - spaStart < 2000, "address changes should be noticed at once");
  console.log("address changes inside a page are noticed");

  // A click on a link to a feed is stopped before the feed is even asked for
  const asked = [];
  p.on("request", (r) => { if (r.isNavigationRequest()) asked.push(new URL(r.url()).pathname); });
  await set({ hideLinks: false });
  await go("https://www.instagram.com/someone/");
  await ready();
  await p.locator("#reels").click();
  await cover.waitFor();
  assert.equal(p.url(), "https://www.instagram.com/someone/");
  assert(!asked.includes("/reels/"), "the click itself should be stopped");
  await cover.getByRole("button", { name: "Go back" }).click();
  await cover.waitFor({ state: "detached" });
  assert.equal(p.url(), "https://www.instagram.com/someone/", "going back returns to the page you were on");
  await set({ singleVideos: "any" });
  for (const path of ["/direct/t/1/", "/direct/t/2/"]) {
    await go(`https://www.instagram.com${path}`);
    await ready();
    await p.locator("#sent").click();
    await p.waitForURL("https://www.instagram.com/reel/ONE/");
    await ready();
    assert(await content.isVisible(), "a video sent in a message opens");
  }
  await set({ hideLinks: true, singleVideos: "off" });
  console.log("clicks: feeds are never loaded, sent videos open from messages");

  // One video, not the next
  await set({ singleVideos: "limit", singleLimit: 1 });
  await go("https://www.instagram.com/reel/ONE/");
  await ready();
  await content.waitFor();
  await p.reload();
  await ready();
  assert(await content.isVisible(), "reloading the same video takes no second one");
  await spa("/reel/TWO/");
  await cover.getByRole("heading", { name: "That was the one video" }).waitFor();
  await go("https://www.instagram.com/someone/");
  await ready();
  await go("https://www.instagram.com/reel/THREE/");
  await cover.getByRole("heading", { name: "No videos left today" }).waitFor();
  assert.equal((await getLocal()).singles.used, 1);
  await set({ singleVideos: "off" });
  console.log("single videos: one opens, the next is stopped, the daily limit holds");

  // YouTube channels, under either of their names
  await set({ channelWhitelist: ["@friend"] });
  await go("https://www.youtube.com/shorts/friend00001");
  await ready(false);
  await content.waitFor();
  assert.equal(p.url(), "https://www.youtube.com/shorts/friend00001");
  await go("https://www.youtube.com/shorts/stranger001");
  await p.waitForURL("**/watch?v=stranger001");
  await go("https://www.youtube.com/channel/UCabcdefghijklmnopqrstuv");
  await ready(false);
  await set({ channelWhitelist: [] });
  console.log("allowed channels: their Shorts open, others don't, handle and ID both match");

  // Pause and hours end by themselves, on a page that is already open
  await go("https://www.youtube.com/watch?v=abcdefghijk");
  await ready();
  const shelf = p.getByText("Local Shorts shelf");
  assert.equal(await shelf.isVisible(), false);
  await setLocal({ pausedUntil: Date.now() + 2500 });
  await ready(false);
  assert(await shelf.isVisible());
  await ready(true);
  assert.equal(await shelf.isVisible(), false);
  const otherDay = (new Date().getDay() + 3) % 7;
  await set({ schedule: { on: true, days: [otherDay], from: "09:00", to: "17:00" } });
  await ready(false);
  await set({ schedule: { on: false, days: [1], from: "09:00", to: "17:00" } });
  await ready(true);
  console.log("pause ends by itself, blocking hours are followed");

  // Videos in ordinary feeds: Chrome has to be asked, and may be told no
  await go("https://x.com/home");
  await content.waitFor();
  assert.equal(await p.locator("html[data-ns-enabled]").count(), 0, "nothing runs on a site without access");
  await welcome.evaluate(() => { chrome.permissions.request = async (asked) => { window.asked = asked; return false; }; });
  await welcome.locator("#blockXVideos").click();
  await welcome.getByText("Without your browser's permission", { exact: false }).waitFor();
  assert.deepEqual(await welcome.evaluate(() => window.asked), { origins: ["https://x.com/*"] });
  assert.equal(await welcome.locator("#blockXVideos").isChecked(), false);
  assert.equal((await getSync()).blockXVideos, false);
  // The setting can arrive from another computer. Here the site is still off.
  await set({ blockXVideos: true });
  await welcome.reload();
  await welcome.locator("#blockTikTok:checked").waitFor({ state: "attached" });
  assert.equal(await welcome.locator("#blockXVideos").isChecked(), false, "a site without access is shown as off");
  await set({ blockXVideos: false });
  await testOptionalSites();
  console.log("ordinary feeds: Chrome is asked first, video posts hidden, opened posts whole, off means gone");

  // Options
  const options = await browser.newPage();
  await options.setViewportSize({ width: 1180, height: 900 });
  await options.goto(`${own}/options/options.html`);
  await options.locator("#enabled:checked").waitFor({ state: "attached" });
  await options.locator("#channelName").fill("https://www.youtube.com/@Some.Channel/videos");
  await options.getByRole("button", { name: "Add channel" }).click();
  await options.getByText("@some.channel", { exact: true }).waitFor();
  const many = Array.from({ length: 500 }, (_, i) => `@a-rather-long-channel-name-${String(i).padStart(3, "0")}`);
  await options.locator("#backup").fill(JSON.stringify({ channelWhitelist: many }));
  await options.getByRole("button", { name: "Restore" }).click();
  await options.getByText("Restored").waitFor();
  assert.equal(await options.locator("#whitelistList li").count(), 500);
  await options.reload();
  await options.locator("#whitelistList li").nth(499).waitFor({ state: "attached" });
  assert(Object.keys(await getSync()).includes("channelWhitelist_1"), "a long list is spread over several items");
  await options.locator("#backup").fill(JSON.stringify({ channelWhitelist: ["@friend"] }));
  await options.getByRole("button", { name: "Restore" }).click();
  await options.waitForFunction(() => document.querySelectorAll("#whitelistList li").length === 1);
  assert(!Object.keys(await getSync()).includes("channelWhitelist_1"), "left-over parts are removed");
  await options.locator("#backup").fill("not a backup");
  await options.getByRole("button", { name: "Restore" }).click();
  await options.getByText("This isn't a ShortStopper backup", { exact: false }).waitFor();
  console.log("options: adding a channel, 500 channels, restore and bad input");

  // Focus lock
  await options.getByLabel("Type a sentence").check();
  await options.getByText("Saved", { exact: true }).waitFor();
  await options.locator("#feedSites #blockTikTok").click();
  await options.getByRole("dialog").getByRole("button", { name: "Keep blocking" }).click();
  await options.getByText("Nothing changed").waitFor();
  assert.equal((await getSync()).blockTikTok, true);
  assert(await options.locator("#blockTikTok").isChecked());
  await options.locator("#blockTikTok").click();
  const typed = options.getByRole("dialog").getByRole("textbox");
  await typed.fill("I choose to stop blocking for no");
  assert(await options.getByRole("button", { name: "Go on" }).isDisabled());
  await typed.fill("i choose to stop blocking for now.");
  await options.getByRole("button", { name: "Go on" }).click();
  await options.getByText("Saved", { exact: true }).waitFor();
  assert.equal((await getSync()).blockTikTok, false);
  await options.locator("#blockTikTok").click(); // stricter: no question
  assert.equal(await options.getByRole("dialog").count(), 0);
  for (let i = 0; i < 50 && !(await getSync()).blockTikTok; i++) await new Promise((r) => setTimeout(r, 40));
  assert.equal((await getSync()).blockTikTok, true);
  // The same hurdle on the block screen, in a fresh tab without an allowance
  const locked = await browser.newPage();
  await locked.goto("https://www.tiktok.com/foryou");
  const lockedCover = locked.locator("#ns-block-overlay");
  await lockedCover.getByRole("button", { name: "Allow for 10 minutes" }).click();
  await lockedCover.getByRole("textbox").fill("I choose to stop blocking for now");
  await shot(locked, "blocked-lock");
  await lockedCover.getByRole("button", { name: "Allow for 10 minutes" }).click();
  await locked.getByRole("heading", { name: "Normal site content" }).waitFor();
  await locked.close();
  await set({ lock: "off" });
  console.log("focus lock: asks when loosening, never when tightening");

  // Popup
  const popup = await browser.newPage();
  await popup.setViewportSize({ width: 348, height: 600 });
  await popup.goto(`${own}/popup/popup.html`);
  await popup.getByText("Blocking on 6 sites").waitFor();
  await popup.locator("#blockPinterestWatch").click();
  await popup.getByText("Blocking on 5 sites").waitFor();
  await popup.locator("#blockPinterestWatch").click();
  await popup.getByRole("button", { name: "1 hour" }).click();
  await popup.getByText(/^Paused\. Back on in (1 h 0 min|59:\d\d)\.$/).waitFor();
  await p.goto("https://www.instagram.com/reels/");
  await ready(false);
  assert.equal(p.url(), "https://www.instagram.com/reels/");
  await popup.getByRole("button", { name: "Start blocking again" }).click();
  await p.waitForURL("https://www.instagram.com/");
  await popup.getByText("Blocking on 6 sites").waitFor();
  assert(await popup.evaluate(() => document.documentElement.scrollHeight) <= 600, "the popup must fit Chrome's 600 pixels");
  console.log("popup: switches, pause and resume");

  // Opened over a YouTube video. A page in a tab can't be over another one, so
  // it is told which tab is open. Everything after that is the real thing.
  await p.goto("https://www.youtube.com/shorts/friend00001");
  await ready(false);
  const over = await browser.newPage();
  await over.setViewportSize({ width: 348, height: 600 });
  await over.addInitScript(() => {
    const query = chrome.tabs.query.bind(chrome.tabs);
    chrome.tabs.query = async () => (await query({})).filter((tab) => tab.url?.includes("youtube.com/"));
  });
  await over.goto(`${own}/popup/popup.html`);
  await over.getByText("Allow Shorts from @friend").waitFor();
  assert(await over.locator("#here #blockYouTubeShorts").isChecked());
  assert(await over.locator("#channelAllowed").isChecked());
  await over.locator("#channelAllowed").click();
  await p.waitForURL("**/watch?v=friend00001");
  assert.deepEqual((await getSync()).channelWhitelist, []);
  assert(await over.evaluate(() => document.documentElement.scrollHeight) <= 600, "the popup must fit with the page's own part too");
  console.log("popup over YouTube: site and channel switches");

  // Today's minutes: closed until opened, the clock runs while watching, then it's over
  const later = async (check, what) => {
    for (let i = 0; i < 100; i++) {
      if (await check()) return;
      await new Promise((r) => setTimeout(r, 80));
    }
    assert.fail(what);
  };
  await p.bringToFront();
  await options.bringToFront();
  await options.locator("#dailyMinutes").selectOption("10");
  await options.locator("#askReason").check();
  await options.locator("#blockMessage").fill("Go practice guitar");
  await options.locator("#blockLink").fill("example.com/chords");
  await options.locator("#blockLink").blur();
  await later(async () => (await getSync()).blockLink === "https://example.com/chords", "the link is saved with https");
  await options.locator("#blockLink").fill("javascript:alert(1)");
  await options.locator("#blockLink").blur();
  await options.getByText("That isn't a web address").waitFor();
  assert.equal((await getSync()).blockLink, "https://example.com/chords", "only web addresses are kept");
  const allowedBefore = (await getLocal()).stats.days[(await getLocal()).blockedDate].allowed;
  await p.bringToFront();
  await go("https://www.instagram.com/reels/");
  await cover.getByRole("link", { name: "Go practice guitar" }).waitFor();
  assert.equal(await cover.locator("#ns-block-own a").getAttribute("href"), "https://example.com/chords");
  await shot(p, "blocked-own");
  await cover.getByRole("button", { name: /^Use today's minutes \(10:00 left\)$/ }).click();
  await shot(p, "blocked-reason");
  await cover.getByRole("button", { name: "Just habit" }).click();
  await content.waitFor();
  assert.equal(p.url(), "https://www.instagram.com/reels/");
  await later(async () => (await getLocal()).allowance?.usedMs >= 4500, "watching uses today's minutes");
  await go("https://www.instagram.com/someone/");
  await ready();
  const used = (await getLocal()).allowance.usedMs;
  assert(used < 15000, `only the time watched counts, not ${used}`);
  await new Promise((r) => setTimeout(r, 1500));
  assert.equal((await getLocal()).allowance.usedMs, used, "the clock stands still outside the feed");
  await go("https://www.instagram.com/reels/");
  await cover.getByRole("button", { name: /^Use today's minutes \(9:\d\d left\)$/ }).waitFor();
  await setLocal({ allowance: { ...(await getLocal()).allowance, usedMs: 10 * 60_000 - 2500 } });
  await p.reload();
  await cover.getByRole("button", { name: /^Use today's minutes/ }).click();
  await cover.getByRole("button", { name: "I'm bored" }).click();
  await content.waitFor();
  await cover.getByRole("heading", { name: "That's your 10 minutes" }).waitFor();
  await shot(p, "blocked-spent");
  assert.equal(await cover.getByRole("button", { name: /minutes/ }).count(), 0, "nothing left to open");
  const today0 = (await getLocal()).stats.days[(await getLocal()).blockedDate];
  assert.deepEqual(today0.reasons, { habit: 1, bored: 1 });
  assert.equal(today0.allowed, allowedBefore, "planned minutes are no break");
  console.log("daily minutes: opened with a reason, only watching counts, closed when used up, own message shown");

  // The popup opens the feed too
  await setLocal({ allowance: { ...(await getLocal()).allowance, usedMs: 60_000 } });
  await go("https://www.youtube.com/watch?v=abcdefghijk");
  await ready();
  const timed = await browser.newPage();
  await timed.setViewportSize({ width: 348, height: 600 });
  await timed.addInitScript(() => {
    const query = chrome.tabs.query.bind(chrome.tabs);
    chrome.tabs.query = async () => (await query({})).filter((tab) => tab.url?.includes("youtube.com/"));
    const create = chrome.tabs.create.bind(chrome.tabs);
    chrome.tabs.create = async (tab) => { window.opened = tab.url; if (!tab.url.includes("github.com")) return create(tab); };
    window.close = () => {};
  });
  await timed.goto(`${own}/popup/popup.html`);
  await timed.getByText("9:00 left today").waitFor();
  await shot(timed, "popup-minutes");
  assert(await timed.evaluate(() => document.documentElement.scrollHeight) <= 600, "the popup must fit with the minutes too");
  await timed.locator("#report").click();
  const report = new URL(await timed.evaluate(() => window.opened));
  assert.equal(report.origin + report.pathname, "https://github.com/Sappgulf/ShortStopper/issues/new");
  assert.match(report.searchParams.get("body"), /^Site: YouTube\nShortStopper: \d+\.\d+\.\d+\nBrowser: \w+ \d+\n/);
  assert(!report.href.includes("abcdefghijk"), "the page's address is never put in the report");
  await timed.getByRole("button", { name: "Open the feed" }).click();
  await shot(timed, "popup-reason");
  await timed.getByRole("button", { name: "I need it for work" }).click();
  await p.waitForURL("https://www.youtube.com/shorts");
  await ready(false);
  await timed.reload();
  await timed.locator("#minutesRow").getByRole("button", { name: "Block again" }).click();
  await cover.waitFor();
  await timed.close();
  console.log("popup: minutes left, open the feed, block again, report without the address");

  // A calm breath, the person's own ideas, and a word before it closes
  await options.bringToFront();
  await options.locator("#dailyMinutes").selectOption("0");
  await options.locator("#askReason").uncheck();
  await options.locator("#swapText").fill("Call Dad");
  await options.getByRole("button", { name: "Add idea" }).click();
  await options.locator("#swapList li").nth(0).waitFor();
  await options.locator("#swapText").fill("Practice guitar");
  await options.locator("#swapLink").fill("example.com/chords");
  await options.getByRole("button", { name: "Add idea" }).click();
  await options.getByText("Practice guitar (example.com)").waitFor();
  await options.getByLabel("One calm breath, 10 seconds").check();
  await later(async () => (await getSync()).lock === "breathe", "the breath is saved");
  const calm = await browser.newPage();
  const calmCover = calm.locator("#ns-block-overlay");
  await calm.goto("https://www.tiktok.com/foryou");
  const idea = calmCover.locator("#ns-block-swap p");
  await idea.waitFor();
  const first = await idea.innerText();
  await calmCover.getByRole("button", { name: "Another idea" }).click();
  assert.notEqual(await idea.innerText(), first);
  const breathing = Date.now();
  await calmCover.locator("#ns-block-allow").click();
  await calmCover.getByText("Breathe in…").waitFor();
  await calm.waitForTimeout(3300);
  await shot(calm, "blocked-breath");
  await calmCover.getByText("…and slowly out.").waitFor();
  await calmCover.locator(".ns-lock-go:enabled").click({ timeout: 12000 });
  assert(Date.now() - breathing > 9000, "ten seconds, not less");
  await calm.getByRole("heading", { name: "Normal site content" }).waitFor();
  const notice = calm.locator("#ns-notice");
  assert.equal(await notice.count(), 0);
  // Nine minutes later
  await calm.evaluate(() => sessionStorage.setItem("ns_bypass", JSON.stringify({ tiktok: { until: Date.now() + 61_500 } })));
  await calm.reload();
  await notice.getByText("One minute left").waitFor();
  await shot(calm, "notice");
  await calm.evaluate(() => sessionStorage.setItem("ns_bypass", JSON.stringify({ tiktok: { until: Date.now() + 1500 } })));
  await calm.reload();
  await calmCover.waitFor();
  assert.equal(await notice.count(), 0, "the word is gone once it has closed");
  console.log("block screen: own ideas, a breath of ten seconds, a word one minute before the end");

  // Hours without breaks: nothing to allow, no pause, and loosening takes a wait
  const everyDay = { on: true, days: [0, 1, 2, 3, 4, 5, 6], from: "00:00", to: "00:00" };
  await setLocal({ pausedUntil: Date.now() + 3_600_000 });
  await set({ strict: everyDay, dailyMinutes: 10 });
  await calm.goto("https://www.tiktok.com/following");
  await calmCover.getByText("No breaks today.").waitFor();
  assert.equal(await calmCover.locator("#ns-block-allow").isVisible(), false);
  await shot(calm, "blocked-strict");
  await popup.bringToFront();
  await popup.reload();
  await popup.getByText("No breaks today.").waitFor();
  await popup.getByText("These are your hours without breaks", { exact: false }).waitFor();
  assert.equal(await popup.locator("#pauseChoices").isVisible(), false);
  await shot(popup, "popup-strict");
  await options.bringToFront();
  await options.reload();
  await options.locator("#strictSwitch:checked").waitFor({ state: "attached" });
  await options.locator("#strictSwitch").click();
  await options.getByRole("dialog").getByText("You can go on in", { exact: false }).waitFor();
  await options.getByRole("dialog").getByRole("button", { name: "Keep blocking" }).click();
  assert.equal((await getSync()).strict.on, true);
  await set({ strict: { ...everyDay, on: false }, lock: "off", swaps: [], dailyMinutes: 0 });
  await setLocal({ pausedUntil: 0 });
  await calm.close();
  console.log("hours without breaks: a pause doesn't count, nothing to allow, no quick way out");

  // Wind-down
  await options.reload();
  await options.locator("#dailyMinutes").selectOption("20");
  await options.locator("#windDown").selectOption("5");
  await options.getByText("Today it's 20 minutes.", { exact: false }).waitFor();
  const ago = new Date(Date.now() - 15 * 86_400_000);
  await set({ windDownFrom: [ago.getFullYear(), ago.getMonth() + 1, ago.getDate()].map((n) => String(n).padStart(2, "0")).join("-") });
  await options.getByText("Today it's 10 minutes.", { exact: false }).waitFor();
  await setLocal({ allowance: null });
  await p.bringToFront();
  await go("https://www.instagram.com/reels/");
  await cover.getByRole("button", { name: "Use today's minutes (10:00 left)" }).waitFor();
  await options.bringToFront();
  await options.locator("#dailyMinutes").selectOption("0");
  await later(async () => (await getSync()).windDown === 0, "no minutes, no wind-down");
  console.log("wind-down: 20 minutes are 10 after two weeks");

  // Somebody's Reels and TikToks
  await options.locator("#creatorName").fill("https://www.tiktok.com/@Friend/video/9");
  await options.getByRole("button", { name: "Add account" }).click();
  await options.getByText("@friend (TikTok)").waitFor();
  await options.locator("#creatorName").fill("@friend");
  await options.getByRole("button", { name: "Add account" }).click();
  await options.getByText("@friend (Instagram)").waitFor();
  const who = await browser.newPage();
  const whoCover = who.locator("#ns-block-overlay");
  const open = who.getByRole("heading", { name: "Normal site content" });
  await who.goto("https://www.tiktok.com/@friend");
  await who.locator("#theirs").click();
  await who.waitForURL("**/@friend/video/1");
  await who.locator('html[data-ns-enabled="false"]').waitFor({ state: "attached" });
  assert(await open.isVisible());
  await who.evaluate(() => history.pushState({}, "", "/@stranger/video/2"));
  await whoCover.waitFor();
  await who.goto("https://www.instagram.com/friend/");
  await who.locator("#theirs").click();
  await who.waitForURL("**/friend/reel/FRIEND1/");
  // Instagram drops the name from the address
  await who.evaluate(() => history.replaceState({}, "", "/reel/FRIEND1/"));
  await who.waitForTimeout(500);
  assert(await open.isVisible());
  assert.equal(new URL(who.url()).pathname, "/reel/FRIEND1/");
  await who.evaluate(() => history.pushState({}, "", "/reel/SOMEONE2/"));
  await whoCover.waitFor(); // this person has words of their own, so the block screen shows
  await who.close();
  await set({ creators: [] });
  console.log("allowed creators: their videos open, also without a name in the address, the next is blocked");

  // YouTube's home feed, end screen and autoplay
  const yt = await browser.newPage();
  await yt.goto("https://www.youtube.com/");
  await yt.locator("#feed").waitFor();
  await options.reload();
  for (const id of ["hideYtHome", "hideYtEnd", "stopYtAutoplay"]) await options.locator(`#${id}`).click();
  await yt.locator("#feed").waitFor({ state: "hidden" });
  await yt.goto("https://www.youtube.com/watch?v=abcdefghijk");
  await yt.locator("#endscreen").waitFor({ state: "hidden" });
  await yt.locator('#autoplay[aria-checked="false"]').waitFor();
  await yt.waitForTimeout(1500);
  assert.equal(await yt.locator("#autoplay").getAttribute("aria-checked"), "false", "pressed once, not back on");
  await set({ hideYtHome: false, hideYtEnd: false, stopYtAutoplay: false });
  await yt.locator("#endscreen").waitFor();
  console.log("YouTube: home feed, end screen and autoplay each follow their switch");

  // Quick fixes: nothing goes online until they are switched on
  assert.deepEqual(fetched, [], "nothing was fetched while the switch was off");
  assert(await yt.locator("#slipped").isVisible());
  await options.locator("#quickFixes").click();
  await yt.locator("#slipped").waitFor({ state: "hidden" });
  assert.equal(fetched.length, 1);
  assert.equal(fetched[0].url(), "https://short-stopper.vercel.app/fixes.json");
  const sent = await fetched[0].allHeaders();
  assert(!sent.cookie && !sent.referer, "nothing about the person goes along");
  await yt.goto("https://www.youtube.com/hashtag/shorts");
  await yt.locator("#ns-block-overlay").waitFor(); // an address the list blocks
  assert.equal(fetched.length, 1, "once a day");
  await yt.goto("https://www.youtube.com/watch?v=abcdefghijk");
  await yt.locator("#slipped").waitFor({ state: "hidden" });
  await options.locator("#quickFixes").click();
  await yt.locator("#slipped").waitFor();
  await later(async () => !("fixes" in (await getLocal())), "switched off, the list is gone");
  await yt.close();
  console.log("quick fixes: off means offline, on fetches one list a day, off again removes it");

  // Setting up in one tap
  await welcome.bringToFront();
  await welcome.reload();
  await welcome.locator('input[value="strict"]').check();
  await later(async () => { const s = await getSync(); return s.lock === "wait" && s.askReason && s.singleVideos === "off"; }, "strict is set");
  await set({ lock: "off", askReason: false });
  await welcome.reload();
  await welcome.locator('input[value="gentle"]').check();
  await later(async () => { const s = await getSync(); return s.dailyMinutes === 20 && s.lock === "breathe" && s.singleVideos === "any"; }, "gentle is set");
  await shot(welcome, "welcome-picked");
  await set({ lock: "off", dailyMinutes: 0, singleVideos: "off" });
  await options.bringToFront();
  await options.reload();
  await options.locator("#enabled:checked").waitFor({ state: "attached" });
  console.log("welcome: a starting point in one tap");

  // Hours of its own for one site
  await options.bringToFront();
  await options.locator("#dailyMinutes").selectOption("0");
  await options.locator("#askReason").uncheck();
  await options.locator("#blockMessage").fill("");
  await options.locator("#blockMessage").blur();
  await options.locator("#blockLink").fill("");
  await options.locator("#blockLink").blur();
  await later(async () => (await getSync()).blockLink === "", "the link is gone");
  await set({ schedule: { on: true, days: [otherDay], from: "09:00", to: "17:00" } });
  await options.locator("#siteHours summary").click();
  await options.locator("#hours-tiktok").selectOption("always");
  await later(async () => (await getSync()).siteSchedules?.tiktok?.on === false, "TikTok is always blocked");
  await options.locator("#hours-instagram").selectOption("own");
  await options.locator("#siteHoursList .own").nth(1).waitFor();
  await shot(options, "options-hours");
  await p.bringToFront();
  await go("https://www.tiktok.com/following");
  await cover.or(content).first().waitFor();
  // Allowed for ten minutes earlier in this tab, so look in a new one.
  const fresh = await browser.newPage();
  await fresh.goto("https://www.tiktok.com/following");
  await fresh.locator("#ns-block-overlay").waitFor();
  await fresh.goto("https://www.youtube.com/watch?v=abcdefghijk");
  await fresh.locator('html[data-ns-enabled="false"]').waitFor({ state: "attached" });
  await fresh.close();
  await set({ siteSchedules: {}, schedule: { on: false, days: [1], from: "09:00", to: "17:00" } });
  console.log("hours per site: TikTok always, others by the shared hours");

  // Keyboard
  await setLocal({ pausedUntil: 0 });
  const badge = () => worker.evaluate(() => chrome.action.getBadgeText({}));
  const press = () => worker.evaluate(() => chrome.commands.onCommand.dispatch("toggle-pause"));
  assert.deepEqual(await worker.evaluate(() => chrome.commands.getAll().then((all) => all.map((c) => c.name).sort())), ["_execute_action", "toggle-pause"]);
  await press();
  await later(async () => (await getLocal()).pausedUntil > Date.now() && (await badge()) === "II", "the shortcut pauses");
  await press();
  await later(async () => !(await getLocal()).pausedUntil && (await badge()) !== "II", "and starts again");
  await set({ lock: "wait" });
  await press();
  await new Promise((r) => setTimeout(r, 300));
  assert(!(await getLocal()).pausedUntil, "the focus lock can't be skipped with the keyboard");
  await set({ lock: "off" });
  console.log("keyboard: pauses, starts again, never past the focus lock");

  // Counts and what is kept
  const kept = await getLocal();
  assert.deepEqual(Object.keys(kept).sort(), ["allowance", "blockedDate", "blockedTotal", "pausedUntil", "singles", "stats"]);
  assert.deepEqual(Object.keys(kept.singles).sort(), ["date", "used"]);
  assert(kept.blockedTotal > 0);
  const today = kept.stats.days[kept.blockedDate];
  for (const key of Object.keys(today.channels)) assert.match(key, /^site:[a-z]+$/);
  assert(today.allowed >= 3, "breaks are noted");
  console.log("only per-site counts are kept");

  const stats = await browser.newPage();
  await stats.setViewportSize({ width: 1180, height: 900 });
  await stats.goto(`${own}/stats/stats.html`);
  await stats.getByRole("rowheader", { name: "Instagram" }).waitFor();

  // The picture is drawn here and can be saved
  await stats.getByRole("button", { name: "Make a picture to share" }).click();
  await stats.waitForFunction(() => document.querySelector("#card").getContext("2d").getImageData(600, 600, 1, 1).data[0] > 200);
  const [saved] = await Promise.all([stats.waitForEvent("download"), stats.getByRole("button", { name: "Save picture" }).click()]);
  assert.match(saved.suggestedFilename(), /^shortstopper-\d{4}-\d\d-\d\d\.png$/);
  await stats.getByRole("button", { name: "Close" }).click();
  assert(await stats.locator("#reasonRows li").count() === 3, "the reasons picked are shown");
  console.log("stats: reasons, picture to share");

  // A pattern, and closing those hours
  await worker.evaluate(async () => {
    const { stats } = await chrome.storage.local.get("stats");
    for (const day of Object.values(stats.days)) delete day.hours; // whatever time this test runs at
    for (let n = 1; n <= 14; n++) {
      const d = new Date(); d.setDate(d.getDate() - n);
      if (d.getDay() % 6 === 0) continue;
      const key = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((x) => String(x).padStart(2, "0")).join("-");
      stats.days[key] = { total: 12, channels: { "site:tiktok": 12 }, hours: { 8: 1, 13: 2, 21: 3, 22: 40, 23: 20 } };
    }
    await chrome.storage.local.set({ stats });
  });
  await stats.reload();
  await stats.locator("#patternText").waitFor();
  assert.match(await stats.locator("#patternText").innerText(), /^95% of your stops .* on weekdays between 9:00\sPM and 12:00\sAM\.$/);
  await stats.locator("#pattern").screenshot(captures ? { path: join(captures, "pattern.png") } : {});
  await stats.getByRole("button", { name: "No breaks at those times" }).click();
  await stats.getByText("Set. No breaks at those times.").waitFor();
  const closedHours = (await getSync()).strict;
  assert(closedHours.on && closedHours.from === "21:00" && closedHours.to === "00:00");
  await set({ strict: { ...closedHours, on: false } });
  console.log("stats: the pattern is found and those hours closed with one button");

  if (captures) {
    const names = { feed: ["youtube", "instagram", "tiktok", "facebook"], ads: ["youtube", "instagram", "facebook"] };
    await worker.evaluate(async ({ names }) => {
      const key = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-"); };
      const days = {};
      for (let n = 0; n < 60; n++) {
        const base = 6 + n * 0.25 + 5 * Math.abs(Math.sin(n * 1.7));
        const channels = Object.fromEntries(names.feed.map((s, i) => [`site:${s}`, Math.round(base / (i + 1.6))]));
        days[key(n)] = { total: Object.values(channels).reduce((a, b) => a + b), channels, ads: Object.fromEntries(names.ads.map((s, i) => [`site:${s}`, Math.round(base / (i + 2))])) };
      }
      days[key(34)].allowed = 1;
      days[key(3)].reasons = { bored: 9, habit: 6, friend: 4, work: 2 };
      await chrome.storage.local.set({ blockedDate: key(0), blockedTotal: days[key(0)].total, stats: { days, since: key(59), oldCountUntil: "" } });
      await chrome.storage.sync.set({ hideAds: true, blockLinkedInVideos: false, blockRedditVideos: false, blockThreadsVideos: false, blockXVideos: false, channelWhitelist: ["@veritasium", "@nasa"] });
    }, { names });
    await p.goto("https://www.youtube.com/shorts/friend00001").catch(() => {});
    await worker.evaluate(() => chrome.storage.sync.set({ channelWhitelist: ["@friend"] }));
    await p.goto("https://www.youtube.com/shorts/friend00001");
    await ready(false);
    for (const scheme of ["light", "dark"]) {
      for (const [name, page] of [["popup", popup], ["popup-here", over], ["options", options], ["stats", stats], ["welcome", welcome]]) {
        await page.emulateMedia({ colorScheme: scheme });
        await page.reload();
        await page.waitForTimeout(400);
        await shot(page, `${name}-${scheme}`);
      }
    }
  }
  assert.deepEqual(errors, []);
  console.log("browser test: ok");
} finally {
  await browser?.close();
  await rm(profile, { recursive: true, force: true });
}
