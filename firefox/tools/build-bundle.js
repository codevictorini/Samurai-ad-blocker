#!/usr/bin/env node
// Bakes the filter lists into the extension package, so the extension works fully on its own
// (no downloads while using it).
//
//   node tools/build-bundle.js                 downloads the default lists (needs internet, Node 18+)
//   node tools/build-bundle.js --dir lists/    reads all .txt files from a folder
//   node tools/build-bundle.js --out /path     writes to a different extension folder
//
// Writes: rules/bundled.json (static network rules), data/cosmetic.json, data/bundle-info.json
const fs = require("fs");
const path = require("path");
const L = require("../lists.js");

(async () => {
  const args = process.argv.slice(2);
  const arg = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
  const dir = arg("--dir");
  const out = arg("--out") || path.join(__dirname, "..");

  const texts = [];
  const used = [];
  const failed = [];
  if (dir) {
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".txt")).sort()) {
      texts.push(fs.readFileSync(path.join(dir, f), "utf8"));
      used.push(f);
    }
  } else {
    const wanted = L.FILTER_LISTS.filter((l) => l.def);
    const results = await Promise.all(wanted.map(async (l) => {
      try {
        const r = await fetch(l.url);
        if (!r.ok) throw new Error("HTTP " + r.status);
        return { name: l.name, text: await r.text() };
      } catch (e) {
        return { name: l.name, error: String(e.message || e) };
      }
    }));
    for (const r of results) {
      if (r.text) { texts.push(r.text); used.push(r.name); console.log("OK      ", r.name); }
      else { failed.push(r.name); console.log("FAILED ", r.name, "-", r.error); }
    }
  }
  if (!texts.length) { console.error("No list available."); process.exit(1); }

  const built = L.buildFromText(texts.join("\n"));
  fs.mkdirSync(path.join(out, "rules"), { recursive: true });
  fs.mkdirSync(path.join(out, "data"), { recursive: true });
  fs.writeFileSync(path.join(out, "rules", "bundled.json"), JSON.stringify(built.rules));
  fs.writeFileSync(path.join(out, "data", "cosmetic.json"),
    JSON.stringify({ generic: built.generic.join("\n"), buckets: built.buckets }));
  const info = {
    time: Date.now(), rules: built.rules.length, dropped: built.dropped,
    generic: built.genericCount, domains: built.domainCount, lists: used, failed
  };
  fs.writeFileSync(path.join(out, "data", "bundle-info.json"), JSON.stringify(info));
  console.log(`Done: ${info.rules} network rules, ${info.generic} generic and ${info.domains} per-domain hiding rules from ${used.length} list(s).`);
  if (info.dropped) console.log(`${info.dropped} rules did not fit within the Chrome limit.`);
})();
