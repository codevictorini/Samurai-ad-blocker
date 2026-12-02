const $ = (id) => document.getElementById(id);
const normalizeHost = (h) => String(h || "").toLowerCase().replace(/^www\./, "");
const isWhitelisted = (host, wl) => wl.some((h) => host === h || host.endsWith("." + h));
let num = (n) => Number(n || 0).toLocaleString();

function errorText(e) {
  if (e === "no_lists") return t("errNoLists");
  return e || t("errUnknown");
}

function renderListStatus(s, bundle) {
  const el = $("listStatus");
  if (!s && bundle && (bundle.rules || bundle.generic)) {
    el.textContent = t("statusBundle", num(bundle.rules), num(bundle.generic + bundle.domains));
    return;
  }
  if (!s) { el.textContent = t("statusNone"); return; }
  if (!s.ok) { el.textContent = t("statusFailed", errorText(s.error)); return; }
  const d = new Date(s.time).toLocaleString(dateLocale(), { dateStyle: "short", timeStyle: "short" });
  let text = t("statusOk", num(s.rules), num(s.generic + s.domains), d);
  if (s.failed && s.failed.length) text += t("statusFailedLists", s.failed.join(", "));
  el.textContent = text;
}

async function main() {
  await initI18n();
  num = (n) => Number(n || 0).toLocaleString(dateLocale());
  applyI18n();

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const d = await chrome.storage.local.get(
    ["enabled", "pausedUntil", "whitelist", "listStatus", "stats", "bundleStatus"]);
  const enabled = d.enabled !== false;
  const whitelist = d.whitelist || [];
  const paused = (d.pausedUntil || 0) > Date.now();
  const active = enabled && !paused;

  let host = "";
  try {
    const url = new URL(tab.url);
    if (url.protocol === "http:" || url.protocol === "https:") host = normalizeHost(url.hostname);
  } catch (e) {}

  try {
    const r = await chrome.runtime.sendMessage({ type: "getCount", tabId: tab.id });
    $("count").textContent = num(r && r.count);
  } catch (e) {}

  const stats = d.stats || { total: 0, days: {} };
  $("total").textContent = num(stats.total);
  $("today").textContent = num((stats.days || {})[new Date().toISOString().slice(0, 10)]);

  renderListStatus(d.listStatus, d.bundleStatus);

  $("globalToggle").checked = active;
  $("globalStatus").textContent = paused
    ? t("popupPausedUntil", new Date(d.pausedUntil).toLocaleTimeString(dateLocale(), { timeStyle: "short" }))
    : enabled ? t("popupOn") : t("popupOff");
  $("pause").textContent = paused ? t("popupResume") : t("popupPause");

  $("globalToggle").addEventListener("change", async (e) => {
    await chrome.runtime.sendMessage({ type: "setEnabled", value: e.target.checked });
    chrome.tabs.reload(tab.id);
    window.close();
  });

  $("pause").addEventListener("click", async () => {
    await chrome.runtime.sendMessage(paused ? { type: "resume" } : { type: "pause", minutes: 15 });
    chrome.tabs.reload(tab.id);
    window.close();
  });

  if (!host) {
    $("siteName").textContent = t("popupThisPage");
    $("siteStatus").textContent = t("popupUnavailable");
    $("siteToggle").disabled = true;
    $("pick").disabled = true;
  } else {
    $("siteName").textContent = host;
    $("siteName").removeAttribute("data-i18n");
    const blocked = !isWhitelisted(host, whitelist);
    $("siteToggle").checked = blocked;
    $("siteStatus").textContent = blocked ? t("popupBlocking") : t("popupSitePaused");
    $("siteToggle").disabled = !active;
    $("siteToggle").addEventListener("change", async (e) => {
      const blockHere = e.target.checked;
      await chrome.runtime.sendMessage({ type: "setSiteAllowed", host, allowed: !blockHere });
      $("siteStatus").textContent = blockHere ? t("popupBlocking") : t("popupSitePaused");
      chrome.tabs.reload(tab.id);
    });
    $("pick").addEventListener("click", async () => {
      // Inject straight from the popup: the click is a user gesture, so this also works
      // where the background script alone would lack access (activeTab).
      try {
        if (!(await chrome.permissions.contains({ origins: ["<all_urls>"] })) && !(await chrome.permissions.request({ origins: ["<all_urls>"] }))) return;
        const strings = {
          hint: t("pickerHint"), block: t("pickerBlock"), parent: t("pickerParent"), cancel: t("pickerCancel"),
          info1: t("pickerInfo1", "{0}"), infoN: t("pickerInfoN", "{0}", "{1}")
        };
        await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: (s) => { window.__samuraiStrings = s; }, args: [strings] });
        await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["picker.js"] });
        window.close();
      } catch (e) {
        $("siteStatus").textContent = "Error: " + (e && e.message ? e.message : e);
      }
    });
  }

  $("update").addEventListener("click", async () => {
    const btn = $("update");
    btn.disabled = true;
    btn.textContent = t("popupUpdating");
    const res = await chrome.runtime.sendMessage({ type: "updateLists" });
    btn.disabled = false;
    btn.textContent = t("popupUpdate");
    renderListStatus(res && res.busy ? d.listStatus : res, d.bundleStatus);
  });

  $("reload").addEventListener("click", () => { chrome.tabs.reload(tab.id); window.close(); });
  $("openOptions").addEventListener("click", (e) => { e.preventDefault(); chrome.runtime.openOptionsPage(); });
}

main();

// Discord invite: put the invite link here once the server exists.
const DISCORD_URL = "https://discord.gg/FQEDvvkNzM";
document.getElementById("discordLink").addEventListener("click", (e) => {
  e.preventDefault();
  if (DISCORD_URL) chrome.tabs.create({ url: DISCORD_URL });
});
