const OVERLAY_ID = "ns-block-overlay";
const TITLE_ID = "ns-block-title";
const BODY_ID = "ns-block-body";
const ACTIONS_ID = "ns-block-actions";
const BACK_ID = "ns-block-back";
const ALLOW_ID = "ns-block-allow";
const OPTIONS_ID = "ns-block-options";

function ensureOverlayElements() {
  let overlay = document.getElementById(OVERLAY_ID);
  if (!overlay) {
    overlay = document.createElement("dialog");
    overlay.id = OVERLAY_ID;
    document.documentElement.appendChild(overlay);
  }

  let title = overlay.querySelector(`#${TITLE_ID}`);
  let body = overlay.querySelector(`#${BODY_ID}`);
  let back = overlay.querySelector(`#${BACK_ID}`);
  let allow = overlay.querySelector(`#${ALLOW_ID}`);
  let options = overlay.querySelector(`#${OPTIONS_ID}`);

  if (!title || !body || !back || !allow || !options) {
    overlay.textContent = "";

    const card = document.createElement("div");
    card.id = "ns-block-card";
    overlay.setAttribute("aria-labelledby", TITLE_ID);
    overlay.setAttribute("aria-describedby", BODY_ID);

    title = document.createElement("div");
    title.id = TITLE_ID;

    body = document.createElement("div");
    body.id = BODY_ID;

    const actions = document.createElement("div");
    actions.id = ACTIONS_ID;

    back = document.createElement("button");
    back.id = BACK_ID;
    back.className = "ns-block-btn ns-block-main";
    back.type = "button";
    back.textContent = "Go back";

    allow = document.createElement("button");
    allow.id = ALLOW_ID;
    allow.className = "ns-block-btn";
    allow.type = "button";
    allow.textContent = "Allow once (10 min)";

    options = document.createElement("button");
    options.id = OPTIONS_ID;
    options.className = "ns-block-btn";
    options.type = "button";
    options.textContent = "Open settings";

    actions.appendChild(back);
    actions.appendChild(allow);
    actions.appendChild(options);

    card.appendChild(title);
    card.appendChild(body);
    card.appendChild(actions);
    overlay.appendChild(card);
  }

  return { overlay, title, body, back, allow, options };
}

export function isBlockOverlayOpen() {
  return !!document.getElementById(OVERLAY_ID);
}

export function clearBlockOverlay() {
  const overlay = document.getElementById(OVERLAY_ID);
  if (overlay) overlay.remove();
}

/**
 * @param {{ label: string, note?: string, onBack: () => void, onAllowOnce: () => void, onOptions: () => void }} opts
 */
export function showBlockOverlay({ label, note, onBack, onAllowOnce, onOptions }) {
  const { overlay, title, body, back, allow, options } = ensureOverlayElements();
  title.textContent = `${label} ${label.endsWith("s") ? "are" : "is"} blocked`;
  body.textContent = `${note || "The rest of the site still works."} You can change this anytime in settings.`;

  back.onclick = onBack;
  allow.onclick = onAllowOnce;
  options.onclick = onOptions;
  overlay.oncancel = (event) => {
    event.preventDefault();
    onBack();
  };
  if (!overlay.open) overlay.showModal();
}
