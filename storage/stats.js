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
 */
export function noteAllowed(state, date, maxDays) {
  const { state: next } = ensureTodayState(state, date, maxDays);
  const day = next.stats.days[todayKey(date)];
  day.allowed = (day.allowed || 0) + 1;
  return { state: next };
}

const daysBefore = (date, n) => todayKey(new Date(date.getFullYear(), date.getMonth(), date.getDate() - n));

/**
 * Days in a row, today included, on which blocking was never paused.
 * @param {import("./settings.js").LocalState["stats"]} stats
 * @param {Date} [date]
 * @param {number} [maxDays]
 */
export function streak(stats, date = new Date(), maxDays = 90) {
  if (!stats?.since) return 0;
  let days = 0;
  while (days < maxDays) {
    const key = daysBefore(date, days);
    if (key < stats.since || stats.days?.[key]?.allowed) break;
    days++;
  }
  return days;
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
