import { t } from "../platform/i18n.js";

const WAIT_SECONDS = 30;

/**
 * The focus lock: wait, or type a sentence, before blocking gets weaker.
 * Draws its step inside `box` and calls back once it has been done.
 * @param {HTMLElement} box
 * @param {"wait" | "phrase"} lock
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

  let left = WAIT_SECONDS;
  const show = () => { text.textContent = left > 0 ? t("lockWait", [left]) : t("lockReady"); };
  show();
  box.append(text, go);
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
