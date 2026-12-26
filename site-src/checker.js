// The homepage's link check. It runs the extension's own rules, in the page.
import { classifyRoute } from "../policy/route_policy.js";
import { getSiteConfig, siteFromHost } from "../policy/shortform.js";

/** @param {string} text */
export function callLink(text) {
  let url;
  try {
    url = new URL(/^https?:\/\//i.test(text.trim()) ? text.trim() : `https://${text.trim()}`);
  } catch {
    return { call: "none", text: "That isn't a web address. Paste one like youtube.com/shorts/…" };
  }
  if (!url.hostname.includes(".")) return { call: "none", text: "That isn't a web address. Paste one like youtube.com/shorts/…" };
  const siteId = siteFromHost(url.hostname);
  if (!siteId) return { call: "open", text: `ShortStopper doesn't run on ${url.hostname}. Nothing changes there.` };

  const { name } = getSiteConfig(siteId);
  const policy = classifyRoute(siteId, url.href);
  if (policy.convertUrl) return { call: "stopped", text: "The Short opens in YouTube's regular player, with no next one to swipe to." };
  if (policy.singleId) return { call: "stopped", text: `You can also let single ${name} videos open, and still stop at the next one.` };
  if (policy.action === "block") {
    return { call: "stopped", text: siteId === "tiktok" ? "ShortStopper covers the page. TikTok's search, messages and profiles stay open." : `You land on ${name}'s home page instead.` };
  }
  if (policy.hidesVideos) return { call: "open", text: `If you switch ${name} on, posts with a video are hidden as you scroll.` };
  return { call: "open", text: `This part of ${name} works as it always did.` };
}

const form = document.querySelector("[data-check]");
if (form) {
  const input = form.querySelector("input");
  const call = document.querySelector("[data-call]");
  const why = document.querySelector("[data-why]");
  const show = () => {
    const result = callLink(input.value);
    call.dataset.call = result.call;
    call.textContent = { stopped: "Stopped", open: "Open", none: "No call" }[result.call];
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
        status.textContent = "Copied. Paste it into Chrome's address bar.";
      } catch {
        status.textContent = "Couldn't copy. Select the address and copy it yourself.";
      }
    });
  }
}
