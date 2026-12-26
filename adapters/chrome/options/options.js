import { addStorageChangeListener, createTab, getRuntimeUrl, getShortcuts, openShortcutSettings, permissionsGetAll } from "../../../platform/chrome.js";
import { localizePage, t } from "../../../platform/i18n.js";
import { creatorFromUrl } from "../../../policy/route_policy.js";
import { siteFromHost } from "../../../policy/shortform.js";
import { minutesOn, windDownEnd } from "../../../policy/time_policy.js";
import { channelKeyFromUrl, normalizeKey } from "../../../runtime/channel.js";
import { CREATOR, DEFAULT_SETTINGS, MAX_SWAPS, SITES, TOGGLE_KEYS, cleanLink, sanitizeSettings } from "../../../storage/settings.js";
import { todayKey } from "../../../storage/stats.js";
import { getSettings } from "../storage.js";
import { $, change, openReport, report, siteOn, siteRow, sitesOf, watchAccess } from "../ui/shared.js";

let settings;
let mainHours;
let strictHours;
const siteHours = {};
const MINUTES = [0, 5, 10, 15, 20, 30, 45, 60, 90, 120];
const STEPS = [0, 1, 2, 3, 5, 10, 15];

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

const nameOf = (id) => SITES.find((site) => site.id === id).name;

function drawMinutes() {
  const today = minutesOn(settings);
  const choices = [...new Set([...MINUTES, today])].sort((a, b) => a - b);
  $("dailyMinutes").replaceChildren(...choices.map((n) => new Option(n ? t("minutesCount", [n]) : t("minutesNone"), String(n), false, n === today)));
  $("windField").hidden = !settings.dailyMinutes;
  const steps = [...new Set([...STEPS, settings.windDown])].sort((a, b) => a - b);
  $("windDown").replaceChildren(...steps.map((n) => new Option(n ? t("minutesCount", [n]) : t("windNone"), String(n), false, n === settings.windDown)));
  const end = windDownEnd(settings);
  $("windText").textContent = !end ? "" : today
    ? t("windPlan", [today, end.toLocaleDateString([], { day: "numeric", month: "long" })])
    : t("windDone");
}

/** Every change starts the wind-down again from today's minutes. */
function saveMinutes(dailyMinutes, step) {
  const windDown = dailyMinutes ? step : 0;
  return save({ dailyMinutes, windDown, windDownFrom: windDown ? todayKey() : "" });
}

function drawSwaps() {
  $("swapList").replaceChildren(...settings.swaps.map((swap) => item(
    swap.link ? `${swap.text} (${new URL(swap.link).hostname.replace(/^www\./, "")})` : swap.text,
    smallButton(t("channelRemove"), swap.text, () => save({ swaps: settings.swaps.filter((other) => other !== swap) }))
  )));
}

function drawCreators() {
  $("creatorList").replaceChildren(...settings.creators.map((key) => {
    const [site, name] = key.split(":");
    const text = `@${name} (${nameOf(site)})`;
    return item(text, smallButton(t("channelRemove"), text, () => save({ creators: settings.creators.filter((other) => other !== key) })));
  }));
}

/** "@name", a bare name, or the address of an account or one of its videos. */
function readCreator(text, site) {
  const value = text.trim();
  if (/^[\w.-]+\.[a-z]{2,}\/|^https?:/i.test(value)) {
    try {
      const url = new URL(/^https?:/i.test(value) ? value : `https://${value}`);
      return creatorFromUrl(siteFromHost(url.hostname), url.href);
    } catch {
      return null;
    }
  }
  const key = `${site}:${value.replace(/^@/, "").toLowerCase()}`;
  return CREATOR.test(key) ? key : null;
}

