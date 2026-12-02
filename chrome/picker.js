// Element picker: click an element on the page to hide it from now on.
// UI strings are provided by the background script in window.__samuraiStrings.
(() => {
  if (window.__samuraiPicker) { window.__samuraiPicker.start(); return; }

  const S = window.__samuraiStrings || {
    hint: "Click the element you want to block (Esc = stop)", block: "Block", parent: "Parent",
    cancel: "Cancel", info1: "{0}  (1 element)", infoN: "{0}  ({1} elements)"
  };
  const UI = "__samurai_picker_ui";
  let target = null, locked = false, active = false;

  const hl = document.createElement("div");
  hl.style.cssText = "position:fixed;z-index:2147483646;pointer-events:none;border:2px solid #D7263D;" +
    "background:rgba(215,38,61,.18);display:none;box-sizing:border-box;";

  const bar = document.createElement("div");
  bar.id = UI;
  bar.style.cssText = "position:fixed;z-index:2147483647;left:50%;top:12px;transform:translateX(-50%);" +
    "background:#14110F;color:#F4EBDD;border:2px solid #C9A24B;border-radius:10px;padding:10px 14px;" +
    "font:13px/1.4 system-ui,sans-serif;max-width:90vw;display:flex;gap:8px;align-items:center;flex-wrap:wrap;";

  const msg = document.createElement("span");
  const mkBtn = (label, bg) => {
    const b = document.createElement("button");
    b.textContent = label;
    b.style.cssText = `background:${bg};color:#fff;border:0;border-radius:6px;padding:5px 10px;cursor:pointer;font:inherit;`;
    return b;
  };
  const bBlock = mkBtn(S.block, "#D7263D");
  const bParent = mkBtn(S.parent, "#5A4F42");
  const bCancel = mkBtn(S.cancel, "#3a3a3a");
  bar.append(msg, bBlock, bParent, bCancel);

  const simpleId = (id) => /^[A-Za-z][\w-]*$/.test(id) && !/\d{3,}/.test(id);
  const okClass = (c) => /^[A-Za-z_-][\w-]*$/.test(c) && !/\d{4,}/.test(c) && c.length < 40;
  const inUi = (e) => e.target && e.target.closest && e.target.closest("#" + UI);
  const unique = (s) => { try { return document.querySelectorAll(s).length === 1; } catch (e) { return false; } };

  function selectorFor(el) {
    const parts = [];
    let cur = el;
    while (cur && cur.nodeType === 1 && cur !== document.documentElement && parts.length < 6) {
      let part = cur.localName;
      if (cur.id && simpleId(cur.id)) {
        parts.unshift("#" + CSS.escape(cur.id));
        const s = parts.join(" > ");
        if (unique(s)) return s;
        break;
      }
      const cls = [...cur.classList].filter(okClass).slice(0, 2);
      if (cls.length) part += cls.map((c) => "." + CSS.escape(c)).join("");
      const sibs = cur.parentElement
        ? [...cur.parentElement.children].filter((s) => s.localName === cur.localName) : [];
      if (sibs.length > 1 && !cls.length) part += `:nth-of-type(${sibs.indexOf(cur) + 1})`;
      parts.unshift(part);
      const s = parts.join(" > ");
      if (unique(s)) return s;
      cur = cur.parentElement;
    }
    return parts.join(" > ");
  }

  function box(el) {
    if (!el) { hl.style.display = "none"; return; }
    const r = el.getBoundingClientRect();
    hl.style.display = "block";
    hl.style.left = r.left + "px"; hl.style.top = r.top + "px";
    hl.style.width = r.width + "px"; hl.style.height = r.height + "px";
  }

  function setButtons(visible) {
    bBlock.style.display = bParent.style.display = visible ? "" : "none";
  }

  function showInfo() {
    const sel = selectorFor(target);
    let n = 0;
    try { n = document.querySelectorAll(sel).length; } catch (e) {}
    msg.textContent = n === 1 ? S.info1.replace("{0}", sel) : S.infoN.replace("{0}", sel).replace("{1}", n);
    setButtons(true);
  }

  const onMove = (e) => {
    if (locked || inUi(e)) return;
    target = e.target;
    box(target);
  };
  const onClick = (e) => {
    if (inUi(e)) return;
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    target = target || e.target;
    locked = true;
    box(target);
    showInfo();
  };
  const onKey = (e) => { if (e.key === "Escape") stop(); };

  function stop() {
    active = false; locked = false; target = null;
    document.removeEventListener("mousemove", onMove, true);
    document.removeEventListener("click", onClick, true);
    document.removeEventListener("keydown", onKey, true);
    hl.remove(); bar.remove();
  }

  function start() {
    if (active) return;
    active = true; locked = false; target = null;
    msg.textContent = S.hint;
    setButtons(false);
    document.documentElement.append(hl, bar);
    document.addEventListener("mousemove", onMove, true);
    document.addEventListener("click", onClick, true);
    document.addEventListener("keydown", onKey, true);
  }

  bParent.onclick = () => {
    if (target && target.parentElement && target.parentElement !== document.documentElement) {
      target = target.parentElement;
      box(target);
      showInfo();
    }
  };
  bBlock.onclick = () => {
    if (!target || target === document.documentElement || target === document.body) return;
    const sel = selectorFor(target);
    if (!sel) return;
    chrome.runtime.sendMessage({ type: "addUserSelector", selector: sel });
    const st = document.createElement("style");
    st.textContent = sel + "{display:none!important}";
    document.documentElement.appendChild(st);
    stop();
  };
  bCancel.onclick = stop;

  window.__samuraiPicker = { start };
  start();
})();
