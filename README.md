<p align="center"><img src="branding/logo.svg" width="150" alt="Samurai Ad Blocker logo"></p>

<h1 align="center">Samurai Ad Blocker</h1>

<p align="center">
A free, source-available ad blocker for Chrome, Edge, Brave and Firefox.<br>
No account, no tracking, no other extension needed.
</p>

<p align="center">
<a href="https://codevictorini.github.io/Samurai-ad-blocker/">Website</a> ·
<a href="https://chromewebstore.google.com/detail/dafdmaejjdlepjfkfdlpjfafjihhmaid">Chrome Web Store</a> ·
<a href="#install">Install</a> ·
<a href="#features">Features</a> ·
<a href="https://codevictorini.github.io/Samurai-ad-blocker/privacy.html">Privacy policy</a> ·
<a href="https://discord.gg/FQEDvvkNzM">Discord</a> ·
<a href="https://codevictorini.github.io/portfolio/index.html">Creator</a> ·
<a href="https://github.com/codevictorini/Samurai-ad-blocker/issues">Report a problem</a>
</p>

<p align="center"><img src="store/screenshots/1-popup-on-page.png" width="760" alt="The Samurai Ad Blocker popup on a news page with the ads removed"></p>

## What it does

Samurai Ad Blocker removes ads, pop-ups and trackers while you browse. Network requests are blocked by the browser itself (Chrome's `declarativeNetRequest`), so pages do not get slower and the extension never reads what you type or the content of the sites you visit.

## Install

### Chrome, Edge and Brave

The easiest way: [**Add it from the Chrome Web Store**](https://chromewebstore.google.com/detail/dafdmaejjdlepjfkfdlpjfafjihhmaid). The store version can be a little behind the newest release here. To install the newest version by hand:

1. [Download the repository](https://github.com/codevictorini/Samurai-ad-blocker/archive/refs/heads/main.zip) and unpack it, or run `git clone https://github.com/codevictorini/Samurai-ad-blocker.git`.
2. Open `chrome://extensions` (or `edge://extensions`, `brave://extensions`) and turn on **Developer mode**.
3. Click **Load unpacked** and choose the **`chrome/`** folder.
4. Pin the shield to your toolbar.

Keep the folder in place afterwards, because the browser loads the extension from it. To update, pull the new version and press the reload icon on the extensions page.

### Firefox (140 or newer)

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on** and choose `firefox/manifest.json`.
3. On the options page that opens, press **Allow access to all sites**. Firefox does not grant this automatically.

Temporary add-ons disappear when Firefox closes. The Firefox build has not been tested as much as the Chrome one.

## Features

| | |
|---|---|
| **Network blocking** | About 25,000 rules from EasyList, uBlock filters, EasyPrivacy, uBlock privacy and badware lists, EasyList Dutch/Belgian and Peter Lowe's list. Optional: Fanboy Annoyances and Social. |
| **Element hiding** | Removes the empty boxes ads leave behind. Selectors are looked up per domain, so a page only loads the ones it needs. |
| **YouTube** | Removes ad data from the player response and skips the ads that remain. |
| **Pop-up blocker** | Stops windows that open without a click from you. |
| **Tracking parameters** | Strips `utm_*`, `fbclid`, `gclid` and similar from links. |
| **Element picker** | Click anything on a page to hide it from now on. Reachable from the popup and the right-click menu. |
| **Your own rules** | Add custom filters in Adblock Plus syntax or extra list URLs. |
| **Control** | Allow a site, pause for 15 minutes, or toggle the current site with `Alt+Shift+S`. |
| **Statistics and backup** | Blocked counts per tab, per day and in total. Export and import all settings. |
| **Languages** | English (default), Nederlands, Deutsch, Français, Español, Italiano, Português, Türkçe. |

<p align="center">
<img src="store/screenshots/2-options-general.png" width="49%" alt="Options page">
<img src="store/screenshots/3-options-filter-lists.png" width="49%" alt="Filter lists">
</p>

## Privacy

There is no server of ours and nothing is collected. Settings and statistics stay in your browser. The only network requests the extension makes are the downloads of the filter lists you enabled, and you can switch that off. Read the [privacy policy](docs/privacy.html) and the permission list on the [website](https://codevictorini.github.io/Samurai-ad-blocker/#privacy).

### Fully standalone

The extension loads no remote code and does not depend on other extensions.

- `chrome/rules/ads.json` is always included, so a basic set works immediately and offline.
- Run `node chrome/tools/build-bundle.js` (internet and Node 18+ needed) once to bake the full lists into the extension. It then needs no downloads at all.
- Turn off **Download filter lists automatically** in the options and it makes no connections of its own.

## Honest limits

- Chrome limits an extension to 30,000 dynamic rules. About 25,000 are used, with domain rules grouped to fit.
- Some sites detect blockers. Use the allow button for those.
- YouTube changes often, so ad skipping may need an update now and then.
- No blocker catches everything. Use the element picker for what slips through.
- Spotify and other apps outside the browser cannot be reached by a browser extension.

## Repository layout

| Folder | Contents |
|---|---|
| `chrome/` | The extension for Chrome, Edge and Brave (Manifest V3). |
| `firefox/` | The same extension adapted for Firefox. |
| `docs/` | The website and privacy policy (GitHub Pages: branch `main`, folder `/docs`). |
| `store/` | Chrome Web Store texts, screenshots and promo tiles. |
| `branding/` | Logo files. |

### Inside the extension folder

| File | Role |
|---|---|
| `manifest.json` | Permissions, scripts and rule resources |
| `background.js` | Rules, pause, alarms, statistics, menu, shortcut, badge counter |
| `lists.js` | Downloads lists and converts them into blocking and hiding rules |
| `content.js` | Hides elements (built-in, lists and your own) |
| `main-popup.js`, `main-yt.js`, `youtube.js` | Pop-up blocking and YouTube |
| `picker.js` | Element picker |
| `popup.*`, `options.*` | User interface |
| `i18n.js`, `i18n/*.js`, `_locales/` | Translations |
| `rules/ads.json` | Built-in basic rules |
| `rules/bundled.json`, `data/` | Baked-in filter lists, made by `tools/build-bundle.js` |
| `tools/` | Rule generator, bundle builder and parser tests |

## Development

```bash
node chrome/tools/test.js          # filter parser tests
python3 chrome/tools/gen.py        # regenerate chrome/rules/ads.json
node chrome/tools/build-bundle.js  # bake the full filter lists in (needs internet)
```

### Adding a language

1. Copy `chrome/i18n/en.js` to `chrome/i18n/<code>.js` and translate the values.
2. Add the code to `LANG_NAMES` in `chrome/i18n.js`.
3. Add `chrome/_locales/<code>/messages.json` (name and description for the browser UI).
4. Load the new script in `popup.html`, `options.html` and `background.js`.
5. Repeat for `firefox/`.

## Contributing

Bug reports and ideas are welcome on the [issues page](https://github.com/codevictorini/Samurai-ad-blocker/issues). For a site that looks broken, include the address and what you expected to see.

## License

Samurai Ad Blocker is **source-available**, not open source. You may read, run and modify the code for yourself and contribute changes through issues and pull requests. You may **not** publish it, or a modified version, to the Chrome Web Store, Firefox Add-ons, Edge Add-ons or any other store, and you may not distribute built copies. The name and the logo are protected and cannot be reused. Read the full [LICENSE](LICENSE) and the [branding notice](branding/README.md).
