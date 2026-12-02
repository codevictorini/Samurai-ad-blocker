// Samurai Ad Blocker - background event page (Firefox). The helper scripts are loaded by manifest.json.

const WHITELIST_RULE_ID = 1;
const PAUSE_RULE_ID = 2;

const STRIP_BASE_ID = 10; // ids 10..99 are reserved for the tracking-parameter rules
const STRIP_PARAMS = [
  "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "utm_id",
  "fbclid", "gclid", "gclsrc", "dclid", "gbraid", "wbraid", "msclkid", "mc_eid", "mc_cid",
  "igshid", "yclid", "twclid", "ttclid", "_hsenc", "_hsmi", "mkt_tok", "vero_id"
];

const normalizeHost = (h) => String(h || "").toLowerCase().replace(/^www\./, "");
const safeSelector = (s) => typeof s === "string" && s.length > 0 && s.length <= 400 && !/[{}]/.test(s);

async function getState() {
  const d = await chrome.storage.local.get(["enabled", "pausedUntil", "whitelist"]);
  return {
    enabled: d.enabled !== false,
    pausedUntil: d.pausedUntil || 0,
    paused: (d.pausedUntil || 0) > Date.now(),
    whitelist: d.whitelist || []
  };
}

// Scripts that run inside the page itself (MAIN world).
async function syncMainScripts(active, whitelist, settings) {
  const ids = ["main-popup", "main-yt"];
  try {
    const have = (await chrome.scripting.getRegisteredContentScripts()).map((s) => s.id);
    const stale = ids.filter((i) => have.includes(i));
    if (stale.length) await chrome.scripting.unregisterContentScripts({ ids: stale });
  } catch (e) {
    console.warn("unregister failed", e);
  }
  if (!active) return;
  const exclude = whitelist.map((h) => `*://*.${h}/*`);
  const base = { runAt: "document_start", world: "MAIN", persistAcrossSessions: true };
  const scripts = [];
  if (settings.popups) {
    scripts.push(Object.assign(
      { id: "main-popup", js: ["main-popup.js"], matches: ["http://*/*", "https://*/*"], allFrames: true }, base));
  }
  if (settings.youtube) {
    scripts.push(Object.assign(
      { id: "main-yt", js: ["main-yt.js"], matches: ["*://www.youtube.com/*", "*://m.youtube.com/*"] }, base));
  }
  if (exclude.length) scripts.forEach((s) => (s.excludeMatches = exclude));
  if (!scripts.length) return;
  try {
    await chrome.scripting.registerContentScripts(scripts);
  } catch (e) {
    console.warn("register failed", e);
  }
}

