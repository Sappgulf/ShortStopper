const ROOT = new URL("../", location.href).href;
const TEXTS = await (await fetch(`${ROOT}_locales/en/messages.json`)).json();

// Sample settings and counts. The pages below are the extension's own.
function stub(opts, texts) {
  const day = (n) => {
    const d = new Date();
    d.setDate(d.getDate() - n);
    return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
  };
  const totals = [12, 9, 15, 7, 11, 18, 14, 21, 16, 24, 19, 27, 22, 31];
  const days = {};
  totals.forEach((total, n) => {
    const yt = Math.round(total * 0.5), ig = Math.round(total * 0.25), tt = Math.round(total * 0.15);
    days[day(n)] = { total, ads: { "site:youtube": Math.round(total * 0.7), "site:instagram": Math.round(total * 0.3), "site:facebook": Math.round(total * 0.2), "site:pinterest": n % 3 }, channels: { "site:youtube": yt, "site:instagram": ig, "site:tiktok": tt, "site:facebook": total - yt - ig - tt } };
  });
  const sync = { hideAds: true, ...opts.sync };
  window.chrome = {
    i18n: { getUILanguage: () => "en", getMessage: (key, values = []) => (texts[key]?.message || "").replace(/\$(\d)/g, (_, n) => [].concat(values)[n - 1] ?? "") },
    runtime: {
      id: "sample",
      getURL: (p) => p,
      openOptionsPage: async () => {},
      onMessage: { addListener() {} },
      sendMessage: (m, cb) => cb(
        m.type === "ns.getStats" ? { ok: true, stats: { days, since: day(13), oldCountUntil: "" } }
          : { ok: true, blockedTotal: totals[0], adsTotal: 14, blockedDate: day(0) })
    },
    storage: {
      sync: { get: async (d) => ({ ...(d || {}), ...sync }), set: async (v) => { Object.assign(sync, v); }, remove: async () => {} },
      local: { get: async (d) => d || {}, set: async () => {}, remove: async () => {} },
      onChanged: { addListener() {} }
    },
    tabs: {
      query: async () => [{ id: 1, url: opts.url || "https://www.youtube.com/" }],
      sendMessage: async () => ({ ok: true, channelKeys: opts.channel ? [opts.channel] : [] }),
      create: async () => {}
    },
    permissions: { getAll: async () => ({ permissions: ["storage"], origins: [] }) }
  };
}

async function page(path, { w, h, x, y, scale = 1, opts = {}, after = "" }) {
  const url = new URL(path, ROOT).href;
  const html = await (await fetch(url)).text();
  const head = `<base href="${url}"><script>(${stub})(${JSON.stringify(opts)}, ${JSON.stringify(TEXTS)});<\/script>`;
  const f = document.createElement("iframe");
  f.className = "frame";
  Object.assign(f.style, { width: `${w}px`, height: `${h}px`, left: `${x}px`, top: `${y}px`, transform: `scale(${scale})` });
  f.srcdoc = html.replace("<head>", `<head>${head}`) + "<style>html{scrollbar-width:none}</style>" + after;
  return f;
}

function scene(kind, title, text) {
  const s = document.createElement("div");
  s.className = `scene ${kind}`;
  s.innerHTML = `<div class="copy">${kind === "top" ? "" : '<img class="mark" src="mark.png" alt="">'}<h1></h1><p></p></div>`;
  s.querySelector("h1").textContent = title;
  s.querySelector("p").textContent = text;
  document.body.append(s);
  return s;
}

const which = new URLSearchParams(location.search).get("s") || "1";

if (which === "1") {
  scene("", "Keep the videos. Skip the feed.", "Blocks short video feeds on six sites. Search, profiles and regular videos stay.")
    .append(await page("adapters/chrome/popup/popup.html", { w: 348, h: 520, x: 780, y: 100, scale: 1.15, opts: { url: "https://example.com/" } }));
}
if (which === "2") {
  const s = scene("", "Blocked, and still your call.", "Go somewhere useful, go back, or allow it for ten minutes.");
  const f = await page("store/blocked.html", { w: 560, h: 460, x: 652, y: 170 });
  s.append(f);
}
if (which === "3") {
  scene("", "Keep the channels you like.", "Allow the Shorts of any YouTube channel from the toolbar.")
    .append(await page("adapters/chrome/popup/popup.html", {
      w: 348, h: 500, x: 780, y: 110, scale: 1.15,
      opts: { channel: "@yourfavoritechannel", sync: { channelWhitelist: ["@yourfavoritechannel"] } }
    }));
}
if (which === "4") {
  scene("top", "See how much you skipped.", "Short videos and ads, counted per site and kept on your own device.")
    .append(await page("adapters/chrome/stats/stats.html", { w: 1152, h: 640, x: 64, y: 180 }));
}
if (which === "5") {
  scene("top", "Every switch in one place.", "Hours, a focus lock and single videos. No account and no tracking.")
    .append(await page("adapters/chrome/options/options.html", { w: 1152, h: 640, x: 64, y: 180 }));
}
if (which === "tile") {
  document.body.innerHTML = '<div class="tile"><img src="mark.png" alt=""></div>';
}
if (which === "marquee") {
  document.body.innerHTML = '<div class="marquee"><img src="mark.png" alt=""><div><h1>ShortStopper</h1><p>Keep the videos. Skip the feed.</p></div></div>';
}
