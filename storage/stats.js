/**
 * @param {Date | string | number} [date]
 * @returns {string}
 */
export function todayKey(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * @param {Record<string, unknown>} daysObj
 * @param {number} maxDays
 */
export function pruneDays(daysObj, maxDays) {
  const keys = Object.keys(daysObj || {}).sort(); // YYYY-MM-DD sorts lexicographically
  const extra = keys.length - maxDays;
  if (extra > 0) {
    for (let i = 0; i < extra; i++) delete daysObj[keys[i]];
  }
}

function clone(obj) {
  return obj ? JSON.parse(JSON.stringify(obj)) : obj;
}

/**
 * @param {import("./settings.js").LocalState} state
 * @param {Date | string | number} date
 * @param {number} maxDays
 */
export function ensureTodayState(state, date, maxDays) {
  const t = todayKey(date);
  const next = clone(state);

  if (next.blockedDate !== t) {
    next.blockedDate = t;
    next.blockedTotal = 0;

    next.stats = next.stats?.days ? next.stats : { days: {} };
    next.stats.days[t] = next.stats.days[t] || { total: 0, channels: {} };
    pruneDays(next.stats.days, maxDays);

    return { state: next, didReset: true };
  }

  next.stats = next.stats?.days ? next.stats : { days: {} };
  next.stats.days[t] = next.stats.days[t] || { total: 0, channels: {} };
  pruneDays(next.stats.days, maxDays);
  return { state: next, didReset: false };
}

/**
 * @param {import("./settings.js").LocalState} state
 * @param {{ amount?: number, sourceKey?: string | null, date?: Date, maxDays: number }} opts
 */
export function bumpBlocked(state, { amount = 1, sourceKey = null, date = new Date(), maxDays }) {
  const ensured = ensureTodayState(state, date, maxDays);
  const t = todayKey(date);

  const add = Math.max(0, amount | 0);
  const next = clone(ensured.state);
  next.blockedTotal = (next.blockedTotal || 0) + add;

  next.stats = next.stats?.days ? next.stats : { days: {} };
  next.stats.days[t] = next.stats.days[t] || { total: 0, channels: {} };
  next.stats.days[t].total = (next.stats.days[t].total || 0) + add;

  // The hour, for the pattern on the Stats page. Never the minute, or what it was.
  const hour = date.getHours();
  const day = next.stats.days[t];
  day.hours ||= {};
  day.hours[hour] = (day.hours[hour] || 0) + add;

  if (sourceKey) {
    const key = String(sourceKey);
    next.stats.days[t].channels[key] = (next.stats.days[t].channels[key] || 0) + add;
  }

  pruneDays(next.stats.days, maxDays);
  return { state: next, total: next.blockedTotal, didReset: ensured.didReset };
}

/**
 * @param {import("./settings.js").LocalState} state
 * @param {Date | string | number} [date]
 * @param {number} maxDays
 */
export function resetToday(state, date = new Date(), maxDays) {
  const ensured = ensureTodayState(state, date, maxDays);
  const t = todayKey(date);

  const next = clone(ensured.state);
  next.blockedDate = t;
  next.blockedTotal = 0;
  next.stats = next.stats?.days ? next.stats : { days: {} };
  next.stats.days[t] = next.stats.days[t] || { total: 0, channels: {} };
  next.stats.days[t].total = 0;
  delete next.stats.days[t].ads;
  delete next.stats.days[t].hours;
  next.stats.days[t].channels = {};
  pruneDays(next.stats.days, maxDays);
  return { state: next };
}

/**
 * Ads are counted next to the short videos, never in their total.
 * @param {import("./settings.js").LocalState} state
 * @param {{ amount?: number, sourceKey?: string | null, date?: Date, maxDays: number }} opts
 */
export function bumpAds(state, { amount = 1, sourceKey = null, date = new Date(), maxDays }) {
  const { state: next } = ensureTodayState(state, date, maxDays);
  const day = next.stats.days[todayKey(date)];
  const key = sourceKey || "site:other";
  day.ads = day.ads || {};
  day.ads[key] = (day.ads[key] || 0) + Math.max(0, amount | 0);
  return { state: next };
}

/**
 * @param {{ ads?: Record<string, number> } | undefined} day
 */
export function adsInDay(day) {
  return Object.values(day?.ads || {}).reduce((a, b) => a + b, 0);
}

/**
 * Versions before 1.8.0 also counted every hidden link, on every page load.
 * Remember the last day that holds such counts, so the Stats page can say so.
 * @param {import("./settings.js").LocalState["stats"]} stats
 * @param {Date} [date]
 */
export function markOldCounting(stats, date = new Date()) {
  const next = stats?.days ? clone(stats) : { days: {} };
  if ("oldCountUntil" in next) return next;
  const counted = Object.values(next.days).some((day) => (day?.total || 0) > 0);
  next.oldCountUntil = counted ? todayKey(date) : "";
  return next;
}

/**
 * Versions before 1.6.0 could store YouTube channel names next to the counts.
 * Keep the totals, drop everything that isn't a site.
 * @param {import("./settings.js").LocalState["stats"]} stats
 */
export function keepSiteCountsOnly(stats) {
  const next = stats?.days ? clone(stats) : { days: {} };
  for (const day of Object.values(next.days)) {
    const sources = day?.channels || {};
    day.channels = Object.fromEntries(Object.entries(sources).filter(([key]) => key.startsWith("site:")));
  }
  return next;
}

/**
 * @param {import("./settings.js").LocalState} state
 * @param {Date} date
 * @param {number} maxDays
 * @param {string} [reason] what the person answered, if they were asked
 * @param {boolean} [planned] within today's minutes, which is no break
 */
export function noteAllowed(state, date, maxDays, reason = "", planned = false) {
  const { state: next } = ensureTodayState(state, date, maxDays);
  const { stats } = next;
  stats.best = bestStreak(stats, date);
  const today = todayKey(date);
  const day = stats.days[today];
  if (!planned) {
    day.allowed = (day.allowed || 0) + 1;
    stats.lastAllowed = today;
  }
  if (reason) {
    day.reasons ||= {};
    day.reasons[reason] = (day.reasons[reason] || 0) + 1;
  }
  return { state: next };
}

const daysBefore = (date, n) => todayKey(new Date(date.getFullYear(), date.getMonth(), date.getDate() - n));
/** Whole days between two dates, whatever the clocks did in between. */
export const daysBetween = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

/**
 * Days in a row, today included, on which blocking was never paused.
 * @param {import("./settings.js").LocalState["stats"]} stats
 * @param {Date} [date]
 */
export function streak(stats, date = new Date()) {
  if (!stats?.since) return 0;
  const today = todayKey(date);
  const allowed = Object.keys(stats.days || {}).filter((key) => stats.days[key]?.allowed && key <= today);
  // Days older than the ones kept are only remembered as the last such day.
  const last = [stats.lastAllowed || "", ...allowed].sort().at(-1);
  const days = last && last >= stats.since ? daysBetween(last, today) : daysBetween(stats.since, today) + 1;
  return Math.max(0, days);
}

export const bestStreak = (stats, date = new Date()) => Math.max(stats?.best || 0, streak(stats, date));

export const MILESTONES = [7, 30, 100, 365];

/**
 * The last full week, Sunday to Saturday. On a Sunday that is the week that just ended.
 * @param {import("./settings.js").LocalState["stats"]} stats
 * @param {Date} [date]
 */
export function lastWeek(stats, date = new Date()) {
  const keys = Array.from({ length: 7 }, (_, i) => daysBefore(date, date.getDay() + 7 - i));
  const days = keys.map((key) => ({ key, total: stats?.days?.[key]?.total || 0, allowed: !!stats?.days?.[key]?.allowed }));
  const sites = {};
  for (const key of keys) {
    for (const [site, count] of Object.entries(stats?.days?.[key]?.channels || {})) sites[site] = (sites[site] || 0) + count;
  }
  const most = (list, count) => list.reduce((best, item) => (count(item) > (best ? count(best) : 0) ? item : best), null);
  const known = days.filter((day) => stats?.since && day.key >= stats.since);
  return {
    from: keys[0],
    to: keys[6],
    total: days.reduce((sum, day) => sum + day.total, 0),
    busiest: most(days, (day) => day.total)?.key || "",
    site: most(Object.entries(sites), ([, count]) => count)?.[0] || "",
    clean: known.filter((day) => !day.allowed).length,
    known: known.length
  };
}

/** Short videos stopped in each hour of the day, over the given days. */
export function hourCounts(days) {
  const counts = Array(24).fill(0);
  for (const day of days) for (const [hour, count] of Object.entries(day?.hours || {})) counts[hour] += count;
  return counts;
}

const PATTERN = { days: 28, stops: 20, onDays: 5, hours: 3, share: 0.4 };

/**
 * The three hours in which most short videos were stopped, if they really stand
 * out: at least 20 stops in four weeks, two in five of them then, on five days or more.
 * @param {import("./settings.js").LocalState["stats"]} stats
 * @param {Date} [date]
 * @returns {{ days: number[], from: number, to: number, share: number } | null} hours of the day, `to` not included
 */
export function findPattern(stats, date = new Date()) {
  const known = [];
  for (let n = 0; n < PATTERN.days; n++) {
    const at = new Date(date.getFullYear(), date.getMonth(), date.getDate() - n);
    const hours = stats?.days?.[todayKey(at)]?.hours;
    if (hours) known.push({ weekday: at.getDay(), hours });
  }
  const total = hourCounts(known).reduce((a, b) => a + b, 0);
  if (total < PATTERN.stops) return null;
  const inWindow = (day, from) => Array.from({ length: PATTERN.hours }, (_, i) => day.hours[(from + i) % 24] || 0).reduce((a, b) => a + b, 0);
  let best = null;
  for (let from = 0; from < 24; from++) {
    const then = known.filter((day) => inWindow(day, from));
    const count = then.reduce((sum, day) => sum + inWindow(day, from), 0);
    if (then.length >= PATTERN.onDays && count > (best?.count || 0)) best = { from, count, then };
  }
  if (!best || best.count / total < PATTERN.share) return null;
  const weekend = best.then.filter((day) => day.weekday % 6 === 0).length;
  const days = weekend === 0 ? [1, 2, 3, 4, 5] : weekend === best.then.length ? [0, 6] : [0, 1, 2, 3, 4, 5, 6];
  return { days, from: best.from, to: (best.from + PATTERN.hours) % 24, share: best.count / total };
}

/** Why feeds were opened, over the given days. */
export function reasonCounts(days) {
  const counts = {};
  for (const day of days) {
    for (const [reason, count] of Object.entries(day?.reasons || {})) counts[reason] = (counts[reason] || 0) + count;
  }
  return counts;
}

/**
 * Short videos stopped in the last seven days and in the seven before.
 * @param {import("./settings.js").LocalState["stats"]} stats
 * @param {Date} [date]
 */
export function weeks(stats, date = new Date()) {
  const total = (from) => Array.from({ length: 7 }, (_, i) => stats?.days?.[daysBefore(date, from + i)]?.total || 0).reduce((a, b) => a + b, 0);
  return { now: total(0), before: total(7) };
}
