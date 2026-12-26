import assert from "node:assert/strict";
import { classifyRoute } from "../policy/route_policy.js";
import { resolveRoutePolicy, shouldBlockRoute } from "../policy/decision.js";
import { isSiteEnabled, resolveEffectiveSettings } from "../policy/settings_policy.js";
import { DEFAULT_SETTINGS } from "../storage/settings.js";

function makeEffective(overrides = {}, channelKey = null) {
  const settings = { ...DEFAULT_SETTINGS, ...overrides };
  return resolveEffectiveSettings(settings, channelKey);
}

function testClassifyRoute() {
  assert.equal(
    classifyRoute("youtube", "https://www.youtube.com/watch?v=abc").action,
    "allow",
    "YouTube watch should be allowed"
  );
  assert.equal(
    classifyRoute("youtube", "https://www.youtube.com/shorts").action,
    "block",
    "YouTube /shorts feed should be blocked"
  );
  assert.equal(
    classifyRoute("youtube", "https://www.youtube.com/shorts/abc").action,
    "block",
    "YouTube /shorts/{id} should be blocked"
  );
  assert.equal(
    classifyRoute("instagram", "https://www.instagram.com/reels").action,
    "block",
    "Instagram reels feed should be blocked"
  );
  assert.equal(
    classifyRoute("instagram", "https://www.instagram.com/reel/xyz").action,
    "block",
    "Instagram /reel/{id} should be blocked"
  );
  assert.equal(
    classifyRoute("instagram", "https://www.instagram.com/p/xyz").action,
    "allow",
    "Instagram post should be allowed"
  );
}

for (const url of ["https://www.facebook.com//evil.example/reels", "https://www.instagram.com//evil.example/reels/", "https://www.youtube.com//@evil.example/shorts", "https://www.facebook.com///evil.example/reels_tab"]) {
  const site = new URL(url).hostname.split(".")[1];
  const policy = classifyRoute(site, url);
  assert(!/^[/\\]{2}/.test(policy.convertUrl), `${url} must not lead to another website`);
  const on = { enabled: true, redirectShorts: true, __redirectEnabled: true };
  assert.equal(new URL(shouldBlockRoute(on, policy, site, url).redirectUrl).origin, new URL(url).origin);
  assert.equal(shouldBlockRoute(on, { ...policy, convertUrl: "//evil.example" }, site, url).redirectUrl, null, "the second check holds on its own");
}

for (const [site, from, to] of [
  ["youtube", "https://www.youtube.com/@MrBeast/shorts", "/@MrBeast"],
  ["youtube", "https://www.youtube.com/channel/UC123/shorts/", "/channel/UC123"],
  ["instagram", "https://www.instagram.com/nasa/reels/", "/nasa"],
  ["facebook", "https://www.facebook.com/nasa/reels_tab", "/nasa"]
]) assert.equal(classifyRoute(site, from).convertUrl, to, `${from} should open the channel or profile`);

function testShouldBlockRoute() {
  const policy = resolveRoutePolicy("youtube", "https://www.youtube.com/shorts", "/shorts");
  const effective = makeEffective();

  assert.equal(
    shouldBlockRoute(effective, policy, "youtube").block,
    true,
    "Blocked policy should block when enabled"
  );

  const noRedirect = makeEffective({ redirectShorts: false });
  assert.equal(
    shouldBlockRoute(noRedirect, policy, "youtube").block,
    false,
    "Redirect off should not block"
  );

  const hideOnly = makeEffective(
    { channelOverrides: { "x": "hide" } },
    "x"
  );
  assert.equal(
    shouldBlockRoute(hideOnly, policy, "youtube").block,
    false,
    "Hide-only mode should not block "
  );
}

function testSiteSwitches() {
  const youtubeOnly = { ...DEFAULT_SETTINGS, blockInstagramReels: false };
  assert.equal(isSiteEnabled(youtubeOnly, "youtube"), true, "YouTube should stay on");
  assert.equal(isSiteEnabled(youtubeOnly, "instagram"), false, "One site's switch must work on its own");
  assert.equal(isSiteEnabled({ ...DEFAULT_SETTINGS, enabled: false }, "youtube"), false, "The main switch pauses every site");
}

testClassifyRoute();
testShouldBlockRoute();
testSiteSwitches();
console.log("policy tests: ok");
