const ROOT = new URL("../", location.href).href;

// Sample settings and counts. The pages below are the extension's own.
function stub(opts) {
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
  const sync = opts.sync || {};
  window.chrome = {
    runtime: {
      id: "sample",
      getURL: (p) => p,
      openOptionsPage: async () => {},
      onMessage: { addListener() {} },
      sendMessage: (m, cb) => cb(
        m.type === "ns.getStats" ? { ok: true, stats: { days } }
          : { ok: true, blockedTotal: totals[0], adsTotal: 14, blockedDate: day(0) })
    },
    storage: {
      sync: { get: async (d) => ({ ...(d || {}), ...sync }), set: async (v) => { Object.assign(sync, v); }, remove: async () => {} },
      local: { get: async (d) => d || {}, set: async () => {}, remove: async () => {} },
      onChanged: { addListener() {} }
    },
    tabs: {
      query: async () => [{ id: 1, url: opts.url || "https://www.youtube.com/" }],
      sendMessage: async () => ({ ok: true, channelKey: opts.channel || null }),
      create: async () => {}
    },
    permissions: { getAll: async () => ({ permissions: ["storage"], origins: [] }) }
  };
}

async function page(path, { w, h, x, y, scale = 1, opts = {}, after = "" }) {
  const url = new URL(path, ROOT).href;
  const html = await (await fetch(url)).text();
  const head = `<base href="${url}"><script>(${stub})(${JSON.stringify(opts)});<\/script>`;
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
  scene("", "Keep the videos. Skip the feed.", "Blocks short-form feeds on six sites, and ads too. Search, profiles and regular videos stay.")
    .append(await page("adapters/chrome/popup/popup.html", { w: 360, h: 562, x: 760, y: 90, scale: 1.1 }));
}
if (which === "2") {
  const s = scene("", "Blocked, and still your call.", "Go back, allow it for ten minutes, or change your settings.");
  const f = await page("store/blocked.html", { w: 560, h: 460, x: 652, y: 170 });
  s.append(f);
}
if (which === "3") {
  scene("", "Keep the channels you like.", "Add a YouTube channel to your allowlist, or set how blocking works there.")
    .append(await page("adapters/chrome/popup/popup.html", {
      w: 360, h: 640, x: 760, y: 58, scale: 1.07,
      opts: { channel: "@yourfavoritechannel", sync: { whitelistMode: true, channelWhitelist: ["@yourfavoritechannel"] } },
      after: `<script type="module">const d=document.querySelector("details");d.open=true;await new Promise(r=>setTimeout(r,300));scrollTo(0,d.offsetTop-14);<\/script>`
    }));
}
if (which === "4") {
  scene("top", "See how much you skipped.", "Short videos and ads, counted per site and kept on your own device.")
    .append(await page("adapters/chrome/stats/stats.html", { w: 1152, h: 640, x: 64, y: 180 }));
}
if (which === "5") {
  scene("top", "Every switch in one place.", "Ads have their own switch. No account and no tracking.")
    .append(await page("adapters/chrome/options/options.html", { w: 1152, h: 640, x: 64, y: 180 }));
}
if (which === "tile") {
  document.body.innerHTML = '<div class="tile"><img src="mark.png" alt=""></div>';
}
if (which === "marquee") {
  document.body.innerHTML = '<div class="marquee"><img src="mark.png" alt=""><div><h1>ShortStopper</h1><p>Keep the videos. Skip the feed.</p></div></div>';
}
