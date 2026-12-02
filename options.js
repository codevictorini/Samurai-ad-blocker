const $ = (id) => document.getElementById(id);
const nl = (n) => Number(n || 0).toLocaleString("nl-BE");
const BOOLS = ["cosmetic", "popups", "youtube", "stripParams", "badge", "autoUpdate"];
let loadedSettings = null;

function el(tag, props, ...kids) {
  const e = document.createElement(tag);
  Object.assign(e, props || {});
  e.append(...kids);
  return e;
}

async function render() {
  const d = await chrome.storage.local.get(["settings", "whitelist", "userCos", "stats", "listStatus", "bundleStatus"]);
  const s = Object.assign({}, DEFAULT_SETTINGS, d.settings || {});
  s.lists = Object.assign({}, (d.settings && d.settings.lists) || {});
  loadedSettings = s;

  for (const k of BOOLS) $(k).checked = !!s[k];
  $("updateDays").value = String(s.updateDays);
  $("customUrls").value = (s.customUrls || []).join("\n");
  $("customFilters").value = s.customFilters || "";

  // Lijsten
  const box = $("lists");
  box.replaceChildren();
  for (const l of FILTER_LISTS) {
    const cb = el("input", { type: "checkbox", id: "list_" + l.id });
    cb.checked = l.id in s.lists ? !!s.lists[l.id] : l.def;
    box.append(el("label", { className: "opt" }, cb, el("span", {}, el("b", { textContent: l.name }))));
  }

  renderListStatus(d.listStatus);
  const b = d.bundleStatus;
  $("bundleStatus").textContent = b && (b.rules || b.generic)
    ? `In het pakket ingebouwd: ${nl(b.rules)} netwerkregels, ${nl(b.generic + b.domains)} verbergregels (${(b.lists || []).length} lijst(en)).`
    : "In het pakket zit alleen de kleine basisset. Maak de volledige set met: node tools/build-bundle.js";

  // Whitelist
  const wl = $("whitelist");
  wl.replaceChildren();
  const hosts = d.whitelist || [];
  if (!hosts.length) wl.append(el("div", { className: "empty", textContent: "Geen sites uitgezet." }));
  for (const h of hosts) {
    const b = el("button", { textContent: "Verwijderen" });
    b.onclick = async () => {
      await chrome.runtime.sendMessage({ type: "setSiteAllowed", host: h, allowed: false });
      render();
    };
    wl.append(el("div", { className: "item" }, el("code", { textContent: h }), b));
  }

  // Eigen verborgen elementen
  const uc = $("userCos");
  uc.replaceChildren();
  const cos = d.userCos || {};
  const hostKeys = Object.keys(cos);
  if (!hostKeys.length) {
    uc.append(el("div", { className: "empty", textContent: "Nog geen elementen verborgen. Gebruik 'Element blokkeren' in het popup of het rechtermuisknopmenu." }));
  }
  for (const h of hostKeys) {
    for (const sel of cos[h]) {
      const b = el("button", { textContent: "Verwijderen" });
      b.onclick = async () => {
        await chrome.runtime.sendMessage({ type: "removeUserSelector", host: h, selector: sel });
        render();
      };
      uc.append(el("div", { className: "item" }, el("span", {}, el("b", { textContent: h + " " }), el("code", { textContent: sel })), b));
    }
  }

  // Statistieken
  const st = d.stats || { total: 0, days: {} };
  const days = st.days || {};
  $("sToday").textContent = nl(days[new Date().toISOString().slice(0, 10)]);
  $("sMonth").textContent = nl(Object.values(days).reduce((a, b) => a + b, 0));
  $("sTotal").textContent = nl(st.total);
}

function renderListStatus(s) {
  const el2 = $("listStatus");
  if (!s) { el2.textContent = "Nog niet gedownload (de ingebouwde basisfilters zijn actief)."; return; }
  if (!s.ok) { el2.textContent = "Laatste poging mislukt: " + (s.error || "onbekende fout"); return; }
  const d = new Date(s.time).toLocaleString("nl-BE", { dateStyle: "short", timeStyle: "short" });
  let t = `Laatst bijgewerkt ${d}: ${nl(s.rules)} netwerkregels, ${nl(s.generic + s.domains)} verbergregels, ${s.lists} lijst(en)` +
    (s.ms ? `, ${(s.ms / 1000).toFixed(1)} s` : "") + ".";
  if (s.dropped) t += ` ${nl(s.dropped)} regels pasten niet binnen de Chrome-limiet.`;
  if (s.failed && s.failed.length) t += ` Mislukt: ${s.failed.join(", ")}.`;
  el2.textContent = t;
}

