const ROOT = new URL("../", location.href).href;
const LANG = new URLSearchParams(location.search).get("lang") || "en";
const TEXTS = await (await fetch(`${ROOT}_locales/${LANG}/messages.json`)).json();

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
  const sync = { ...opts.sync };
  window.chrome = {
    i18n: { getUILanguage: () => texts.langCode.message, getMessage: (key, values = []) => (texts[key]?.message || "").replace(/\$(\d)/g, (_, n) => [].concat(values)[n - 1] ?? "") },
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
    permissions: { onAdded: { addListener() {} }, onRemoved: { addListener() {} }, getAll: async () => ({ permissions: ["storage"], origins: [] }) }
  };
}

async function page(path, { w, h, x, y, scale = 1, opts = {}, after = "", fit = false }) {
  const url = new URL(path, ROOT).href;
  const html = await (await fetch(url)).text();
  const head = `<base href="${url}"><script>(${stub})(${JSON.stringify(opts)}, ${JSON.stringify(TEXTS)});<\/script>`;
  const f = document.createElement("iframe");
  f.className = "frame";
  Object.assign(f.style, { width: `${w}px`, height: `${h}px`, left: `${x}px`, top: `${y}px`, transform: `scale(${scale})` });
  f.srcdoc = html.replace("<head>", `<head>${head}`) + "<style>html{scrollbar-width:none}</style>" + after;
  // Exactly as tall as the popup is, and in the middle.
  if (fit) f.addEventListener("load", async () => {
    await new Promise((done) => setTimeout(done, 400));
    const tall = Math.ceil(f.contentDocument.querySelector("footer").getBoundingClientRect().bottom);
    Object.assign(f.style, { height: `${tall}px`, top: `${(786 - tall * scale) / 2}px` });
  });
  return f;
}

function scene(kind, title, text) {
  const s = document.createElement("div");
  s.className = `scene ${kind}`;
  s.innerHTML = `<div class="copy">${kind === "top" ? "" : '<img class="mark" src="mark.png" alt="">'}<h1></h1><p></p></div>`;
  s.querySelector("h1").innerHTML = title.replace(". ", ".<br>");
  s.querySelector("p").textContent = text;
  document.body.append(s);
  return s;
}

const which = new URLSearchParams(location.search).get("s") || "1";

if (which === "1") {
  scene("", "Keep the videos. Skip the feed.", "Blocks short video feeds on six sites. Search, profiles and regular videos stay.")
    .append(await page("adapters/chrome/popup/popup.html", { w: 348, h: 520, x: 790, y: 90, scale: 1.18, fit: true, opts: { url: "https://example.com/" } }));
}
if (which === "2") {
  const s = scene("", "Blocked, and still your call.", "Go somewhere useful, go back, or allow it for ten minutes.");
  const f = await page("store/blocked.html", { w: 560, h: 460, x: 652, y: 170 });
  s.append(f);
}
if (which === "3") {
  scene("", "Keep the channels you like.", "Allow the Shorts of any YouTube channel from the toolbar.")
    .append(await page("adapters/chrome/popup/popup.html", {
      w: 348, h: 500, x: 780, y: 0, scale: 1.25, fit: true,
      opts: { channel: "@yourfavoritechannel", sync: { channelWhitelist: ["@yourfavoritechannel"] } }
    }));
}
if (which === "4") {
  scene("top", "See how much you skipped.", "Counted per site and kept on your own device. Shown here with sample numbers.")
    .append(await page("adapters/chrome/stats/stats.html", { w: 1152, h: 640, x: 64, y: 180 }));
}
if (which === "5") {
  scene("top", "You set the rules.", "Let a friend's video through, pick your hours, or make it harder to give in.")
    .append(await page("adapters/chrome/options/options.html", {
      w: 1152, h: 640, x: 64, y: 180,
      opts: { sync: { singleVideos: "limit", lock: "wait", schedule: { on: true, days: [1, 2, 3, 4, 5], from: "09:00", to: "17:00" } } },
      after: `<script type="module">await new Promise((r) => setTimeout(r, 400)); document.documentElement.style.scrollBehavior = "auto"; scrollTo(0, document.querySelector("#singles").offsetTop - 28);<\/script>`
    }));
}
// App Store pictures: app1 to app5, drawn as large as the window, for iPhone and iPad.
if (which.startsWith("app")) {
  const n = which.slice(3);
  const words = (await (await fetch("app-pictures.json")).json())[LANG];
  const pad = innerWidth > 700;
  const s = scene(pad ? "app pad" : "app", words[n], words[`${n}b`]);
  const top = Math.ceil(s.querySelector(".copy").getBoundingClientRect().bottom) + (pad ? 48 : 30);
  const [w, scale] = pad ? [820, 1.1] : [390, 1.03];
  const box = { w, h: Math.ceil((innerHeight - top) / scale), x: (innerWidth - w * scale) / 2, y: top, scale };
  const at = (id) => `<script type="module">await new Promise((r) => setTimeout(r, 500)); document.documentElement.style.scrollBehavior = "auto"; scrollTo(0, document.querySelector("${id}").getBoundingClientRect().top + scrollY - 20);<\/script>`;
  if (n === "1") {
    const f = document.createElement("iframe");
    f.className = "frame";
    Object.assign(f.style, { width: `${box.w}px`, height: `${box.h}px`, left: `${box.x}px`, top: `${box.y}px`, transform: `scale(${scale})` });
    f.src = `blocked.html?lang=${LANG}&idea=${encodeURIComponent(words.idea)}`;
    s.append(f);
  }
  if (n === "2") s.append(await page("adapters/chrome/welcome/welcome.html", { ...box, after: at(".presets") + "<script type=module>await new Promise((r) => setTimeout(r, 450)); document.querySelector('input[value=balanced]').checked = true;<\/script>" }));
  if (n === "3") s.append(await page("adapters/chrome/stats/stats.html", box));
  if (n === "4") s.append(await page("adapters/chrome/options/options.html", { ...box, after: at("#hours") + (LANG === "en" ? "" : "<script type=module>await new Promise((r) => setTimeout(r, 600)); for (const el of document.querySelectorAll('input[type=time]')) { const { value } = el; el.type = 'text'; el.value = value; el.style.width = '80px'; }<\/script>"), opts: { sync: { windDown: true, schedule: { on: true, days: [1, 2, 3, 4, 5], from: "09:00", to: "17:00" } } } }));
  if (n === "5") {
    const f = await page("adapters/safari/Main.html", { ...box, after: "<script>show(false)<\/script>" });
    const fonts = '<style>@font-face{font-family:"Board";src:url("../../assets/fonts/board.woff2");font-weight:1 1000}@font-face{font-family:"Text";src:url("../../assets/fonts/text.woff2");font-weight:1 1000}</style>';
    f.srcdoc = f.srcdoc.replace(/<meta http-equiv[^>]+>/, "").replace("../Style.css", "Style.css").replace("../Icon.png", "../../store/mark.png").replace("</head>", `${fonts}</head>`);
    s.append(f);
  }
}
if (which === "tile") {
  document.body.innerHTML = '<div class="tile"><img src="mark.png" alt=""></div>';
}
if (which === "marquee") {
  document.body.innerHTML = '<div class="marquee"><img src="mark.png" alt=""><div><h1>ShortStopper</h1><p>Keep the videos. Skip the feed.</p></div></div>';
}
