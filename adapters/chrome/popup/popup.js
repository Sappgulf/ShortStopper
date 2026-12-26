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
import { localizePage, strictText, t, timeLeft } from "../../../platform/i18n.js";
import { siteFromHost } from "../../../policy/shortform.js";
import { computeMode } from "../../../policy/settings_policy.js";
import { isBlockingTime, isStrict, minutesOn, nextScheduleStart, pauseEnd, scheduleFor, takeMinutes } from "../../../policy/time_policy.js";
import { normalizeKey } from "../../../runtime/channel.js";
import { CREATOR, SITES } from "../../../storage/settings.js";
import { lastWeek } from "../../../storage/stats.js";
import { getSettings } from "../storage.js";
import { $, change, drawNumber, openReport, passGate, report, siteLabel, siteOn, siteRow, watchAccess } from "../ui/shared.js";

let settings;
let pausedUntil = 0;
let allowedUntil = 0; // on the open tab only
let tab = null;
let here = null;
let channelKeys = [];
let allowance = null;
let watching = false; // the open tab shows a feed on today's minutes

/** "instagram:name" or "tiktok:name", when the open page is somebody's. */
const creator = () => (CREATOR.test(channelKeys[0]) ? channelKeys[0] : "");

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
  if (isStrict(settings) && SITES.some((site) => siteOn(settings, site))) return strictText(settings.strict);
  if (left > 0) return t("statePaused", [timeLeft(left)]);
  const chosen = SITES.filter((site) => siteOn(settings, site));
  const on = chosen.filter((site) => isBlockingTime(settings, site.id)).length;
  if (chosen.length && !on) {
    const next = Math.min(...chosen.map((site) => nextScheduleStart(scheduleFor(settings, site.id)) || Infinity));
    return next < Infinity
      ? t("stateLater", [new Date(next).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" })])
      : t("stateOff");
  }
  if (!on) return t(settings.hideAds ? "stateAdsOnly" : "stateNothing");
  return on === 1 ? t("stateOnOne") : t("stateOn", [on]);
}

function draw() {
  const strict = settings.enabled && isStrict(settings);
  const paused = settings.enabled && !strict && pausedUntil > Date.now();
  $("state").textContent = stateText();
  $("enabled").checked = settings.enabled;
  $("hideAds").checked = settings.hideAds;
  for (const site of SITES) $(site.key).checked = siteOn(settings, site);
  $("adsCount").hidden = !settings.hideAds;
  $("pause").hidden = !settings.enabled;
  $("noBreaks").hidden = !strict;
  $("pauseChoices").hidden = paused || strict;
  $("resume").hidden = !paused;

  const timed = settings.enabled && !paused && !strict && minutesOn(settings) > 0 && here && siteOn(settings, here) &&
    isBlockingTime(settings, here.id);
  $("minutesRow").hidden = !timed;
  if (timed) {
    const { leftMs } = takeMinutes(allowance, minutesOn(settings), 0);
    $("minutesText").textContent = leftMs ? t("popMinutesLeft", [timeLeft(leftMs)]) : t("popMinutesSpent");
    $("openFeed").hidden = !leftMs;
    $("openFeed").textContent = t(watching ? "popBlockAgain" : "popOpenFeed");
  }

  const tabLeft = allowedUntil - Date.now();
  $("tabNote").hidden = tabLeft <= 0 || paused || strict;
  if (tabLeft > 0) $("tabNoteText").textContent = t("popTabAllowed", [timeLeft(tabLeft)]);

  if (channelKeys.length) $("channelAllowed").checked = creator() ? settings.creators.includes(creator()) : computeMode(settings, channelKeys) === "off";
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

/** From Sunday to Tuesday, until it has been opened. */
async function offerRecap() {
  if (new Date().getDay() > 2) return;
  const stats = (await sendRuntimeMessage({ type: "ns.getStats" }))?.stats;
  const week = lastWeek(stats);
  const seen = (await getLocal("recapSeen"))?.recapSeen;
  $("openRecap").hidden = !week.total || seen === week.to;
}

const openStats = (hash = "") => createTab({ url: getRuntimeUrl(`adapters/chrome/stats/stats.html${hash}`) });

(async function init() {
  localizePage();
  void drawCounts();
  void offerRecap();
  [settings, [tab = null], { pausedUntil = 0, allowance = null }] = await Promise.all([
    getSettings(),
    queryTabs({ active: true, currentWindow: true }),
    getLocal(["pausedUntil", "allowance"]),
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
      const { ok, reason } = await passGate({ reason: settings.askReason, lock: settings.lock });
      if (!ok) return report("kept");
      await setPause(pauseEnd(button.dataset.pause));
      await sendRuntimeMessage({ type: "ns.noteAllowed", reason });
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
  $("openFeed").addEventListener("click", async () => {
    if (watching) {
      await toTab({ type: "ns.disableBypass" });
      watching = false;
      return draw();
    }
    const { ok, reason } = await passGate({ reason: settings.askReason, lock: settings.lock === "breathe" ? "breathe" : "off" });
    if (!ok) return report("kept");
    if (!(await toTab({ type: "ns.openFeed" }))?.ok) return report(t("popReload"));
    if (reason) await sendRuntimeMessage({ type: "ns.noteAllowed", reason, planned: true });
    window.close();
  });
  $("report").addEventListener("click", () => openReport(here));
  $("openRecap").addEventListener("click", () => openStats("#recap"));
  $("openStats").addEventListener("click", () => openStats());

  $("channelAllowed").addEventListener("change", () => {
    if (creator()) {
      const rest = settings.creators.filter((key) => key !== creator());
      return save({ creators: $("channelAllowed").checked ? [...rest, creator()] : rest });
    }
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
    watching = !!state?.watching;
    if (state?.bypassMs) allowedUntil = Date.now() + state.bypassMs;
    if (["youtube", "instagram", "tiktok"].includes(here.id)) {
      channelKeys = (await toTab({ type: "ns.getChannelKey" }))?.channelKeys || [];
      $("channelText").textContent = creator() ? t("popCreator", [`@${creator().split(":")[1]}`]) : t("popChannel", [channelKeys[0] || ""]);
      $("channelRow").hidden = !channelKeys.length;
    }
    draw();
  }
  setInterval(async () => {
    if (watching) allowance = (await getLocal("allowance"))?.allowance;
    if (pausedUntil || allowedUntil || watching || settings.schedule.on || settings.strict.on || Object.keys(settings.siteSchedules).length) draw();
  }, 1000);
})().catch(() => {
  $("state").textContent = t("loadFailed");
});
