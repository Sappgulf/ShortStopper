// The homepage's script: the link check, which runs the extension's own rules in
// the page, the example that plays by itself, and the copy button.
import { classifyRoute } from "../policy/route_policy.js";
import { getSiteConfig, siteFromHost } from "../policy/shortform.js";

const texts = JSON.parse(document.getElementById("texts").textContent);
const say = (key, value = "") => texts[key].replaceAll("$1", value);

/** @param {string} text */
function callLink(text) {
  let url;
  try {
    url = new URL(/^https?:\/\//i.test(text.trim()) ? text.trim() : `https://${text.trim()}`);
  } catch {
    return { call: "none", text: say("bad") };
  }
  if (!url.hostname.includes(".")) return { call: "none", text: say("bad") };
  const siteId = siteFromHost(url.hostname);
  if (!siteId) return { call: "open", text: say("elsewhere", url.hostname) };

  const { name } = getSiteConfig(siteId);
  const policy = classifyRoute(siteId, url.href);
  if (policy.convertUrl) return { call: "stopped", text: say(policy.convertUrl.includes("/watch?") ? "player" : "tab") };
  if (policy.singleId) return { call: "stopped", text: say("single", name) };
  if (policy.action === "block") return { call: "stopped", text: say(siteId === "tiktok" ? "covered" : "home", name) };
  return { call: "open", text: say(policy.hidesVideos ? "posts" : "same", name) };
}

const form = document.querySelector("[data-check]");
if (form) {
  const input = form.querySelector("input");
  const call = document.querySelector("[data-call]");
  const why = document.querySelector("[data-why]");
  const show = () => {
    const result = callLink(input.value);
    call.dataset.call = result.call;
    call.textContent = say({ stopped: "callStopped", open: "callOpen", none: "callNone" }[result.call]);
    why.textContent = result.text;
  };
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    show();
  });
  for (const button of document.querySelectorAll("[data-example]")) {
    button.addEventListener("click", () => {
      input.value = button.textContent;
      show();
    });
  }
  form.closest("section").hidden = false;
}

const status = document.querySelector("[data-copy-status]");
if (navigator.clipboard?.writeText) {
  for (const button of document.querySelectorAll("[data-copy]")) {
    button.hidden = false;
    button.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(button.dataset.copy);
        status.textContent = say("copied");
      } catch {
        status.textContent = say("copyFailed");
      }
    });
  }
}

// The example: type, blocked, point at the idea, there. Plays once when it comes into view.
const demo = document.querySelector("[data-demo]");
if (demo) {
  const again = demo.querySelector("[data-again]");
  const STEPS = [0, 1900, 3900, 5300]; // when each step begins
  let timers = [];
  const play = () => {
    timers.forEach(clearTimeout);
    demo.dataset.step = "";
    void demo.offsetWidth; // start the first step's movement again
    timers = STEPS.map((at, step) => setTimeout(() => { demo.dataset.step = String(step); }, at));
  };
  again.hidden = false;
  again.addEventListener("click", play);
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    demo.dataset.step = "0";
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      seen.disconnect();
      play();
    }, { threshold: 0.6 });
    seen.observe(demo.querySelector(".stage"));
  }
}

// This page in the visitor's own language, if there is one
const wanted = (navigator.language || "").toLowerCase();
const other = Object.keys(texts.hints).find((lang) => wanted === lang || wanted.split("-")[0] === lang.split("-")[0]);
if (other && wanted.split("-")[0] !== document.documentElement.lang.split("-")[0].toLowerCase()) {
  const hint = document.querySelector("[data-hint]");
  hint.textContent = texts.hints[other];
  hint.lang = other;
  hint.href = document.querySelector(`.languages a[hreflang="${other}"]`).getAttribute("href");
  hint.hidden = false;
}
