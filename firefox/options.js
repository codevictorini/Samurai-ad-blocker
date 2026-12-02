const $ = (id) => document.getElementById(id);
const BOOLS = ["cosmetic", "cookies", "popups", "youtube", "stripParams", "badge", "autoUpdate"];
let loadedSettings = null;
let num = (n) => Number(n || 0).toLocaleString();

function el(tag, props, ...kids) {
  const e = document.createElement(tag);
  Object.assign(e, props || {});
  e.append(...kids);
  return e;
}

function errorText(e) {
  if (e === "no_lists") return t("errNoLists");
  return e || t("errUnknown");
}

function flash(text) {
  const m = $("saved");
  m.textContent = text;
  m.hidden = false;
  setTimeout(() => (m.hidden = true), 4000);
}

function fillLanguage(current) {
  const sel = $("language");
  sel.replaceChildren(el("option", { value: "auto", textContent: t("optLangAuto") }));
  for (const [code, name] of Object.entries(LANG_NAMES)) {
    sel.append(el("option", { value: code, textContent: name }));
  }
  sel.value = current || "auto";
}

function fillDays(current) {
  const sel = $("updateDays");
  sel.replaceChildren();
  for (const n of [1, 2, 3, 7]) {
    sel.append(el("option", { value: String(n), textContent: n === 1 ? t("optDay1") : t("optDays", n) }));
  }
  sel.value = String(current);
}

async function render() {
  const d = await chrome.storage.local.get(
    ["settings", "whitelist", "userCos", "stats", "listStatus", "bundleStatus"]);
  const s = Object.assign({}, DEFAULT_SETTINGS, d.settings || {});
  s.lists = Object.assign({}, (d.settings && d.settings.lists) || {});
  loadedSettings = s;

  fillLanguage(s.language);
  fillDays(s.updateDays);
  for (const k of BOOLS) $(k).checked = !!s[k];
  $("customUrls").value = (s.customUrls || []).join("\n");
  $("customFilters").value = s.customFilters || "";

  const box = $("lists");
  box.replaceChildren();
  for (const l of FILTER_LISTS) {
    const cb = el("input", { type: "checkbox", id: "list_" + l.id });
    cb.checked = l.id in s.lists ? !!s.lists[l.id] : l.def;
    box.append(el("label", { className: "opt" }, cb, el("span", {}, el("b", { textContent: t("list_" + l.id) }))));
  }

  renderListStatus(d.listStatus);
  const b = d.bundleStatus;
  $("bundleStatus").textContent = b && (b.rules || b.generic)
    ? t("bundleInfo", num(b.rules), num(b.generic + b.domains), (b.lists || []).length)
    : t("bundleNone");

  const wl = $("whitelist");
  wl.replaceChildren();
  const hosts = d.whitelist || [];
  if (!hosts.length) wl.append(el("div", { className: "empty", textContent: t("optNoWhitelist") }));
  for (const h of hosts) {
    const btn = el("button", { textContent: t("optRemove") });
    btn.onclick = async () => {
      await chrome.runtime.sendMessage({ type: "setSiteAllowed", host: h, allowed: false });
      render();
    };
    wl.append(el("div", { className: "item" }, el("code", { textContent: h }), btn));
  }

  const uc = $("userCos");
  uc.replaceChildren();
  const cos = d.userCos || {};
  const hostKeys = Object.keys(cos);
  if (!hostKeys.length) uc.append(el("div", { className: "empty", textContent: t("optNoUserCos") }));
  for (const h of hostKeys) {
    for (const sel of cos[h]) {
      const btn = el("button", { textContent: t("optRemove") });
      btn.onclick = async () => {
        await chrome.runtime.sendMessage({ type: "removeUserSelector", host: h, selector: sel });
        render();
      };
      uc.append(el("div", { className: "item" },
        el("span", {}, el("b", { textContent: h + " " }), el("code", { textContent: sel })), btn));
    }
  }

  const st = d.stats || { total: 0, days: {} };
  const days = st.days || {};
  $("sToday").textContent = num(days[new Date().toISOString().slice(0, 10)]);
  $("sMonth").textContent = num(Object.values(days).reduce((a, b2) => a + b2, 0));
  $("sTotal").textContent = num(st.total);
  drawChart(days);
  const secs = Math.round((st.total || 0) * 0.05);
  const human = secs >= 3600 ? Math.floor(secs / 3600) + " h " + Math.round((secs % 3600) / 60) + " min"
    : secs >= 60 ? Math.round(secs / 60) + " min" : secs + " s";
  $("sSaved").textContent = t("statSaved", human);
}

