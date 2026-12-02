const $ = (id) => document.getElementById(id);
const normalizeHost = (h) => String(h || "").toLowerCase().replace(/^www\./, "");

function isWhitelisted(host, whitelist) {
  return whitelist.some((h) => host === h || host.endsWith("." + h));
}

function renderListStatus(s) {
  const el = $("listStatus");
  if (!s) {
    el.textContent = "Filterlijsten: nog niet gedownload (basisfilters actief)";
    return;
  }
  if (!s.ok) {
    el.textContent = "Bijwerken mislukt: " + (s.error || "onbekende fout");
    return;
  }
  const d = new Date(s.time).toLocaleString("nl-BE", { dateStyle: "short", timeStyle: "short" });
  let t = `${s.rules.toLocaleString("nl-BE")} netwerkregels, ${(s.generic + s.domains).toLocaleString("nl-BE")} verbergregels · ${d}`;
  if (s.failed && s.failed.length) t += ` (mislukt: ${s.failed.join(", ")})`;
  el.textContent = t;
}

async function main() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const { enabled = true, whitelist = [], listStatus } = await chrome.storage.local.get([
    "enabled",
    "whitelist",
    "listStatus"
  ]);

  let host = "";
  try {
    const url = new URL(tab.url);
    if (url.protocol === "http:" || url.protocol === "https:") host = normalizeHost(url.hostname);
  } catch (e) {}

  try {
    const text = await chrome.action.getBadgeText({ tabId: tab.id });
    $("count").textContent = text || "0";
  } catch (e) {}

  renderListStatus(listStatus);

  $("globalToggle").checked = enabled;
  $("globalStatus").textContent = enabled ? "Aan" : "Uit";
  $("globalToggle").addEventListener("change", async (e) => {
    const value = e.target.checked;
    await chrome.runtime.sendMessage({ type: "setEnabled", value });
    $("globalStatus").textContent = value ? "Aan" : "Uit";
    $("siteToggle").disabled = !value || !host;
    chrome.tabs.reload(tab.id);
  });

  if (!host) {
    $("siteName").textContent = "Deze pagina";
    $("siteStatus").textContent = "Niet beschikbaar";
    $("siteToggle").disabled = true;
  } else {
    $("siteName").textContent = host;
    const blocked = !isWhitelisted(host, whitelist);
    $("siteToggle").checked = blocked;
    $("siteStatus").textContent = blocked ? "Geblokkeerd" : "Gepauzeerd";
    $("siteToggle").disabled = !enabled;
    $("siteToggle").addEventListener("change", async (e) => {
      const blockHere = e.target.checked;
      await chrome.runtime.sendMessage({ type: "setSiteAllowed", host, allowed: !blockHere });
      $("siteStatus").textContent = blockHere ? "Geblokkeerd" : "Gepauzeerd";
      chrome.tabs.reload(tab.id);
    });
  }

  $("update").addEventListener("click", async () => {
    const btn = $("update");
    btn.disabled = true;
    btn.textContent = "Bezig met downloaden… (even geduld)";
    const res = await chrome.runtime.sendMessage({ type: "updateLists" });
    btn.disabled = false;
    btn.textContent = "Filterlijsten nu bijwerken";
    renderListStatus(res && res.busy ? listStatus : res);
  });

  $("reload").addEventListener("click", () => {
    chrome.tabs.reload(tab.id);
    window.close();
  });
}

main();
