import { daysBetween, todayKey } from "../storage/stats.js";

const minutes = (clock) => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3));

/**
 * Is blocking on at this moment? Without a schedule it always is. Hours that
 * end before they start run past midnight and belong to the day they start on.
 * @param {import("../storage/settings.js").Schedule} schedule
 * @param {Date} [now]
 */
export function isWithinSchedule(schedule, now = new Date()) {
  if (!schedule?.on) return true;
  const from = minutes(schedule.from);
  const to = minutes(schedule.to);
  const at = now.getHours() * 60 + now.getMinutes();
  const today = schedule.days.includes(now.getDay());
  const yesterday = schedule.days.includes((now.getDay() + 6) % 7);
  if (from === to) return today;
  if (from < to) return today && at >= from && at < to;
  return (today && at >= from) || (yesterday && at < to);
}

/**
 * The next moment at which the schedule could switch, or null without one.
 * @param {import("../storage/settings.js").Schedule} schedule
 * @param {Date} [now]
 */
export function nextScheduleCheck(schedule, now = new Date()) {
  if (!schedule?.on) return null;
  const times = [];
  for (const add of [0, 1]) {
    for (const at of [0, minutes(schedule.from), minutes(schedule.to)]) {
      times.push(new Date(now.getFullYear(), now.getMonth(), now.getDate() + add, 0, at).getTime());
    }
  }
  return Math.min(...times.filter((time) => time > now.getTime()));
}

/** When blocking comes back by itself, looking a week ahead. */
export function nextScheduleStart(schedule, now = new Date()) {
  let at = now;
  for (let i = 0; i < 24; i++) {
    const next = nextScheduleCheck(schedule, at);
    if (!next) return null;
    at = new Date(next);
    if (isWithinSchedule(schedule, at)) return next;
  }
  return null;
}

/**
 * The hours for one site: its own, or the ones for every site.
 * @param {{ schedule: import("../storage/settings.js").Schedule, siteSchedules?: Record<string, import("../storage/settings.js").Schedule> }} settings
 * @param {string} siteId
 */
export const scheduleFor = (settings, siteId) => settings.siteSchedules?.[siteId] || settings.schedule;

/** Are these the hours without breaks? */
export const isStrict = (settings, now = new Date()) => !!settings.strict?.on && isWithinSchedule(settings.strict, now);

/** Is blocking on for this site right now? Hours without breaks count on every site. */
export const isBlockingTime = (settings, siteId, now = new Date()) =>
  isStrict(settings, now) || isWithinSchedule(scheduleFor(settings, siteId), now);

/**
 * How many minutes there are on a day. With wind-down on, fewer each week.
 * @param {{ dailyMinutes: number, windDown?: number, windDownFrom?: string }} settings
 * @param {Date} [now]
 */
export function minutesOn({ dailyMinutes, windDown = 0, windDownFrom = "" }, now = new Date()) {
  if (!windDown || !windDownFrom) return dailyMinutes;
  const weeks = Math.max(0, Math.floor(daysBetween(windDownFrom, todayKey(now)) / 7));
  return Math.max(0, dailyMinutes - weeks * windDown);
}

/** The day on which no minutes are left, or null without wind-down. */
export function windDownEnd({ dailyMinutes, windDown, windDownFrom }) {
  if (!windDown || !windDownFrom || !dailyMinutes) return null;
  const [year, month, day] = windDownFrom.split("-").map(Number);
  return new Date(year, month - 1, day + 7 * Math.ceil(dailyMinutes / windDown));
}

/**
 * Take time from today's minutes. Asking with 0 only looks.
 * @param {{ date?: string, usedMs?: number } | undefined} allowance
 * @param {number} minutes a day
 * @param {number} ms
 * @param {Date} [now]
 */
export function takeMinutes(allowance, minutes, ms, now = new Date()) {
  const date = todayKey(now);
  const before = allowance?.date === date ? allowance.usedMs || 0 : 0;
  const usedMs = before + Math.max(0, ms);
  return { leftMs: Math.max(0, minutes * 60_000 - usedMs), allowance: { date, usedMs } };
}

/**
 * @param {"10min" | "1hour" | "tomorrow"} length
 * @param {Date} [now]
 */
export function pauseEnd(length, now = new Date()) {
  if (length === "tomorrow") return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
  return now.getTime() + (length === "1hour" ? 60 : 10) * 60_000;
}

/**
 * Take one of today's single videos, if any are left.
 * @param {{ date?: string, used?: number } | undefined} singles
 * @param {number} limit
 * @param {Date} [now]
 */
export function takeSingle(singles, limit, now = new Date()) {
  const date = todayKey(now);
  const used = singles?.date === date ? singles.used || 0 : 0;
  if (used >= limit) return { ok: false, left: 0, singles: { date, used } };
  return { ok: true, left: limit - used - 1, singles: { date, used: used + 1 } };
}
