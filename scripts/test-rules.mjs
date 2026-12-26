// Hours, pauses, the focus lock, streaks, long lists and the routes added in 2.0.
import assert from "node:assert/strict";
import { isWeaker } from "../policy/lock_policy.js";
import { NO_FIXES, isBlockedByFix, parseFixes } from "../policy/fixes.js";
import { classifyRoute, creatorFromUrl } from "../policy/route_policy.js";
import { computeMode } from "../policy/settings_policy.js";
import { siteFromHost } from "../policy/shortform.js";
import { isBlockingTime, isStrict, isWithinSchedule, minutesOn, nextScheduleCheck, nextScheduleStart, pauseEnd, scheduleFor, takeMinutes, takeSingle, windDownEnd } from "../policy/time_policy.js";
import { DEFAULT_SETTINGS, PRESETS, SITES, cleanLink, packSettings, sanitizeSettings, unpackSettings } from "../storage/settings.js";
import { bestStreak, bumpBlocked, findPattern, hourCounts, lastWeek, noteAllowed, reasonCounts, streak, weeks } from "../storage/stats.js";

// 2026-01-05 is a Monday.
const at = (day, hour, minute = 0) => new Date(2026, 0, day, hour, minute);
const office = { on: true, days: [1, 2, 3, 4, 5], from: "09:00", to: "17:00" };
const night = { on: true, days: [5], from: "22:00", to: "06:00" };

assert.equal(isWithinSchedule({ ...office, on: false }, at(4, 3)), true, "no schedule means always");
assert.deepEqual([at(5, 8, 59), at(5, 9), at(5, 16, 59), at(5, 17), at(4, 12)].map((d) => isWithinSchedule(office, d)), [false, true, true, false, false]);
assert.deepEqual([at(9, 21), at(9, 23), at(10, 5), at(10, 6), at(10, 23), at(9, 5)].map((d) => isWithinSchedule(night, d)), [false, true, true, false, false, false], "Friday night runs into Saturday morning only");
assert.equal(isWithinSchedule({ ...office, to: "09:00" }, at(5, 3)), true, "equal times cover the day");
assert.equal(nextScheduleCheck({ ...office, on: false }), null);
assert.equal(nextScheduleCheck(office, at(5, 10)), at(5, 17).getTime());
assert.equal(nextScheduleStart(office, at(9, 18)), at(12, 9).getTime(), "Friday evening waits for Monday");
assert.equal(nextScheduleStart({ ...office, days: [] }, at(5, 10)), null);
assert.equal(pauseEnd("10min", at(5, 10)), at(5, 10, 10).getTime());
assert.equal(pauseEnd("1hour", at(5, 23, 30)), at(6, 0, 30).getTime());
assert.equal(pauseEnd("tomorrow", at(31, 10)), new Date(2026, 1, 1).getTime());

let taken = takeSingle(undefined, 2, at(5, 10));
assert.deepEqual([taken.ok, taken.left], [true, 1]);
taken = takeSingle(taken.singles, 2, at(5, 11));
assert.deepEqual([taken.ok, taken.left], [true, 0]);
assert.equal(takeSingle(taken.singles, 2, at(5, 12)).ok, false);
assert.equal(takeSingle(taken.singles, 2, at(6, 0)).ok, true, "a new day starts over");

const base = { ...DEFAULT_SETTINGS, lock: "wait", channelWhitelist: ["@a"], channelOverrides: { "@b": "hide" }, singleVideos: "limit", singleLimit: 5 };
for (const [patch, weaker] of [
  [{ enabled: false }, true], [{ blockTikTok: false }, true], [{ hideLinks: false }, true], [{ lock: "off" }, true],
  [{ singleVideos: "any" }, true], [{ singleLimit: 6 }, true], [{ schedule: office }, true],
  [{ channelWhitelist: ["@a", "@c"] }, true], [{ channelOverrides: { "@b": "off" } }, true], [structuredClone(DEFAULT_SETTINGS), true],
  [{ blockXVideos: true }, false], [{ singleVideos: "off" }, false], [{ singleLimit: 1 }, false],
  [{ channelWhitelist: [] }, false], [{ channelOverrides: {} }, false], [{ hideAds: true }, false], [{ hideAds: false }, false]
]) assert.equal(isWeaker(base, patch), weaker, JSON.stringify(patch));

