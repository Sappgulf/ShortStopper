import { t } from "../../../platform/i18n.js";
import { addAccessChangeListener, createTab, getVersion, permissionsGetAll, requestAccess, sendRuntimeMessage } from "../../../platform/chrome.js";
import { isWeaker } from "../../../policy/lock_policy.js";
import { isStrict } from "../../../policy/time_policy.js";
import { SITES } from "../../../storage/settings.js";
import { askBefore } from "../../../ui/lock.js";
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
 * Ask why, and with the focus lock on wait or type, before blocking lets go.
 * @param {{ reason?: boolean, lock?: import("../../../ui/lock.js").Lock }} steps
 * @returns {Promise<{ ok: boolean, reason?: string }>} not ok when given up
 */
export function passGate({ reason = false, lock = "off" }) {
  if (lock === "off" && !reason) return Promise.resolve({ ok: true });
  return new Promise((resolve) => {
    const dialog = document.createElement("dialog");
    dialog.className = "ask";
    dialog.setAttribute("aria-labelledby", "askTitle");
    const title = document.createElement("h2");
    title.id = "askTitle";
    title.textContent = t(reason ? "reasonTitle" : lock === "breathe" ? "breatheTitle" : "lockTitle");
    const step = document.createElement("div");
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.className = "btn";
    cancel.textContent = t("lockCancel");
    dialog.append(title, step, cancel);
    document.body.append(dialog);
    dialog.showModal();
    let passed = false;
    let why;
    const stop = askBefore(step, { reason, lock }, {
      button: t("lockContinue"),
      onDone: (picked) => { passed = true; why = picked; dialog.close(); }
    });
    cancel.addEventListener("click", () => dialog.close());
    dialog.addEventListener("close", () => {
      stop();
      dialog.remove();
      resolve({ ok: passed, reason: why });
    });
  });
}

/**
 * Save a change to `settings`, asking first when the focus lock is on.
 * Asks Chrome for access to the optional sites it switches on.
 * @returns {Promise<"saved" | "kept" | "failed" | "denied">}
 */
export async function change(settings, patch) {
  // Hours without breaks can be ended early, but not on a whim.
  const lock = settings.enabled && isStrict(settings) && ["off", "breathe"].includes(settings.lock) ? "wait" : settings.lock;
  if (isWeaker(settings, patch) && !(await passGate({ lock })).ok) return "kept";
  const ask = SITES.filter((site) => site.origin && patch[site.key] && !given.has(site.origin));
  // Saved first, because the browser's question can close the popup that asked it.
  // Both start in the same moment, because Firefox only asks right after a click.
  const saving = saveSettings(patch).then(() => true, () => false);
  const asking = ask.length ? requestAccess(ask.map((site) => site.origin)).catch(() => false) : null;
  if (!(await saving)) return "failed";
  if (settings.enabled && patch.enabled === false) await sendRuntimeMessage({ type: "ns.noteAllowed" });
  Object.assign(settings, patch);

  if (!asking) return "saved";
  if (await asking) {
    for (const site of ask) given.add(site.origin);
    return "saved";
  }
  const off = Object.fromEntries(ask.map((site) => [site.key, false]));
  Object.assign(settings, off);
  await saveSettings(off).catch(() => {});
  return "denied";
}

/** "Chrome 143", or nothing when the browser doesn't say. */
function browserName() {
  const found = navigator.userAgent.match(/(Edg|Firefox)\/(\d+)/) || navigator.userAgent.match(/(Chrome|Version)\/(\d+)/);
  return found ? `${{ Edg: "Edge", Version: "Safari" }[found[1]] || found[1]} ${found[2]}` : "";
}

/** Opens a filled-in GitHub form. Nothing is sent until the person sends it there. */
export function openReport(site) {
  const body = [
    `Site: ${site?.name || ""}`,
    `ShortStopper: ${getVersion()}`,
    `Browser: ${browserName()}`,
    "",
    "What slipped through, and where on the site did you see it?",
    "",
    ""
  ].join("\n");
  const query = new URLSearchParams({ title: `Slipped through${site ? ` on ${site.name}` : ""}`, body });
  return createTab({ url: `https://github.com/Sappgulf/ShortStopper/issues/new?${query}` });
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
