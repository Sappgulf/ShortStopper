export function hardHidePage() {
  try {
    document.documentElement.setAttribute("data-ns-preblock", "true");
  } catch {}
}

export function unhidePage() {
  try {
    document.documentElement.removeAttribute("data-ns-preblock");
  } catch {}
}
