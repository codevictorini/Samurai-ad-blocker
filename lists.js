// lists.js - filterlijsten downloaden en omzetten naar declarativeNetRequest-regels
// + cosmetische (element-verberg) regels. Werkt in de service worker en in Node (tests).

const FILTER_LISTS = [
  { name: "EasyList", url: "https://easylist.to/easylist/easylist.txt" },
  { name: "EasyPrivacy", url: "https://easylist.to/easylist/easyprivacy.txt" },
  { name: "EasyList Nederland", url: "https://easylist-downloads.adblockplus.org/easylistdutch.txt" },
  { name: "Peter Lowe", url: "https://pgl.yoyo.org/adservers/serverlist.php?hostformat=adblockplus&showintro=0&mimetype=plaintext" },
  { name: "uBlock filters", url: "https://raw.githubusercontent.com/uBlockOrigin/uAssets/master/filters/filters.txt" }
];

const MAX_RULES = 25000;   // Chrome staat 30.000 dynamische regels toe
const FIRST_ID = 100;      // ids < 100 zijn gereserveerd (whitelist, pauze)
const BUCKETS = 64;        // cosmetische regels per domein verdeeld in emmers
const DOMAIN_GROUP = 300;  // domeinen per gegroepeerde regel

const ALL_TYPES = ["script", "image", "stylesheet", "font", "object", "xmlhttprequest",
  "sub_frame", "ping", "media", "websocket", "other"];
const TYPE_MAP = {
  script: "script", image: "image", stylesheet: "stylesheet", css: "stylesheet",
  font: "font", object: "object", xmlhttprequest: "xmlhttprequest", xhr: "xmlhttprequest",
  subdocument: "sub_frame", frame: "sub_frame", ping: "ping", media: "media",
  websocket: "websocket", other: "other"
};

function bucketOf(host) {
  let h = 0;
  for (let i = 0; i < host.length; i++) h = (h * 31 + host.charCodeAt(i)) >>> 0;
  return h % BUCKETS;
}

