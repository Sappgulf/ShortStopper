// Checks the extension against the Chrome Web Store rules that can be read
// from the files: narrow permissions, no remote code, text limits, icon sizes.
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";

const manifest = JSON.parse(await readFile("manifest.json", "utf8"));

assert.equal(manifest.manifest_version, 3, "The store only takes Manifest V3");
// The name and summary live in _locales. locale-check.mjs holds them to the store's lengths.
assert.deepEqual([manifest.name, manifest.description, manifest.default_locale], ["__MSG_extName__", "__MSG_extDescription__", "en"]);
const en = JSON.parse(await readFile("_locales/en/messages.json", "utf8"));
assert.match(manifest.version, /^\d+(\.\d+){1,3}$/, "version must be plain numbers");

assert.deepEqual(manifest.permissions, ["storage"], "storage is the only API permission this extension uses");
for (const key of ["optional_permissions", "optional_host_permissions", "declarative_net_request", "web_accessible_resources", "externally_connectable"]) {
  assert(!(key in manifest), `${key} is not used and must not be declared`);
}

const hosts = [...manifest.host_permissions].sort();
assert.deepEqual([...manifest.content_scripts[0].matches].sort(), hosts, "host access must match the content script exactly");
// Pinterest gives each country its own subdomain. Nothing else may use a wildcard.
for (const host of hosts) assert.match(host, /^https:\/\/((www|m)\.)?[a-z]+\.com\/\*$|^https:\/\/\*\.pinterest\.com\/\*$/, `${host} is wider than one named site`);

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

console.log("store checks: ok");
