// Cosmetisch filteren: verbergt advertentie-elementen met ingebouwde + gedownloade (EasyList) selectors.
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
  const bucketKeys = [...new Set(hosts.map((h) => "cosD" + bucketOf(h)))];

  let data;
  try {
    data = await chrome.storage.local.get(["enabled", "whitelist", "cosG", ...bucketKeys]);
  } catch (e) {
    return;
  }
  if (data.enabled === false) return;
  const whitelist = data.whitelist || [];
  if (whitelist.some((h) => host === h || host.endsWith("." + h))) return;

  const builtin = [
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
  ];

  const selectors = builtin.slice();
  if (data.cosG) for (const s of data.cosG.split("\n")) if (s) selectors.push(s);
  for (const h of hosts) {
    const blob = (data["cosD" + bucketOf(h)] || {})[h];
    if (blob) for (const s of blob.split("\n")) if (s) selectors.push(s);
  }

  const style = document.createElement("style");
  style.id = "schone-web-adblock-style";
  (document.head || document.documentElement).appendChild(style);
  const sheet = style.sheet;
  if (!sheet) return;

  const RULE = "{display:none!important;visibility:hidden!important}";
  const insert = (sel) => {
    try { sheet.insertRule(sel + RULE, sheet.cssRules.length); return true; }
    catch (e) { return false; }
  };

  // In groepjes invoegen; één ongeldige selector mag de rest niet breken.
  const CHUNK = 40;
  for (let i = 0; i < selectors.length; i += CHUNK) {
    const chunk = selectors.slice(i, i + CHUNK);
    if (!insert(chunk.join(","))) chunk.forEach(insert);
  }
})();
