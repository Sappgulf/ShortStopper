import { t } from "../../../platform/i18n.js";
import { sendRuntimeMessage } from "../../../platform/chrome.js";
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
 * @returns {Promise<"saved" | "kept" | "failed">}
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
  return "saved";
}

let statusTimer;
/** @param {"saved" | "kept" | "failed" | string} result */
export function report(result, el = $("status")) {
  clearTimeout(statusTimer);
  el.textContent = result === "saved" ? t("saved") : result === "failed" ? t("saveFailed") : result === "kept" ? t("lockKept") : result;
  el.dataset.bad = String(result === "failed");
  statusTimer = setTimeout(() => { el.textContent = ""; }, result === "failed" ? 8000 : 3000);
}
