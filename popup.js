const $ = (id) => document.getElementById(id);
const normalizeHost = (h) => String(h || "").toLowerCase().replace(/^www\./, "");
const nl = (n) => Number(n || 0).toLocaleString("nl-BE");
const isWhitelisted = (host, wl) => wl.some((h) => host === h || host.endsWith("." + h));

function renderListStatus(s, bundle) {
  const el = $("listStatus");
  if (!s && bundle && (bundle.rules || bundle.generic)) {
    el.textContent = `Ingebouwde lijsten: ${nl(bundle.rules)} netwerkregels, ${nl(bundle.generic + bundle.domains)} verbergregels`;
    return;
  }
  if (!s) { el.textContent = "Filterlijsten: nog niet gedownload (basisfilters actief)"; return; }
  if (!s.ok) { el.textContent = "Bijwerken mislukt: " + (s.error || "onbekende fout"); return; }
  const d = new Date(s.time).toLocaleString("nl-BE", { dateStyle: "short", timeStyle: "short" });
  let t = `${nl(s.rules)} netwerkregels, ${nl(s.generic + s.domains)} verbergregels · ${d}`;
  if (s.failed && s.failed.length) t += ` (mislukt: ${s.failed.join(", ")})`;
  el.textContent = t;
}

async function main() {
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
    const text = await chrome.action.getBadgeText({ tabId: tab.id });
    $("count").textContent = text || "0";
  } catch (e) {}

  const stats = d.stats || { total: 0, days: {} };
  $("total").textContent = nl(stats.total);
  $("today").textContent = nl((stats.days || {})[new Date().toISOString().slice(0, 10)]);

  renderListStatus(d.listStatus, d.bundleStatus);

  $("globalToggle").checked = active;
  $("globalStatus").textContent = paused
    ? "Gepauzeerd tot " + new Date(d.pausedUntil).toLocaleTimeString("nl-BE", { timeStyle: "short" })
    : enabled ? "Aan" : "Uit";
  $("pause").textContent = paused ? "Hervatten" : "Pauzeer 15 min";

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
    $("siteName").textContent = "Deze pagina";
    $("siteStatus").textContent = "Niet beschikbaar";
    $("siteToggle").disabled = true;
    $("pick").disabled = true;
  } else {
    $("siteName").textContent = host;
    const blocked = !isWhitelisted(host, whitelist);
    $("siteToggle").checked = blocked;
    $("siteStatus").textContent = blocked ? "Geblokkeerd" : "Gepauzeerd";
    $("siteToggle").disabled = !active;
    $("siteToggle").addEventListener("change", async (e) => {
      const blockHere = e.target.checked;
      await chrome.runtime.sendMessage({ type: "setSiteAllowed", host, allowed: !blockHere });
      $("siteStatus").textContent = blockHere ? "Geblokkeerd" : "Gepauzeerd";
      chrome.tabs.reload(tab.id);
    });
    $("pick").addEventListener("click", async () => {
      await chrome.runtime.sendMessage({ type: "startPicker", tabId: tab.id });
      window.close();
    });
  }

  $("update").addEventListener("click", async () => {
    const btn = $("update");
    btn.disabled = true;
    btn.textContent = "Bezig met downloaden… (even geduld)";
    const res = await chrome.runtime.sendMessage({ type: "updateLists" });
    btn.disabled = false;
    btn.textContent = "Filterlijsten nu bijwerken";
    renderListStatus(res && res.busy ? d.listStatus : res);
  });

  $("reload").addEventListener("click", () => { chrome.tabs.reload(tab.id); window.close(); });
  $("openOptions").addEventListener("click", (e) => { e.preventDefault(); chrome.runtime.openOptionsPage(); });
}

main();