async function applyAll() {
  await initI18n();
  refreshMenu();
  const settings = await getSettings();
  const st = await getState();
  const active = st.enabled && !st.paused;

  const addRules = [];
  if (st.whitelist.length) {
    addRules.push({
      id: WHITELIST_RULE_ID, priority: 1000,
      action: { type: "allowAllRequests" },
      condition: { requestDomains: st.whitelist, resourceTypes: ["main_frame", "sub_frame"] }
    });
  }
  if (!active) {
    addRules.push({
      id: PAUSE_RULE_ID, priority: 1001,
      action: { type: "allowAllRequests" },
      condition: { urlFilter: "|http", resourceTypes: ["main_frame", "sub_frame"] }
    });
  }
  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: [WHITELIST_RULE_ID, PAUSE_RULE_ID],
    addRules
  });

  // Tracking-parameter rules: one small rule per parameter (a single big regex exceeds Chrome's
  // 2KB regex limit). Failure here must never stop the rest of the setup.
  try {
    const stripIds = STRIP_PARAMS.map((_, i) => STRIP_BASE_ID + i);
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: stripIds,
      addRules: settings.stripParams
        ? STRIP_PARAMS.map((p, i) => ({
            id: STRIP_BASE_ID + i, priority: 1,
            action: { type: "redirect", redirect: { transform: { queryTransform: { removeParams: STRIP_PARAMS } } } },
            condition: { urlFilter: p + "=", isUrlFilterCaseSensitive: false, resourceTypes: ["main_frame"] }
          }))
        : []
    });
  } catch (e) {
    console.warn("Tracking-parameter rules failed:", e);
  }
  await syncMainScripts(active, st.whitelist, settings);

  try {
    // We draw the badge ourselves (see the counter above), so Chrome's automatic one stays off.
    await chrome.declarativeNetRequest.setExtensionActionOptions({ displayActionCountAsBadgeText: false });
    await chrome.action.setBadgeBackgroundColor({ color: "#C9A24B" });
    try { await chrome.action.setBadgeTextColor({ color: "#14110F" }); } catch (e) {}
    badgeOn = !!settings.badge;
    if (!badgeOn) {
      for (const tab of await chrome.tabs.query({})) chrome.action.setBadgeText({ tabId: tab.id, text: "" }).catch(() => {});
    }
    await chrome.action.setTitle({ title: active ? t("actionTitle") : t("actionTitlePaused") });
  } catch (e) {
    console.warn("Badge settings failed:", e);
  }

  // Alarms: list refresh and end of pause
  if (settings.autoUpdate) {
    const period = Math.max(1, Number(settings.updateDays) || 3) * 24 * 60;
    const alarm = await chrome.alarms.get("refresh-lists");
    if (!alarm || alarm.periodInMinutes !== period) {
      chrome.alarms.create("refresh-lists", { delayInMinutes: 5, periodInMinutes: period });
    }
  } else {
    chrome.alarms.clear("refresh-lists");
  }
  if (st.paused) chrome.alarms.create("unpause", { when: st.pausedUntil });
  else chrome.alarms.clear("unpause");
}

// ---------- Blocked-request counter (per tab) and statistics ----------
// Chrome's own DNR badge only exposes a placeholder string to extensions, so we count ourselves:
// a request blocked by declarativeNetRequest fails with net::ERR_BLOCKED_BY_CLIENT.
const tabCounts = new Map();      // tabId -> blocked requests on the current page
let countsLoaded = false;
let badgeOn = true;
let pendingStats = 0;
let flushTimer = 0;
let statsChain = Promise.resolve();

async function loadCounts() {
  if (countsLoaded) return;
  countsLoaded = true;
  try {
    const { tabCounts: saved } = await chrome.storage.session.get("tabCounts");
    for (const [k, v] of Object.entries(saved || {})) if (!tabCounts.has(+k)) tabCounts.set(+k, v);
  } catch (e) {}
}

function addStats(n) {
  statsChain = statsChain.then(async () => {
    const { stats } = await chrome.storage.local.get("stats");
    const s = stats || { total: 0, days: {} };
    const day = new Date().toISOString().slice(0, 10);
    s.total = (s.total || 0) + n;
    s.days = s.days || {};
    s.days[day] = (s.days[day] || 0) + n;
    const keys = Object.keys(s.days).sort();
    while (keys.length > 30) delete s.days[keys.shift()];
    await chrome.storage.local.set({ stats: s });
  }).catch(() => {});
  return statsChain;
}

function scheduleFlush() {
  if (flushTimer) return;
  flushTimer = setTimeout(() => {
    flushTimer = 0;
    const n = pendingStats;
    pendingStats = 0;
    if (n) addStats(n);
    chrome.storage.session.set({ tabCounts: Object.fromEntries(tabCounts) }).catch(() => {});
  }, 1500);
}

// Short label that fits the badge: 87, 999, 1.2k, 15k, 99k+
function badgeLabel(n) {
  if (n < 1000) return String(n);
  if (n < 10000) return (Math.floor(n / 100) / 10).toFixed(1).replace(".0", "") + "k";
  if (n < 100000) return Math.floor(n / 1000) + "k";
  return "99k+";
}

function showBadge(tabId) {
  if (!badgeOn) return;
  const n = tabCounts.get(tabId) || 0;
  chrome.action.setBadgeText({ tabId, text: n ? badgeLabel(n) : "" }).catch(() => {});
}

