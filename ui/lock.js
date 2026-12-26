import { t } from "../platform/i18n.js";
import { REASONS } from "../storage/settings.js";

const WAIT_SECONDS = 30;
const BREATH = { seconds: 10, out: 6 }; // four in, six out

export const REASON_TEXT = { bored: "reasonBored", habit: "reasonHabit", friend: "reasonFriend", work: "reasonWork" };

/** @typedef {"off" | "breathe" | "wait" | "phrase"} Lock */

/**
 * Everything someone chose to be asked before blocking lets go: first why, then the focus lock.
 * @param {HTMLElement} box
 * @param {{ reason: boolean, lock: Lock }} steps
 * @param {{ button: string, onDone: (reason?: string) => void }} opts
 * @returns {() => void} stops it
 */
export function askBefore(box, { reason, lock }, { button, onDone }) {
  let stop = () => {};
  const next = (why) => {
    if (lock === "off") onDone(why);
    else stop = askLock(box, lock, { button, onDone: () => onDone(why) });
  };
  if (reason) askReason(box, next);
  else next();
  return () => stop();
}

function askReason(box, onPick) {
  box.textContent = "";
  const text = document.createElement("p");
  text.className = "ns-lock-text";
  text.id = "ns-reason-text";
  text.textContent = t("reasonAsk");
  const list = document.createElement("div");
  list.className = "ns-reasons";
  list.setAttribute("role", "group");
  list.setAttribute("aria-labelledby", text.id);
  for (const reason of REASONS) {
    const pick = document.createElement("button");
    pick.type = "button";
    pick.className = "ns-block-btn";
    pick.dataset.reason = reason;
    pick.textContent = t(REASON_TEXT[reason]);
    pick.addEventListener("click", () => onPick(reason));
    list.append(pick);
  }
  box.append(text, list);
  /** @type {HTMLElement} */ (list.firstElementChild).focus();
}

/**
 * The focus lock: breathe, wait, or type a sentence, before blocking gets weaker.
 * Draws its step inside `box` and calls back once it has been done.
 * @param {HTMLElement} box
 * @param {Exclude<Lock, "off">} lock
 * @param {{ button: string, onDone: () => void }} opts
 * @returns {() => void} stops it
 */
export function askLock(box, lock, { button, onDone }) {
  box.textContent = "";
  const text = document.createElement("p");
  text.className = "ns-lock-text";
  const go = document.createElement("button");
  go.type = "button";
  go.className = "ns-block-btn ns-lock-go";
  go.textContent = button;
  go.disabled = true;
  go.addEventListener("click", () => { if (!go.disabled) onDone(); });

  if (lock === "phrase") {
    const phrase = t("lockPhrase");
    const same = (value) => value.trim().replace(/\s+/g, " ").replace(/[.!]$/, "").toLowerCase() === phrase.toLowerCase();
    const input = document.createElement("input");
    input.type = "text";
    input.className = "ns-lock-input";
    input.autocomplete = "off";
    text.id = "ns-lock-text";
    text.textContent = t("lockType", [phrase]);
    input.setAttribute("aria-labelledby", text.id);
    input.addEventListener("input", () => { go.disabled = !same(input.value); });
    input.addEventListener("paste", (event) => event.preventDefault());
    // Sites have their own shortcuts. Typing here must not press them.
    for (const type of ["keydown", "keyup", "keypress"]) {
      input.addEventListener(type, (event) => {
        event.stopPropagation();
        if (type === "keydown" && event.key === "Enter" && !go.disabled) onDone();
      });
    }
    box.append(text, input, go);
    input.focus();
    return () => {};
  }

  const breathing = lock === "breathe";
  let left = breathing ? BREATH.seconds : WAIT_SECONDS;
  const circle = document.createElement("div");
  circle.className = "ns-breath";
  circle.setAttribute("aria-hidden", "true");
  const show = () => {
    text.textContent = left <= 0 ? t("lockReady") : breathing ? t(left > BREATH.out ? "breatheIn" : "breatheOut") : t("lockWait", [left]);
    circle.dataset.breath = left > BREATH.out ? "in" : "out";
  };
  box.append(...(breathing ? [circle] : []), text, go);
  circle.getBoundingClientRect(); // so the first breath starts small
  show();
  const timer = setInterval(() => {
    // Waiting only counts while the person is looking at it.
    if (document.hidden) return;
    left--;
    show();
    if (left > 0) return;
    clearInterval(timer);
    go.disabled = false;
    go.focus();
  }, 1000);
  return () => clearInterval(timer);
}
