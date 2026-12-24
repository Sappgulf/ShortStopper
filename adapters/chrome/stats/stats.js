import { sendRuntimeMessage } from "../../../platform/chrome.js";
import { adsInDay, todayKey } from "../../../storage/stats.js";

const SITE_NAMES = {
  "site:youtube": "YouTube",
  "site:instagram": "Instagram",
  "site:facebook": "Facebook",
  "site:tiktok": "TikTok",
  "site:snapchat": "Snapchat",
  "site:pinterest": "Pinterest",
  "site:other": "Other"
};

const $ = (id) => /** @type {HTMLElement} */ (document.getElementById(id));
const sum = (list) => list.reduce((a, b) => a + b, 0);
const number = (value) => value.toLocaleString();

function lastDays(count) {
  const today = new Date();
  return Array.from({ length: count }, (_, i) =>
    todayKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() - (count - 1 - i))));
}

function dayName(key, long = false) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day)
    .toLocaleDateString([], long ? { weekday: "short", month: "short", day: "numeric" } : { month: "short", day: "numeric" });
}

function row(cells) {
  const tr = document.createElement("tr");
  cells.forEach((text, i) => {
    const cell = document.createElement("td");
    if (i) cell.className = "num";
    cell.textContent = text;
    tr.append(cell);
  });
  return tr;
}

/** A round top value whose half is a whole number. */
function axisTop(max) {
  if (max <= 4) return 4;
  const size = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 4, 5, 6, 8, 10].map((n) => n * size).find((n) => n >= max && n % 2 === 0) || max + (max % 2);
}

function drawChart(list) {
  const chart = $("chart");
  const tip = $("tip");
  const top = axisTop(Math.max(...list.map((d) => d.videos + d.ads)));
  $("axisTop").textContent = number(top);
  $("axisMid").textContent = number(top / 2);
  $("dateFirst").textContent = dayName(list[0].key);
  $("dateLast").textContent = "Today";
  chart.dataset.dense = String(list.length > 30);

  chart.replaceChildren(...list.map((d) => {
    const column = document.createElement("div");
    column.className = "day";
    for (const kind of ["ads", "videos"]) {
      if (!d[kind]) continue;
      const bar = document.createElement("i");
      bar.className = kind;
      bar.style.height = `${(d[kind] / top) * 100}%`;
      column.append(bar);
    }
    column.addEventListener("pointerenter", () => {
      tip.replaceChildren(...[dayName(d.key, true), `Short videos: ${number(d.videos)}`, `Ads: ${number(d.ads)}`].map((text) => {
        const line = document.createElement("div");
        line.textContent = text;
        return line;
      }));
      tip.hidden = false;
      const wrap = tip.parentElement.getBoundingClientRect();
      const box = column.getBoundingClientRect();
      const left = box.left - wrap.left + box.width / 2 - tip.offsetWidth / 2;
      tip.style.left = `${Math.max(0, Math.min(left, wrap.width - tip.offsetWidth))}px`;
    });
    return column;
  }));
  chart.onpointerleave = () => { tip.hidden = true; };
}

function drawSites(days) {
  const sites = {};
  for (const day of days) {
    for (const [key, value] of Object.entries(day?.channels || {})) (sites[key] ||= { videos: 0, ads: 0 }).videos += value;
    for (const [key, value] of Object.entries(day?.ads || {})) (sites[key] ||= { videos: 0, ads: 0 }).ads += value;
  }
  const rows = Object.entries(sites)
    .sort(([, a], [, b]) => b.videos + b.ads - a.videos - a.ads)
    .map(([key, site]) => row([SITE_NAMES[key] || "Other", number(site.videos), number(site.ads)]));
  if (!rows.length) {
    const empty = row(["Nothing blocked in this time yet."]);
    /** @type {HTMLTableCellElement} */ (empty.firstChild).colSpan = 3;
    empty.className = "muted";
    rows.push(empty);
  }
  $("siteRows").replaceChildren(...rows);
}

async function refresh(count) {
  // Asking for today's totals first also starts a new day at zero.
  const totals = await sendRuntimeMessage({ type: "ns.getTotals" });
  const stats = (await sendRuntimeMessage({ type: "ns.getStats" }))?.stats || { days: {} };
  const list = lastDays(count).map((key) => {
    const day = stats.days?.[key];
    return { key, videos: day?.total || 0, ads: adsInDay(day) };
  });

  $("todayVideos").textContent = number(totals?.blockedTotal || 0);
  $("todayAds").textContent = number(totals?.adsTotal || 0);
  $("rangeName").textContent = `Last ${count} days`;
  $("rangeVideos").textContent = number(sum(list.map((d) => d.videos)));
  $("rangeAds").textContent = number(sum(list.map((d) => d.ads)));

  drawChart(list);
  $("chartEmpty").hidden = list.some((d) => d.videos + d.ads > 0);
  $("dayRows").replaceChildren(...[...list].reverse().map((d) => row([dayName(d.key, true), number(d.videos), number(d.ads)])));
  drawSites(list.map((d) => stats.days?.[d.key]));

  const old = stats.oldCountUntil;
  $("oldCountNote").hidden = !old || old < list[0].key;
  if (old) $("oldCountNote").textContent = `Until ${dayName(old)}, every hidden link was counted on each page load, so those days look higher than they were.`;
}

const range = /** @type {HTMLSelectElement} */ ($("days"));
range.addEventListener("change", () => refresh(Number(range.value)));
refresh(14);