// ---------- Netwerkfilters (ABP-syntax) ----------
function parseNetworkFilter(raw) {
  let line = raw.trim();
  if (!line || line[0] === "!" || line[0] === "[") return null;
  if (/#[@?$%]?#/.test(line) || line.includes("$$")) return null; // cosmetisch / HTML-filters

  let allow = false;
  if (line.startsWith("@@")) { allow = true; line = line.slice(2); }

  let pattern = line, optStr = "";
  const di = line.lastIndexOf("$");
  if (di >= 0) {
    const cand = line.slice(di + 1);
    if (/^[\w\-,~=|.*:]+$/.test(cand)) { pattern = line.slice(0, di); optStr = cand; }
  }
  if (!pattern) return null;

  // Reguliere-expressiefilters slaan we over
  if (pattern.length > 2 && pattern[0] === "/" && pattern.endsWith("/") &&
      /[\\()[\]{}+?|]/.test(pattern.slice(1, -1))) return null;

  const pos = [], neg = [];
  let party = null, important = false, matchCase = false;
  let init = null, exInit = null;

  if (optStr) {
    for (let o of optStr.split(",")) {
      o = o.trim();
      if (!o) continue;
      let n = false;
      if (o[0] === "~") { n = true; o = o.slice(1); }
      const eq = o.indexOf("=");
      const k = (eq >= 0 ? o.slice(0, eq) : o).toLowerCase();
      const v = eq >= 0 ? o.slice(eq + 1) : "";
      if (TYPE_MAP[k]) { (n ? neg : pos).push(TYPE_MAP[k]); }
      else if (k === "third-party" || k === "3p") party = n ? "firstParty" : "thirdParty";
      else if (k === "first-party" || k === "1p") party = n ? "thirdParty" : "firstParty";
      else if (k === "match-case") matchCase = true;
      else if (k === "important") important = true;
      else if (k === "all") { /* geen beperking */ }
      else if (k === "domain") {
        for (let d of v.split("|")) {
          d = d.trim().toLowerCase();
          if (!d) continue;
          const dn = d[0] === "~";
          if (dn) d = d.slice(1);
          if (!/^[a-z0-9][a-z0-9.\-]*$/.test(d)) return null; // wildcard/unicode: overslaan
          if (dn) (exInit = exInit || []).push(d);
          else (init = init || []).push(d);
        }
      } else return null; // niet-ondersteunde optie (popup, csp, redirect, ...)
    }
  }

  let types = null;
  if (pos.length || neg.length) {
    types = pos.length ? pos.filter((t) => !neg.includes(t)) : ALL_TYPES.filter((t) => !neg.includes(t));
    if (!types.length) return null;
  }

  if (!/^[\x21-\x7e]+$/.test(pattern)) return null;

  let domainOnly = null;
  const dm = /^\|\|([a-z0-9][a-z0-9.\-]*\.[a-z][a-z0-9\-]*)\^?$/i.exec(pattern);
  if (dm) domainOnly = dm[1].toLowerCase();
  else {
    if (/^\|\|\*/.test(pattern)) return null;
    const core = pattern.replace(/^\|\|?/, "").replace(/\|$/, "");
    if (core.includes("|")) return null;
    if (core.replace(/[*^]/g, "").length < 4) return null;
  }

  return { allow, important, pattern, domainOnly, types, party, init, exInit, matchCase };
}

// ---------- Cosmetische filters ----------
const BAD_SEL = /:-abp-|:has-text|:xpath|:matches-|:contains\(|:-ext-|:upward|:remove\(|:style\(|:nth-ancestor|:watch-attr|:min-text|:others|\+js|[{}]/;

function parseCosmetic(raw, gen, dom) {
  const line = raw.trim();
  if (!line || line[0] === "!") return;
  const i = line.indexOf("##");
  if (i < 0) return;
  if (/#[@?$%]#/.test(line)) return;
  const sel = line.slice(i + 2).trim();
  if (!sel || sel.length > 400 || BAD_SEL.test(sel)) return;
  const doms = line.slice(0, i);
  if (!doms) { gen.add(sel); return; }
  const list = doms.split(",");
  for (const d of list) {
    if (!/^[a-z0-9][a-z0-9.\-]*$/i.test(d)) return; // ~negatie, wildcard, unicode -> hele regel overslaan
  }
  for (const d of list) {
    const h = d.toLowerCase();
    let s = dom.get(h);
    if (!s) { s = new Set(); dom.set(h, s); }
    s.add(sel);
  }
}

// ---------- Alles bouwen ----------
function buildFromText(text) {
  const groups = new Map();
  const singles = [];
  const seen = new Set();
  const gen = new Set();
  const dom = new Map();

  for (const raw of text.split(/\r?\n/)) {
    const spec = parseNetworkFilter(raw);
    if (spec) {
      if (spec.domainOnly) {
        const key = JSON.stringify([spec.allow, spec.important, spec.types, spec.party, spec.init, spec.exInit]);
        let g = groups.get(key);
        if (!g) { g = { spec, domains: new Set() }; groups.set(key, g); }
        g.domains.add(spec.domainOnly);
      } else {
        const key = JSON.stringify([spec.allow, spec.important, spec.pattern, spec.types, spec.party, spec.init, spec.exInit, spec.matchCase]);
        if (!seen.has(key)) { seen.add(key); singles.push(spec); }
      }
      continue;
    }
    if (raw.indexOf("##") >= 0) parseCosmetic(raw, gen, dom);
  }

  const rules = [];
  let id = FIRST_ID;
  const common = (s) => {
    const c = {};
    if (s.types) c.resourceTypes = s.types;
    if (s.party) c.domainType = s.party;
    if (s.init) c.initiatorDomains = s.init;
    if (s.exInit) c.excludedInitiatorDomains = s.exInit;
    return c;
  };
  const prio = (s) => (s.allow ? 2 : s.important ? 3 : 1);
  const act = (s) => ({ type: s.allow ? "allow" : "block" });

  for (const g of groups.values()) {
    const doms = [...g.domains];
    for (let i = 0; i < doms.length; i += DOMAIN_GROUP) {
      rules.push({
        id: id++, priority: prio(g.spec), action: act(g.spec),
        condition: Object.assign(common(g.spec), { requestDomains: doms.slice(i, i + DOMAIN_GROUP) })
      });
    }
  }
  for (const s of singles) {
    rules.push({
      id: id++, priority: prio(s), action: act(s),
      condition: Object.assign(common(s), { urlFilter: s.pattern, isUrlFilterCaseSensitive: !!s.matchCase })
    });
  }
  if (rules.length > MAX_RULES) rules.length = MAX_RULES;

  // Cosmetisch: generiek + per-domein emmers
  const buckets = {};
  let domCount = 0;
  for (const [h, set] of dom) {
    const b = bucketOf(h);
    (buckets[b] = buckets[b] || {})[h] = [...set].join("\n");
    domCount++;
  }
  return { rules, generic: [...gen], buckets, genericCount: gen.size, domainCount: domCount };
}

// ---------- Chrome-specifiek ----------
async function safeAddRules(rules) {
  let ok = 0;
  const dnr = chrome.declarativeNetRequest;
  async function tryAdd(chunk) {
    if (!chunk.length) return;
    try {
      await dnr.updateDynamicRules({ addRules: chunk });
      ok += chunk.length;
    } catch (e) {
      if (/exceed|limit/i.test(String(e && e.message))) return;
      if (chunk.length === 1) return; // ongeldige regel: overslaan
      const m = chunk.length >> 1;
      await tryAdd(chunk.slice(0, m));
      await tryAdd(chunk.slice(m));
    }
  }
  for (let i = 0; i < rules.length; i += 1500) await tryAdd(rules.slice(i, i + 1500));
  return ok;
}

let updating = false;
async function updateFilterLists() {
  if (updating) return { busy: true };
  updating = true;
  try {
    const texts = [];
    const failed = [];
    for (const l of FILTER_LISTS) {
      try {
        const r = await fetch(l.url, { cache: "no-store" });
        if (!r.ok) throw new Error("HTTP " + r.status);
        texts.push(await r.text());
      } catch (e) {
        failed.push(l.name);
      }
    }
    if (!texts.length) {
      const status = { ok: false, time: Date.now(), error: "Geen enkele lijst kon worden gedownload.", failed };
      await chrome.storage.local.set({ listStatus: status });
      return status;
    }

    const built = buildFromText(texts.join("\n"));
    const dnr = chrome.declarativeNetRequest;
    const existing = await dnr.getDynamicRules();
    const removeRuleIds = existing.filter((r) => r.id >= FIRST_ID).map((r) => r.id);
    if (removeRuleIds.length) await dnr.updateDynamicRules({ removeRuleIds });
    const added = await safeAddRules(built.rules);

    // Cosmetische opslag vernieuwen
    const oldKeys = [];
    for (let i = 0; i < BUCKETS; i++) oldKeys.push("cosD" + i);
    await chrome.storage.local.remove(oldKeys);
    const toStore = { cosG: built.generic.join("\n") };
    for (const b of Object.keys(built.buckets)) toStore["cosD" + b] = built.buckets[b];
    await chrome.storage.local.set(toStore);

    const status = {
      ok: true, time: Date.now(), rules: added,
      generic: built.genericCount, domains: built.domainCount,
      lists: texts.length, failed
    };
    await chrome.storage.local.set({ listStatus: status });
    return status;
  } catch (e) {
    const status = { ok: false, time: Date.now(), error: String(e && e.message || e) };
    try { await chrome.storage.local.set({ listStatus: status }); } catch (_) {}
    return status;
  } finally {
    updating = false;
  }
}

if (typeof module !== "undefined") {
  module.exports = { parseNetworkFilter, parseCosmetic, buildFromText, bucketOf, ALL_TYPES };
}
