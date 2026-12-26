import { sendRuntimeMessage, setLocal } from "../../../platform/chrome.js";
import { clockTime, localizePage, t } from "../../../platform/i18n.js";
import { REASONS, SITES, sanitizeSettings } from "../../../storage/settings.js";
import { MILESTONES, adsInDay, bestStreak, findPattern, hourCounts, lastWeek, reasonCounts, streak, todayKey, weeks } from "../../../storage/stats.js";
import { REASON_TEXT } from "../../../ui/lock.js";
import { getSettings } from "../storage.js";
import { $, change, drawNumber, report } from "../ui/shared.js";
import { drawCard, toPicture } from "./card.js";

const INNINGS = 9;
const nameOf = (key) => SITES.find((site) => `site:${site.id}` === key)?.name || t("statsOther");
const sum = (list) => list.reduce((a, b) => a + b, 0);
const number = (value) => value.toLocaleString();
let settings;
let latest = { days: {} };

function lastDays(count) {
  const today = new Date();
  return Array.from({ length: count }, (_, i) =>
    todayKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() - (count - 1 - i))));
}

const LONG = { weekday: "short", month: "short", day: "numeric" };
const SHORT = { month: "short", day: "numeric" };
function dayName(key, style) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString([], style);
}

function cell(text, className = "", tag = "td") {
  const el = document.createElement(tag);
  el.className = className;
  el.textContent = text;
  return el;
}

function row(...cells) {
  const tr = document.createElement("tr");
  tr.append(...cells);
  return tr;
}

const plainRow = (name, ...numbers) => row(cell(name), ...numbers.map((n) => cell(n, "num")));

function drawBoard(stats, today) {
  drawNumber($("todayVideos"), today);
  const { now, before } = weeks(stats);
  drawNumber($("weekVideos"), now);
  const change = before ? Math.round(((now - before) / before) * 100) : 0;
  $("weekText").textContent = !before ? t("statsWeek")
    : change === 0 ? t("statsWeekSame")
      : t(change > 0 ? "statsWeekMore" : "statsWeekFewer", [Math.abs(change)]);
  const days = streak(stats);
  drawNumber($("streak"), days);
  $("streakText").textContent = t(days === 1 ? "statsStreakOne" : "statsStreak");
  $("headline").textContent = t(today || now ? "statsHeadline" : "statsHeadlineEmpty");

  const keys = lastDays(INNINGS);
  $("lineHead").replaceChildren(
    cell("", "", "td"),
    ...keys.map((key) => {
      const th = cell(dayName(key, { weekday: "short" }), "", "th");
      th.scope = "col";
      return th;
    }),
    cell(t("statsTotal"), "", "th")
  );
  $("lineHead").firstChild.style.background = "none";
  const rows = SITES.filter((site) => site.kind === "feed").map((site) => {
    const counts = keys.map((key) => stats.days?.[key]?.channels?.[`site:${site.id}`] || 0);
    const head = cell(site.name, "", "th");
    head.scope = "row";
    return row(head, ...counts.map((n) => cell(number(n), n ? "" : "none")), cell(number(sum(counts)), "sum"));
  });
  $("lineRows").replaceChildren(...rows);
}

function drawTime(stats) {
  const stopped = sum(lastDays(30).map((key) => stats.days?.[key]?.total || 0));
  $("timeCard").hidden = !stopped;
  $("minutes").value = settings.minutesPerStop;
  const minutes = stopped * settings.minutesPerStop;
  $("timeSaved").textContent = minutes < 120 ? t("statsSavedMinutes", [number(minutes)]) : t("statsSavedHours", [number(Math.round(minutes / 60))]);
}