const day = (total, allowed) => ({ total, channels: {}, ...(allowed && { allowed }) });
const stats = { since: "2026-01-01", days: { "2026-01-06": day(1, 1), "2026-01-07": day(3), "2026-01-09": day(4), "2026-01-02": day(7) } };
assert.equal(streak(stats, at(10, 12)), 4, "days without visits count, the day of a break doesn't");
assert.equal(streak({ since: "2026-01-09", days: {} }, at(10, 12)), 2, "a streak can't be older than its first day");
assert.equal(streak({ days: {} }, at(10, 12)), 0);
assert.deepEqual(weeks(stats, at(10, 12)), { now: 8, before: 7 });

const many = { ...DEFAULT_SETTINGS, channelWhitelist: Array.from({ length: 500 }, (_, i) => `@${"x".repeat(25)}${1000 + i}`) };
const packed = packSettings(many);
const stored = packed.set ?? packed;
for (const [key, value] of Object.entries(stored)) assert(key.length + JSON.stringify(value).length <= 8192, `${key} is too large for Chrome Sync`);
assert.deepEqual(sanitizeSettings(unpackSettings(stored)).channelWhitelist, many.channelWhitelist);

const route = (url) => classifyRoute(siteFromHost(new URL(url).hostname), url);
for (const url of ["https://www.tiktok.com/messages", "https://www.tiktok.com/upload", "https://www.tiktok.com/tiktokstudio", "https://www.tiktok.com/legal/privacy", "https://de.pinterest.com/pin/1/", "https://www.reddit.com/r/a/comments/b/c/"]) assert.equal(route(url).action, "allow", url);
for (const url of ["https://www.tiktok.com/", "https://www.tiktok.com/explore", "https://de.pinterest.com/watch/"]) assert.equal(route(url).action, "block", url);
assert(route("https://x.com/home").hidesVideos && !route("https://x.com/nasa/status/1").hidesVideos);
assert.equal(siteFromHost("notpinterest.com"), null);
assert.equal(siteFromHost("netflix.com"), null, "x.com must not match other names ending in x.com");

const mode = (list, overrides, keys) => computeMode({ ...DEFAULT_SETTINGS, channelWhitelist: list, channelOverrides: overrides }, keys);
assert.equal(mode(["@friend"], {}, ["UCabcdefghijklmnopqrstuv", "@Friend"]), "off", "either name matches");
assert.equal(mode(["@friend"], {}, ["@other"]), "both");
// Daily minutes
let spent = takeMinutes(undefined, 10, 0, at(5, 10));
assert.equal(spent.leftMs, 600_000, "a day starts full");
spent = takeMinutes(spent.allowance, 10, 590_000, at(5, 11));
spent = takeMinutes(spent.allowance, 10, 20_000, at(5, 12));
assert.equal(spent.leftMs, 0, "never below nothing");
assert.equal(takeMinutes(spent.allowance, 10, 0, at(6, 0)).leftMs, 600_000, "a new day, new minutes");
assert.equal(takeMinutes(spent.allowance, 10, -5000, at(5, 12)).leftMs, 0, "time can't be given back");

// Hours for one site
const perSite = { ...DEFAULT_SETTINGS, schedule: office, siteSchedules: { tiktok: { ...office, on: false }, instagram: night } };
assert.equal(isWithinSchedule(scheduleFor(perSite, "tiktok"), at(4, 3)), true, "always, whatever the shared hours say");
assert.equal(isWithinSchedule(scheduleFor(perSite, "instagram"), at(9, 23)), true);
assert.equal(isWithinSchedule(scheduleFor(perSite, "youtube"), at(9, 23)), false);
for (const [before, patch, weaker] of [
  [{}, { dailyMinutes: 10 }, true], [{ dailyMinutes: 10 }, { dailyMinutes: 5 }, false], [{ dailyMinutes: 10 }, { dailyMinutes: 0 }, false],
  [{ askReason: true }, { askReason: false }, true], [{}, { askReason: true }, false],
  [{}, { siteSchedules: { tiktok: office } }, true], [{ schedule: office }, { siteSchedules: { tiktok: { ...office, on: false } } }, false],
  [{ schedule: office, siteSchedules: { tiktok: { ...office, on: false } } }, { siteSchedules: {} }, true],
  [{}, { blockMessage: "Go outside" }, false]
]) assert.equal(isWeaker({ ...DEFAULT_SETTINGS, lock: "wait", ...before }, patch), weaker, JSON.stringify([before, patch]));