async function countBlocked(tabId) {
  await loadCounts();
  tabCounts.set(tabId, (tabCounts.get(tabId) || 0) + 1);
  pendingStats++;
  showBadge(tabId);
  scheduleFlush();
}

chrome.webRequest.onErrorOccurred.addListener(
  (d) => { if (d.tabId >= 0 && /ERR_BLOCKED_BY_CLIENT|NS_ERROR_ABORT|NS_ERROR_BLOCKED_BY/.test(d.error || "")) countBlocked(d.tabId); },
  { urls: ["<all_urls>"] }
);
chrome.webNavigation.onCommitted.addListener((d) => {
  if (d.frameId !== 0) return;
  tabCounts.set(d.tabId, 0);
  chrome.action.setBadgeText({ tabId: d.tabId, text: "" }).catch(() => {});
  scheduleFlush();
});
chrome.tabs.onRemoved.addListener((id) => { tabCounts.delete(id); scheduleFlush(); });

// ---------- Actions ----------
async function setSiteAllowed(host, allowed) {
  host = normalizeHost(host);
  if (!host) return;
  const st = await getState();
  const set = new Set(st.whitelist);
  if (allowed) set.add(host); else set.delete(host);
  await chrome.storage.local.set({ whitelist: [...set] });
  await applyAll();
}

async function startPicker(tabId) {
  await initI18n();
  // Translated strings for the picker, which runs inside the page (isolated world)
  const strings = {
    hint: t("pickerHint"), block: t("pickerBlock"), parent: t("pickerParent"), cancel: t("pickerCancel"),
    info1: t("pickerInfo1", "{0}"), infoN: t("pickerInfoN", "{0}", "{1}")
  };
  await chrome.scripting.executeScript({
    target: { tabId }, func: (s) => { window.__samuraiStrings = s; }, args: [strings]
  });
  await chrome.scripting.executeScript({ target: { tabId }, files: ["picker.js"] });
}

async function addUserSelector(host, selector) {
  host = normalizeHost(host);
  if (!host || !safeSelector(selector)) return;
  const { userCos } = await chrome.storage.local.get("userCos");
  const all = userCos || {};
  const list = new Set(all[host] || []);
  list.add(selector);
  all[host] = [...list];
  await chrome.storage.local.set({ userCos: all });
}

async function removeUserSelector(host, selector) {
  const { userCos } = await chrome.storage.local.get("userCos");
  const all = userCos || {};
  if (!all[host]) return;
  if (selector) all[host] = all[host].filter((s) => s !== selector);
  else all[host] = [];
  if (!all[host].length) delete all[host];
  await chrome.storage.local.set({ userCos: all });
}

// ---------- Events ----------
function refreshMenu() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: "pick", title: t("ctxPick"), contexts: ["all"] }, () => void chrome.runtime.lastError);
  });
}

async function init(reason) {
  await seedBundled();
  await applyAll();
  if (reason === "install" && (await getSettings()).autoUpdate) updateFilterLists();
}

// Built-in lists (shipped in the package, made with tools/build-bundle.js): no internet needed.
// The network rules are a static ruleset in the package; here we load the hiding rules.
async function seedBundled() {
  try {
    const { listStatus, bundleSeeded } = await chrome.storage.local.get(["listStatus", "bundleSeeded"]);
    const info = await (await fetch(chrome.runtime.getURL("data/bundle-info.json"))).json();
    if (!info || (!info.rules && !info.generic)) return;
    await chrome.storage.local.set({ bundleStatus: info });
    if (listStatus && listStatus.ok) return;      // downloaded (newer) lists take precedence
    if (bundleSeeded === info.time) return;       // already loaded
    const cos = await (await fetch(chrome.runtime.getURL("data/cosmetic.json"))).json();
    const oldKeys = [];
    for (let i = 0; i < BUCKETS; i++) oldKeys.push("cosD" + i);
    await chrome.storage.local.remove(oldKeys);
    const toStore = { cosG: cos.generic || "", bundleSeeded: info.time };
    for (const b of Object.keys(cos.buckets || {})) toStore["cosD" + b] = cos.buckets[b];
    await chrome.storage.local.set(toStore);
  } catch (e) {
    console.warn("Loading built-in lists failed:", e);
  }
}

