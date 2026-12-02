// Cosmetisch filteren: verbergt advertentie-elementen (ingebouwd + EasyList + eigen selectors).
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
  if (!hosts.length) hosts.push(host); // hosts met één label (localhost, intranet)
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

  // Alles in één stylesheet-tekst: de browser slaat ongeldige regels individueel over.
  // Groepjes van 8 selectors, zodat één foutieve selector weinig meeneemt.
  const RULE = "{display:none!important;visibility:hidden!important}";
  let css = "";
  for (let i = 0; i < selectors.length; i += 8) css += selectors.slice(i, i + 8).join(",") + RULE + "\n";

  // Eigen, met de element-kiezer gemaakte selectors: elk als apart voorschrift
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
