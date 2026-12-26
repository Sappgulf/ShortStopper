import { REASONS } from "../storage/settings.js";

/**
 * @typedef {"ns.bumpBlocked" | "ns.getTotals" | "ns.resetToday" | "ns.openOptions" | "ns.getStats" | "ns.useSingle" | "ns.noteAllowed" | "ns.getFonts" | "ns.useMinutes"} ServiceWorkerMessageType
 * @typedef {"ns.getChannelKey" | "ns.getState" | "ns.disableBypass" | "ns.openFeed"} ContentMessageType
 */

export const SERVICE_WORKER_MESSAGE_TYPES = new Set([
  "ns.bumpBlocked",
  "ns.getTotals",
  "ns.resetToday",
  "ns.openOptions",
  "ns.getStats",
  "ns.useSingle",
  "ns.noteAllowed",
  "ns.getFonts",
  "ns.useMinutes"
]);

export const CONTENT_MESSAGE_TYPES = new Set(["ns.getChannelKey", "ns.getState", "ns.disableBypass", "ns.openFeed"]);

/**
 * Validate message structure - security check
 * @param {unknown} msg
 * @param {Set<string>} allowed
 * @returns {string | null}
 */
export function getMessageType(msg, allowed) {
  // Must be a plain object
  if (!msg || typeof msg !== "object") return null;
  if (Array.isArray(msg)) return null;
  
  const type = msg.type;
  if (typeof type !== "string") return null;
  if (!allowed.has(type)) return null;
  
  // Validate type doesn't contain dangerous characters
  if (!/^[a-zA-Z0-9._-]+$/.test(type)) return null;
  
  return type;
}

/** @param {any} msg */
export const parseNoteAllowed = (msg) => ({
  reason: REASONS.includes(msg.reason) ? msg.reason : "",
  planned: msg.planned === true
});

/** A page sends its time every few seconds, so a long stretch isn't real. @param {any} msg */
export const parseUsedMs = (msg) => (Number.isFinite(msg.ms) ? Math.min(60_000, Math.max(0, Math.round(msg.ms))) : 0);

/**
 * @param {unknown} msg
 */
export function parseBumpBlockedPayload(msg) {
  if (!msg || typeof msg !== "object") {
    return { amount: 1, sourceKey: null, isAd: false };
  }
  const amountRaw = msg.amount;
  // Clamp amount to reasonable range
  let amount = Number.isFinite(amountRaw) ? Math.floor(amountRaw) : 1;
  amount = Math.max(0, Math.min(1000, amount));
  
  // Counts are kept per site only, never per channel or page.
  const sourceKey = typeof msg.sourceKey === "string" && /^site:[a-z]{1,20}$/.test(msg.sourceKey)
    ? msg.sourceKey
    : null;
  return { amount, sourceKey, isAd: msg.isAd === true };
}