function collect() {
  const s = Object.assign({}, loadedSettings);
  for (const k of BOOLS) s[k] = $(k).checked;
  s.updateDays = Number($("updateDays").value) || 3;
  s.customUrls = $("customUrls").value.split("\n").map((x) => x.trim()).filter((x) => /^https:\/\/\S+$/.test(x));
  s.customFilters = $("customFilters").value;
  s.lists = {};
  for (const l of FILTER_LISTS) s.lists[l.id] = $("list_" + l.id).checked;
  return s;
}

async function save() {
  const next = collect();
  const prev = loadedSettings;
  const relist = JSON.stringify([next.lists, next.customUrls, next.customFilters]) !==
                 JSON.stringify([prev.lists, prev.customUrls, prev.customFilters]);
  await chrome.storage.local.set({ settings: next });
  await chrome.runtime.sendMessage({ type: "settingsChanged", relist });
  loadedSettings = next;
  const m = $("saved");
  m.textContent = relist ? "Opgeslagen ✔ – filterlijsten worden op de achtergrond bijgewerkt" : "Opgeslagen ✔";
  m.hidden = false;
  setTimeout(() => (m.hidden = true), 4000);
}

$("save").onclick = save;
$("updateNow").onclick = async () => {
  const b = $("updateNow");
  b.disabled = true; b.textContent = "Bezig…";
  await save();
  const res = await chrome.runtime.sendMessage({ type: "updateLists" });
  b.disabled = false; b.textContent = "Nu bijwerken";
  if (res && !res.busy) renderListStatus(res);
};
$("resetStats").onclick = async () => {
  await chrome.runtime.sendMessage({ type: "resetStats" });
  render();
};

$("export").onclick = async () => {
  const d = await chrome.storage.local.get(["settings", "whitelist", "userCos"]);
  const blob = new Blob([JSON.stringify({ app: "samurai-ad-blocker", version: 1, ...d }, null, 2)],
    { type: "application/json" });
  const a = el("a", { href: URL.createObjectURL(blob), download: "samurai-ad-blocker-instellingen.json" });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
$("importBtn").onclick = () => $("importFile").click();
$("importFile").onchange = async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  try {
    const j = JSON.parse(await f.text());
    if (j.app !== "samurai-ad-blocker") throw new Error("Geen geldig back-upbestand");
    const out = {};
    if (j.settings && typeof j.settings === "object") {
      const s = {};
      for (const k of BOOLS) if (typeof j.settings[k] === "boolean") s[k] = j.settings[k];
      if ([1, 2, 3, 7].includes(j.settings.updateDays)) s.updateDays = j.settings.updateDays;
      if (typeof j.settings.customFilters === "string") s.customFilters = j.settings.customFilters.slice(0, 500000);
      if (Array.isArray(j.settings.customUrls)) s.customUrls = j.settings.customUrls.filter((u) => /^https:\/\/\S+$/.test(u)).slice(0, 20);
      if (j.settings.lists && typeof j.settings.lists === "object") {
        s.lists = {};
        for (const l of FILTER_LISTS) if (typeof j.settings.lists[l.id] === "boolean") s.lists[l.id] = j.settings.lists[l.id];
      }
      out.settings = s;
    }
    if (Array.isArray(j.whitelist)) out.whitelist = j.whitelist.filter((h) => /^[a-z0-9][a-z0-9.\-]*$/.test(h)).slice(0, 2000);
    if (j.userCos && typeof j.userCos === "object") {
      out.userCos = {};
      for (const [h, arr] of Object.entries(j.userCos)) {
        if (/^[a-z0-9][a-z0-9.\-]*$/.test(h) && Array.isArray(arr)) {
          const ok = arr.filter((x) => typeof x === "string" && x.length <= 400 && !/[{}]/.test(x));
          if (ok.length) out.userCos[h] = ok;
        }
      }
    }
    await chrome.storage.local.set(out);
    await chrome.runtime.sendMessage({ type: "settingsChanged", relist: true });
    await render();
    const m = $("saved");
    m.textContent = "Geïmporteerd ✔";
    m.hidden = false;
    setTimeout(() => (m.hidden = true), 4000);
  } catch (err) {
    alert("Importeren mislukt: " + err.message);
  }
  e.target.value = "";
};

render();