// What a backup or another computer may bring in
const odd = sanitizeSettings(/** @type {any} */ ({ dailyMinutes: 9999, blockLink: "javascript:alert(1)", blockMessage: `  a\n b ${"x".repeat(300)}`, siteSchedules: { tiktok: { on: "yes", days: [9], from: "x" }, nowhere: office, __proto__: office } }));
assert.equal(odd.blockLink, "");
assert(odd.dailyMinutes <= 120 && odd.blockMessage.length <= 120 && odd.blockMessage.startsWith("a b x"));
assert.deepEqual(Object.keys(odd.siteSchedules), ["tiktok"]);
assert.match(odd.siteSchedules.tiktok.from, /^\d\d:\d\d$/);
assert.equal(cleanLink("https://example.com/a"), "https://example.com/a");
for (const bad of ["", "file:///etc", "data:text/html,x", "nonsense"]) assert.equal(cleanLink(bad), "", bad);
const allHours = packSettings({ ...DEFAULT_SETTINGS, siteSchedules: Object.fromEntries(SITES.map((site) => [site.id, { ...office, days: [0, 1, 2, 3, 4, 5, 6] }])) });
assert(JSON.stringify((allHours.set ?? allHours).siteSchedules).length < 8000);

// Breaks, reasons, best streak
const blank = { blockedDate: "", blockedTotal: 0, stats: { since: "2026-01-01", days: {} } };
let noted = noteAllowed(blank, at(5, 10), 90, "bored", true).state;
assert.equal(streak(noted.stats, at(5, 10)), 5, "planned minutes don't end a streak");
noted = noteAllowed(noted, at(8, 10), 90, "work").state;
assert.equal(streak(noted.stats, at(8, 12)), 0);
assert.equal(bestStreak(noted.stats, at(9, 12)), 8, "the best streak outlives a break");
assert.deepEqual(reasonCounts(Object.values(noted.stats.days)), { bored: 1, work: 1 });
assert.equal(streak({ since: "2025-01-01", lastAllowed: "2025-06-01", days: {} }, new Date(2025, 11, 31)), 213, "longer than the days that are kept");
assert.equal(streak({ since: "2026-03-01", days: {} }, new Date(2026, 3, 30)), 61, "clock changes don't matter");

// Last week, on a Sunday and in the middle of the next week. January 4, 2026 is a Sunday.
const box = { since: "2026-01-06", days: {
  "2026-01-03": day(50), "2026-01-06": { total: 5, channels: { "site:tiktok": 1, "site:youtube": 4 } },
  "2026-01-08": { total: 9, channels: { "site:tiktok": 9 }, allowed: 1 }, "2026-01-11": day(70) } };
for (const now of [at(11, 9), at(14, 9), at(17, 23)]) {
  assert.deepEqual(lastWeek(box, now), { from: "2026-01-04", to: "2026-01-10", total: 14, busiest: "2026-01-08", site: "site:tiktok", clean: 4, known: 5 });
}
assert.equal(lastWeek({ days: {} }, at(11, 9)).total, 0);

// The sites added in 2.2
for (const [url, to] of [
  ["https://www.twitch.tv/someone/clips", "/someone"], ["https://www.twitch.tv/directory/category/minecraft/clips?range=7d", "/directory/category/minecraft"],
  ["https://www.twitch.tv/someone/videos?filter=clips&range=7d", "/someone/videos"], ["https://www.tumblr.com/explore/video", "/explore/trending"]
]) assert.equal(route(url).convertUrl, to, url);
for (const url of ["https://www.twitch.tv/someone", "https://www.twitch.tv/someone/videos?filter=archives", "https://www.twitch.tv/directory", "https://www.tumblr.com/dashboard"]) assert(route(url).hidesVideos, url);
for (const url of ["https://www.twitch.tv/someone/clip/Name-abc", "https://www.tumblr.com/nasa/836825215662260224/a-post"]) assert(!route(url).hidesVideos && route(url).action === "allow", url);

