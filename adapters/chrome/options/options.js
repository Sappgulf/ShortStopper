import { addStorageChangeListener, createTab, getRuntimeUrl, permissionsGetAll } from "../../../platform/chrome.js";
import { localizePage, t } from "../../../platform/i18n.js";
import { channelKeyFromUrl, normalizeKey } from "../../../runtime/channel.js";
import { DEFAULT_SETTINGS, SITES, TOGGLE_KEYS, sanitizeSettings } from "../../../storage/settings.js";
import { getSettings } from "../storage.js";
import { $, change, report, siteOn, siteRow, sitesOf, watchAccess } from "../ui/shared.js";

let settings;

function smallButton(text, about, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "btn";
  button.textContent = text;
  button.setAttribute("aria-label", `${text}: ${about}`);
  button.addEventListener("click", onClick);
  return button;
}

function item(text, ...controls) {
  const li = document.createElement("li");
  const span = document.createElement("span");
  span.textContent = text;
  li.append(span, ...controls);
  return li;
}

function drawChannels() {
  const allowed = settings.channelWhitelist.map((key) => item(key, smallButton(t("channelRemove"), key, () =>
    save({ channelWhitelist: settings.channelWhitelist.filter((other) => other !== key) }))));
  if (!allowed.length) {
    const empty = item(t("channelsEmpty"));
    empty.className = "quiet";
    allowed.push(empty);
  }
  $("whitelistList").replaceChildren(...allowed);

  const entries = Object.entries(settings.channelOverrides).sort(([a], [b]) => a.localeCompare(b));
  $("overrides").hidden = !entries.length;
  $("overrideList").replaceChildren(...entries.map(([key, mode]) => {
    const select = document.createElement("select");
    select.setAttribute("aria-label", key);
    for (const [value, name] of [["both", "modeBoth"], ["hide", "modeHide"], ["redirect", "modeRedirect"], ["off", "modeOff"]]) {
      select.add(new Option(t(name), value, false, value === mode));
    }
    select.addEventListener("change", () => save({ channelOverrides: { ...settings.channelOverrides, [key]: select.value } }));
    return item(key, select, smallButton(t("channelRemove"), key, () => {
      const { [key]: _, ...rest } = settings.channelOverrides;
      save({ channelOverrides: rest });
    }));
  }));
}

function draw() {
  for (const key of TOGGLE_KEYS) $(key).checked = settings[key];
  for (const site of SITES) $(site.key).checked = siteOn(settings, site);
  $("powerText").textContent = t(settings.enabled ? "powerOn" : "powerOff");
  for (const name of ["singleVideos", "lock"]) {
    for (const input of document.querySelectorAll(`input[name="${name}"]`)) input.checked = input.value === settings[name];
  }
  $("limitField").hidden = settings.singleVideos !== "limit";
  $("singleLimit").value = settings.singleLimit;

  const { on, days, from, to } = settings.schedule;
  $("scheduleOn").checked = on;
  $("hoursDetail").hidden = !on;
  $("scheduleFrom").value = from;
  $("scheduleTo").value = to;
  for (const input of $("days").querySelectorAll("input")) input.checked = days.includes(Number(input.value));
  $("hoursNote").textContent = t(!days.length ? "hoursNoDays" : from === to ? "hoursAllDay" : from > to ? "hoursOvernight" : "hoursNormal");

  drawChannels();
  $("backup").value = JSON.stringify(settings, null, 2);
}

async function save(patch, done = "saved") {
  const result = await change(settings, patch);
  report(result === "saved" ? done : result);
  draw();
  return result === "saved";
}

