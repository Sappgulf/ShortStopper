import {
  createTab,
  getLocal,
  getRuntimeUrl,
  openOptionsPage,
  queryTabs,
  sendRuntimeMessage,
  sendTabMessage,
  setLocal
} from "../../../platform/chrome.js";
import { localizePage, t, timeLeft } from "../../../platform/i18n.js";
import { siteFromHost } from "../../../policy/shortform.js";
import { computeMode } from "../../../policy/settings_policy.js";
import { isWithinSchedule, nextScheduleStart, pauseEnd } from "../../../policy/time_policy.js";
import { normalizeKey } from "../../../runtime/channel.js";
import { SITES } from "../../../storage/settings.js";
import { getSettings } from "../storage.js";
import { $, change, drawNumber, passLock, report, siteLabel, siteOn, siteRow, watchAccess } from "../ui/shared.js";

let settings;
let pausedUntil = 0;
let allowedUntil = 0; // on the open tab only
let tab = null;
let here = null;
let channelKeys = [];

const toTab = async (msg) => {
  try { return await sendTabMessage(tab.id, msg); }
  catch { return null; }
};

async function drawCounts() {
  const res = await sendRuntimeMessage({ type: "ns.getTotals" });
  drawNumber($("videosToday"), res?.blockedTotal ?? NaN);
  drawNumber($("adsToday"), res?.adsTotal ?? NaN);
}

function stateText() {
  const left = pausedUntil - Date.now();
  if (!settings.enabled) return t("stateOff");
  if (left > 0) return t("statePaused", [timeLeft(left)]);
  const on = SITES.filter((site) => siteOn(settings, site)).length;
  if (on && !isWithinSchedule(settings.schedule)) {
    const next = nextScheduleStart(settings.schedule);
    return next
      ? t("stateLater", [new Date(next).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" })])
      : t("stateOff");
  }
  if (!on) return t(settings.hideAds ? "stateAdsOnly" : "stateNothing");
  return on === 1 ? t("stateOnOne") : t("stateOn", [on]);
}

function draw() {
  const paused = settings.enabled && pausedUntil > Date.now();
  $("state").textContent = stateText();
  $("enabled").checked = settings.enabled;
  $("hideAds").checked = settings.hideAds;
  for (const site of SITES) $(site.key).checked = siteOn(settings, site);
  $("adsCount").hidden = !settings.hideAds;
  $("pause").hidden = !settings.enabled;
  $("pauseChoices").hidden = paused;
  $("resume").hidden = !paused;

  const tabLeft = allowedUntil - Date.now();
  $("tabNote").hidden = tabLeft <= 0 || paused;
  if (tabLeft > 0) $("tabNoteText").textContent = t("popTabAllowed", [timeLeft(tabLeft)]);

  if (channelKeys.length) $("channelAllowed").checked = computeMode(settings, channelKeys) === "off";
}

async function save(patch) {
  const result = await change(settings, patch);
  report(result);
  draw();
}

async function setPause(until) {
  try {
    await setLocal({ pausedUntil: until });
  } catch {
    report("failed");
    return;
  }
  pausedUntil = until;
  draw();
}

(async function init() {
  localizePage();
  void drawCounts();
  [settings, [tab = null], pausedUntil] = await Promise.all([
    getSettings(),
    queryTabs({ active: true, currentWindow: true }),
    getLocal("pausedUntil").then((res) => Number(res?.pausedUntil) || 0),
    watchAccess(() => draw())
  ]);

  try {
    const siteId = tab?.url ? siteFromHost(new URL(tab.url).hostname) : null;
    here = SITES.find((site) => site.id === siteId) || null;
  } catch {}

  for (const site of SITES) {
    if (site === here) $("hereSite").append(siteRow(site, t("popBlockSite", [siteLabel(site)])));
    else $("sites").append(siteRow(site, site.name));
  }
  $("here").hidden = !here;
  // Over a supported page that page comes first, and the rest folds away.
  $("sitesFold").open = !here;
  if (here) $("sitesTitle").textContent = t("popOtherSites");
  draw();

  for (const id of ["enabled", "hideAds", ...SITES.map((site) => site.key)]) {
    $(id).addEventListener("change", () => save({ [id]: $(id).checked }));
  }
  $("enabled").disabled = false;

  for (const button of document.querySelectorAll("[data-pause]")) {
    button.addEventListener("click", async () => {
      if (!(await passLock(settings.lock))) return report("kept");
      await setPause(pauseEnd(button.dataset.pause));
      await sendRuntimeMessage({ type: "ns.noteAllowed" });
      $("resume").focus();
    });
  }
  $("resume").addEventListener("click", () => setPause(0));
  $("blockAgain").addEventListener("click", async () => {
    await toTab({ type: "ns.disableBypass" });
    allowedUntil = 0;
    draw();
  });
  $("openOptions").addEventListener("click", () => openOptionsPage());
  $("openStats").addEventListener("click", () => createTab({ url: getRuntimeUrl("adapters/chrome/stats/stats.html") }));

  $("channelAllowed").addEventListener("change", () => {
    const names = channelKeys.map(normalizeKey);
    const others = (key) => !names.includes(normalizeKey(key));
    const list = settings.channelWhitelist.filter(others);
    save({
      channelWhitelist: $("channelAllowed").checked ? [...list, channelKeys[0]] : list,
      // A mode set for this channel would win over the list, so the switch replaces it.
      channelOverrides: Object.fromEntries(Object.entries(settings.channelOverrides).filter(([key]) => others(key)))
    });
  });

  if (here) {
    const state = await toTab({ type: "ns.getState" });
    if (state?.bypassMs) allowedUntil = Date.now() + state.bypassMs;
    if (here.id === "youtube") {
      channelKeys = (await toTab({ type: "ns.getChannelKey" }))?.channelKeys || [];
      $("channelText").textContent = t("popChannel", [channelKeys[0] || ""]);
      $("channelRow").hidden = !channelKeys.length;
    }
    draw();
  }
  setInterval(() => {
    if (pausedUntil || allowedUntil || settings.schedule.on) draw();
  }, 1000);
})().catch(() => {
  $("state").textContent = t("loadFailed");
});
