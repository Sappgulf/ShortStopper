# ShortStopper privacy policy

Last updated: December 25, 2026. Applies to ShortStopper 2.1.0 and later.

ShortStopper is a browser extension that blocks short video feeds on YouTube, Instagram, Facebook, TikTok, Snapchat and Pinterest. If you switch them on, it also hides video posts on Reddit, X, LinkedIn and Threads, and ads on YouTube, Instagram, Facebook, Pinterest and TikTok. It has no servers, no accounts and no analytics, and it shows no ads of its own. Nothing it handles is sent to its developer or to anyone else.

## What it looks at

On the six main sites, and on any of the other four you switch on, ShortStopper reads the page's address and links so it can tell a feed from the rest of the site. On YouTube it also reads the channel's handle and ID, so your channel settings can work. On Reddit, X, LinkedIn and Threads it looks for posts that hold a video, if you switched that site on. If ad blocking is on, it looks for the labels a site puts on ads, such as "Sponsored", and for YouTube's own sign that an ad is playing. To count each ad once, it also reads the ad's text and links and turns them into a code number. All of this happens inside your browser. ShortStopper doesn't keep a record of the pages, videos or channels you visit.

## What it keeps

| Data | Where | For how long |
|------|-------|--------------|
| Your settings, including any YouTube channels you add to a list | Chrome's synced extension storage | Until you change them or remove the extension |
| How many short videos and how many ads were blocked each day, per site, and how often you took a break that day | Chrome's extension storage, on this device only | Up to 90 days |
| How many single videos you opened today, if you set a daily limit, and when a pause ends | Chrome's extension storage, on this device only | Until the next day's count or pause replaces it |
| A short note that you allowed a site for 10 minutes, one that remembers the single video you opened, one that stops redirect loops, and code numbers for ads already counted, so none is counted twice | The tab's own session storage | Until you close the tab |

If Chrome Sync is on, Chrome copies your settings to your other signed-in browsers through your Google Account. That is Chrome's own feature, and the developer can't see it.

## What it doesn't do

- It doesn't send, sell or share any data.
- It doesn't use data for advertising, lending or credit decisions.
- It doesn't load code, ad lists or anything else from the internet.

ShortStopper's use of information follows the Chrome Web Store User Data Policy, including the Limited Use requirements.

## Permissions

| Permission | Why it's needed |
|------------|-----------------|
| `storage` | To remember your settings and the daily counts |
| `scripting` | To run on Reddit, X, LinkedIn or Threads after you switch one on |
| Access to the six main sites | To recognize and block feeds there, hide what leads to them, and hide ads if you switch that on |
| Access to Reddit, X, LinkedIn or Threads | To hide video posts there. Chrome asks you first, when you switch the site on. Switching it off gives the access back |

## Your choices

You can clear today's counts on the Stats page, switch ad blocking off, remove channels or reset every setting on the Options page, and delete everything by removing the extension.

## Questions or changes

Ask at https://github.com/Sappgulf/ShortStopper/issues. If this policy changes, the new version will be posted here with a new date.
