# App Store submission

Everything App Store Connect asks for, for the iPhone and iPad app. You need a paid Apple Developer membership and Xcode.

## 1. Build and upload

1. Find your team ID, ten letters and digits, under Membership details at developer.apple.com/account.
2. Make the project with your team in it. Xcode opens when it's done.

   ```sh
   SHORTSTOPPER_TEAM=ABCDE12345 bash scripts/safari.sh ios --open
   ```

3. Try it on your own iPhone first: plug it in, pick it at the top of Xcode and press Run. Then follow the steps the app shows.
4. In App Store Connect, choose Apps, the plus sign, New App. Platform iOS, name ShortStopper, language English (U.S.), bundle ID `app.vercel.short-stopper.ShortStopper`, SKU `shortstopper`. If the bundle ID isn't in the list yet, run the app on your phone once and reload. If the name is taken, use `ShortStopper: Feed Blocker`.
5. In Xcode, pick Any iOS Device at the top, then Product, Archive. In the window that opens, choose Distribute App, App Store Connect, Upload.

The script makes the project from scratch each time. For a second upload of the same version, raise Build under General in Xcode for both targets, ShortStopper and ShortStopper Extension.

## 2. Texts and pictures

- Texts are in `store/app-store/`, one file per language, each within Apple's lengths. No native speaker has checked the translations yet. Use Spanish (Mexico), French, German and Portuguese (Brazil).
- `npm run pictures:app-store` draws the pictures into `dist/app-store/`, five per device and language: 1320 by 2868 for the 6.9-inch iPhone and 2064 by 2752 for the 13-inch iPad. Apple scales them for the smaller sizes. They show the app's real pages with sample numbers.

| Field | Value |
|---|---|
| Category | Productivity. Second: Lifestyle |
| Price | Free |
| Support URL | https://github.com/Sappgulf/ShortStopper/issues |
| Marketing URL | https://short-stopper.vercel.app/ |
| Privacy policy URL | https://short-stopper.vercel.app/privacy |
| Copyright | The year and your name |
| Sign-in required | No |
| Encryption | Already answered in the app: none that needs an export filing |

## 3. App privacy

Choose **No, we do not collect data from this app**. Settings and counts stay on the device. If a person switches on quick fixes, the app fetches one public file a day and sends nothing about them. Apple counts data as collected only when it leaves the device and is kept longer than it takes to answer the request.

## 4. Age rating

Answer the questions with None and No. The app itself shows no web pages, user content, chat or ads. The websites open in Safari.

## 5. Notes for the reviewer

> ShortStopper is a Safari web extension. No account is needed.
> 1. Open the app and tap "Open Safari's settings", or go to Settings, Apps, Safari, Extensions, ShortStopper. Switch on Allow Extension and allow tiktok.com and youtube.com.
> 2. In Safari, open https://www.tiktok.com/foryou. A block screen covers the feed. Search and Messages stay open.
> 3. Open https://www.youtube.com/shorts. It goes to YouTube's home page instead.
> 4. Tap the page menu beside the address, then ShortStopper, to pause it or open its options.
> The extension reads pages only on the sites it lists, to tell a short video feed from the rest. All of that happens on the device. The app works on websites, not on other apps. The names of the sites are used only to say where it works.

## 6. If Apple objects

- **Names of other services.** They are only in the description, not in the name, subtitle or keywords. If a reviewer objects to the first picture, use 2 to 5.
- **"Minimum functionality."** The app is the container that Safari extensions need. Point to the options, stats and block screen, all of which are the extension's own pages.
- **The ad switch.** It hides items a site labels as ads and plays YouTube's video ads muted at high speed. It is off at the start. If a reviewer objects, it can be left out of the Safari build.
