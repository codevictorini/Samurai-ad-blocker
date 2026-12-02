// Cosmetic filtering: hides ad elements (built-in + EasyList + your own selectors).
(async () => {
  const BUCKETS = 64;
  const bucketOf = (host) => {
    let h = 0;
    for (let i = 0; i < host.length; i++) h = (h * 31 + host.charCodeAt(i)) >>> 0;
    return h % BUCKETS;
  };

  const host = location.hostname.toLowerCase().replace(/^www\./, "");
  if (!host) return;
  const parts = host.split(".");
  const hosts = [];
  for (let i = 0; i <= parts.length - 2; i++) hosts.push(parts.slice(i).join("."));
  if (!hosts.length) hosts.push(host); // single-label hosts (localhost, intranet)
  const bucketKeys = [...new Set(hosts.map((h) => "cosD" + bucketOf(h)))];

  let data;
  try {
    data = await chrome.storage.local.get(
      ["enabled", "pausedUntil", "whitelist", "settings", "userCos", "cosG", ...bucketKeys]);
  } catch (e) {
    return;
  }
  if (data.enabled === false || (data.pausedUntil || 0) > Date.now()) return;
  const whitelist = data.whitelist || [];
  if (whitelist.some((h) => host === h || host.endsWith("." + h))) return;
  const settings = data.settings || {};

  const selectors = [];
  if (settings.cosmetic !== false) {
    selectors.push(
      "ins.adsbygoogle", ".adsbygoogle", "[data-ad-slot]", "[data-ad-client]",
      "[id^='google_ads_iframe']", "[id^='google_ads_']", "[id^='div-gpt-ad']", "[id^='gpt-ad']",
      "iframe[src*='doubleclick.net']", "iframe[src*='googlesyndication.com']",
      "iframe[src*='adservice.google']", "iframe[src*='amazon-adsystem.com']",
      "iframe[src*='adnxs.com']", "iframe[src*='criteo.']", "iframe[src*='taboola.com']",
      "iframe[src*='outbrain.com']", "iframe[src*='smartadserver.com']",
      "a[href*='doubleclick.net/']", "a[href*='googleadservices.com/']",
      "a[href*='adclick.g.doubleclick.net']",
      ".advertisement", ".advertentie", ".advert", ".ad-banner", ".banner-ad", ".ad-container",
      ".ad-slot", ".ad-wrapper", ".ads-container", ".adblock-ad", ".top-ad", ".sidebar-ad",
      ".sticky-ad", ".taboola", "[id^='taboola-']", ".trc_rbox_container", ".OUTBRAIN",
      ".ob-widget", ".mgid-widget", "[id^='mgid_']", ".revcontent",
      "#ad-banner", "#ad-container", "#adbox", "#advertisement", "#google_ads", "#sponsored-links"
    );
    if (data.cosG) for (const s of data.cosG.split("\n")) if (s) selectors.push(s);
    for (const h of hosts) {
      const blob = (data["cosD" + bucketOf(h)] || {})[h];
      if (blob) for (const s of blob.split("\n")) if (s) selectors.push(s);
    }
  }

  // Cookie banners (opt-in): well-known consent dialogs are hidden and page scrolling is restored.
  if (settings.cookies) {
    const consent = [
      "#onetrust-banner-sdk", "#onetrust-consent-sdk", "#CybotCookiebotDialog", "#CybotCookiebotDialogBodyUnderlay",
      "#didomi-host", "#didomi-popup", ".didomi-popup-backdrop", "#usercentrics-root", "#cmpbox", "#cmpwrapper",
      ".qc-cmp2-container", ".fc-consent-root", "#truste-consent-track", "#cookie-law-info-bar", "#cookie-notice",
      "#cookiebanner", "#cookie-banner", "#cookie-consent", "#cookieconsent", ".cc-window", ".cc-banner",
      ".cookie-banner", ".cookie-notice", ".cookie-consent", ".cookie-consent-banner", ".cookies-banner",
      ".cookie-popup", ".gdpr-banner", ".gdpr-consent", "#gdpr-cookie-notice", "#gdpr-banner", ".consent-banner",
      "#consent-banner", "#CookieConsent", "[id^='sp_message_container']", "#sp-cc", "#moove_gdpr_cookie_info_bar",
      ".osano-cm-window", ".osano-cm-dialog", "#iubenda-cs-banner", ".iubenda-cs-container", ".cmp-container"
    ];
    for (let i = 0; i < consent.length; i += 8) selectors.push(consent.slice(i, i + 8).join(","));
    const unlockScroll = () => {
      const found = consent.some((s) => { try { return document.querySelector(s); } catch (e) { return false; } });
      if (!found) return;
      for (const el of [document.documentElement, document.body]) {
        if (el && getComputedStyle(el).overflow === "hidden") el.style.setProperty("overflow", "auto", "important");
      }
    };
    setTimeout(unlockScroll, 800);
    setTimeout(unlockScroll, 2500);
  }


  // Everything goes into one stylesheet text: the browser skips invalid rules individually.
  // Groups of 8 selectors, so a single bad selector takes few others with it.
  const RULE = "{display:none!important;visibility:hidden!important}";
  let css = "";
  for (let i = 0; i < selectors.length; i += 8) css += selectors.slice(i, i + 8).join(",") + RULE + "\n";

  // Your own selectors made with the element picker: each as a separate rule
  const userCos = data.userCos || {};
  for (const h of hosts) {
    for (const s of userCos[h] || []) if (!/[{}]/.test(s)) css += s + RULE + "\n";
  }
  if (!css) return;

  const style = document.createElement("style");
  style.id = "samurai-adblock-style";
  style.textContent = css;
  (document.head || document.documentElement).appendChild(style);
})();
