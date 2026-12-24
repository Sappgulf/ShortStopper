import {
  createTab,
  getRuntimeUrl,
  getSync,
  permissionsGetAll,
  setSync
} from "../../../platform/chrome.js";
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

const SITE_IDS = TOGGLE_IDS.filter((id) => id.startsWith("block"));

function $(id) { return document.getElementById(id); }
function flash(id, msg) { $(id).textContent = msg; setTimeout(() => ($(id).textContent = ""), 1400); }

function renderWhitelist(list) {
  const ul = $("whitelistList");
  ul.textContent = "";
  if (!list.length) {
    const li = document.createElement("li");
    const span = document.createElement("span");
    span.className = "muted";
    span.textContent = "Empty";
    li.appendChild(span);
    ul.appendChild(li);
    return;
  }
  for (const key of list) {
    const li = document.createElement("li");
    const label = document.createElement("span");
    label.textContent = key;
    const btn = document.createElement("button");
    btn.className = "btn";
    btn.type = "button";
    btn.dataset.remove = key;
    btn.textContent = "Remove";
    li.append(label, btn);
    ul.appendChild(li);
  }
}

function renderOverrides(map) {
  const tbody = $("overrideTable");
  tbody.textContent = "";
  const entries = Object.entries(map || {}).sort((a, b) => a[0].localeCompare(b[0]));
  if (!entries.length) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.className = "muted";
    td.colSpan = 3;
    td.textContent = "No overrides yet.";
    tr.appendChild(td);
    tbody.appendChild(tr);
    return;
  }
  for (const [key, mode] of entries) {
    const tr = document.createElement("tr");
    const tdKey = document.createElement("td");
    tdKey.textContent = key;

    const tdMode = document.createElement("td");
    const select = document.createElement("select");
    select.dataset.modeKey = key;
    for (const value of ["both", "hide", "redirect", "off"]) {
      const opt = document.createElement("option");
      opt.value = value;
      opt.textContent = value;
      select.appendChild(opt);
    }
    select.value = mode || "both";
    tdMode.appendChild(select);

    const tdActions = document.createElement("td");
    const btn = document.createElement("button");
    btn.className = "btn";
    btn.type = "button";
    btn.dataset.delOv = key;
    btn.textContent = "Delete";
    tdActions.appendChild(btn);

    tr.append(tdKey, tdMode, tdActions);
    tbody.appendChild(tr);
  }
}

function setBackupText(settings) {
  $("backup").value = JSON.stringify(settings, null, 2);
}

function formatList(values) {
  if (!values || !values.length) return "(none)";
  return values.join(", ");
}

async function runSafetyCheck() {
  const reportEl = $("safetyReport");
  if (!reportEl) return;

  let perms = [];
  let origins = [];
  try {
    const all = await permissionsGetAll();
    perms = all?.permissions || [];
    origins = all?.origins || [];
  } catch {}

  const lines = [
    `Chrome permissions: ${formatList(perms)}`,
    `Sites it can work on: ${formatList(origins)}`,
    "Data sent anywhere: none"
  ];

  reportEl.textContent = lines.join("\n");
}

let currentSettings = null;

function updateStatusStrip(settings) {
  const enabled = !!settings?.enabled;
  const sites = SITE_IDS.filter((id) => settings?.[id]).length;
  $("statusEnabled").textContent = enabled ? "On" : "Off";
  $("statusEnabledCard").dataset.state = enabled ? "on" : "off";
  $("statusSites").textContent = `${sites} of ${SITE_IDS.length}`;
  $("statusSitesCard").dataset.state = enabled && sites ? "on" : "off";
  const ads = enabled && !!settings?.hideAds;
  $("statusAds").textContent = ads ? "Blocked" : "Shown";
  $("statusAdsCard").dataset.state = ads ? "on" : "off";
}

async function openStats() {
  await createTab({ url: getRuntimeUrl("adapters/chrome/stats/stats.html") });
}

