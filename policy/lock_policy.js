import { SITES } from "../storage/settings.js";
import { minutesOn, scheduleFor } from "./time_policy.js";

const MUST_STAY_ON = ["enabled", "redirectShorts", "hideShelves", "hideLinks", "hideSidebarEntry", "hideChannelShortsTab", "askReason", "hideYtHome", "hideYtEnd", "stopYtAutoplay", ...SITES.map((site) => site.key)];
const SINGLES = ["off", "limit", "any"];

/** On any day from now until the slowest wind-down is over. */
function moreMinutes(before, after) {
  const now = new Date();
  return Array.from({ length: 121 }, (_, week) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + week * 7))
    .some((day) => minutesOn(after, day) > minutesOn(before, day));
}

/**
 * Would this change let more short videos through? The focus lock asks first
 * when it would. Ads are not part of the lock.
 * @param {import("../storage/settings.js").Settings} before
 * @param {Partial<import("../storage/settings.js").Settings>} patch
 */
export function isWeaker(before, patch) {
  const after = { ...before, ...patch };
  if (MUST_STAY_ON.some((key) => before[key] && !after[key])) return true;
  // The breathing pause is the gentlest, so leaving it for another lock is no loosening.
  if (before.lock !== "off" && after.lock !== before.lock && (before.lock !== "breathe" || after.lock === "off")) return true;
  if (SINGLES.indexOf(after.singleVideos) > SINGLES.indexOf(before.singleVideos)) return true;
  if (after.singleVideos === "limit" && before.singleVideos === "limit" && after.singleLimit > before.singleLimit) return true;
  if (moreMinutes(before, after)) return true;
  if (before.strict.on && JSON.stringify(after.strict) !== JSON.stringify(before.strict)) return true;
  if (after.creators.some((key) => !before.creators.includes(key))) return true;
  // Hours that change count as weaker. No hours at all means always blocked.
  const newHours = (site) => {
    const [old, next] = [before, after].map((settings) => scheduleFor(settings, site.id));
    return next.on && JSON.stringify(next) !== JSON.stringify(old);
  };
  if (SITES.some(newHours)) return true;
  if (after.channelWhitelist.some((key) => !before.channelWhitelist.includes(key))) return true;
  return Object.entries(after.channelOverrides).some(([key, mode]) => mode !== "both" && before.channelOverrides[key] !== mode);
}
