/**
 * Text in the person's own language, from _locales. English when there is none.
 * @param {string} key
 * @param {Array<string | number>} [values]
 */
export function t(key, values = []) {
  return globalThis.chrome?.i18n?.getMessage(key, values.map(String)) || key;
}

/** Translate a page's marked elements. The English in the HTML stays if a text is missing. */
export function localizePage(root = document) {
  const lang = globalThis.chrome?.i18n?.getUILanguage?.();
  if (lang) document.documentElement.lang = t("langCode") === "langCode" ? "en" : t("langCode");
  for (const el of root.querySelectorAll("[data-i18n]")) {
    const text = t(el.dataset.i18n);
    if (text !== el.dataset.i18n) el.textContent = text;
  }
  for (const el of root.querySelectorAll("[data-i18n-label]")) {
    const text = t(el.dataset.i18nLabel);
    if (text !== el.dataset.i18nLabel) el.setAttribute("aria-label", text);
  }
  for (const el of root.querySelectorAll("[data-i18n-placeholder]")) {
    const text = t(el.dataset.i18nPlaceholder);
    if (text !== el.dataset.i18nPlaceholder) el.setAttribute("placeholder", text);
  }
}

/** "9 PM" or "21:00", the way this person writes times. */
export const clockTime = (hours, minutes = 0) => new Date(2024, 0, 1, hours, minutes).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

/** During hours without breaks: "No breaks until 23:59." */
export function strictText({ from, to }) {
  if (from === to) return t("strictToday");
  const [hours, minutes] = to.split(":").map(Number);
  return t("strictUntil", [clockTime(hours, minutes)]);
}

/** "9:41", or "2 h 5 min" for longer waits. */
export function timeLeft(ms) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  if (seconds < 3600) return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  return t("hoursMinutes", [Math.floor(seconds / 3600), Math.floor((seconds % 3600) / 60)]);
}
