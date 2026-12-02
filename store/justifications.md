# Chrome Web Store justifications (Samurai Ad Blocker v3.4.0)

## Single purpose
Samurai Ad Blocker blocks advertisements, pop-ups and trackers on web pages that the user visits.

## Permission justifications

**declarativeNetRequest**
Core function. Blocks ad and tracker network requests, strips tracking parameters from URLs, and applies per-site allow rules using static and dynamic rules. Rules are matched by the browser; the extension does not see page content.

**webRequest**
Used only to listen for requests the browser has already blocked (errors with net::ERR_BLOCKED_BY_CLIENT) so the toolbar badge can show how many requests were blocked on the current tab. It is not used to read, modify or block requests, and no request data is stored or sent anywhere.

**scripting**
Registers and runs two small scripts in pages: one that blocks pop-ups opened without a user click, and one that removes ad data from YouTube's player response. It is also used to start the element picker when the user asks for it.

**storage**
Saves the user's settings, allowed sites, hidden elements, downloaded filter lists and blocked-request statistics in local extension storage.

**unlimitedStorage**
Filter lists such as EasyList are large once processed into rules and cosmetic selectors. This permission lets the extension keep them locally without hitting the default storage quota.

**activeTab**
Lets the extension act on the tab the user is currently viewing when they open the popup, use the element picker, or allow/pause the current site.

**webNavigation**
Detects when a page starts loading so the per-tab blocked counter can be reset, and so the correct site is known for site-specific settings.

**alarms**
Schedules automatic filter list updates (default every 3 days) and ends the 15-minute pause after it expires. Service workers cannot use timers reliably, so alarms are required.

**contextMenus**
Adds right-click entries for hiding an element and for allowing or blocking the current site.

**Host permissions (<all_urls>)**
Ads and trackers can load on any website, so blocking and cosmetic hiding must work on every site the user visits. The extension does not know in advance which sites contain ads. Host access is used only to hide ad elements and run the pop-up and YouTube scripts. Page content is never read for any other purpose, stored, or transmitted.

## Remote code
No. The extension does not load or run remotely hosted code. It downloads filter lists as plain text (data) from easylist.to, easylist-downloads.adblockplus.org, raw.githubusercontent.com and pgl.yoyo.org, and converts them into blocking rules and CSS selectors locally. All JavaScript is included in the package.

## Data usage disclosures
- Personally identifiable information: No
- Health information: No
- Financial and payment information: No
- Authentication information: No
- Personal communications: No
- Location: No
- Web history: No (the extension does not collect or store the sites you visit)
- User activity: No
- Website content: No

Certifications to tick:
- I do not sell or transfer user data to third parties, outside of the approved use cases.
- I do not use or transfer user data for purposes unrelated to the item's single purpose.
- I do not use or transfer user data to determine creditworthiness or for lending purposes.

## Privacy policy URL
https://codevictorini.github.io/Samurai-ad-blocker/privacy.html
(requires GitHub Pages: Settings → Pages → branch main, folder /docs)

## Short description (max 132 characters)
Free, source-available ad blocker. Blocks ads, pop-ups, YouTube ads and trackers. No accounts, no tracking, works on its own.

## Detailed description
Samurai Ad Blocker removes ads, pop-ups and trackers in Chrome, Edge and Brave.

- Network blocking with about 25,000 rules, using Chrome's built-in declarativeNetRequest
- Filter lists: EasyList, uBlock filters, EasyPrivacy, badware and more, updated automatically
- Cosmetic hiding of empty ad boxes
- YouTube ad skipping
- Pop-up blocker
- Removes tracking parameters from links
- Element picker to hide anything on a page
- Allow a site, pause for 15 minutes, or toggle with Alt+Shift+S
- Your own filters and list URLs, export and import of settings
- Languages: English, Nederlands, Deutsch, Français, Español, Italiano, Português, Türkçe

Private by design: no account, no analytics, no data collection. Settings and statistics stay in your browser. Open source: https://github.com/codevictorini/Samurai-ad-blocker

Limits: no blocker catches everything, and some sites detect blockers. Use the allow button or the element picker when needed.