/** Last week's box score: Sunday to Saturday. */
function drawRecap(stats) {
  const week = lastWeek(stats);
  $("recap").hidden = !week.total;
  if (!week.total) return;
  $("recapTitle").textContent = t("recapTitle", [dayName(week.from, SHORT), dayName(week.to, SHORT)]);
  const minutes = week.total * settings.minutesPerStop;
  const facts = [
    [t("recapStopped"), number(week.total)],
    [t("recapSaved"), minutes < 120 ? t("minutesCount", [number(minutes)]) : t("recapHours", [number(Math.round(minutes / 60))])],
    [t("recapSite"), nameOf(week.site)],
    [t("recapBusiest"), dayName(week.busiest, { weekday: "long" })]
  ];
  if (week.known) facts.push([t("recapClean"), t("recapOf", [week.clean, week.known])]);
  $("recapFacts").replaceChildren(...facts.map(([name, value]) => {
    const box = document.createElement("div");
    box.append(cell(name, "", "dt"), cell(value, "", "dd"));
    return box;
  }));
  void setLocal({ recapSeen: week.to });
}

/** A pennant for every milestone, flying once it has been reached. */
function drawFlags(stats) {
  const now = streak(stats);
  const best = bestStreak(stats);
  const next = MILESTONES.find((days) => days > now);
  $("flagsText").textContent = [
    t("flagsNow", [now, best]),
    next ? t(next - now === 1 ? "flagsNextOne" : "flagsNext", [next - now, next]) : t("flagsAll")
  ].join(" ");
  $("flags").replaceChildren(...MILESTONES.map((days) => {
    const li = document.createElement("li");
    li.className = best >= days ? "won" : "";
    const flag = cell(number(days), "flag", "span");
    const said = cell(t(best >= days ? "flagWon" : "flagOpen", [days]), "sr", "span");
    flag.setAttribute("aria-hidden", "true");
    li.append(flag, said);
    return li;
  }));
}

function drawReasons(days) {
  const counts = reasonCounts(days);
  const list = REASONS.filter((reason) => counts[reason]).sort((a, b) => counts[b] - counts[a]);
  $("reasons").hidden = !list.length;
  const most = Math.max(...list.map((reason) => counts[reason]));
  $("reasonRows").replaceChildren(...list.map((reason) => {
    const li = document.createElement("li");
    const bar = document.createElement("i");
    bar.style.width = `${(counts[reason] / most) * 100}%`;
    const track = cell("", "track", "span");
    track.append(bar);
    li.append(cell(t(REASON_TEXT[reason]), "", "span"), track, cell(number(counts[reason]), "num", "b"));
    return li;
  }));
}

const two = (n) => String(n).padStart(2, "0");
const strictFor = (found) => ({ on: true, days: found.days, from: `${two(found.from)}:00`, to: `${two(found.to)}:00` });

/** The hours of the last four weeks, and the stretch that stands out. */
function drawPattern(stats) {
  const counts = hourCounts(lastDays(28).map((key) => stats.days?.[key]));
  const found = findPattern(stats);
  $("pattern").hidden = !found;
  if (!found) return;
  const inside = (hour) => (hour - found.from + 24) % 24 < (found.to - found.from + 24) % 24;
  const days = { 5: "patWeekdays", 2: "patWeekend", 7: "patEveryDay" }[found.days.length];
  const text = t(days, [Math.round(found.share * 100), clockTime(found.from), clockTime(found.to)]);
  $("patternText").textContent = text;
  $("hourBars").setAttribute("aria-label", text);
  const most = Math.max(...counts);
  $("hourBars").replaceChildren(...counts.map((count, hour) => {
    const bar = document.createElement("i");
    bar.style.height = `${(count / most) * 100}%`;
    bar.className = inside(hour) ? "peak" : "";
    bar.title = `${clockTime(hour)}: ${number(count)}`;
    return bar;
  }));
  $("hourNames").replaceChildren(...[0, 6, 12, 18].map((hour) => cell(clockTime(hour), "", "span")));
  const closed = JSON.stringify(settings.strict) === JSON.stringify(strictFor(found));
  $("closeHours").hidden = $("patternHelp").hidden = closed;
  $("patternStatus").textContent = closed ? t("patDone") : "";
  $("closeHours").onclick = async () => {
    const result = await change(settings, { strict: strictFor(found) });
    if (result === "saved") drawPattern(stats);
    else report(result, $("patternStatus"));
  };
}

