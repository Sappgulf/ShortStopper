export function getRuntimeId() {
  return chrome?.runtime?.id || "";
}

export function getRuntimeUrl(path) {
  return chrome.runtime.getURL(path);
}

export function sendRuntimeMessage(msg) {
  return new Promise((resolve) => {
    let settled = false;
    const done = (value) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };

    const timer = setTimeout(() => done(null), 2000);
    try {
      chrome.runtime.sendMessage(msg, (response) => {
        clearTimeout(timer);
        if (chrome.runtime.lastError) {
          done(null);
          return;
        }
        done(response);
      });
    } catch {
      clearTimeout(timer);
      done(null);
    }
  });
}

export function addRuntimeMessageListener(handler) {
  return chrome.runtime.onMessage.addListener(handler);
}

export function openOptionsPage() {
  return chrome.runtime.openOptionsPage();
}

export function getSync(keys) {
  return chrome.storage.sync.get(keys);
}

export function setSync(values) {
  return chrome.storage.sync.set(values);
}

export function getLocal(keys) {
  return chrome.storage.local.get(keys);
}

export function setLocal(values) {
  return chrome.storage.local.set(values);
}

export function removeSync(keys) {
  return chrome.storage.sync.remove(keys);
}

export function removeLocal(keys) {
  return chrome.storage.local.remove(keys);
}

export function addStorageChangeListener(handler) {
  return chrome.storage.onChanged.addListener(handler);
}

export function queryTabs(queryInfo) {
  return chrome.tabs.query(queryInfo);
}

export function sendTabMessage(tabId, msg) {
  return chrome.tabs.sendMessage(tabId, msg);
}

export function createTab(createProperties) {
  return chrome.tabs.create(createProperties);
}

export function setBadgeText(text) {
  return chrome.action.setBadgeText({ text });
}

export function setBadgeBackgroundColor(color) {
  return chrome.action.setBadgeBackgroundColor({ color });
}

export function permissionsGetAll() {
  return chrome.permissions.getAll();
}

/** @param {string[]} origins */
export function requestAccess(origins) {
  return chrome.permissions.request({ origins });
}

/** @param {string[]} origins */
export function removeAccess(origins) {
  return chrome.permissions.remove({ origins });
}

export function addAccessChangeListener(handler) {
  chrome.permissions.onAdded.addListener(handler);
  chrome.permissions.onRemoved.addListener(handler);
}

export function addCommandListener(handler) {
  chrome.commands?.onCommand.addListener(handler);
}

/** @returns {Promise<Array<{ name?: string, shortcut?: string }>>} */
export async function getShortcuts() {
  return (await chrome.commands?.getAll()) || [];
}

export function openShortcutSettings() {
  const commands = /** @type {any} */ (chrome.commands);
  if (commands.openShortcutSettings) return commands.openShortcutSettings(); // Firefox
  return createTab({ url: "chrome://extensions/shortcuts" });
}

/** Not in every browser, and only with a window in front. */
export async function openPopup() {
  await chrome.action.openPopup?.();
}

export function getVersion() {
  return chrome.runtime.getManifest().version;
}
