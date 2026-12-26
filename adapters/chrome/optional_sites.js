import { getSync, permissionsGetAll, queryTabs, removeAccess } from "../../platform/chrome.js";
import { SITES } from "../../storage/settings.js";

const FILES = {
  css: ["adapters/chrome/no_shorts.css", "adapters/chrome/block-overlay.css"],
  js: ["adapters/chrome/generated/content.js"]
};
const OPTIONAL = SITES.filter((site) => site.origin);

/**
 * Run on exactly the optional sites that Chrome has given access to, and give
 * back access to a site that is switched off.
 */
export async function matchOptionalSites() {
  const settings = await getSync(OPTIONAL.map((site) => site.key));
  const given = new Set((await permissionsGetAll()).origins);
  const unused = OPTIONAL.filter((site) => given.has(site.origin) && !settings[site.key]);
  if (unused.length) await removeAccess(unused.map((site) => site.origin)).catch(() => {});

  const wanted = OPTIONAL.filter((site) => given.has(site.origin) && settings[site.key]);
  const running = new Set((await chrome.scripting.getRegisteredContentScripts()).map((script) => script.id));
  const extra = [...running].filter((id) => !wanted.some((site) => site.id === id));
  if (extra.length) await chrome.scripting.unregisterContentScripts({ ids: extra });

  const added = wanted.filter((site) => !running.has(site.id));
  if (!added.length) return;
  await chrome.scripting.registerContentScripts(added.map((site) => ({ id: site.id, matches: [site.origin], runAt: "document_start", ...FILES })));
  // Tabs that are already open don't need a reload.
  for (const tab of await queryTabs({ url: added.map((site) => site.origin) })) {
    const target = { tabId: tab.id };
    await chrome.scripting.insertCSS({ target, files: FILES.css })
      .then(() => chrome.scripting.executeScript({ target, files: FILES.js }))
      .catch(() => {});
  }
}
