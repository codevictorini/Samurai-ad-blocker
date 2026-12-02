<p align="center"><img src="branding/logo.svg" width="160" alt="Samurai Ad Blocker"></p>

# Samurai Ad Blocker

Fast ad blocker extension (Manifest V3) for Chrome, Edge and Brave. English is the official language; the interface is also available in Dutch, German, French and Spanish.

## Install
1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and choose the `chrome/` folder.
3. The filter lists are downloaded automatically after a few minutes (or click *Update filter lists now* in the popup).

## Languages
The interface follows your browser language and falls back to English. Choose a language yourself under **Options → Language**: English, Nederlands, Deutsch, Français, Español.

To add a language: copy `i18n/en.js` to `i18n/<code>.js`, translate the values, add the code to `LANG_NAMES` in `i18n.js`, add a `_locales/<code>/messages.json` (name and description for the browser UI), and add the script to `popup.html`, `options.html` and the `importScripts` line in `background.js`.

## Fully standalone
The extension does not depend on any other extension and loads no remote code. Everything runs locally:
- `chrome/rules/ads.json` is always in the package (basic set, works immediately and offline).
- **Built-in lists:** `node chrome/tools/build-bundle.js` (needs internet, Node 18+) bakes EasyList, uBlock, EasyPrivacy and more into `chrome/rules/bundled.json` and `chrome/data/`. The extension then uses them without ever downloading anything.
- Turn off **Download filter lists automatically** in the options and the extension makes no connection to any list site at all.

## Features
- **Network blocking** via `declarativeNetRequest` (native, no page-load slowdown): EasyList, uBlock filters, EasyPrivacy, uBlock privacy, uBlock badware, EasyList Dutch/Belgian, Peter Lowe and uBlock exceptions. Optional: Fanboy Annoyances (cookie notices) and Social.
- **Element hiding** (cosmetic filters) with per-domain lookup, so a page only loads the selectors it needs.
- **YouTube ads:** ad data is removed from the player response; remaining ads are skipped event-driven.
- **Pop-up blocking** for windows opened without a user gesture.
- **Tracking parameter removal** (`utm_*`, `fbclid`, `gclid`, ...) from addresses.
- **Element picker:** click an element to hide it from now on (popup or right-click menu).
- **Custom filters and custom list URLs** in Adblock Plus syntax.
- **Pausing:** per site, globally, or temporarily for 15 minutes. Shortcut `Alt+Shift+S` for the current site.
- **Statistics** (today, 30 days, total), **backup/import** of settings and a full **options page**.

## Files
| File | Role |
|---|---|
| `chrome/rules/ads.json` | built-in basic rules (active immediately, also offline) |
| `chrome/rules/bundled.json`, `chrome/data/` | baked-in filter lists (made with `chrome/tools/build-bundle.js`) |
| `lists.js` | downloads lists and converts them into DNR and hiding rules |
| `background.js` | rules, pause, alarms, statistics, menu and shortcut |
| `content.js` | hides elements (built-in + lists + your own) |
| `main-popup.js`, `main-yt.js`, `youtube.js` | pop-up blocking and YouTube |
| `picker.js` | element picker |
| `i18n.js`, `i18n/*.js`, `_locales/` | translations |
| `popup.*`, `options.*` | user interface |

## Development
- `python3 chrome/tools/gen.py` regenerates `chrome/rules/ads.json`.
- `node chrome/tools/test.js` tests the filter parser.
- Limitation: Chrome allows at most 30,000 dynamic rules; 25,000 are used. Domain rules are grouped, so almost everything fits.

## Repository layout

| Folder | What it is |
|---|---|
| `chrome/` | The extension for Chrome, Edge and Brave (Manifest V3). Load this folder as an unpacked extension. |
| `firefox/` | The same extension for Firefox 140 or newer. Not yet tested in a real Firefox. Load it from `about:debugging` > This Firefox > Load Temporary Add-on > `firefox/manifest.json`. After installing, press the button on the options page to allow access to all sites. |
| `docs/` | The website (GitHub Pages) and the privacy policy. |
| `store/` | Chrome Web Store texts, screenshots and promo tiles. |
| `branding/` | Logo files. |