/** "@name", a channel's address, or a bare name. */
function readChannel(text) {
  const value = text.trim();
  if (/youtube\.com\//i.test(value)) return channelKeyFromUrl(value.startsWith("http") ? value : `https://${value}`);
  if (/^UC[\w-]{22}$/.test(value)) return value;
  return /^@?[^\s/@]{3,30}$/.test(value) ? `@${value.replace(/^@/, "").toLowerCase()}` : null;
}

function drawDays() {
  for (const day of [1, 2, 3, 4, 5, 6, 0]) {
    const label = document.createElement("label");
    const input = document.createElement("input");
    input.type = "checkbox";
    input.value = String(day);
    const span = document.createElement("span");
    span.textContent = new Date(2024, 0, 7 + day).toLocaleDateString([], { weekday: "short" });
    label.append(input, span);
    $("days").append(label);
  }
}

function saveSchedule() {
  const from = $("scheduleFrom").value || settings.schedule.from;
  const to = $("scheduleTo").value || settings.schedule.to;
  const days = [...$("days").querySelectorAll("input:checked")].map((input) => Number(input.value)).sort();
  save({ schedule: { on: $("scheduleOn").checked, days, from, to } });
}

(async function init() {
  localizePage();
  document.title = `ShortStopper: ${t("options")}`;
  $("feedSites").append(...sitesOf("feed").map((site) => siteRow(site)));
  $("postSites").append(...sitesOf("posts").map((site) => siteRow(site, site.name)));
  drawDays();
  settings = await getSettings();
  await watchAccess(draw);
  draw();

  for (const key of TOGGLE_KEYS) $(key).addEventListener("change", () => save({ [key]: $(key).checked }));
  for (const name of ["singleVideos", "lock"]) {
    for (const input of document.querySelectorAll(`input[name="${name}"]`)) {
      input.addEventListener("change", () => save({ [name]: input.value }));
    }
  }
  $("singleLimit").addEventListener("change", () => {
    save({ singleLimit: sanitizeSettings({ singleLimit: $("singleLimit").valueAsNumber }).singleLimit });
  });
  $("scheduleOn").addEventListener("change", saveSchedule);
  $("days").addEventListener("change", saveSchedule);
  // Not on every keystroke: a half-typed time would be saved.
  for (const id of ["scheduleFrom", "scheduleTo"]) {
    $(id).addEventListener("blur", () => { if ($(id).value !== settings.schedule[id === "scheduleTo" ? "to" : "from"]) saveSchedule(); });
  }

  $("addChannel").addEventListener("submit", async (event) => {
    event.preventDefault();
    const key = readChannel($("channelName").value);
    if (!key) return report(t("channelInvalid"));
    if (settings.channelWhitelist.some((other) => normalizeKey(other) === normalizeKey(key))) return report(t("channelThere"));
    if (settings.channelWhitelist.length >= 500) return report(t("channelsFull"));
    if (await save({ channelWhitelist: [...settings.channelWhitelist, key] })) $("channelName").value = "";
  });

  $("copy").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText($("backup").value);
      report(t("copied"));
    } catch {
      report(t("copyFailed"));
    }
  });
  $("restore").addEventListener("click", async () => {
    let saved = null;
    try { saved = JSON.parse($("backup").value); } catch {}
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) return report(t("backupInvalid"));
    // Settings the text doesn't mention stay as they are.
    await save(sanitizeSettings({ ...settings, ...saved }), t("restored"));
  });
  $("resetDefaults").addEventListener("click", async () => {
    if (confirm(t("resetAsk"))) await save(structuredClone(DEFAULT_SETTINGS), t("resetDone"));
  });

  $("openStats").addEventListener("click", () => createTab({ url: getRuntimeUrl("adapters/chrome/stats/stats.html") }));
  $("runSafetyCheck").addEventListener("click", async () => {
    const all = await permissionsGetAll().catch(() => null);
    $("safetyReport").textContent = [
      `${t("accessPermissions")}: ${(all?.permissions || []).join(", ")}`,
      `${t("accessSites")}: ${(all?.origins || []).join(", ")}`
    ].join("\n");
  });

  // The popup or another browser may change a setting while this page is open.
  addStorageChangeListener(async (_changes, area) => {
    if (area !== "sync" || document.querySelector("dialog[open]")) return;
    const next = await getSettings();
    if (JSON.stringify(next) === JSON.stringify(settings)) return;
    settings = next;
    if (document.activeElement !== $("backup")) draw();
  });
})().catch(() => report(t("loadFailed")));