// Added in 2.3: a Twitch address can't point at another website
assert.equal(route("https://www.twitch.tv//evil.example/videos?filter=clips").convertUrl, "/evil.example/videos");

// Wind-down: 20, 15, 10, 5, none
const wind = { dailyMinutes: 20, windDown: 5, windDownFrom: "2026-01-05" };
assert.deepEqual([at(5, 1), at(11, 23), at(12, 0), at(19, 9), at(26, 9), at(33, 9), at(90, 9), at(1, 9)].map((d) => minutesOn(wind, d)), [20, 20, 15, 10, 5, 0, 0, 20]);
assert.equal(windDownEnd(wind).getTime(), at(33, 0).getTime());
assert.equal(minutesOn(wind, new Date(windDownEnd(wind).getTime() - 1)), 5, "the last day before the end still has minutes");
assert.equal(windDownEnd({ ...wind, windDown: 0 }), null);
assert.equal(minutesOn({ dailyMinutes: 15 }), 15);

// Hours without breaks
const strict = { ...DEFAULT_SETTINGS, schedule: office, strict: { on: true, days: [1, 2, 3, 4, 5], from: "21:00", to: "00:00" } };
assert.deepEqual([at(5, 20, 59), at(5, 21), at(5, 23, 59), at(6, 0), at(4, 22)].map((d) => isStrict(strict, d)), [false, true, true, false, false]);
assert(isBlockingTime(strict, "tiktok", at(5, 22)) && !isBlockingTime(strict, "tiktok", at(5, 18)), "they count outside the blocking hours too");

