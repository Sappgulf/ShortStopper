import { openOptionsPage } from "../../../platform/chrome.js";
import { localizePage, t } from "../../../platform/i18n.js";
import { SITES } from "../../../storage/settings.js";
import { getSettings } from "../storage.js";
import { $, change, report, siteRow, sitesOf } from "../ui/shared.js";

(async function init() {
  localizePage();
  document.title = `ShortStopper: ${t("welPage")}`;
  $("feedSites").append(...sitesOf("feed").map((site) => siteRow(site)));
  $("postSites").append(...sitesOf("posts").map((site) => siteRow(site, site.name)));
  const settings = await getSettings();
  const draw = () => {
    for (const key of ["hideAds", ...SITES.map((site) => site.key)]) $(key).checked = settings[key];
    $("allowSingle").checked = settings.singleVideos !== "off";
  };
  draw();
  const save = async (patch) => {
    report(await change(settings, patch));
    draw();
  };
  for (const key of ["hideAds", ...SITES.map((site) => site.key)]) {
    $(key).addEventListener("change", () => save({ [key]: $(key).checked }));
  }
  $("allowSingle").addEventListener("change", () => save({ singleVideos: $("allowSingle").checked ? "any" : "off" }));
  $("openOptions").addEventListener("click", () => openOptionsPage());
})().catch(() => report(t("loadFailed")));
