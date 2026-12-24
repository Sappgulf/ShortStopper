/**
 * @typedef {"ns.bumpBlocked" | "ns.getTotals" | "ns.resetToday" | "ns.openOptions" | "ns.getStats"} ServiceWorkerMessageType
 * @typedef {"ns.getChannelKey" | "ns.getEffective" | "ns.reapply" | "ns.enableBypass" | "ns.disableBypass" | "ns.getBypassStatus"} ContentMessageType
 */

export const SERVICE_WORKER_MESSAGE_TYPES = new Set([
  "ns.bumpBlocked",
  "ns.getTotals",
  "ns.resetToday",
  "ns.openOptions",
  "ns.getStats"
]);

export const CONTENT_MESSAGE_TYPES = new Set([
  "ns.getChannelKey",
  "ns.getEffective",
  "ns.reapply",
  "ns.enableBypass",
  "ns.disableBypass",
  "ns.getBypassStatus"
]);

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

/**
 * @param {unknown} msg
 */
export function parseBypassPayload(msg) {
  if (!msg || typeof msg !== "object") {
    return { duration: 10 * 60 * 1000 };
  }
  
  let duration = Number.isFinite(msg.duration) ? Math.floor(msg.duration) : 10 * 60 * 1000;
  // Clamp to 1 minute - 1 hour
  duration = Math.max(60_000, Math.min(3_600_000, duration));
  
  return { duration };
}
