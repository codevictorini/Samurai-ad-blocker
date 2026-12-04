# Changelog

All notable changes to Samurai Ad Blocker. Newest first. Versions follow the
`manifest.json` of the extension; the Chrome and Firefox builds share version numbers.

## Unreleased
### Added
- Chrome Web Store link (version 3.2.0 is live in the store) on the website and in the README.

## 3.5.2 - 2026-12-03
### Fixed
- Version 3.5.1 was published with an empty `manifest.json` and could not be loaded. Restored. Do not use 3.5.1.
### Changed
- The Discord button uses the Discord icon (Font Awesome Free, CC BY 4.0) instead of a generic chat bubble, in the popup and on the website.

## 3.5.1 - 2026-12-02
### Added
- "Creator" link to the creator's portfolio in the popup, on the options page, on the website menu and in the README.

## 3.5.0 - 2026-12-02
### Added
- Three new interface languages: Italiano, Português and Türkçe (now 8 in total).
- `CHANGELOG.md` and the first GitHub Release with ready-made zips for Chrome and Firefox.

## 3.4.0 - 2026-12-02
### Added
- Statistics chart on the options page: blocked requests per day for the last 30 days, plus an estimated time saved (a rough 50 ms per blocked request).
- Optional "Hide cookie banners" switch (off by default). It hides well-known consent dialogs, restores page scrolling and also turns on the Fanboy Annoyances list.
- Source-available license (`LICENSE`), branding notice and `NOTICE`. The code may be read, run, modified and contributed to; publishing it to any extension store or distributing built copies is not allowed. The name and logo are protected.
### Changed
- The project is described as "source-available" instead of "open source" everywhere.

## 3.3.1 - 2026-12-02
### Changed
- The settings icon in the popup is now a real gear.

## 3.3.0 - 2026-12-02
### Changed
- New popup layout with hairline rules, a large red counter and dotted leaders for the totals. Same colors as before.

## 3.2.7 - 2026-12-02
### Changed
- Toolbar badge is gold with dark text and shows compact counts such as `1.2k`, `15k` and `99k+`.

## 3.2.6 - 2026-12-02
### Added
- Discord button in the popup and the community invite on the website (with a live member count, cached for 6 hours) and in the README.

## 3.2.5 - 2026-12-02
### Changed
- The page opened after removal is shown in English.

## 3.2.4 - 2026-12-02
### Changed
- After uninstalling, users are sent to the feedback page on the portfolio website.

## 3.2.3 - 2026-12-02
### Added
- A goodbye page opens after the extension is removed (replaced by the portfolio feedback page in 3.2.4).

## 3.2.2 - 2026-12-02
### Added
- Gear icon and a Discord button in the popup header.

## 3.2.1 - 2026-12-02
### Fixed
- "Block element" now starts the picker straight from the popup click, which works where the background script alone lacked access. Empty selections are ignored. A visible error is shown if it fails.

## 3.2.0 - 2026-12-02
### Added
- The website opens once right after a fresh install.
- Links to the website, privacy policy and GitHub in the popup and on the options page.
- Firefox build (`firefox/`, Firefox 140 or newer, not yet tested in a real Firefox).
- Website (`docs/`), privacy policy, Chrome Web Store texts, screenshots and promo tiles (`store/`).
### Changed
- The repository is split into `chrome/` and `firefox/`; everything that is not part of the extension lives outside those folders.
- README rewritten.

## 3.1.1 - 2026-12-02
### Fixed
- Badge counter: the extension now counts blocked requests itself, resets the count on each navigation and can switch the badge off.
- A strip-parameters rule that was too large made rule setup stop halfway, which broke pause, allowed sites and pop-up blocking. Replaced by 23 small rules that cannot take the others down.

## 3.1.0 - 2026-12-02
### Added
- English is the official language. The interface is also available in Dutch, German, French and Spanish and can be changed under Options → Language. Automatic mode follows the browser.

## 3.0.0 - 2026-12-02
### Added
- Fully standalone operation: built-in basic rules, optional full lists baked in with `chrome/tools/build-bundle.js`, and an option to never contact list sites.
- Filter lists: EasyList, uBlock filters, EasyPrivacy, uBlock privacy, badware, EasyList Dutch/Belgian, Peter Lowe's list and optional Fanboy lists.
- Element picker, custom filters and list URLs, per-site allow list, 15 minute pause, `Alt+Shift+S` shortcut, statistics, and backup and import of settings.
- Pop-up blocker, YouTube ad removal and tracking parameter removal.
- A faster design: per-domain cosmetic rules and grouped network rules.
### Changed
- The options page and popup were rebuilt.

## 2.0.0 - 2026-12-02
### Added
- First working version as a Manifest V3 extension: network blocking with `declarativeNetRequest`, cosmetic hiding and a popup.
- The Samurai shield logo and the name "Samurai Ad Blocker".
