import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { SITES, TOGGLE_KEYS } from "../storage/settings.js";

const ROOT = path.resolve(new URL("..", import.meta.url).pathname);

function clone(value) {
  return value == null ? value : JSON.parse(JSON.stringify(value));
}

function createEvent() {
  const listeners = [];
  return {
    addListener(fn) {
      listeners.push(fn);
    },
    async emit(...args) {
      for (const fn of listeners) {
        await fn(...args);
      }
    },
    get listeners() {
      return listeners;
    }
  };
}

function makeStorageArea(areaName, store, onChangedEvent) {
  return {
    async get(keys) {
      if (keys == null) return clone(store);
      if (typeof keys === "string") return { [keys]: clone(store[keys]) };
      if (Array.isArray(keys)) {
        const out = {};
        for (const key of keys) out[key] = clone(store[key]);
        return out;
      }
      if (typeof keys === "object") {
        const out = clone(keys) || {};
        for (const key of Object.keys(keys)) {
          if (key in store) out[key] = clone(store[key]);
        }
        return out;
      }
      return {};
    },
    async set(values) {
      const changes = {};
      for (const [key, newValue] of Object.entries(values || {})) {
        const oldValue = clone(store[key]);
        store[key] = clone(newValue);
        changes[key] = { oldValue, newValue: clone(newValue) };
      }
      if (Object.keys(changes).length) {
        await onChangedEvent.emit(changes, areaName);
      }
    },
    async remove(keys) {
      for (const key of [].concat(keys)) delete store[key];
    }
  };
}

function createChromeMock() {
  const runtimeOnMessage = createEvent();
  const runtimeOnInstalled = createEvent();
  const storageOnChanged = createEvent();

  const syncStore = {};
  const localStore = {};
  const openedTabs = [];
  const access = new Set();
  const scripts = new Map();
  let optionsOpened = 0;
  let badgeText = "";
  let badgeColor = "";

  const storage = {
    onChanged: storageOnChanged,
    sync: makeStorageArea("sync", syncStore, storageOnChanged),
    local: makeStorageArea("local", localStore, storageOnChanged)
  };

  const chrome = {
    runtime: {
      id: "ext-test",
      getURL: (file) => `chrome-extension://ext-test/${file}`,
      onMessage: runtimeOnMessage,
      onInstalled: runtimeOnInstalled,
      openOptionsPage: async () => {
        optionsOpened += 1;
      }
    },
    storage,
    permissions: { onAdded: createEvent(), onRemoved: createEvent(), getAll: async () => ({ permissions: [], origins: [...access] }),
      remove: async ({ origins }) => { for (const origin of origins) access.delete(origin); return true; } },
    scripting: {
      getRegisteredContentScripts: async () => [...scripts.values()],
      registerContentScripts: async (list) => { for (const script of list) scripts.set(script.id, script); },
      unregisterContentScripts: async ({ ids }) => { for (const id of ids) scripts.delete(id); },
      insertCSS: async () => {}, executeScript: async () => {}
    },
    tabs: {
      async query() {
        return [];
      },
      async sendMessage() {
        return null;
      },
      async create(props) {
        openedTabs.push(clone(props));
        return { id: openedTabs.length, ...props };
      }
    },
    action: {
      async setBadgeText({ text }) {
        badgeText = text;
      },
      async setBadgeBackgroundColor({ color }) {
        badgeColor = color;
      }
    }
  };

  async function invokeRuntimeMessage(msg, sender = {}) {
    assert.equal(runtimeOnMessage.listeners.length > 0, true, "runtime.onMessage listener should be registered");
    const listener = runtimeOnMessage.listeners[0];
    return new Promise((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) reject(new Error(`Timed out waiting for response to ${msg?.type || "(unknown)"}`));
      }, 500);

      const sendResponse = (response) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(response);
      };

      try {
        const ret = listener(msg, sender, sendResponse);
        if (ret !== true && !settled) {
          settled = true;
          clearTimeout(timer);
          resolve(undefined);
        }
      } catch (err) {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(err);
        }
      }
    });
  }

  return {
    chrome,
    state: {
      syncStore,
      localStore,
      openedTabs,
      access,
      scripts,
      get badgeText() {
        return badgeText;
      },
      get badgeColor() {
        return badgeColor;
      },
      get optionsOpened() {
        return optionsOpened;
      }
    },
    events: {
      runtimeOnInstalled,
      storageOnChanged
    },
    invokeRuntimeMessage
  };
}

async function importServiceWorkerWithMock(chromeMock) {
  globalThis.chrome = chromeMock.chrome;
  const swUrl = pathToFileURL(path.join(ROOT, "adapters/chrome/service_worker.js")).href + `?t=${Date.now()}`;
  await import(swUrl);
}