// Where users land after removing the extension.
const UNINSTALL_URL = "https://codevictorini.github.io/portfolio/verwijderfeedback.html?extension=samurai&lang=en";
try { chrome.runtime.setUninstallURL(UNINSTALL_URL); } catch (e) {}

const WEBSITE = "https://codevictorini.github.io/Samurai-ad-blocker/";
chrome.runtime.onInstalled.addListener((d) => {
  init(d.reason);
  // Open the website once, right after a fresh install (not on updates or browser start).
  if (d.reason === "install") {
    chrome.tabs.create({ url: WEBSITE }).catch(() => {});
    // Firefox does not grant "all sites" access at install time: ask for it on the options page.
    chrome.permissions.contains({ origins: ["<all_urls>"] }).then((ok) => {
      if (!ok) chrome.runtime.openOptionsPage();
    }).catch(() => {});
  }
});
chrome.runtime.onStartup.addListener(() => init("startup"));

chrome.alarms.onAlarm.addListener(async (a) => {
  if (a.name === "refresh-lists") {
    if ((await getSettings()).autoUpdate) updateFilterLists();
  }
  else if (a.name === "unpause") {
    await chrome.storage.local.set({ pausedUntil: 0 });
    await applyAll();
  }
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === "pick" && tab && tab.id != null) startPicker(tab.id).catch(() => {});
});

chrome.commands.onCommand.addListener(async (cmd) => {
  if (cmd !== "toggle-site") return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.url) return;
  let host = "";
  try {
    const u = new URL(tab.url);
    if (u.protocol === "http:" || u.protocol === "https:") host = normalizeHost(u.hostname);
  } catch (e) {}
  if (!host) return;
  const st = await getState();
  const listed = st.whitelist.some((h) => host === h || host.endsWith("." + h));
  await setSiteAllowed(host, !listed);
  chrome.tabs.reload(tab.id);
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  (async () => {
    switch (msg.type) {
      case "setEnabled":
        await chrome.storage.local.set({ enabled: !!msg.value, pausedUntil: 0 });
        await applyAll();
        return { ok: true };
      case "setSiteAllowed":
        await setSiteAllowed(msg.host, !!msg.allowed);
        return { ok: true };
      case "pause": {
        const minutes = Math.min(1440, Math.max(1, Number(msg.minutes) || 15));
        await chrome.storage.local.set({ pausedUntil: Date.now() + minutes * 60000 });
        await applyAll();
        return { ok: true };
      }
      case "resume":
        await chrome.storage.local.set({ pausedUntil: 0 });
        await applyAll();
        return { ok: true };
      case "updateLists":
        return await updateFilterLists();
      case "settingsChanged":
        await applyAll();
        if (msg.relist) updateFilterLists();
        return { ok: true };
      case "startPicker":
        await startPicker(msg.tabId);
        return { ok: true };
      case "addUserSelector": {
        // The host comes from the tab itself, not from the message
        let host = "";
        try { host = new URL(sender.tab.url).hostname; } catch (e) {}
        await addUserSelector(host, msg.selector);
        return { ok: true };
      }
      case "removeUserSelector":
        await removeUserSelector(msg.host, msg.selector);
        return { ok: true };
      case "getCount":
        await loadCounts();
        return { ok: true, count: tabCounts.get(msg.tabId) || 0 };
      case "resetStats":
        await chrome.storage.local.set({ stats: { total: 0, days: {} } });
        return { ok: true };
      default:
        return { ok: false };
    }
  })().then(sendResponse).catch((e) => sendResponse({ ok: false, error: String(e) }));
  return true;
});