(async function init() {
  const s = await getSync(DEFAULT_SETTINGS);
  const settings = sanitizeSettings(s);
  currentSettings = settings;

  for (const id of TOGGLE_IDS) $(id).checked = !!settings[id];
  renderWhitelist(settings.channelWhitelist || []);
  renderOverrides(settings.channelOverrides || {});
  setBackupText(settings);
  updateStatusStrip(settings);

  for (const id of TOGGLE_IDS) {
    $(id).addEventListener("change", async () => {
      await setSync({ [id]: $(id).checked });
      currentSettings = { ...currentSettings, [id]: $(id).checked };
      flash("status", "Saved");
      setBackupText(currentSettings);
      updateStatusStrip(currentSettings);
    });
  }

  $("whitelistList").addEventListener("click", async (e) => {
    const btn = e.target.closest("button[data-remove]");
    if (!btn) return;
    const key = btn.getAttribute("data-remove");

    const s2 = sanitizeSettings(await getSync(DEFAULT_SETTINGS));
    const list = s2.channelWhitelist.slice();
    const next = list.filter((x) => x !== key);
    await setSync({ channelWhitelist: next });

    renderWhitelist(next);
    const s3 = sanitizeSettings(await getSync(DEFAULT_SETTINGS));
    setBackupText(s3);
    currentSettings = s3;
    updateStatusStrip(currentSettings);
    flash("status", "Removed");
  });

  $("overrideTable").addEventListener("change", async (e) => {
    const sel = e.target.closest("select[data-mode-key]");
    if (!sel) return;
    const key = sel.getAttribute("data-mode-key");
    const mode = sel.value;

    const s2 = sanitizeSettings(await getSync(DEFAULT_SETTINGS));
    const ov = { ...(s2.channelOverrides || {}) };
    ov[key] = mode;
    await setSync({ channelOverrides: ov });

    const s3 = sanitizeSettings(await getSync(DEFAULT_SETTINGS));
    setBackupText(s3);
    flash("status", "Saved");
  });

  $("overrideTable").addEventListener("click", async (e) => {
    const btn = e.target.closest("button[data-del-ov]");
    if (!btn) return;
    const key = btn.getAttribute("data-del-ov");

    const s2 = sanitizeSettings(await getSync(DEFAULT_SETTINGS));
    const ov = { ...(s2.channelOverrides || {}) };
    delete ov[key];
    await setSync({ channelOverrides: ov });

    renderOverrides(ov);
    const s3 = sanitizeSettings(await getSync(DEFAULT_SETTINGS));
    setBackupText(s3);
    currentSettings = s3;
    updateStatusStrip(currentSettings);
    flash("status", "Deleted");
  });

  $("clearWhitelist").addEventListener("click", async () => {
    await setSync({ channelWhitelist: [] });
    renderWhitelist([]);
    const s3 = sanitizeSettings(await getSync(DEFAULT_SETTINGS));
    setBackupText(s3);
    currentSettings = s3;
    updateStatusStrip(currentSettings);
    flash("status", "Cleared");
  });

  $("clearOverrides").addEventListener("click", async () => {
    await setSync({ channelOverrides: {} });
    renderOverrides({});
    const s3 = sanitizeSettings(await getSync(DEFAULT_SETTINGS));
    setBackupText(s3);
    currentSettings = s3;
    updateStatusStrip(currentSettings);
    flash("status", "Cleared");
  });

  $("copy").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText($("backup").value);
      flash("backupStatus", "Copied");
    } catch {
      flash("backupStatus", "Copy failed (browser blocked clipboard).");
    }
  });

  $("restore").addEventListener("click", async () => {
    let obj = null;
    try { obj = JSON.parse($("backup").value); }
    catch { flash("backupStatus", "Invalid JSON"); return; }
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) { flash("backupStatus", "Invalid settings"); return; }

    const next = {};
    for (const k of Object.keys(DEFAULT_SETTINGS)) {
      if (k in obj) next[k] = obj[k];
    }

    await setSync(next);

    const merged = sanitizeSettings(await getSync(DEFAULT_SETTINGS));
    for (const id of TOGGLE_IDS) $(id).checked = !!merged[id];
    renderWhitelist(merged.channelWhitelist || []);
    renderOverrides(merged.channelOverrides || {});
    setBackupText(merged);
    currentSettings = merged;
    updateStatusStrip(merged);
    flash("backupStatus", "Restored");
  });

  $("resetDefaults").addEventListener("click", async () => {
    const ok = confirm("Reset all settings to defaults?");
    if (!ok) return;

    await setSync(DEFAULT_SETTINGS);
    const merged = sanitizeSettings(await getSync(DEFAULT_SETTINGS));
    for (const id of TOGGLE_IDS) $(id).checked = !!merged[id];
    renderWhitelist(merged.channelWhitelist || []);
    renderOverrides(merged.channelOverrides || {});
    setBackupText(merged);
    currentSettings = merged;
    updateStatusStrip(merged);
    flash("backupStatus", "Reset to defaults");
    flash("status", "Reset");
  });

  $("openStats").addEventListener("click", (e) => {
    e.preventDefault();
    openStats();
  });

  $("runSafetyCheck")?.addEventListener("click", () => {
    runSafetyCheck();
  });
})();