/** What was typed as an address: https is added, and "" means it isn't one. */
const readLink = (typed) => cleanLink(!typed || /^[a-z][a-z\d+.-]*:/i.test(typed) ? typed : `https://${typed}`);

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

  $("scheduleOn").checked = settings.schedule.on;
  $("hoursDetail").hidden = !settings.schedule.on;
  mainHours.draw(settings.schedule);
  drawSiteHours();

  $("strictSwitch").checked = settings.strict.on;
  $("strictDetail").hidden = !settings.strict.on;
  strictHours.draw(settings.strict);

  drawMinutes();
  drawSwaps();
  drawCreators();
  // A save that comes back late mustn't wipe what is being typed.
  for (const id of ["blockMessage", "blockLink"]) if (document.activeElement !== $(id)) $(id).value = settings[id];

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

/** Day buttons and two times. `onChange` gets what they say. */
function hoursEditor(onChange, ids = {}) {
  const box = document.createElement("div");
  const days = document.createElement("fieldset");
  days.className = "days";
  if (ids.days) days.id = ids.days;
  const legend = document.createElement("legend");
  legend.className = "sr";
  legend.textContent = t("hoursDays");
  days.append(legend);
  for (const day of [1, 2, 3, 4, 5, 6, 0]) {
    const label = document.createElement("label");
    const input = document.createElement("input");
    input.type = "checkbox";
    input.value = String(day);
    const span = document.createElement("span");
    span.textContent = new Date(2024, 0, 7 + day).toLocaleDateString([], { weekday: "short" });
    label.append(input, span);
    days.append(label);
  }
  const times = document.createElement("div");
  times.className = "times";
  const [from, to] = [["hoursFrom", ids.from], ["hoursTo", ids.to]].map(([name, id]) => {
    const label = document.createElement("label");
    label.className = "field";
    const span = document.createElement("span");
    span.textContent = t(name);
    const input = document.createElement("input");
    input.type = "time";
    input.required = true;
    if (id) input.id = id;
    label.append(span, input);
    times.append(label);
    return input;
  });
  const note = document.createElement("p");
  note.className = "quiet";
  box.append(days, times, note);

  let shown;
  const read = () => ({
    days: [...days.querySelectorAll("input:checked")].map((/** @type {HTMLInputElement} */ input) => Number(input.value)).sort(),
    from: from.value || shown.from,
    to: to.value || shown.to
  });
  days.addEventListener("change", () => onChange(read()));
  // Not on every keystroke: a half-typed time would be saved.
  from.addEventListener("blur", () => { if (from.value !== shown.from) onChange(read()); });
  to.addEventListener("blur", () => { if (to.value !== shown.to) onChange(read()); });
  return {
    box,
    read,
    draw(schedule) {
      shown = schedule;
      for (const input of days.querySelectorAll("input")) input.checked = schedule.days.includes(Number(input.value));
      from.value = schedule.from;
      to.value = schedule.to;
      note.textContent = t(!schedule.days.length ? "hoursNoDays" : schedule.from === schedule.to ? "hoursAllDay" : schedule.from > schedule.to ? "hoursOvernight" : "hoursNormal");
    }
  };
}

const saveStrict = () => save({ strict: { on: $("strictSwitch").checked, ...strictHours.read() } });
const saveSchedule = () => save({ schedule: { on: $("scheduleOn").checked, ...mainHours.read() } });

/** One line for each site: the hours above, always, or hours of its own. */
function makeSiteHours() {
  const setHours = (site, schedule) => {
    const { [site.id]: _, ...rest } = settings.siteSchedules;
    return save({ siteSchedules: schedule ? { ...rest, [site.id]: schedule } : rest });
  };
  $("siteHoursList").append(...SITES.map((site) => {
    const select = document.createElement("select");
    select.id = `hours-${site.id}`;
    select.setAttribute("aria-label", site.name);
    for (const [value, name] of [["same", "hoursSame"], ["always", "hoursAlways"], ["own", "hoursOwn"]]) select.add(new Option(t(name), value));
    const editor = hoursEditor((hours) => setHours(site, { on: true, ...hours }));
    editor.box.className = "own";
    select.addEventListener("change", () => {
      const start = settings.siteSchedules[site.id] || settings.schedule;
      setHours(site, select.value === "same" ? null : { ...start, on: select.value === "own" });
    });
    siteHours[site.id] = { select, editor };
    return item(site.name, select, editor.box);
  }));
}