const today = new Date();
const dayKey = [today.getFullYear(), today.getMonth() + 1, today.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
for (const [before, patch, weaker] of [
  [{ lock: "breathe" }, { lock: "off" }, true], [{ lock: "breathe" }, { lock: "wait" }, false], [{ lock: "wait" }, { lock: "breathe" }, true],
  [{ dailyMinutes: 20 }, { windDown: 5, windDownFrom: dayKey }, false],
  [{ dailyMinutes: 20, windDown: 5, windDownFrom: dayKey }, { windDown: 0, windDownFrom: "" }, true],
  [{ dailyMinutes: 20, windDown: 5, windDownFrom: dayKey }, { windDown: 2 }, true],
  [{ dailyMinutes: 20, windDown: 5, windDownFrom: dayKey }, { windDown: 10 }, false],
  [{ strict: strict.strict }, { strict: { ...strict.strict, on: false } }, true], [{}, { strict: strict.strict }, false],
  [{}, { creators: ["tiktok:nasa"] }, true], [{ creators: ["tiktok:nasa"] }, { creators: [] }, false],
  [{ hideYtHome: true }, { hideYtHome: false }, true], [{}, { stopYtAutoplay: true }, false], [{ quickFixes: true }, { quickFixes: false }, false],
  [{}, { swaps: [{ text: "Read", link: "" }] }, false], [{ ...PRESETS.strict }, PRESETS.gentle, true], [{ ...PRESETS.gentle }, PRESETS.strict, false]
]) assert.equal(isWeaker({ ...DEFAULT_SETTINGS, lock: "wait", ...before }, patch), weaker, JSON.stringify([before, patch]));
for (const [name, preset] of Object.entries(PRESETS)) {
  const kept = sanitizeSettings({ ...DEFAULT_SETTINGS, ...preset });
  for (const key of Object.keys(preset)) assert.deepEqual(kept[key], preset[key], `${name}: ${key}`);
}

// Whose video is it?
for (const [site, url, key] of [
  ["tiktok", "https://www.tiktok.com/@NASA/video/123", "tiktok:nasa"], ["tiktok", "https://www.tiktok.com/foryou", null],
  ["instagram", "https://www.instagram.com/nasa/reel/Abc/", "instagram:nasa"], ["instagram", "https://www.instagram.com/nasa/reels/", "instagram:nasa"],
  ["instagram", "https://www.instagram.com/reel/Abc/", null], ["instagram", "https://www.instagram.com/explore/", null],
  ["instagram", "https://www.instagram.com/direct/inbox/", null], ["youtube", "https://www.youtube.com/@nasa", null]
]) assert.equal(creatorFromUrl(site, url), key, url);

// What a backup may bring in
const loose = sanitizeSettings(/** @type {any} */ ({
  windDown: -4, windDownFrom: "yesterday", lock: "none", creators: ["tiktok:nasa", "tiktok:nasa", "x:nasa", "tiktok:<b>", 7],
  swaps: [{ text: "  Call\n Dad ", link: "javascript:alert(1)" }, { text: "" }, null, ...Array(20).fill({ text: "x".repeat(200) })], strict: { on: 1, days: "all" }, quickFixes: "yes"
}));
assert.deepEqual([loose.windDown, loose.windDownFrom, loose.lock, loose.creators, loose.quickFixes], [0, "", "off", ["tiktok:nasa"], false]);
assert.deepEqual(loose.swaps[0], { text: "Call Dad", link: "" });
assert(loose.swaps.length === 8 && loose.swaps[1].text.length === 60 && Array.isArray(loose.strict.days));
const names = { ...DEFAULT_SETTINGS, creators: Array.from({ length: 500 }, (_, i) => `instagram:${"n".repeat(26)}${1000 + i}`) };
const parts = packSettings(names).set;
for (const [key, value] of Object.entries(parts)) assert(key.length + JSON.stringify(value).length <= 8192, `${key} is too large for Chrome Sync`);
assert.deepEqual(unpackSettings(parts).creators, names.creators);

// Quick fixes: only what looks exactly right gets through
const fixes = parseFixes({ version: 1, hide: { youtube: ["ytd-new-shelf[is-shorts]", "a{}", "<img>", 5], nowhere: ["div"] }, block: { twitch: ["/clips", "https://evil.example", "/", "javascript:x"] }, code: "alert(1)" });
assert.deepEqual(fixes, { hide: { youtube: ["ytd-new-shelf[is-shorts]"] }, block: { twitch: ["/clips"] } });
for (const bad of [null, [], "x", {}, { version: 2, block: { x: ["/home"] } }, { version: 1, hide: [], block: "x" }]) assert.deepEqual(parseFixes(bad), NO_FIXES);
assert.deepEqual(["/clips", "/Clips/1", "/clipsofmine", "/a/clips"].map((path) => isBlockedByFix(fixes, "twitch", path)), [true, true, false, false]);
assert.equal(isBlockedByFix(fixes, "x", "/clips"), false);

// The hour of each stop, and the pattern in it. January 2 to 30, 2026: a Friday to a Friday.
let hours = { blockedDate: "", blockedTotal: 0, stats: { since: "2026-01-01", days: {} } };
const stop = (day, hour, amount = 1) => { hours = bumpBlocked(hours, { amount, sourceKey: "site:tiktok", date: at(day, hour), maxDays: 90 }).state; };
for (const day of [12, 13, 14]) stop(day, 22, 10);
assert.equal(findPattern(hours.stats, at(14, 23)), null, "three evenings are no pattern");
for (const day of [15, 16, 19]) { stop(day, 21, 2); stop(day, 23, 2); stop(day, 9); }
assert.deepEqual(hourCounts(Object.values(hours.stats.days)).filter(Boolean), [3, 6, 30, 6]);
const seen = findPattern(hours.stats, at(19, 23, 30));
assert.deepEqual([seen.days, seen.from, seen.to, Math.round(seen.share * 100)], [[1, 2, 3, 4, 5], 21, 0, 93]);
assert.equal(findPattern(hours.stats, at(60, 9)), null, "old evenings don't count");
stop(24, 22, 3);
assert.deepEqual(findPattern(hours.stats, at(25, 9)).days, [0, 1, 2, 3, 4, 5, 6]);
let even = { blockedDate: "", blockedTotal: 0, stats: { since: "2026-01-01", days: {} } };
for (let day = 1; day <= 20; day++) for (let hour = 0; hour < 24; hour += 2) even = bumpBlocked(even, { amount: 1, sourceKey: "site:tiktok", date: at(day, hour), maxDays: 90 }).state;
assert.equal(findPattern(even.stats, at(20, 23)), null, "spread over the day is no pattern");
console.log("rule tests: ok");
