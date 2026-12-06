'use strict';
/* =========================================================
 *  星娘防線 — three/quality.js
 *  自動畫質調整：依實際幀率升降畫質，保持流暢。
 *  原則：降低畫質 ＝ 簡化網格（細分數、細節零件）、關閉陰影 / 描邊 / 泛光、
 *        減少粒子與裝飾；渲染解析度維持原生（不會讓畫面變模糊）。
 * ========================================================= */

const QUALITY_LEVELS = [
  { name: '極低', detail: 0.3, shadows: false, shadowSoft: false, outlines: false, bloom: false, particles: 0.35, decor: 0.2, aniso: 4, maxDpr: 2 },
  { name: '低', detail: 0.45, shadows: false, shadowSoft: false, outlines: true, bloom: false, particles: 0.55, decor: 0.45, aniso: 4, maxDpr: 2 },
  { name: '中', detail: 0.62, shadows: false, shadowSoft: false, outlines: true, bloom: false, particles: 0.75, decor: 0.7, aniso: 8, maxDpr: 2 },
  { name: '高', detail: 0.82, shadows: true, shadowSoft: false, outlines: true, bloom: false, particles: 1, decor: 1, aniso: 8, maxDpr: 2 },
  { name: '極高', detail: 1.0, shadows: true, shadowSoft: true, outlines: true, bloom: true, particles: 1.25, decor: 1.2, aniso: 16, maxDpr: 2 },
];

const Quality = {
  level: 3,
  auto: true,
  fps: 60,
  frameMs: 16.7,
  listeners: [],
  log: [],
  _win: [], _acc: 0, _low: 0, _high: 0, _cool: 2.5, _busy: 0, _fail: {},
  on(fn) { this.listeners.push(fn); },
  apply(level, reason) {
    level = clamp(level | 0, 0, QUALITY_LEVELS.length - 1);
    const L = QUALITY_LEVELS[level];
    const changed = level !== this.level || GQ.epoch === 0;
    this.level = level;
    GQ.level = level; GQ.detail = L.detail; GQ.shadows = L.shadows; GQ.shadowSoft = L.shadowSoft; GQ.outlines = L.outlines;
    GQ.bloom = L.bloom; GQ.particles = L.particles; GQ.decor = L.decor; GQ.aniso = L.aniso; GQ.maxDpr = L.maxDpr;
    if (changed) {
      GQ.epoch++;
      this._cool = 3; this._low = 0; this._high = 0; this._win.length = 0;
      this.log.push({ t: performance.now(), level, reason: reason || '' });
      if (this.log.length > 30) this.log.shift();
      for (const fn of this.listeners) fn(level, reason);
    }
  },
  setAuto(on) { this.auto = !!on; this._cool = 2; },
  /** 只在關卡的建造階段（波次之間）升級：升級要重建模型、重編著色器會卡一下，不要發生在戰鬥中；
   *  主選單、選關畫面很輕，在那裡升級，一進關卡又跟不上要降回來，白白多卡兩次 */
  canRaise() { return typeof App === 'undefined' || (App.screen === 'game' && !!App.game && App.game.state === 'build'); },
  /** 每幀呼叫（真實經過時間，秒） */
  tick(dt) {
    if (!(dt > 0) || dt > 0.25) return; // 分頁切換、卡頓時略過
    this._win.push(dt);
    if (this._win.length > 120) this._win.shift();
    this._acc += dt;
    if (this._cool > 0) this._cool -= dt;
    // 背景還在建模型、編譯著色器、畫頭像（閒置工作佇列有東西）或合成音樂：這段時間的卡頓不是顯卡太慢 → 暫停判斷，做完再等 2 秒。
    // 否則開局的卡頓會被當成「顯卡跟不上」連降好幾級，而降級又要重建模型、重編著色器，越降越卡
    if ((typeof _idleQ !== 'undefined' && _idleQ.length) || (typeof SND !== 'undefined' && SND.rendering)) this._busy = 2;
    else if (this._busy > 0) this._busy -= dt;
    if (this._acc < 1) return;
    this._acc = 0;
    const arr = this._win.slice().sort((a, b) => a - b);
    const avg = arr.reduce((a, b) => a + b, 0) / arr.length;
    const med = arr[arr.length >> 1] || avg, p75 = arr[Math.floor(arr.length * 0.75)] || avg, p90 = arr[Math.floor(arr.length * 0.9)] || avg;
    this.fps = 1 / avg; // 顯示用：平均
    this.frameMs = avg * 1000;
    if (!this.auto || this._cool > 0 || arr.length < 30) return;
    if (this._busy > 0) { this._low = 0; return; }
    // 判斷用中位數與 75 百分位：偶發的卡頓（GC、建模型）不算「顯卡太慢」，要大部分的幀都慢才降級
    const slow = 1 / med < 47 || 1 / p75 < 38;
    const fast = 1 / med > 57 && 1 / p90 > 50;
    if (slow) { this._low++; this._high = 0; } else if (fast) { this._high++; this._low = 0; } else { this._low = 0; this._high = Math.max(0, this._high - 1); }
    if (this._low >= 2 && this.level > 0) {
      this._fail[this.level] = performance.now();
      this.apply(this.level - 1, `FPS ${this.fps.toFixed(0)} 偏低 → 簡化網格`);
    } else if (this._high >= 7 && this.level < QUALITY_LEVELS.length - 1 && this.canRaise()) {
      const lastFail = this._fail[this.level + 1] || -1e9;
      if (performance.now() - lastFail > 90000) this.apply(this.level + 1, `FPS ${this.fps.toFixed(0)} 充裕 → 提升細節`);
      this._high = 0;
    }
  },
  /** 讀取顯示卡名稱（WEBGL_debug_renderer_info；不支援時回傳空字串） */
  gpuName() {
    try {
      const c = document.createElement('canvas'), gl = c.getContext('webgl2') || c.getContext('webgl');
      if (!gl) return '';
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
      const lose = gl.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();
      return String(name || '');
    } catch (e) { return ''; }
  },
  /** 依硬體初步估計起始畫質（之後仍由自動畫質依實際幀率微調） */
  guessInitial() {
    const mem = navigator.deviceMemory || 8, cores = navigator.hardwareConcurrency || 4;
    const px = (window.screen.width * window.screen.height) * Math.pow(window.devicePixelRatio || 1, 2);
    const mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
    const gpu = this.gpuName();
    this.gpu = gpu;
    if (mobile || /Mali|Adreno|PowerVR|SwiftShader|llvmpipe|Software/i.test(gpu)) return 1;
    // 內顯（Intel UHD / HD / Iris）：實測「中」在大量敵人時仍約 70 FPS
    if (/Intel/i.test(gpu)) return /Iris\s*Xe|Arc/i.test(gpu) ? 3 : 2;
    if (mem <= 4 || cores <= 2) return 2;
    if (px > 6e6) return 2;
    if (/RTX|Radeon\s*RX|GeForce\s*(GTX\s*1[6-9]|RTX)|Apple\s*M[2-9]/i.test(gpu)) return 4;
    return 3;
  },
};
