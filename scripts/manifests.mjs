// What the manifest needs to say differently in other browsers.
const PHONE_YOUTUBE = "https://m.youtube.com/*";

function shared(manifest) {
  const { minimum_chrome_version, options_page, ...rest } = structuredClone(manifest);
  // Neither runs a service worker as a module. Both run the same file as a background script.
  rest.background = { scripts: [manifest.background.service_worker], type: "module" };
  rest.options_ui = { page: options_page, open_in_tab: true };
  // Phones get YouTube's mobile address. Chrome on phones takes no extensions.
  rest.host_permissions.push(PHONE_YOUTUBE);
  rest.content_scripts[0].matches.push(PHONE_YOUTUBE);
  return rest;
}

export function forFirefox(manifest) {
  return {
    ...shared(manifest),
    browser_specific_settings: {
      gecko: {
        id: "shortstopper@short-stopper.vercel.app",
        strict_min_version: "140.0",
        data_collection_permissions: { required: ["none"] }
      },
      gecko_android: { strict_min_version: "142.0" }
    }
  };
}

export function forSafari(manifest) {
  const { commands, ...rest } = shared(manifest);
  rest.background.persistent = false; // iPhones take nothing else
  return { ...rest, browser_specific_settings: { safari: { strict_min_version: "18.0" } } };
}