async function openShare() {
  const days = lastDays(INNINGS);
  const count = (site, key) => latest.days?.[key]?.channels?.[`site:${site.id}`] || 0;
  const feeds = SITES.filter((site) => site.kind === "feed");
  const rows = feeds.map((site) => ({ name: site.name, counts: days.map((key) => count(site, key)) }));
  $("shareBox").showModal();
  const score = { week: weeks(latest).now, streak: streak(latest), days: days.map((key) => dayName(key, { weekday: "short" })), rows };
  $("card").setAttribute("aria-label", `${score.week} ${t("shareWeek")}. ${score.streak} ${t(score.streak === 1 ? "statsStreakOne" : "statsStreak")}.`);
  await drawCard($("card"), score);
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
  $("dateFirst").textContent = dayName(list[0].key, SHORT);
  $("dateLast").textContent = t("today");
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
      tip.replaceChildren(...[dayName(d.key, LONG), `${t("shortVideos")}: ${number(d.videos)}`, `${t("optAds")}: ${number(d.ads)}`].map((text) => {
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
    .map(([key, site]) => plainRow(nameOf(key), number(site.videos), number(site.ads)));
  if (!rows.length) {
    const empty = cell(t("statsEmpty"), "quiet");
    /** @type {HTMLTableCellElement} */ (empty).colSpan = 3;
    rows.push(row(empty));
  }
  $("siteRows").replaceChildren(...rows);
}

async function refresh() {
  const count = Number($("days").value);
  // Asking for today's totals first also starts a new day at zero.
  const totals = await sendRuntimeMessage({ type: "ns.getTotals" });
  const stats = (await sendRuntimeMessage({ type: "ns.getStats" }))?.stats || { days: {} };
  const list = lastDays(count).map((key) => {
    const day = stats.days?.[key];
    return { key, videos: day?.total || 0, ads: adsInDay(day) };
  });

  latest = stats;
  drawBoard(stats, totals?.blockedTotal || 0);
  drawRecap(stats);
  drawFlags(stats);
  drawPattern(stats);
  drawReasons(list.map((d) => stats.days?.[d.key]));
  drawTime(stats);
  drawChart(list);
  $("chartEmpty").hidden = list.some((d) => d.videos + d.ads > 0);
  $("dayRows").replaceChildren(...[...list].reverse().map((d) => plainRow(dayName(d.key, LONG), number(d.videos), number(d.ads))));
  drawSites(list.map((d) => stats.days?.[d.key]));

  const old = stats.oldCountUntil;
  $("oldCountNote").hidden = !old || old < list[0].key;
  if (old) $("oldCountNote").textContent = t("statsOldCounts", [dayName(old, SHORT)]);
}

(async function init() {
  localizePage();
  document.title = `ShortStopper: ${t("stats")}`;
  settings = await getSettings();
  $("days").addEventListener("change", refresh);
  $("minutes").addEventListener("change", async () => {
    report(await change(settings, { minutesPerStop: sanitizeSettings({ minutesPerStop: $("minutes").valueAsNumber }).minutesPerStop }));
    await refresh();
  });
  $("resetToday").addEventListener("click", async () => {
    await sendRuntimeMessage({ type: "ns.resetToday" });
    await refresh();
    report(t("statsResetDone"));
  });
  $("share").addEventListener("click", openShare);
  $("shareClose").addEventListener("click", () => $("shareBox").close());
  $("shareSave").addEventListener("click", async () => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(await toPicture($("card")));
    link.download = `shortstopper-${todayKey()}.png`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
    report(t("shareSaved"), $("shareStatus"));
  });
  $("shareCopy").addEventListener("click", async () => {
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": toPicture($("card")) })]);
      report(t("copied"), $("shareStatus"));
    } catch {
      report(t("shareCopyFailed"), $("shareStatus"));
    }
  });
  await refresh();
  if (location.hash === "#recap") $("recap").scrollIntoView();
})();
