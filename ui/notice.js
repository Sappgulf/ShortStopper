const NOTICE_ID = "ns-notice";
let timer = 0;

export function clearNotice() {
  clearTimeout(timer);
  document.getElementById(NOTICE_ID)?.remove();
}

/** A few words over the page, also over a video that fills the screen. They leave by themselves. */
export function showNotice(text) {
  clearNotice();
  const box = document.createElement("div");
  box.id = NOTICE_ID;
  box.setAttribute("role", "status");
  box.setAttribute("popover", "manual");
  document.documentElement.append(box);
  box.showPopover?.();
  box.textContent = text; // after it is on the page, so screen readers say it
  timer = setTimeout(clearNotice, 12_000);
}
