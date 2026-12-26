# Chrome Web Store listing

Everything the store's form asks for. Name and summary come from the package.

## Description

ShortStopper takes endless short video feeds out of the sites you already use, and leaves the rest alone. Search, profiles, messages and full-length videos work as before.

WHAT IT STOPS
• YouTube Shorts, which open in the regular player instead
• Instagram and Facebook Reels
• TikTok's For You, Following and Explore pages
• Snapchat Spotlight and Pinterest Watch

Each site has its own switch.

YOU SET THE RULES
• Start gentle, balanced or strict, and change any part later.
• Pause for 10 minutes, an hour or until tomorrow. It comes back on by itself.
• Let through a single video a friend sent, and still stop at the next one.
• Or give yourself a few minutes a day, fewer each week if you like. The clock only runs while you watch, and you get a word one minute before the end.
• Choose the days and hours it works, for everything or for one site. Rule out breaks at the times you slip most.
• Allow your favorite creators on YouTube, Instagram and TikTok.
• Turn on the focus lock to take a calm breath, wait 30 seconds or type a sentence before you can loosen anything. It slows you down, but it can't stop you from removing the extension.
• Be asked why before you open one, and put your own message and better ideas on the block screen.
• Pause with a keyboard shortcut.

OPTIONAL EXTRAS, OFF UNTIL YOU SWITCH THEM ON
• Hide posts with a video while you scroll Reddit, X, LinkedIn, Threads or Tumblr, and clips on Twitch. Chrome asks for access to each site first.
• Hide ads on the supported sites, except Snapchat. It covers ads a site labels itself, and plays video ads muted at high speed. Creators' own posts and paid partnerships stay.
• Hide suggestions on YouTube's home page and at the end of a video, and turn autoplay off.
• Get quick fixes. When a site changes, a small repair list can arrive before the next update. It holds no code.

SEE HOW IT'S GOING
A nine-day scoreboard, last week's recap, the hours you slip most, pennants for 7, 30 and 100 days without a break, and an estimate of the time you got back. Save the scoreboard as a picture if you want to show it off.

PRIVATE
No account, no tracking, and nothing about you is sent anywhere. Settings and counts stay in Chrome's own storage. It goes online only to fetch quick fixes, if you switch them on. If something slips through, a button opens a report on GitHub that you read and send yourself.

ShortStopper is an independent project. It isn't made or endorsed by the sites it works on.

## Listing details

| Field | Value |
|---|---|
| Category | Well-being |
| Language | English |
| Homepage | https://short-stopper.vercel.app/ |
| Support | https://github.com/Sappgulf/ShortStopper/issues |
| Mature content | No |
| Store icon | `assets/icon128.png` |
| Screenshots | `store/pictures/1.png` to `5.png`, in that order |
| Small promo tile | `store/pictures/tile.png` |
| Marquee promo tile | `store/pictures/marquee.png` |

The interface also comes in Spanish, French, German and Brazilian Portuguese. Descriptions in those languages are in `store/listings/`. In the dashboard, pick the language above the description and paste the text there. No native speaker has checked them yet.

## Privacy practices

**Single purpose**

> ShortStopper keeps people from getting pulled into short video feeds. It recognizes those feeds on the sites it supports, blocks them, and hides the links that lead to them, while the rest of each site keeps working. Pausing, daily minutes, blocking hours, allowed creators, the block screen's message and ideas, and local counts all control or show that blocking. Optional extras, off by default, remove other content that pulls people in on the same sites: video posts in ordinary feeds, YouTube's suggestions and autoplay, and items the site labels as ads.

**storage**

> Keeps the person's settings, such as which sites are blocked, blocking hours, daily minutes, the block screen's message and ideas, and allowed creators, plus counts per day and hour of what was stopped, the minutes used today and the reasons a person picked for a break. None of it is sent to a server.

**scripting**

> Used only for six optional sites: Reddit, X, LinkedIn, Threads, Tumblr and Twitch. When a person switches one on and Chrome grants access, ShortStopper registers its own packaged content script and stylesheet for that site. Switching the site off unregisters them and gives the access back. No remote code is run.

**Host permission**

> The content script has to run on YouTube, Instagram, TikTok, Facebook, Snapchat and Pinterest to tell a short video feed from the rest of the site by its address, block it, and hide the links to it. Pinterest uses a subdomain per country, hence *.pinterest.com. Access to Reddit, X, LinkedIn, Threads, Tumblr and Twitch is optional and requested only when a person switches that site on.

**Remote code:** No, I am not using remote code.

If a reviewer asks about the address in the code: with "Get quick fixes" switched on, which it isn't by default, the extension fetches https://short-stopper.vercel.app/fixes.json once a day. That file is plain data: style selectors to hide and address beginnings to block, on the supported sites only. Every entry is checked against a fixed pattern and is never run as code. The request carries no cookies, no identifier and nothing about the person.

**Data usage:** Google wants data disclosed even when it is only handled on the person's device. Tick:
- **Website content**, because it reads links, labels and channel names on the open page to recognize feeds and ads.
- **Web history**, because it reads the open page's address and keeps daily counts per site. It keeps no list of visited pages.

Leave the other types unticked. Tick all three statements: data isn't sold, isn't used for unrelated purposes, and isn't used for lending or credit.

**Privacy policy:** https://short-stopper.vercel.app/privacy

## Test instructions

> No account or payment is needed.
> 1. After installing, a "Get started" page opens. The six main sites are on. Ads, quick fixes and the six optional sites are off. "Gentle", "Balanced" and "Strict" set several options at once.
> 2. Open https://www.youtube.com/shorts. You are taken to YouTube's home page. A link to a single Short opens in the regular player.
> 3. Open https://www.tiktok.com/foryou. A block screen covers the page. "Allow for 10 minutes" opens it.
> 4. In the toolbar popup, choose Pause, 10 minutes. The feeds open again. Choose "Start blocking again" to end the pause.
> 5. To test an optional site, open Options and switch on X. Chrome asks for access. After allowing it, posts with a video are hidden on x.com.
> 6. To test daily minutes, choose 5 minutes in Options, then open https://www.tiktok.com/foryou. "Use today's minutes" opens the feed until they are used up.
> 7. To test the ad option, switch on "Block ads" in the popup and open YouTube.
