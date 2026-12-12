'use strict';
/* =========================================================
 *  星娘防線 — i18n.js
 *  多國語言（機制跟 TowerAsteroid 一樣）：
 *  - 遊戲原本的文字（繁體中文）就是翻譯的鍵：L('第 {n} 波', { n }) 換成目前語言，{名稱} 是變數。
 *  - I18N.tr(已經組好的訊息)：game.js 等傳來的提示（例如「熔岩裂谷無法建造」）照字典裡有 {變數} 的鍵比對後翻譯，變數本身（塔名等）也會翻。
 *  - index.html 裡標 data-i18n 的元素換掉內容、data-i18n-title 換提示。
 *  - 塔、怪物、關卡的名稱與說明（data.js、girls3d.js）在開機時整批換成目前語言（I18N.translateData）。
 *  - 語言：記在瀏覽器裡的選擇（設定 → 語言）> 系統語言（navigator.languages 的第一位）> 英文。換語言會重新載入網頁。
 *  - 工程模式（開發者工具）維持繁體中文。
 *  字典在 js/i18n-dict.js（I18N_DICT：繁中原文 → [简体中文, English, 日本語]）
 * ========================================================= */
(function (root) {
  const LANGS = { 'zh-TW': '繁體中文', 'zh-CN': '简体中文', en: 'English', ja: '日本語' };
  const HTML_LANG = { 'zh-TW': 'zh-Hant', 'zh-CN': 'zh-Hans', en: 'en', ja: 'ja' };
  const SAVE = 'starmaiden.lang';
  const COLS = ['zh-CN', 'en', 'ja']; // 字典每個值依序是這三種語言
  const DICT = root.I18N_DICT || {};

  function pick(list) {
    const l = String((list && list[0]) || '').toLowerCase();
    if (l.startsWith('zh')) return /hans|cn|sg|my/.test(l) ? 'zh-CN' : 'zh-TW'; // 只寫 zh 的當繁體（遊戲原本的語言）
    if (l.startsWith('ja')) return 'ja';
    if (l.startsWith('en')) return 'en';
    return 'en';
  }
  const system = () => pick(typeof navigator !== 'undefined' ? (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language]) : []);
  function saved() {
    try { const v = localStorage.getItem(SAVE); return LANGS[v] ? v : null; } catch (e) { return null; } // 讀不到就照系統語言
  }
  let lang = saved() || system();

  const fill = (s, vars) => (vars ? s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m)) : s);
  function t(key, vars) {
    const row = lang === 'zh-TW' ? null : DICT[key];
    return fill(row ? row[COLS.indexOf(lang)] : key, vars);
  }

  // 已經組好的訊息：先找一模一樣的鍵，再比對有 {變數} 的鍵（變數的值是塔名等也一起翻）
  let patterns = null;
  const cache = new Map();
  function tr(text) {
    if (lang === 'zh-TW' || !text) return text;
    if (DICT[text]) return t(text);
    if (cache.has(text)) return cache.get(text);
    if (!patterns) {
      patterns = Object.keys(DICT).filter(k => /\{\w+\}/.test(k)).map(k => {
        const names = [];
        const src = k.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\\?\{(\w+)\\?\}/g, (m, n) => { names.push(n); return '(.+?)'; });
        return { key: k, names, re: new RegExp(`^${src}$`) };
      });
    }
    let out = text;
    for (const p of patterns) {
      const m = text.match(p.re);
      if (!m) continue;
      const vars = {};
      p.names.forEach((n, i) => { vars[n] = DICT[m[i + 1]] ? t(m[i + 1]) : m[i + 1]; });
      out = t(p.key, vars);
      break;
    }
    if (cache.size > 500) cache.clear();
    cache.set(text, out);
    return out;
  }

  // 換掉網頁上標記的文字
  function applyDom(doc) {
    doc.documentElement.lang = HTML_LANG[lang];
    doc.title = t(doc.title);
    for (const el of doc.querySelectorAll('[data-i18n]')) el.innerHTML = t(el.innerHTML.trim());
    for (const el of doc.querySelectorAll('[data-i18n-title]')) el.title = t(el.title);
  }
  /** 物件的某些欄位換成目前語言（字串或字串陣列）；資料在開機時整批翻一次 */
  function fields(obj, keys) {
    if (!obj || lang === 'zh-TW') return;
    for (const k of keys) {
      const v = obj[k];
      if (typeof v === 'string') obj[k] = t(v);
      else if (Array.isArray(v)) obj[k] = v.map(x => (typeof x === 'string' ? t(x) : x));
    }
  }
  /** 開機時把資料表（塔、怪物、關卡、難度、服裝、畫質…）的名稱與說明換成目前語言；main.js 在套用地圖風格之前呼叫一次。
   *  地圖風格的 name / desc 只在工程模式出現，維持繁體中文；地形名稱（熔岩裂谷等）留給 tr() 在顯示時翻 */
  function translateData() {
    if (lang === 'zh-TW') return;
    for (const d of Object.values(TOWERS)) fields(d, ['name', 'title', 'role', 'desc', 'looks']);
    for (const e of Object.values(ENEMIES)) fields(e, ['name', 'desc', 'bossLine']);
    for (const s of STAGES) fields(s, ['name', 'title', 'desc']);
    for (const list of Object.values(MAP_STYLES)) for (const s of list) fields(s, ['stageTitle', 'stageDesc']);
    for (const d of DIFFICULTIES.concat(DIFF_EXTREME)) fields(d, ['name', 'desc']);
    for (const m of TARGET_MODES) fields(m, ['name']);
    for (const q of QUALITY_LEVELS) fields(q, ['name']);
    fields(GIRL_COSTUME_NAMES, Object.keys(GIRL_COSTUME_NAMES));
    for (const set of Object.values(GIRL_COSTUMES)) for (const c of Object.values(set)) fields(c, ['look']);
  }
  // 換語言：記住選擇後重新載入網頁；'auto' = 不記，照系統語言
  function set(next) {
    if (next !== 'auto' && !LANGS[next]) return;
    if (next === (saved() || 'auto')) return;
    try { if (next === 'auto') localStorage.removeItem(SAVE); else localStorage.setItem(SAVE, next); } catch (e) { /* 存不了就只換這一次 */ }
    if (typeof location !== 'undefined') location.reload();
  }

  root.I18N = {
    t, tr, set, pick, fields, translateData, applyDom, DICT, LANGS, SAVE,
    get lang() { return lang; }, get auto() { return !saved(); }, get system() { return system(); },
    _setLang(l) { lang = l; cache.clear(); },
  };
  root.L = t;
  if (typeof document !== 'undefined') applyDom(document);
})(typeof window !== 'undefined' ? window : globalThis);
if (typeof module === 'object' && module.exports) module.exports = globalThis.I18N;
