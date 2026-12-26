// Hours, pauses, the focus lock, streaks, long lists and the routes added in 2.0.
import assert from "node:assert/strict";
import { isWeaker } from "../policy/lock_policy.js";
import { classifyRoute } from "../policy/route_policy.js";
import { computeMode } from "../policy/settings_policy.js";
import { siteFromHost } from "../policy/shortform.js";
import { isWithinSchedule, nextScheduleCheck, nextScheduleStart, pauseEnd, takeSingle } from "../policy/time_policy.js";
import { DEFAULT_SETTINGS, packSettings, sanitizeSettings, unpackSettings } from "../storage/settings.js";
import { streak, weeks } from "../storage/stats.js";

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
console.log("rule tests: ok");
