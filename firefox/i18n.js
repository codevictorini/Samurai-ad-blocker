// i18n.js - tiny translation layer. English is the official language and the fallback.
// Add a language: create i18n/<code>.js (copy i18n/en.js), add its name to LANG_NAMES below,
// and add it to the script lists in popup.html, options.html and background.js.
var I18N = globalThis.I18N || (globalThis.I18N = {});
var LANG_NAMES = {
  en: "English",
  nl: "Nederlands",
  de: "Deutsch",
  fr: "Français",
  es: "Español",
  it: "Italiano",
  pt: "Português",
  tr: "Türkçe"
};
var DATE_LOCALES = { en: "en-GB", nl: "nl-BE", de: "de-DE", fr: "fr-FR", es: "es-ES", it: "it-IT", pt: "pt-BR", tr: "tr-TR" };
var I18N_LANG = "en";

function pickLang(setting) {
  if (setting && setting !== "auto" && I18N[setting]) return setting;
  let ui = "en";
  try { ui = chrome.i18n.getUILanguage(); } catch (e) { ui = (globalThis.navigator && navigator.language) || "en"; }
  const base = String(ui).toLowerCase().split("-")[0];
  return I18N[base] ? base : "en";
}

async function initI18n() {
  const { settings } = await chrome.storage.local.get("settings");
  I18N_LANG = pickLang(settings && settings.language);
  if (typeof document !== "undefined" && document.documentElement) document.documentElement.lang = I18N_LANG;
  return I18N_LANG;
}

function t(key, ...args) {
  const cur = I18N[I18N_LANG] && I18N[I18N_LANG][key];
  const s = cur !== undefined ? cur : (I18N.en && I18N.en[key] !== undefined ? I18N.en[key] : key);
  return s.replace(/\{(\d+)\}/g, (m, i) => (args[i] !== undefined ? args[i] : m));
}

function dateLocale() {
  return DATE_LOCALES[I18N_LANG] || I18N_LANG;
}

// Fills elements marked with data-i18n (text), data-i18n-html (trusted markup from our own catalogs),
// data-i18n-title and data-i18n-placeholder.
function applyI18n(root) {
  root = root || document;
  root.querySelectorAll("[data-i18n]").forEach((e) => { e.textContent = t(e.dataset.i18n); });
  root.querySelectorAll("[data-i18n-html]").forEach((e) => { e.innerHTML = t(e.dataset.i18nHtml); });
  root.querySelectorAll("[data-i18n-title]").forEach((e) => { e.title = t(e.dataset.i18nTitle); });
  root.querySelectorAll("[data-i18n-placeholder]").forEach((e) => { e.placeholder = t(e.dataset.i18nPlaceholder); });
}
