// Checks the extension against the Chrome Web Store rules that can be read
// from the files: narrow permissions, no remote code, text limits, icon sizes.
import assert from "node:assert/strict";
import { access, readFile, readdir } from "node:fs/promises";
import { forFirefox, forSafari } from "./manifests.mjs";
import { DEFAULT_SETTINGS, SITES } from "../storage/settings.js";

const manifest = JSON.parse(await readFile("manifest.json", "utf8"));

assert.equal(manifest.manifest_version, 3, "The store only takes Manifest V3");
// The name and summary live in _locales. locale-check.mjs holds them to the store's lengths.
assert.deepEqual([manifest.name, manifest.description, manifest.default_locale], ["__MSG_extName__", "__MSG_extDescription__", "en"]);
const en = JSON.parse(await readFile("_locales/en/messages.json", "utf8"));
assert.match(manifest.version, /^\d+(\.\d+){1,3}$/, "version must be plain numbers");

assert.deepEqual(manifest.permissions, ["storage", "scripting"], "storage keeps the settings, scripting runs on the sites a person adds");
for (const key of ["optional_permissions", "declarative_net_request", "web_accessible_resources", "externally_connectable"]) {
  assert(!(key in manifest), `${key} is not used and must not be declared`);
}

const hosts = [...manifest.host_permissions].sort();
const optional = [...manifest.optional_host_permissions].sort();
assert.deepEqual(optional, SITES.filter((site) => !DEFAULT_SETTINGS[site.key]).map((site) => site.origin).sort(), "sites that start off must ask for access first");
assert.deepEqual([...manifest.content_scripts[0].matches].sort(), hosts, "host access must match the content script exactly");
// Pinterest gives each country its own subdomain. Nothing else may use a wildcard.
for (const host of [...hosts, ...optional]) assert.match(host, /^https:\/\/((www|m)\.)?[a-z]+\.(com|tv)\/\*$|^https:\/\/\*\.pinterest\.com\/\*$/, `${host} is wider than one named site`);

assert.equal(manifest.content_security_policy.extension_pages.includes("http"), false, "extension pages must not load remote code");
// Ad blocking has to be stated and switchable, not a hidden extra.
assert.match(en.extDescription.message, /\bads\b/, "the summary must name ad blocking");
for (const page of ["popup", "options", "welcome"]) {
  assert.match(await readFile(`adapters/chrome/${page}/${page}.html`, "utf8"), /Block ads<\/span>\s*<input id="hideAds"/, `${page} must show the ad switch`);
}
for (const page of ["popup", "options", "stats", "welcome"]) {
  const html = await readFile(`adapters/chrome/${page}/${page}.html`, "utf8");
  assert(!/<(script|link|img|iframe)[^>]*(src|href)="(https?:)?\/\//.test(html), `${page} must not load anything from the web`);
  assert(!/<script(?![^>]*\bsrc=)/.test(html), `${page} must not hold inline scripts`);
}
const content = await readFile("adapters/chrome/generated/content.js", "utf8");
assert(!/\beval\(|new Function\(/.test(content), "no code built from text");
assert(content.split("\n").length > 300, "the content script must stay readable");

for (const [size, path] of Object.entries(manifest.icons)) {
  await access(path);
  const png = await readFile(path);
  assert.equal(png.readUInt32BE(16), Number(size), `${path} must be ${size} wide`);
  assert.equal(png.readUInt32BE(20), Number(size), `${path} must be ${size} tall`);
  assert.equal(png[25], 6, `${path} must have a transparent background`);
}

// The listing text is pasted by hand, so keep it within the store's rules too.
const listing = await readFile("store/LISTING.md", "utf8");
const section = (name) => listing.split(`## ${name}\n`)[1].split("\n## ")[0];
const description = section("Description");
for (const word of ["Shorts", "Reels", "TikTok", "YouTube", "Instagram", "ads", "feed", "feeds", "videos", "block", "blocks"]) {
  const times = description.match(new RegExp(`\\b${word}\\b`, "gi"))?.length || 0;
  assert(times <= 5, `the description says "${word}" ${times} times, and more than 5 counts as keyword spam`);
}
for (const permission of [...manifest.permissions, "Host permission"]) assert(section("Privacy practices").includes(permission), `no reason given for ${permission}`);
for (const [, text] of section("Privacy practices").matchAll(/^> (.*)$/gm)) assert(text.length <= 1000, "each reason must fit in 1,000 characters");

// Other browsers get the same extension: no extra permissions, and only YouTube's phone address on top.
for (const make of [forFirefox, forSafari]) {
  const other = make(manifest);
  assert.deepEqual(other.permissions, manifest.permissions);
  assert.deepEqual(other.optional_host_permissions, manifest.optional_host_permissions);
  assert.deepEqual(other.host_permissions, [...manifest.host_permissions, "https://m.youtube.com/*"]);
  assert.deepEqual([...other.content_scripts[0].matches].sort(), [...other.host_permissions].sort());
  assert.deepEqual(other.background.scripts, [manifest.background.service_worker]);
  assert(!other.background.service_worker && !other.options_page && !other.minimum_chrome_version);
}
assert.equal(forSafari(manifest).background.persistent, false, "iPhones refuse a background page that never sleeps");
assert(!manifest.host_permissions.includes("https://m.youtube.com/*"), "making the change must leave Chrome's manifest alone");

// The translated descriptions say the same things in the same order.
const shape = (text) => text.trim().split("\n").map((line) => (line.startsWith("•") ? "•" : line ? "text" : "")).join("|");
for (const lang of (await readdir("_locales")).filter((name) => name !== "en")) {
  const translated = await readFile(`store/listings/${lang}.txt`, "utf8");
  assert.equal(shape(translated), shape(description), `${lang}: the description has other parts than the English one`);
  const words = translated.toLowerCase().match(/\b(shorts|reels|tiktok|youtube|instagram|feeds?|videos?|vídeos?|ads)\b/g) || [];
  for (const word of new Set(words)) assert(words.filter((other) => other === word).length <= 5, `${lang}: "${word}" is there more than 5 times`);
}

// Apple cuts off nothing: a text that is too long can't be saved.
for (const lang of await readdir("_locales")) {
  const text = await readFile(`store/app-store/${lang}.md`, "utf8");
  for (const [name, most] of Object.entries({ Name: 30, Subtitle: 30, Keywords: 100, "Promotional text": 170, Description: 4000 })) {
    const value = text.split(`## ${name}\n\n`)[1]?.split("\n\n## ")[0].trim();
    assert(value && value.length <= most, `App Store, ${lang}: ${name} is missing or longer than ${most} (${value?.length})`);
  }
}

console.log("store checks: ok");
