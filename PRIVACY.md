# ShortStopper privacy policy

Last updated: December 26, 2026. Applies to ShortStopper 2.3.0 and later.

ShortStopper is a browser extension that blocks short video feeds on YouTube, Instagram, Facebook, TikTok, Snapchat and Pinterest. If you switch them on, it also hides video posts on Reddit, X, LinkedIn, Threads and Tumblr, clips on Twitch, and ads on YouTube, Instagram, Facebook, Pinterest and TikTok. It has no accounts and no analytics, and it shows no ads of its own. Nothing about you is sent to its developer or to anyone else. It goes online for one thing only, quick fixes, and that is off until you switch it on.

## What it looks at

On the six main sites, and on any of the other six you switch on, ShortStopper reads the page's address and links so it can tell a feed from the rest of the site. On YouTube it also reads the channel's handle and ID, so your channel settings can work. On an Instagram or TikTok video it reads the creator's name, if you allowed any creators there. On Reddit, X, LinkedIn, Threads, Tumblr and Twitch it looks for posts that hold a video or clip, if you switched that site on. If ad blocking is on, it looks for the labels a site puts on ads, such as "Sponsored", and for YouTube's own sign that an ad is playing. To count each ad once, it also reads the ad's text and links and turns them into a code number. All of this happens inside your browser. ShortStopper doesn't keep a record of the pages, videos or channels you visit.

## What it keeps

| Data | Where | For how long |
|------|-------|--------------|
| Your settings, including any YouTube channels and Instagram or TikTok creators you add to a list, and your own message, link and ideas for the block screen | Chrome's synced extension storage | Until you change them or remove the extension |
| How many short videos and how many ads were blocked each day, per site, at which hours short videos were stopped, how often you took a break that day, and the reasons you picked if you asked to be asked | Chrome's extension storage, on this device only | Up to 90 days |
| Your best streak, the date of your last break, and whether you have seen last week's recap | Chrome's extension storage, on this device only | Until you remove the extension |
| How many single videos you opened today, how much of today's minutes you used, and when a pause ends | Chrome's extension storage, on this device only | Until the next day's count or pause replaces it |
| The latest list of quick fixes and when to look again, if you switched them on | Chrome's extension storage, on this device only | Until you switch them off |
| A short note that you allowed a site for 10 minutes or opened its feed on today's minutes, one that remembers the single video you opened, one that stops redirect loops, and code numbers for ads already counted, so none is counted twice | The tab's own session storage | Until you close the tab |

If Chrome Sync is on, Chrome copies your settings to your other signed-in browsers through your Google Account. That is Chrome's own feature, and the developer can't see it. In another browser, that browser's storage and sync are used instead.

## What it doesn't do

- It doesn't send, sell or share any data.
- It doesn't use data for advertising, lending or credit decisions.
- The picture you can make of your scoreboard is drawn on your device. It goes only where you put it.
- It doesn't load code or ad lists from the internet.

ShortStopper's use of information follows the Chrome Web Store User Data Policy, including the Limited Use requirements.

## Quick fixes, if you switch them on

Sites change, and blocking can stop working until the next update. With "Get quick fixes" on, ShortStopper fetches a small public list from `https://short-stopper.vercel.app/fixes.json` once a day. The list names parts of pages to hide and addresses to block. It holds no code, and it can't switch anything off.

The request carries no cookies, no identifier, and nothing about you, your settings or your counts. As with any web request, the company that hosts the site, Vercel, sees the internet address it came from, under [its own privacy policy](https://vercel.com/legal/privacy-policy). ShortStopper's developer doesn't use it to recognize or count people. The switch starts off, and while it's off no request is made.

## If you report a problem

"Something slipped through?" opens a form on GitHub with the site's name, ShortStopper's version and your browser's version filled in. It never fills in the page's address. Nothing is sent until you send the form yourself. From then on it is public, and GitHub's own privacy policy applies.

## Permissions

| Permission | Why it's needed |
|------------|-----------------|
| `storage` | To remember your settings and the daily counts |
| `scripting` | To run on Reddit, X, LinkedIn, Threads, Tumblr or Twitch after you switch one on |
| Access to the six main sites | To recognize and block feeds there, hide what leads to them, and hide ads if you switch that on |
| Access to Reddit, X, LinkedIn, Threads, Tumblr or Twitch | To hide video posts there. Chrome asks you first, when you switch the site on. Switching it off gives the access back |

## Your choices

You can clear today's counts on the Stats page, switch ad blocking off, remove channels or reset every setting on the Options page, and delete everything by removing the extension.

## Questions or changes

Ask at https://github.com/Sappgulf/ShortStopper/issues. If this policy changes, the new version will be posted here with a new date.