function extractIdsFromHtml(html) {
  const ids = new Set();
  const re = /\bid="([^"]+)"/g;
  let match;
  while ((match = re.exec(html))) ids.add(match[1]);
  return ids;
}

function extractJsIdRefs(js) {
  const ids = new Set();
  const patterns = [
    /\$\("([^"]+)"\)/g,
    /getElementById\("([^"]+)"\)/g
  ];
  for (const re of patterns) {
    let match;
    while ((match = re.exec(js))) ids.add(match[1]);
  }
  return ids;
}

async function testUiDomContracts() {
  // Each site's switch is made by the page itself, one per site.
  const made = SITES.map((site) => site.key);
  for (const page of ["popup", "options", "stats", "welcome"]) {
    const [html, js] = await Promise.all(["html", "js"].map((type) =>
      readFile(path.join(ROOT, `adapters/chrome/${page}/${page}.${type}`), "utf8")));
    const ids = extractIdsFromHtml(html);
    const wanted = new Set([...extractJsIdRefs(js), ...(page === "options" ? TOGGLE_KEYS : [])]);
    const missing = [...wanted].filter((id) => !ids.has(id) && !made.includes(id));
    assert.deepEqual(missing, [], `${page} UI is missing IDs referenced by JS`);
  }
}

async function testServiceWorkerIntegration() {
  const mock = createChromeMock();
  // An install from before 1.6.0, with data the current version no longer keeps.
  const day = new Date().toLocaleDateString("en-CA");
  mock.state.syncStore.strictRedirect = true;
  mock.state.syncStore.adBlockEnabled = true;
  mock.state.localStore.adblockHistory = { entries: { "example.com": { hits: 1 } } };
  mock.state.localStore.blockedDate = day;
  mock.state.localStore.blockedTotal = 0;
  mock.state.localStore.stats = { days: { "2026-01-02": { total: 3, channels: { "@somebody": 2, "site:tiktok": 1 } } } };
  await importServiceWorkerWithMock(mock);

  assert.equal(mock.events.runtimeOnInstalled.listeners.length > 0, true, "onInstalled listener should be registered");
  await mock.events.runtimeOnInstalled.emit({ reason: "update" });
  assert.equal(mock.state.openedTabs.length, 0, "an update opens nothing");

  assert.equal(mock.state.syncStore.enabled, true, "defaults should be initialized in sync storage");
  assert.equal(mock.state.localStore.blockedTotal, 0, "defaults should be initialized in local storage");
  assert.equal("strictRedirect" in mock.state.syncStore, false, "retired settings should be removed");
  assert.equal("adBlockEnabled" in mock.state.syncStore, false, "retired settings should be removed");
  assert.equal("adblockHistory" in mock.state.localStore, false, "retired history should be removed");
  assert.deepEqual(
    mock.state.localStore.stats.days["2026-01-02"],
    { total: 3, channels: { "site:tiktok": 1 } },
    "old channel names should go while the totals stay"
  );
  assert.equal(mock.state.badgeColor, "#1d4a37", "badge color should be set");

  const sender = { id: mock.chrome.runtime.id };
  const bumpRes = await mock.invokeRuntimeMessage({ type: "ns.bumpBlocked", amount: 2, sourceKey: "site:youtube" }, sender);
  assert.equal(bumpRes?.ok, true, "ns.bumpBlocked should succeed");
  assert.equal(bumpRes?.total, 2, "ns.bumpBlocked should return updated total");

  const totalsRes = await mock.invokeRuntimeMessage({ type: "ns.getTotals" }, sender);
  assert.equal(totalsRes?.blockedTotal, 2, "ns.getTotals should reflect bumped total");
  assert.ok(typeof totalsRes?.blockedDate === "string" && totalsRes.blockedDate.length === 10, "ns.getTotals should return date key");

  const statsRes = await mock.invokeRuntimeMessage({ type: "ns.getStats" }, sender);
  const dayStats = statsRes?.stats?.days?.[totalsRes.blockedDate];
  assert.equal(dayStats?.total, 2, "ns.getStats should include daily total");
  assert.equal(dayStats?.channels?.["site:youtube"], 2, "ns.getStats should include channel/source totals");

  await Promise.all([1, 2, 3].map(() =>
    mock.invokeRuntimeMessage({ type: "ns.bumpBlocked", amount: 1, sourceKey: "@a-channel" }, sender)
  ));
  const after = await mock.invokeRuntimeMessage({ type: "ns.getStats" }, sender);
  assert.equal(after.stats.days[totalsRes.blockedDate].total, 5, "counts sent at the same moment should all be kept");
  assert.deepEqual(
    after.stats.days[totalsRes.blockedDate].channels,
    { "site:youtube": 2 },
    "a channel name must never be stored with the counts"
  );

  // Ads are counted apart, and the badge shows both.
  const adRes = await mock.invokeRuntimeMessage({ type: "ns.bumpBlocked", amount: 3, sourceKey: "site:pinterest", isAd: true }, sender);
  assert.equal(adRes.total, 5, "an ad must not raise the short-video count");
  assert.equal(adRes.adsTotal, 3);
  assert.equal(mock.state.badgeText, "8");
  const adTotals = await mock.invokeRuntimeMessage({ type: "ns.getTotals" }, sender);
  assert.deepEqual([adTotals.blockedTotal, adTotals.adsTotal], [5, 3]);
  const withAds = await mock.invokeRuntimeMessage({ type: "ns.getStats" }, sender);
  assert.deepEqual(withAds.stats.days[adTotals.blockedDate].ads, { "site:pinterest": 3 });
  assert.equal(withAds.stats.oldCountUntil, day, "counts from before 1.8.0 are marked");

  // Yesterday's counts stay in the history and today starts at zero.
  const yesterday = new Date(Date.now() - 86_400_000).toLocaleDateString("en-CA");
  const days = mock.state.localStore.stats.days;
  days[yesterday] = days[day];
  delete days[day];
  mock.state.localStore.blockedDate = yesterday;
  const nextDay = await mock.invokeRuntimeMessage({ type: "ns.getTotals" }, sender);
  assert.deepEqual([nextDay.blockedTotal, nextDay.adsTotal, nextDay.blockedDate], [0, 0, day]);
  assert.equal(mock.state.badgeText, "");
  const kept = (await mock.invokeRuntimeMessage({ type: "ns.getStats" }, sender)).stats.days[yesterday];
  assert.deepEqual([kept.total, kept.ads], [5, { "site:pinterest": 3 }]);

  // Reset clears both of today's counts and nothing else.
  await mock.invokeRuntimeMessage({ type: "ns.bumpBlocked", amount: 1, sourceKey: "site:tiktok" }, sender);
  await mock.invokeRuntimeMessage({ type: "ns.bumpBlocked", amount: 1, sourceKey: "site:tiktok", isAd: true }, sender);
  await mock.invokeRuntimeMessage({ type: "ns.resetToday" }, sender);
  const reset = await mock.invokeRuntimeMessage({ type: "ns.getTotals" }, sender);
  assert.deepEqual([reset.blockedTotal, reset.adsTotal], [0, 0]);
  const afterReset = (await mock.invokeRuntimeMessage({ type: "ns.getStats" }, sender)).stats.days;
  assert.equal(afterReset[yesterday].total, 5);
  assert.deepEqual([afterReset[day].total, afterReset[day].channels, afterReset[day].ads], [0, {}, undefined]);

  // Single videos run out, and a break is noted for the streak.
  const single = () => mock.invokeRuntimeMessage({ type: "ns.useSingle" }, sender);
  mock.state.syncStore.singleVideos = "limit";
  mock.state.syncStore.singleLimit = 2;
  assert.deepEqual([(await single()).ok, (await single()).ok, (await single()).ok], [true, true, false]);
  await mock.invokeRuntimeMessage({ type: "ns.noteAllowed" }, sender);
  assert.equal(mock.state.localStore.stats.days[day].allowed, 1);

  // Optional sites run only with both the switch and Chrome's access.
  const settle = () => new Promise((resolve) => setTimeout(resolve, 20));
  await mock.chrome.storage.sync.set({ blockXVideos: true });
  await settle();
  assert.deepEqual([...mock.state.scripts.keys()], [], "a switch without access runs nothing");
  mock.state.access.add("https://x.com/*");
  await mock.chrome.permissions.onAdded.emit({});
  await settle();
  assert.deepEqual([...mock.state.scripts.keys()], ["x"]);
  await mock.chrome.storage.sync.set({ blockXVideos: false });
  await settle();
  assert.deepEqual([[...mock.state.scripts.keys()], mock.state.access.size], [[], 0], "switching off gives the access back");

  await mock.events.runtimeOnInstalled.emit({ reason: "install" });
  assert.match(mock.state.openedTabs[0]?.url || "", /welcome\.html$/, "a new install opens the first-run page");

  assert.equal(
    await Promise.race([
      mock.invokeRuntimeMessage({ type: "ns.getStats" }, { id: "another-extension" }),
      new Promise((resolve) => setTimeout(() => resolve("no answer"), 100))
    ]),
    undefined,
    "messages from anyone else are ignored"
  );
}

async function main() {
  await testUiDomContracts();
  await testServiceWorkerIntegration();
  console.log("integration smoke: ok");
}

main().catch((err) => {
  console.error("integration smoke: failed", err);
  process.exitCode = 1;
});
