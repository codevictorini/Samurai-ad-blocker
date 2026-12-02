// Schone Web Adblocker - service worker
importScripts("lists.js");

const RULESET_ID = "ads";
const WHITELIST_RULE_ID = 1;
const PAUSE_RULE_ID = 2;

function normalizeHost(host) {
  return String(host || "").toLowerCase().replace(/^www\./, "");
}

// Per-pagina scripts in de MAIN-wereld (popups blokkeren, YouTube-advertentiedata strippen).
async function syncMainScripts(enabled, whitelist) {
  const ids = ["main-popup", "main-yt"];
  try {
    const have = (await chrome.scripting.getRegisteredContentScripts()).map((s) => s.id);
    const stale = ids.filter((i) => have.includes(i));
    if (stale.length) await chrome.scripting.unregisterContentScripts({ ids: stale });
  } catch (e) {
    console.warn("unregister mislukt", e);
  }
  if (!enabled) return;
  const exclude = [];
  for (const h of whitelist) exclude.push(`*://*.${h}/*`);
  const base = { runAt: "document_start", world: "MAIN", persistAcrossSessions: true };
  const scripts = [
    Object.assign({ id: "main-popup", js: ["main-popup.js"], matches: ["http://*/*", "https://*/*"], allFrames: true }, base),
    Object.assign({ id: "main-yt", js: ["main-yt.js"], matches: ["*://www.youtube.com/*", "*://m.youtube.com/*"] }, base)
  ];
  if (exclude.length) scripts.forEach((s) => (s.excludeMatches = exclude));
  try {
    await chrome.scripting.registerContentScripts(scripts);
  } catch (e) {
    console.warn("registreren mislukt", e);
  }
}

// Whitelist (per site) en globale pauze als allowAllRequests-regels.
async function applyState(enabled, whitelist) {
  const addRules = [];
  if (whitelist.length) {
    addRules.push({
      id: WHITELIST_RULE_ID, priority: 1000,
      action: { type: "allowAllRequests" },
      condition: { requestDomains: whitelist, resourceTypes: ["main_frame", "sub_frame"] }
    });
  }
  if (!enabled) {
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
  await syncMainScripts(enabled, whitelist);
}

async function loadState() {
  const { enabled = true, whitelist = [] } = await chrome.storage.local.get(["enabled", "whitelist"]);
  return { enabled, whitelist };
}

async function init(reason) {
  try {
    await chrome.declarativeNetRequest.setExtensionActionOptions({ displayActionCountAsBadgeText: true });
    await chrome.action.setBadgeBackgroundColor({ color: "#d93025" });
  } catch (e) {
    console.warn("Badge-instellingen mislukt:", e);
  }
  const { enabled, whitelist } = await loadState();
  await applyState(enabled, whitelist);
  const alarm = await chrome.alarms.get("refresh-lists");
  if (!alarm) chrome.alarms.create("refresh-lists", { delayInMinutes: 5, periodInMinutes: 60 * 24 * 3 });
  if (reason === "install") updateFilterLists();
}

chrome.runtime.onInstalled.addListener((d) => init(d.reason));
chrome.runtime.onStartup.addListener(() => init("startup"));
chrome.alarms.onAlarm.addListener((a) => {
  if (a.name === "refresh-lists") updateFilterLists();
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  (async () => {
    if (msg.type === "setEnabled") {
      await chrome.storage.local.set({ enabled: !!msg.value });
      const { whitelist } = await loadState();
      await applyState(!!msg.value, whitelist);
      sendResponse({ ok: true });
    } else if (msg.type === "setSiteAllowed") {
      const host = normalizeHost(msg.host);
      const { enabled, whitelist } = await loadState();
      const set = new Set(whitelist);
      if (msg.allowed) set.add(host);
      else set.delete(host);
      const next = [...set];
      await chrome.storage.local.set({ whitelist: next });
      await applyState(enabled, next);
      sendResponse({ ok: true });
    } else if (msg.type === "updateLists") {
      sendResponse(await updateFilterLists());
    } else {
      sendResponse({ ok: false });
    }
  })().catch((e) => sendResponse({ ok: false, error: String(e) }));
  return true;
});