// Bar chart of the last 30 days: one bar per calendar day, today in gold.
function drawChart(days) {
  const NS = "http://www.w3.org/2000/svg";
  const box = $("chart");
  box.replaceChildren();
  const list = [];
  for (let i = 29; i >= 0; i--) {
    const dt = new Date(Date.now() - i * 86400000);
    const key = dt.toISOString().slice(0, 10);
    list.push({ n: days[key] || 0, label: dt.toLocaleDateString(dateLocale(), { day: "numeric", month: "short" }) });
  }
  const max = Math.max(...list.map((x) => x.n));
  if (!max) { box.append(el("p", { className: "muted", textContent: t("statChartNone") })); return; }
  const W = 600, H = 160, L = 40, B = 22, T = 8, bw = (W - L) / 30;
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 " + W + " " + H);
  svg.setAttribute("class", "chart-svg");
  const mk = (name, attrs, text) => {
    const n = document.createElementNS(NS, name);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (text != null) n.textContent = text;
    return n;
  };
  const top = Math.max(2, Math.ceil(max / 2) * 2);
  const y = (v) => T + (H - T - B) * (1 - v / top);
  for (const g of [0, 0.5, 1]) {
    svg.append(mk("line", { x1: L, x2: W, y1: y(top * g), y2: y(top * g), class: "grid" }));
    svg.append(mk("text", { x: L - 6, y: y(top * g) + 4, class: "axis", "text-anchor": "end" }, num(Math.round(top * g))));
  }
  list.forEach((x, i) => {
    const h = (H - T - B) * (x.n / top);
    const bar = mk("rect", { x: L + i * bw + 2, y: H - B - h, width: bw - 4, height: x.n ? Math.max(h, 1) : 0, class: i === 29 ? "bar today" : "bar" });
    bar.append(mk("title", {}, t("statBlockedOn", x.label, num(x.n))));
    svg.append(bar);
  });
  svg.append(mk("text", { x: L, y: H - 6, class: "axis" }, list[0].label));
  svg.append(mk("text", { x: W, y: H - 6, class: "axis", "text-anchor": "end" }, list[29].label));
  box.append(svg);
}


function renderListStatus(s) {
  const out = $("listStatus");
  if (!s) { out.textContent = t("lsNone"); return; }
  if (!s.ok) { out.textContent = t("lsFailed", errorText(s.error)); return; }
  const d = new Date(s.time).toLocaleString(dateLocale(), { dateStyle: "short", timeStyle: "short" });
  let text = t("lsOk", d, num(s.rules), num(s.generic + s.domains), s.lists);
  if (s.ms) text += t("lsMs", (s.ms / 1000).toFixed(1));
  if (s.dropped) text += t("lsDropped", num(s.dropped));
  if (s.failed && s.failed.length) text += t("lsFailedLists", s.failed.join(", "));
  out.textContent = text;
}

function collect() {
  const s = Object.assign({}, loadedSettings);
  for (const k of BOOLS) s[k] = $(k).checked;
  s.language = $("language").value;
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
  flash(relist ? t("optSavedRelist") : t("optSaved"));
}

// Changing the language applies immediately.
$("language").onchange = async () => {
  const d = await chrome.storage.local.get("settings");
  const s = Object.assign({}, d.settings || {}, { language: $("language").value });
  await chrome.storage.local.set({ settings: s });
  await chrome.runtime.sendMessage({ type: "settingsChanged", relist: false });
  await initI18n();
  num = (n) => Number(n || 0).toLocaleString(dateLocale());
  applyI18n();
  await render();
};

$("save").onclick = save;
$("updateNow").onclick = async () => {
  const b = $("updateNow");
  b.disabled = true; b.textContent = t("optWorking");
  await save();
  const res = await chrome.runtime.sendMessage({ type: "updateLists" });
  b.disabled = false; b.textContent = t("optUpdateNow");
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
  const a = el("a", { href: URL.createObjectURL(blob), download: "samurai-ad-blocker-settings.json" });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
$("importBtn").onclick = () => $("importFile").click();
$("importFile").onchange = async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  try {
    const j = JSON.parse(await f.text());
    if (j.app !== "samurai-ad-blocker") throw new Error(t("optImportInvalid"));
    const out = {};
    if (j.settings && typeof j.settings === "object") {
      const s = {};
      for (const k of BOOLS) if (typeof j.settings[k] === "boolean") s[k] = j.settings[k];
      if ([1, 2, 3, 7].includes(j.settings.updateDays)) s.updateDays = j.settings.updateDays;
      if (j.settings.language === "auto" || LANG_NAMES[j.settings.language]) s.language = j.settings.language;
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
    await initI18n();
    num = (n) => Number(n || 0).toLocaleString(dateLocale());
    applyI18n();
    await render();
    flash(t("optImported"));
  } catch (err) {
    alert(t("optImportFailed", err.message));
  }
  e.target.value = "";
};

(async () => {
  await initI18n();
  num = (n) => Number(n || 0).toLocaleString(dateLocale());
  applyI18n();
  await render();
})();


// Firefox: host access is not granted at install time, so offer a button until it is.
(async () => {
  const box = document.getElementById("hostAccess");
  const btn = document.getElementById("grantAccess");
  if (!box || !btn) return;
  const has = () => chrome.permissions.contains({ origins: ["<all_urls>"] });
  try { box.hidden = await has(); } catch (e) { return; }
  btn.addEventListener("click", async () => {
    try {
      const ok = await chrome.permissions.request({ origins: ["<all_urls>"] });
      box.hidden = ok;
      if (ok) chrome.runtime.sendMessage({ type: "settingsChanged" }).catch(() => {});
    } catch (e) {}
  });
})();
