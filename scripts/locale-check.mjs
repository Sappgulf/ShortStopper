// Every text exists in every language, takes the same values, and is used.
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";

const languages = await readdir("_locales");
const read = async (lang) => JSON.parse(await readFile(`_locales/${lang}/messages.json`, "utf8"));
const en = await read("en");
const keys = Object.keys(en).sort();
const values = (text) => [...text.matchAll(/\$\d/g)].map(String).sort().join();

for (const lang of languages) {
  const messages = await read(lang);
  assert.deepEqual(Object.keys(messages).sort(), keys, `${lang} has other texts than en`);
  for (const key of keys) {
    assert(messages[key].message.trim(), `${lang}: ${key} is empty`);
    assert.equal(values(messages[key].message), values(en[key].message), `${lang}: ${key} takes other values`);
  }
  assert(messages.extName.message.length <= 75, `${lang}: name must be 75 characters or fewer`);
  assert(messages.extDescription.message.length <= 132, `${lang}: description must be 132 characters or fewer`);
}

const used = new Set(["extName", "extDescription", "shortcutPause"]);
const plain = (html) => html.replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
for (const page of ["popup", "options", "stats", "welcome"]) {
  const html = await readFile(`adapters/chrome/${page}/${page}.html`, "utf8");
  for (const [, key, text] of html.matchAll(/data-i18n="(\w+)"[^>]*>([^<]*)</g)) {
    used.add(key);
    assert.equal(plain(text), en[key]?.message, `${page}: the English for ${key} differs from _locales`);
  }
  for (const [, key] of html.matchAll(/data-i18n-(?:label|placeholder)="(\w+)"/g)) {
    used.add(key);
    assert(en[key], `${page}: no text for ${key}`);
  }
}
const scripts = ["popup", "options", "stats", "welcome"].map((page) => `adapters/chrome/${page}/${page}.js`)
  .concat("adapters/chrome/ui/shared.js", "adapters/chrome/stats/card.js", "adapters/chrome/content_module.js", "ui/overlay.js", "ui/lock.js", "adapters/chrome/fixes.js", "platform/i18n.js");
for (const path of scripts) {
  const code = await readFile(path, "utf8");
  for (const [, key] of code.matchAll(/["'](\w+)["']/g)) if (key in en) used.add(key);
  for (const [, key] of code.matchAll(/\bt\("(\w+)"/g)) assert(en[key], `${path}: no text for ${key}`);
}
assert.deepEqual(keys.filter((key) => !used.has(key)), [], "texts nobody uses");
console.log(`locale checks: ok (${keys.length} texts, ${languages.length} languages)`);
