import {
  createTab,
  getRuntimeUrl,
  getSync,
  openOptionsPage,
  queryTabs,
  sendRuntimeMessage,
  sendTabMessage,
  setSync
} from "../../../platform/chrome.js";
import { siteFromHost } from "../../../policy/shortform.js";
import { DEFAULT_SETTINGS, sanitizeSettings } from "../../../storage/settings.js";

const TOGGLE_IDS = [
  "enabled",
  "blockYouTubeShorts",
  "blockInstagramReels",
  "blockFacebookReels",
  "blockTikTok",
  "blockSnapchatSpotlight",
  "blockPinterestWatch",
  "whitelistMode",
  "redirectShorts",
  "hideShelves",
  "hideLinks",
  "hideSidebarEntry",
  "hideChannelShortsTab",
  "hideAds"
];

function $(id) { return document.getElementById(id); }
let statusTimer;
function setStatus(t) {
  clearTimeout(statusTimer);
  $("status").textContent = t || "";
  if (t) statusTimer = setTimeout(() => setStatus(""), 2500);
}

function refreshBlockingSummary(settings) {
  const sites = TOGGLE_IDS.filter(key => key.startsWith("block") && settings[key]).length;
  $("blockingSummary").textContent = !settings.enabled ? "Paused on all sites"
    : sites === 0 ? (settings.hideAds ? "Blocking ads only" : "Nothing selected")
    : `Short videos off on ${sites} of 6 sites${settings.hideAds ? ", ads too" : ""}`;
}
function norm(k) { return String(k || "").trim().toLowerCase(); }

async function getActiveTab() {
  const tabs = await queryTabs({ active: true, currentWindow: true });
  return tabs[0] || null;
}

async function sendToTab(tabId, msg) {
  try { return await sendTabMessage(tabId, msg); }
  catch { return null; }
}

async function loadCounter() {
  const res = await sendRuntimeMessage({ type: "ns.getTotals" });
  const show = (id, labelId, value, one, many) => {
    $(id).textContent = Number.isFinite(value) ? value.toLocaleString() : "–";
    $(labelId).textContent = value === 1 ? one : many;
  };
  show("videosToday", "videosLabel", res?.blockedTotal, "short video", "short videos");
  show("adsToday", "adsLabel", res?.adsTotal, "ad", "ads");
}

(async function init() {
  void loadCounter();

  const settings = sanitizeSettings(await getSync(DEFAULT_SETTINGS));

  for (const id of TOGGLE_IDS) $(id).checked = !!settings[id];
  refreshBlockingSummary(settings);

  const tab = await getActiveTab();
  const tabId = tab?.id;
  let siteId = null;

  try {
    siteId = tab?.url ? siteFromHost(new URL(tab.url).hostname) : null;
  } catch {
    siteId = null;
  }

  const channelSection = $("channelSection");
  if (channelSection) channelSection.style.display = siteId === "youtube" ? "" : "none";

  let channelKey = null;
  if (tabId && siteId === "youtube") {
    const res = await sendToTab(tabId, { type: "ns.getChannelKey" });
    channelKey = res?.channelKey || null;
  }

  $("channelKey").textContent = channelKey || "(unknown on this page)";

  const whitelistBtn = $("toggleWhitelist");
  const modeSelect = $("channelMode");

  function isWhitelistedNow() {
    const list = Array.isArray(settings.channelWhitelist) ? settings.channelWhitelist : [];
    return !!channelKey && list.some((x) => norm(x) === norm(channelKey));
  }

  function currentMode() {
    if (!channelKey) return "both";
    const ov = settings.channelOverrides || {};
    return ov[channelKey] || (settings.whitelistMode && isWhitelistedNow() ? "off" : "both");
  }

  function refreshChannelControls() {
    const can = !!channelKey;
    whitelistBtn.disabled = !can;
    modeSelect.disabled = !can;

    if (!can) {
      whitelistBtn.textContent = "No YouTube channel detected";
      modeSelect.value = "both";
      return;
    }

    whitelistBtn.textContent = isWhitelistedNow() ? "Remove from allowlist" : "Add to allowlist";
    modeSelect.value = currentMode();
  }

  refreshChannelControls();

  for (const id of TOGGLE_IDS) {
    $(id).addEventListener("change", async () => {
      const value = $(id).checked;
      try {
        await setSync({ [id]: value });
      } catch {
        $(id).checked = settings[id];
        setStatus("Couldn’t save. Try again.");
        return;
      }
      settings[id] = value;
      refreshBlockingSummary(settings);
      refreshChannelControls();
      setStatus("Saved");
      if (tabId) await sendToTab(tabId, { type: "ns.reapply" });
      await loadCounter();
    });
  }

  whitelistBtn.addEventListener("click", async () => {
    if (!channelKey) return;

    const list = Array.isArray(settings.channelWhitelist) ? settings.channelWhitelist.slice() : [];
    const idx = list.findIndex((x) => norm(x) === norm(channelKey));
    if (idx >= 0) list.splice(idx, 1);
    else list.push(channelKey);

    settings.channelWhitelist = list;
    await setSync({ channelWhitelist: list });
    setStatus("Saved");
    refreshChannelControls();
    if (tabId) await sendToTab(tabId, { type: "ns.reapply" });
  });

  modeSelect.addEventListener("change", async () => {
    if (!channelKey) return;

    const ov = { ...(settings.channelOverrides || {}) };
    ov[channelKey] = modeSelect.value;
    settings.channelOverrides = ov;

    await setSync({ channelOverrides: ov });
    setStatus("Saved");
    if (tabId) await sendToTab(tabId, { type: "ns.reapply" });
  });

  $("resetToday").addEventListener("click", async () => {
    await sendRuntimeMessage({ type: "ns.resetToday" });
    await loadCounter();
    setStatus("Reset");
  });

  $("openOptions").addEventListener("click", (e) => {
    e.preventDefault();
    openOptionsPage();
  });

  $("openStats").addEventListener("click", (e) => {
    e.preventDefault();
    createTab({ url: getRuntimeUrl("adapters/chrome/stats/stats.html") });
  });

  $("enabled").disabled = false;
})().catch(() => {
  $("blockingSummary").textContent = "Couldn’t load settings. Close and reopen ShortStopper.";
});
