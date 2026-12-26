import { t } from "../platform/i18n.js";
import { sendRuntimeMessage } from "../platform/chrome.js";
import { askBefore } from "./lock.js";

const OVERLAY_ID = "ns-block-overlay";
let stopLock = () => {};
let fontsAsked = false;

/** Until they arrive, or if they don't, the block screen uses the computer's own fonts. */
async function loadFonts() {
  if (fontsAsked) return;
  fontsAsked = true;
  const fonts = await sendRuntimeMessage({ type: "ns.getFonts" });
  if (!Array.isArray(fonts)) return;
  ["ShortStopper Board", "ShortStopper Text"].forEach((family, i) => {
    const bytes = Uint8Array.from(atob(fonts[i]), (letter) => letter.charCodeAt(0));
    document.fonts.add(new FontFace(family, bytes, { weight: "1 1000" }));
  });
}

export function isBlockOverlayOpen() {
  return !!document.getElementById(OVERLAY_ID);
}

export function clearBlockOverlay() {
  stopLock();
  document.getElementById(OVERLAY_ID)?.remove();
}

function el(tag, id, text = "") {
  const node = document.createElement(tag);
  if (id) node.id = id;
  node.textContent = text;
  return node;
}

function button(id, text, onClick, className = "ns-block-btn") {
  const node = el("button", id, text);
  node.type = "button";
  node.className = className;
  node.addEventListener("click", onClick);
  return node;
}

/** One of the person's own ideas, and a button for another. */
function swapRow(swaps) {
  const row = el("div", "ns-block-swap");
  const idea = el("p", "");
  idea.setAttribute("aria-live", "polite");
  let at = Math.floor(Math.random() * swaps.length);
  const show = () => {
    const { text, link } = swaps[at];
    const words = el(link ? "a" : "strong", "", text);
    if (link) {
      words.href = link;
      words.rel = "noreferrer";
    }
    idea.replaceChildren(el("span", "", t("swapLead")), " ", words);
  };
  show();
  row.append(idea);
  if (swaps.length > 1) {
    row.append(button("ns-block-another", t("swapAnother"), () => {
      at = (at + 1) % swaps.length;
      show();
    }, "ns-block-link"));
  }
  return row;
}

/**
 * @param {{
 *   title: string, body: string, links?: Array<{ text: string, href: string }>,
 *   own?: { text: string, href: string }, swaps?: Array<{ text: string, link: string }>, lock?: import("./lock.js").Lock, reason?: boolean, allowText?: string,
 *   onBack: () => void, onAllowOnce: ((reason?: string) => void) | null, onOptions: () => void
 * }} opts
 */
export function showBlockOverlay({ title, body, links = [], own, swaps = [], lock = "off", reason = false, allowText = t("blockAllow"), onBack, onAllowOnce, onOptions }) {
  const open = document.getElementById(OVERLAY_ID);
  // A site can change its address many times under the cover. Leave a cover that
  // says the same alone, so a running wait or half a typed sentence survives.
  if (open?.dataset.title === title + body) return;
  clearBlockOverlay();

  const overlay = document.createElement("dialog");
  overlay.id = OVERLAY_ID;
  overlay.dataset.title = title + body;
  overlay.setAttribute("aria-labelledby", "ns-block-title");
  overlay.setAttribute("aria-describedby", "ns-block-body");

  const card = el("div", "ns-block-card");
  const board = el("div", "ns-block-board");
  const heading = el("h2", "ns-block-title", title);
  heading.tabIndex = -1;
  board.append(heading);
  const main = el("div", "ns-block-main");
  if (own?.text || own?.href) {
    const said = el("p", "ns-block-own");
    const words = el(own.href ? "a" : "span", "", own.text || new URL(own.href).hostname.replace(/^www\./, ""));
    if (own.href) {
      words.href = own.href;
      words.rel = "noreferrer";
    }
    said.append(words);
    main.append(said);
  }
  main.append(el("p", "ns-block-body", body));
  if (swaps.length) main.append(swapRow(swaps));

  if (links.length) {
    const list = el("nav", "ns-block-links");
    list.setAttribute("aria-label", t("blockInstead"));
    for (const link of links) {
      const a = el("a", "", link.text);
      a.href = link.href;
      list.append(a);
    }
    main.append(list);
  }

  const actions = el("div", "ns-block-actions");
  const step = el("div", "ns-block-lock");
  const allow = button("ns-block-allow", allowText, () => {
    if (lock !== "off" || reason) allow.hidden = true;
    stopLock = askBefore(step, { reason, lock }, { button: allowText, onDone: onAllowOnce });
  });
  if (!onAllowOnce) allow.hidden = true;
  actions.append(
    button("ns-block-back", t("blockBack"), onBack, "ns-block-btn ns-block-primary"),
    allow,
    button("ns-block-options", t("blockSettings"), onOptions)
  );
  main.append(actions, step);
  card.append(board, main);
  overlay.append(card);
  overlay.addEventListener("cancel", (event) => {
    event.preventDefault();
    onBack();
  });
  document.documentElement.append(overlay);
  overlay.showModal();
  heading.focus(); // Chrome would pick the first link, and draw a box around it
  loadFonts();
}
