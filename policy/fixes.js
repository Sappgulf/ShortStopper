import { SITES } from "../storage/settings.js";

/**
 * Quick fixes: a small list that repairs the blocking between two versions. It
 * can only hide parts of the listed sites or block more of their addresses. It
 * holds no code, and anything that doesn't look exactly as expected is dropped.
 * @typedef {{ hide: Record<string, string[]>, block: Record<string, string[]> }} Fixes
 */
export const NO_FIXES = { hide: {}, block: {} };
const MAX_PER_SITE = 40;
const SELECTOR = /^[\w\-\s.#:[\]="'*^$|~>+,()/@]{2,200}$/;
const PATH = /^\/[\w@\-./]{2,80}$/;

/** @param {any} raw @returns {Fixes} */
export function parseFixes(raw) {
  const read = (lists, allowed) => Object.fromEntries(SITES.flatMap(({ id }) => {
    const list = Array.isArray(lists?.[id]) ? lists[id].filter((item) => typeof item === "string" && allowed.test(item)).slice(0, MAX_PER_SITE) : [];
    return list.length ? [[id, list]] : [];
  }));
  if (raw?.version !== 1) return { hide: {}, block: {} };
  return { hide: read(raw.hide, SELECTOR), block: read(raw.block, PATH) };
}

/** Does a fix block this address? "/clips" covers /clips and /clips/1, not /clipsofmine. */
export function isBlockedByFix(fixes, siteId, pathname) {
  const path = String(pathname).toLowerCase();
  return (fixes.block[siteId] || []).some((start) => {
    const want = start.toLowerCase().replace(/\/$/, "");
    return path === want || path.startsWith(`${want}/`);
  });
}

/**
 * Mark what the fixes hide. The page itself is never hidden whole.
 * @param {ParentNode & { matches?: Element["matches"] }} root
 */
export function markFixed(root, fixes, siteId) {
  for (const selector of fixes.hide[siteId] || []) {
    try {
      const found = [...root.querySelectorAll(selector)];
      if (root instanceof Element && root.matches(selector)) found.push(root);
      for (const el of found) if (!el.matches("html, body, main, #ns-block-overlay") && !el.querySelector("main")) el.setAttribute("data-ns-fixed", "");
    } catch {} // not a selector this browser knows
  }
}