function drawSiteHours() {
  for (const site of SITES) {
    const own = settings.siteSchedules[site.id];
    const { select, editor } = siteHours[site.id];
    select.value = !own ? "same" : own.on ? "own" : "always";
    editor.box.hidden = !own?.on;
    editor.draw(own || settings.schedule);
  }
}

async function drawKeys() {
  const names = { "_execute_action": t("keysPopup"), "toggle-pause": t("shortcutPause") };
  const keys = (await getShortcuts()).filter((command) => names[command.name]);
  $("keys").hidden = !keys.length;
  document.querySelector('a[href="#keys"]').hidden = !keys.length;
  $("keyList").replaceChildren(...keys.map((command) => {
    const key = document.createElement("kbd");
    key.textContent = command.shortcut || t("keysNone");
    return item(names[command.name], key);
  }));
}

(async function init() {
  localizePage();
  document.title = `ShortStopper: ${t("options")}`;
  $("feedSites").append(...sitesOf("feed").map((site) => siteRow(site)));
  $("postSites").append(...sitesOf("posts").map((site) => siteRow(site, site.name)));
  mainHours = hoursEditor(saveSchedule, { days: "days", from: "scheduleFrom", to: "scheduleTo" });
  $("mainHours").append(mainHours.box);
  strictHours = hoursEditor(saveStrict, { days: "strictDays", from: "strictFrom", to: "strictTo" });
  $("strictDetail").append(strictHours.box);
  makeSiteHours();
  void drawKeys();
  settings = await getSettings();
  await watchAccess(draw);
  draw();
  $("siteHours").open = Object.keys(settings.siteSchedules).length > 0;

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
  $("strictSwitch").addEventListener("change", saveStrict);
  $("dailyMinutes").addEventListener("change", () => saveMinutes(Number($("dailyMinutes").value), settings.windDown));
  $("windDown").addEventListener("change", () => saveMinutes(minutesOn(settings), Number($("windDown").value)));
  $("addSwap").addEventListener("submit", async (event) => {
    event.preventDefault();
    const typed = $("swapLink").value.trim();
    const [swap] = sanitizeSettings({ swaps: [{ text: $("swapText").value, link: readLink(typed) }] }).swaps;
    if (!swap) return $("swapText").focus();
    if (typed && !swap.link) return report(t("linkInvalid"));
    if (settings.swaps.length >= MAX_SWAPS) return report(t("swapFull"));
    if (await save({ swaps: [...settings.swaps, swap] })) {
      $("swapText").value = $("swapLink").value = "";
      $("swapText").focus();
    }
  });
  $("addCreator").addEventListener("submit", async (event) => {
    event.preventDefault();
    const key = readCreator($("creatorName").value, $("creatorSite").value);
    if (!key) return report(t("creInvalid"));
    if (settings.creators.includes(key)) return report(t("creThere"));
    if (settings.creators.length >= 500) return report(t("channelsFull"));
    if (await save({ creators: [...settings.creators, key] })) $("creatorName").value = "";
  });
  $("blockMessage").addEventListener("change", () => save({ blockMessage: sanitizeSettings({ blockMessage: $("blockMessage").value }).blockMessage }));
  $("blockLink").addEventListener("change", () => {
    const typed = $("blockLink").value.trim();
    const link = readLink(typed);
    if (typed && !link) return report(t("linkInvalid"));
    save({ blockLink: link });
  });
  $("changeKeys").addEventListener("click", () => openShortcutSettings());
  window.addEventListener("focus", drawKeys);
  $("report").addEventListener("click", () => openReport());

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
