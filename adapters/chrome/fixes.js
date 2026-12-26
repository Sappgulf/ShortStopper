import { getLocal, removeLocal, setLocal } from "../../platform/chrome.js";
import { parseFixes } from "../../policy/fixes.js";
import { getSettings } from "./storage.js";

/** The one address ShortStopper ever asks for, and only with quick fixes switched on. */
const FIXES_URL = "https://short-stopper.vercel.app/fixes.json";
const EVERY_MS = 24 * 60 * 60 * 1000;
const RETRY_MS = 60 * 60 * 1000;
const MAX_SIZE = 50_000;

/** Get the list once a day. Says nothing about the person: no cookies, no identifier, no settings. */
export async function updateFixes(now = Date.now()) {
  const { quickFixes } = await getSettings();
  if (!quickFixes) return removeLocal(["fixes", "fixesNext"]);
  const next = (await getLocal("fixesNext"))?.fixesNext;
  if (next > now && next <= now + EVERY_MS) return;
  await setLocal({ fixesNext: now + RETRY_MS }); // when this fails, or the worker is stopped halfway
  const answer = await fetch(FIXES_URL, { credentials: "omit", referrerPolicy: "no-referrer", cache: "no-cache", redirect: "error" });
  const text = answer.ok ? await answer.text() : "";
  if (!text || text.length > MAX_SIZE) return;
  const fixes = { version: 1, ...parseFixes(JSON.parse(text)) };
  // Switched off while the answer was on its way?
  if ((await getSettings()).quickFixes) await setLocal({ fixes, fixesNext: now + EVERY_MS });
}
