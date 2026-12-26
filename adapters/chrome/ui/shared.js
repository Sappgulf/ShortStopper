import { t } from "../../../platform/i18n.js";
import { addAccessChangeListener, permissionsGetAll, requestAccess, sendRuntimeMessage } from "../../../platform/chrome.js";
import { isWeaker } from "../../../policy/lock_policy.js";
import { SITES } from "../../../storage/settings.js";
import { askLock } from "../../../ui/lock.js";
import { saveSettings } from "../storage.js";

export const $ = (id) => /** @type {any} */ (document.getElementById(id));
export const siteLabel = (site) => (site.kind === "posts" ? t("videoPosts", [site.name]) : site.label);

/** Hang a number on the board, one plate a digit. */
export function drawNumber(el, value, digits = 2) {
  const known = Number.isFinite(value);
  const text = known ? value.toLocaleString() : "–";
  const said = document.createElement("span");
  said.className = "sr";
  said.textContent = text;
  const plates = [...(known ? text.padStart(digits, "0") : text.padStart(digits, "–"))].map((char) => {
    const plate = document.createElement("i");
    plate.setAttribute("aria-hidden", "true");
    plate.textContent = char;
    if (!/[\d–]/.test(char)) plate.className = "sep";
    return plate;
  });
  el.classList.add("plates");
  el.replaceChildren(said, ...plates);
}

/** One switch for one site. */
export function siteRow(site, text = siteLabel(site)) {
  const label = document.createElement("label");
  label.className = "row";
  const name = document.createElement("span");
  name.textContent = text;
  const input = document.createElement("input");
  input.type = "checkbox";
  input.id = site.key;
  label.append(name, input);
  return label;
}

let given = new Set();

/** Ask which optional sites Chrome lets ShortStopper run on, now and whenever that changes. */
export async function watchAccess(onChange) {
  const read = async () => { given = new Set((await permissionsGetAll()).origins); };
  addAccessChangeListener(async () => { await read(); onChange(); });
  await read();
}

/**
 * Settings travel between computers with Chrome Sync, access to a site doesn't.
 * A site is on only with both.
 */
export const siteOn = (settings, site) => settings[site.key] && (!site.origin || given.has(site.origin));

export const sitesOf = (kind) => SITES.filter((site) => site.kind === kind);

/**
 * With the focus lock on, wait or type first. Resolves false when given up.
 * @param {"off" | "wait" | "phrase"} lock
 */
export function passLock(lock) {
  if (lock === "off") return Promise.resolve(true);
  return new Promise((resolve) => {
    const dialog = document.createElement("dialog");
    dialog.className = "ask";
    dialog.setAttribute("aria-labelledby", "askTitle");
    const title = document.createElement("h2");
    title.id = "askTitle";
    title.textContent = t("lockTitle");
    const step = document.createElement("div");
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.className = "btn";
    cancel.textContent = t("lockCancel");
    dialog.append(title, step, cancel);
    document.body.append(dialog);
    dialog.showModal();
    let passed = false;
    const stop = askLock(step, lock, {
      button: t("lockContinue"),
      onDone: () => { passed = true; dialog.close(); }
    });
    cancel.addEventListener("click", () => dialog.close());
    dialog.addEventListener("close", () => {
      stop();
      dialog.remove();
      resolve(passed);
    });
  });
}

/**
 * Save a change to `settings`, asking first when the focus lock is on.
 * Asks Chrome for access to the optional sites it switches on.
 * @returns {Promise<"saved" | "kept" | "failed" | "denied">}
 */
export async function change(settings, patch) {
  if (isWeaker(settings, patch) && !(await passLock(settings.lock))) return "kept";
  try {
    await saveSettings(patch);
  } catch {
    return "failed";
  }
  if (settings.enabled && patch.enabled === false) await sendRuntimeMessage({ type: "ns.noteAllowed" });
  Object.assign(settings, patch);

  // Saved first, because Chrome's question can close the popup that asked it.
  const ask = SITES.filter((site) => site.origin && patch[site.key] && !given.has(site.origin));
  if (!ask.length) return "saved";
  const yes = await requestAccess(ask.map((site) => site.origin)).catch(() => false);
  if (yes) {
    for (const site of ask) given.add(site.origin);
    return "saved";
  }
  const off = Object.fromEntries(ask.map((site) => [site.key, false]));
  Object.assign(settings, off);
  await saveSettings(off).catch(() => {});
  return "denied";
}

let statusTimer;
const RESULTS = { saved: "saved", failed: "saveFailed", kept: "lockKept", denied: "accessDenied" };
/** @param {"saved" | "kept" | "failed" | "denied" | string} result */
export function report(result, el = $("status")) {
  clearTimeout(statusTimer);
  el.textContent = RESULTS[result] ? t(RESULTS[result]) : result;
  el.dataset.bad = String(result === "failed");
  statusTimer = setTimeout(() => { el.textContent = ""; }, result === "failed" || result === "denied" ? 8000 : 3000);
}
