'use strict';
/* =========================================================
 *  星娘防線 — audio.js
 *  Web Audio 合成音效與生成式背景音樂（不需要音檔）
 *  音效：多層合成（起音＋主體＋尾韻）、FM 鈴聲 / 金屬聲、每次音高微變、依畫面位置左右聲像、大事件加殘響
 *  音樂：作曲好的歌——固定的主旋律（3-3-2 切分、反覆的動機）＋流行和弦進行；四拍大鼓、拍手、反拍開放鈸、
 *        切分貝斯、反拍和弦短刷、跟著拍子呼吸的 Pad；依戰況分三個強度（建造中 / 波次進行中 / 首領登場），在下一小節切換
 * ========================================================= */
const SND = (() => {
  let ctx = null, master, comp, sfx, sfxWet, music, musicWet, rev, dly, noiseBuf;
  const vol = { master: 0.8, sfx: 0.75, music: 0.5, muted: false };
  const MUSIC_K = 0.36; // 音樂匯流排的基準音量（新版作曲整體比舊版大約 13.5 dB）

  function init() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 8; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.22;
    master = ctx.createGain(); master.connect(comp); comp.connect(ctx.destination);
    // 殘響（共用一個捲積器）；音樂與音效各有自己的濕訊號匯流排，音量跟著各自的設定
    rev = ctx.createConvolver(); rev.buffer = impulse(2.6, 2.8);
    const revOut = ctx.createGain(); revOut.gain.value = 0.15; rev.connect(revOut); revOut.connect(master);
    sfx = ctx.createGain(); sfx.connect(master);
    sfxWet = ctx.createGain(); sfxWet.connect(rev);
    music = ctx.createGain(); music.connect(master);
    musicWet = ctx.createGain(); musicWet.connect(rev);
    // 音樂用的延遲（附點八分音符，跟著曲速；回授路徑稍微變暗）
    dly = ctx.createDelay(2.0); dly.delayTime.value = 0.375;
    const dTone = ctx.createBiquadFilter(); dTone.type = 'lowpass'; dTone.frequency.value = 3200;
    const dFb = ctx.createGain(); dFb.gain.value = 0.3;
    dly.connect(dTone); dTone.connect(dFb); dFb.connect(dly); dFb.connect(music);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    applyVol();
  }
  /** 合成殘響的脈衝響應：越後面越暗的衰減噪音 */
  function impulse(sec, decay) {
    const sr = ctx.sampleRate, len = Math.floor(sr * sec), b = ctx.createBuffer(2, len, sr);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        lp += (Math.random() * 2 - 1 - lp) * (0.6 - 0.45 * t);
        d[i] = lp * Math.pow(1 - t, decay) * Math.min(1, i / (sr * 0.008));
      }
    }
    return b;
  }
  function resume() { if (ctx && ctx.state === 'suspended') ctx.resume(); }
  function applyVol() {
    if (!ctx) return;
    master.gain.value = vol.muted ? 0 : vol.master;
    sfx.gain.value = sfxWet.gain.value = vol.sfx;
    music.gain.value = musicWet.gain.value = vol.music * MUSIC_K;
  }
  const hz = n => 440 * Math.pow(2, (n - 69) / 12);
  const R = (a, b) => a + Math.random() * (b - a);

  // 排音樂時：outs 收集每個音符接出去的節點（播完要斷開）、shared = 同樣的聲像／殘響／回音設定共用一組節點
  let outs = null, shared = null;
  /** 輸出：聲像 → 匯流排（'s' 音效 / 'm' 音樂），另外送殘響（wet）與延遲（echo）；回傳接到匯流排的節點（播完要斷開） */
  function route(node, bus, pan, wet, echo) {
    if (bus === 'm' && shared) {
      // 音樂的聲像、送殘響、送回音只有十幾種組合 → 共用（每個音符少 1～3 個節點，音訊執行緒輕很多）
      const k = pan + '|' + wet + '|' + echo;
      let j = shared.get(k);
      if (!j) {
        // 共用節點本身一直留著：建立時不能記進 outs（否則會跟播完的音符一起被斷開，之後經過它的音符全都沒聲音）
        j = ctx.createGain(); shared.set(k, j);
        const so = outs, sh = shared; outs = null; shared = null;
        route(j, 'm', pan, wet, echo);
        outs = so; shared = sh;
      }
      node.connect(j);
      if (outs) outs.push(node);
      return [node];
    }
    let n = node;
    if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); n.connect(p); n = p; }
    n.connect(bus === 'm' ? music : sfx);
    const r = [n];
    if (wet) { const s = ctx.createGain(); s.gain.value = wet; n.connect(s); s.connect(bus === 'm' ? musicWet : sfxWet); r.push(s); }
    if (echo) { const s = ctx.createGain(); s.gain.value = echo; n.connect(s); s.connect(dly); r.push(s); }
    if (outs) for (const x of r) outs.push(x);
    return r;
  }
  /** 播完就斷開：瀏覽器要等垃圾回收才會把播完的節點移出音訊圖，在那之前每個節點每 2.7 ms 都還會被處理一次；
   *  音效一多，殭屍節點累積上千個，音訊執行緒忙不過來，聲音就斷斷續續 → 自己斷開 */
  const unplug = r => () => { for (const x of r) x.disconnect(); };
  function filt(src, f, t, dur) {
    const b = ctx.createBiquadFilter(); b.type = f.type || 'lowpass'; b.Q.value = f.q || 0.7;
    b.frequency.setValueAtTime(f.f, t);
    if (f.f2) b.frequency.exponentialRampToValueAtTime(f.f2, t + (f.t || dur));
    src.connect(b);
    return b;
  }
  function env(t, a, dur, v, hold) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + a);
    if (hold) g.gain.setValueAtTime(v, t + a + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    return g;
  }
  // 目前播放中音效的音量倍率（play() 依 FXV 設定）
  let vmul = 1;
  /** 振盪器音：f → f2 滑音、fl 濾波（可掃頻）、包絡、聲像、殘響 */
  function osc(o) {
    const t = ctx.currentTime + (o.at || 0), dur = o.dur;
    const s = ctx.createOscillator(); s.type = o.type || 'sine';
    s.frequency.setValueAtTime(o.f, t);
    if (o.f2) s.frequency.exponentialRampToValueAtTime(o.f2, t + (o.glide || dur));
    if (o.det) s.detune.value = o.det;
    const n = o.fl ? filt(s, o.fl, t, dur) : s;
    const g = env(t, o.a || 0.004, dur, o.v * vmul, o.hold);
    n.connect(g); const r = route(g, 's', o.pan, o.wet, 0);
    s.start(t); s.stop(t + dur + 0.05); s.onended = unplug(r);
  }
  /** 濾波噪音（可掃頻） */
  function nz(o) {
    const t = ctx.currentTime + (o.at || 0), dur = o.dur;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const n = filt(s, o.fl || { type: 'bandpass', f: 1000 }, t, dur);
    const g = env(t, o.a || 0.002, dur, o.v * vmul, o.hold);
    n.connect(g); const r = route(g, 's', o.pan, o.wet, 0);
    s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05); s.onended = unplug(r);
  }
  /** FM 合成的鈴聲 / 金屬聲：ratio 調變頻率比、index → index2 調變深度隨時間變小 */
  function fm(o) {
    const t = ctx.currentTime + (o.at || 0), dur = o.dur, f = o.f;
    const c = ctx.createOscillator(), m = ctx.createOscillator(), mg = ctx.createGain();
    c.frequency.value = f; m.frequency.value = f * (o.ratio || 1);
    mg.gain.setValueAtTime(f * (o.index || 2), t);
    mg.gain.exponentialRampToValueAtTime(Math.max(1, f * (o.index2 || 0.05)), t + dur * 0.8);
    m.connect(mg); mg.connect(c.frequency);
    const g = env(t, o.a || 0.003, dur, o.v * vmul);
    c.connect(g); const r = route(g, 's', o.pan, o.wet, 0);
    c.start(t); m.start(t); c.stop(t + dur + 0.05); m.stop(t + dur + 0.05); c.onended = unplug(r);
  }
  /** 鈴聲琶音（升級、清波、勝利…） */
  function bells(midis, step, dur, v) {
    midis.forEach((m, i) => fm({ f: hz(m), ratio: 3.5, index: 1.1, index2: 0.08, dur, v, at: i * step, pan: i % 2 ? 0.25 : -0.25, wet: 0.35 }));
  }

  /* ---------- 音效（p = 左右聲像，k = 這一次的音高微變） ---------- */
  const FX = {
    // 露娜：星光爆能槍——明亮的「咻」＋高頻星光
    luna(p, k) {
      osc({ type: 'square', f: 1750 * k, f2: 820 * k, dur: 0.09, v: 0.03, fl: { type: 'lowpass', f: 5200, f2: 1800 }, pan: p });
      osc({ type: 'sine', f: 3300 * k, f2: 4200 * k, dur: 0.12, v: 0.012, at: 0.012, pan: p, wet: 0.15 });
      nz({ dur: 0.03, v: 0.03, fl: { type: 'highpass', f: 6000 }, pan: p });
    },
    // 霜音：冰稜——清脆的晶體聲（非整數倍泛音）
    shion(p, k) {
      for (const [r, v, d] of [[1, 0.032, 0.22], [2.76, 0.014, 0.16], [5.4, 0.008, 0.1]]) osc({ type: 'sine', f: 1900 * k * r, f2: 1700 * k * r, dur: d, v, pan: p, wet: 0.2 });
      nz({ dur: 0.12, v: 0.018, fl: { type: 'highpass', f: 7000 }, pan: p });
    },
    // 艾莉絲：軌道砲——尖銳的爆裂＋往下掃的電磁聲＋低頻衝擊
    iris(p, k) {
      nz({ dur: 0.05, v: 0.09, fl: { type: 'highpass', f: 2500 }, pan: p });
      osc({ type: 'sawtooth', f: 1400 * k, f2: 70, glide: 0.22, dur: 0.32, v: 0.05, fl: { type: 'lowpass', f: 6000, f2: 400, q: 4 }, pan: p, wet: 0.2 });
      osc({ type: 'sine', f: 120, f2: 45, dur: 0.25, v: 0.08, pan: p * 0.5 });
      nz({ dur: 0.3, v: 0.035, at: 0.02, fl: { type: 'bandpass', f: 3200, f2: 500, q: 0.8 }, pan: p, wet: 0.2 });
    },
    // 緋音：重砲——低頻重擊＋砲口噪音＋機械聲
    akane(p, k) {
      osc({ type: 'sine', f: 150 * k, f2: 38, dur: 0.38, v: 0.14, pan: p * 0.5 });
      nz({ dur: 0.32, v: 0.13, fl: { type: 'lowpass', f: 1600, f2: 140 }, pan: p, wet: 0.12 });
      osc({ type: 'square', f: 420 * k, f2: 260, dur: 0.05, v: 0.025, fl: { type: 'lowpass', f: 2000 }, pan: p });
    },
    // 雷娜：連鎖閃電——幾下不規則的電弧爆裂＋電流嗡嗡聲
    raina(p, k) {
      for (let i = 0; i < 4; i++) nz({ at: i * R(0.018, 0.035), dur: R(0.025, 0.05), v: R(0.04, 0.07), fl: { type: 'highpass', f: R(2500, 5000) }, pan: p + R(-0.15, 0.15) });
      osc({ type: 'sawtooth', f: 640 * k, f2: 1500 * k, dur: 0.12, v: 0.022, fl: { type: 'bandpass', f: 1800, q: 2 }, pan: p });
      osc({ type: 'square', f: 95, dur: 0.1, v: 0.018, fl: { type: 'lowpass', f: 900 }, pan: p });
    },
    // 天音：飛彈發射——上升的噴射聲＋點火
    amane(p, k) {
      nz({ dur: 0.5, v: 0.06, a: 0.03, fl: { type: 'bandpass', f: 500 * k, f2: 2600 * k, q: 1.6 }, pan: p, wet: 0.15 });
      osc({ type: 'sine', f: 420 * k, f2: 960 * k, dur: 0.24, v: 0.02, pan: p });
      nz({ dur: 0.05, v: 0.05, fl: { type: 'lowpass', f: 1200 }, pan: p });
    },
    // 爆炸：次低頻轟＋低通噪音＋碎裂高頻＋殘響
    explode(p, k) {
      osc({ type: 'sine', f: 110 * k, f2: 32, dur: 0.7, v: 0.16, pan: p * 0.4 });
      nz({ dur: 0.7, v: 0.17, fl: { type: 'lowpass', f: 1800, f2: 90 }, pan: p, wet: 0.3 });
      nz({ dur: 0.18, v: 0.05, at: 0.02, fl: { type: 'highpass', f: 3500 }, pan: p });
    },
    pop(p, k) {
      nz({ dur: 0.14, v: 0.06, fl: { type: 'bandpass', f: 1900 * k, f2: 500, q: 1.5 }, pan: p });
      osc({ type: 'sine', f: 520 * k, f2: 180, dur: 0.1, v: 0.025, pan: p });
    },
    // 擊殺：蟲子被打爆的「啪嘰」
    kill(p, k) {
      nz({ dur: 0.18, v: 0.07, fl: { type: 'bandpass', f: 1100 * k, f2: 280, q: 2.5 }, pan: p });
      osc({ type: 'sine', f: 300 * k, f2: 90, dur: 0.14, v: 0.035, pan: p });
      nz({ dur: 0.02, v: 0.03, fl: { type: 'highpass', f: 5000 }, pan: p });
    },
    bossKill(p) {
      FX.explode(p, 0.8);
      osc({ type: 'sine', f: 70, f2: 24, dur: 1.4, v: 0.2 });
      nz({ dur: 1.6, v: 0.2, fl: { type: 'lowpass', f: 900, f2: 40 }, wet: 0.4 });
      bells([72, 76, 79, 84, 88], 0.09, 0.45, 0.05);
    },
    // 建造：機械卡榫聲＋兩聲鈴
    build(p) {
      nz({ dur: 0.04, v: 0.04, fl: { type: 'bandpass', f: 2500, q: 1 }, pan: p });
      fm({ f: 660, ratio: 3.5, index: 1.2, dur: 0.25, v: 0.035, pan: p, wet: 0.2 });
      fm({ f: 990, ratio: 3.5, index: 1.0, dur: 0.35, v: 0.032, at: 0.07, pan: p, wet: 0.25 });
    },
    wall(p, k) {
      osc({ type: 'square', f: 230 * k, f2: 370 * k, dur: 0.09, v: 0.025, fl: { type: 'lowpass', f: 1600 }, pan: p });
      osc({ type: 'sine', f: 920 * k, dur: 0.12, v: 0.012, at: 0.03, pan: p, wet: 0.1 });
    },
    // 升級：鈴聲琶音＋閃光
    upgrade() {
      bells([72, 76, 79, 84], 0.065, 0.45, 0.045);
      for (let i = 0; i < 6; i++) osc({ type: 'sine', f: 2600 + i * 180, dur: 0.08, v: 0.008, at: 0.25 + i * 0.035, wet: 0.4 });
    },
    // 出售：硬幣聲
    sell() {
      fm({ f: 1320, ratio: 2.4, index: 0.8, dur: 0.22, v: 0.035, wet: 0.2 });
      fm({ f: 1760, ratio: 2.4, index: 0.8, dur: 0.35, v: 0.035, at: 0.07, wet: 0.25 });
    },
    error() {
      osc({ type: 'triangle', f: 220, f2: 200, dur: 0.12, v: 0.05, fl: { type: 'lowpass', f: 1200 } });
      osc({ type: 'triangle', f: 175, f2: 160, dur: 0.16, v: 0.05, at: 0.11, fl: { type: 'lowpass', f: 1200 } });
    },
    // 漏怪：警報兩聲＋悶響
    leak() {
      for (const at of [0, 0.22]) osc({ type: 'sawtooth', f: 560, f2: 250, dur: 0.32, v: 0.05, at, fl: { type: 'lowpass', f: 2600, f2: 900 }, wet: 0.15 });
      osc({ type: 'sine', f: 90, f2: 50, dur: 0.4, v: 0.08 });
    },
    // 開波：號角般的和弦漸強＋低音鼓
    waveStart() {
      for (const [f, det] of [[110, -6], [110, 6], [165, -5], [220, 4]]) osc({ type: 'sawtooth', f, det, dur: 1.3, a: 0.35, v: 0.026, fl: { type: 'lowpass', f: 300, f2: 1600, t: 0.6 }, wet: 0.3 });
      osc({ type: 'sine', f: 55, dur: 1.2, a: 0.08, v: 0.1 });
      osc({ type: 'sine', f: 130, f2: 45, dur: 0.4, v: 0.12 });
      nz({ dur: 0.5, v: 0.05, fl: { type: 'lowpass', f: 600, f2: 120 }, wet: 0.3 });
    },
    waveClear() { bells([79, 83, 86, 91], 0.08, 0.5, 0.04); },
    // 勝利：和弦＋上行旋律
    win() {
      [60, 64, 67, 72].forEach(m => osc({ type: 'sawtooth', f: hz(m), dur: 1.6, a: 0.05, v: 0.012, at: 0.4, fl: { type: 'lowpass', f: 1800, f2: 900 }, wet: 0.35 }));
      bells([72, 76, 79, 84, 79, 84, 88], 0.12, 0.55, 0.05);
      osc({ type: 'sine', f: 65, dur: 1.4, a: 0.05, v: 0.06, at: 0.4 });
    },
    click() {
      osc({ type: 'sine', f: 1250, f2: 1050, dur: 0.045, v: 0.028 });
      nz({ dur: 0.012, v: 0.012, fl: { type: 'highpass', f: 6000 } });
    },
    hover() { osc({ type: 'sine', f: 1800, dur: 0.025, v: 0.01 }); },
    // 酸液：嘶嘶聲＋冒泡
    acid(p) {
      nz({ dur: 0.55, v: 0.07, a: 0.02, fl: { type: 'bandpass', f: 2600, f2: 900, q: 1.2 }, pan: p });
      for (let i = 0; i < 4; i++) osc({ type: 'sine', f: R(500, 900), f2: R(1000, 1500), dur: 0.05, v: 0.012, at: 0.05 + i * R(0.05, 0.09), pan: p });
    },
    // 護盾破裂：玻璃碎裂
    shield(p) {
      nz({ dur: 0.45, v: 0.08, fl: { type: 'highpass', f: 5000, f2: 1500 }, pan: p, wet: 0.2 });
      for (const r of [1, 1.47, 2.13, 2.9]) fm({ f: 1500 * r, ratio: 1.41, index: 0.6, dur: 0.35, v: 0.012, at: R(0, 0.06), pan: p, wet: 0.25 });
    },
    burrow(p) { nz({ dur: 0.9, v: 0.09, a: 0.1, fl: { type: 'lowpass', f: 320, f2: 70 }, pan: p }); },
    // 首領咆哮
    roar() {
      osc({ type: 'sawtooth', f: 95, f2: 58, dur: 1.2, a: 0.12, v: 0.08, fl: { type: 'lowpass', f: 700, f2: 300, q: 3 }, wet: 0.3 });
      osc({ type: 'sawtooth', f: 142, f2: 85, dur: 1.1, a: 0.15, v: 0.04, det: 12, fl: { type: 'lowpass', f: 900 }, wet: 0.3 });
      nz({ dur: 1.1, v: 0.06, a: 0.1, fl: { type: 'bandpass', f: 520, f2: 260, q: 1.5 }, wet: 0.3 });
    },
    secret() { bells([72, 79, 84, 91, 96], 0.07, 0.4, 0.035); },
  };
  // 各音效的音量倍率（依實測校正：大事件不爆音、很常出現的射擊與擊殺不吵）
  const FXV = {
    luna: 0.6, shion: 0.55, iris: 0.4, akane: 0.55, amane: 0.9, kill: 0.55, pop: 0.4, explode: 0.45, bossKill: 0.4,
    build: 0.75, leak: 0.45, shield: 0.8, roar: 0.7, waveStart: 0.7, click: 0.7,
  };
  // 武器音效（少女們的攻擊聲與爆炸）：在各自的倍率之外再放大約 4 dB，戰鬥中聽得更清楚
  const WEAPON = { luna: 1, shion: 1, iris: 1, akane: 1, raina: 1, amane: 1, explode: 1 };
  const WEAPON_K = 1.6;
  // 很常出現的音效：同時發聲太多時優先略過
  const LOW = { luna: 1, shion: 1, iris: 1, akane: 1, raina: 1, amane: 1, kill: 1, pop: 1, wall: 1, acid: 1 };
  const last = {};
  let busy = [];
  /** 播放音效：gap = 同一種音效的最短間隔（秒），pan = 左右聲像（-1 ～ 1） */
  function play(name, gap, pan) {
    if (!ctx || vol.muted || !FX[name]) return;
    const now = ctx.currentTime;
    if (last[name] !== undefined && now - last[name] < (gap === undefined ? 0.045 : gap)) return;
    busy = busy.filter(e => e > now);
    if (busy.length >= 24 && LOW[name]) { stats.sfxDrop++; return; }
    last[name] = now;
    busy.push(now + 0.35);
    vmul = (FXV[name] || 1) * (WEAPON[name] ? WEAPON_K : 1);
    stats.sfx++;
    try { FX[name](pan || 0, 1 + (Math.random() - 0.5) * 0.08); } catch (e) { /* 忽略 */ } finally { vmul = 1; }
  }

  /* ---------- 背景音樂：作曲好的歌（固定的主旋律＋切分節奏），依戰況分三個強度 ---------- */
  // 和弦：r = 根音（相對主音的半音）、q = 'M' 大三和弦 / 'm' 小三和弦、add = 多加的一個音（相對和弦根音，事件視界用：11 = 大七度）
  // 旋律：每小節一串 [起始 16 分音符, 長度, 相對主音的半音]；主旋律用「3-3-2」切分（流行與舞曲常見、很好記）
  const C_ = (r, q, add) => ({ r, q, add });
  const SONGS = {
    // 戰鬥主題（小調，16 小節）：A 段 Am F C G | Am F G E（E 大三和弦把聽感拉回 Am）、B 段 F G Em Am | F G E E（旋律拉高做對比）
    battle: {
      title: '戰鬥主題', root: 57, tempo: 120,
      chords: [C_(0, 'm'), C_(8, 'M'), C_(3, 'M'), C_(10, 'M'), C_(0, 'm'), C_(8, 'M'), C_(10, 'M'), C_(7, 'M'),
        C_(8, 'M'), C_(10, 'M'), C_(7, 'm'), C_(0, 'm'), C_(8, 'M'), C_(10, 'M'), C_(7, 'M'), C_(7, 'M')],
      melody: [
        [[0, 3, 19], [3, 3, 17], [6, 2, 15], [8, 4, 12], [12, 2, 15], [14, 2, 17]],
        [[0, 6, 19], [6, 2, 20], [8, 2, 19], [10, 2, 17], [12, 4, 15]],
        [[0, 3, 22], [3, 3, 19], [6, 2, 15], [8, 4, 17], [12, 2, 19], [14, 2, 22]],
        [[0, 3, 24], [3, 3, 22], [6, 2, 19], [8, 8, 17]],
        [[0, 3, 19], [3, 3, 17], [6, 2, 15], [8, 4, 12], [12, 2, 15], [14, 2, 17]],
        [[0, 6, 19], [6, 2, 20], [8, 2, 19], [10, 2, 17], [12, 4, 15]],
        [[0, 3, 17], [3, 3, 19], [6, 2, 22], [8, 2, 24], [10, 2, 22], [12, 2, 19], [14, 2, 17]],
        [[0, 6, 14], [6, 2, 15], [8, 4, 14], [12, 4, 11]],
        [[0, 3, 24], [3, 3, 22], [6, 2, 20], [8, 4, 19], [12, 4, 15]],
        [[0, 6, 17], [6, 2, 19], [8, 4, 22], [12, 2, 24], [14, 2, 26]],
        [[0, 3, 26], [3, 3, 24], [6, 2, 22], [8, 8, 19]],
        [[0, 3, 27], [3, 3, 26], [6, 2, 24], [8, 4, 19], [12, 4, 24]],
        [[0, 3, 24], [3, 3, 22], [6, 2, 20], [8, 2, 19], [10, 2, 20], [12, 4, 24]],
        [[0, 3, 26], [3, 3, 24], [6, 2, 22], [8, 4, 17], [12, 4, 22]],
        [[0, 6, 23], [6, 2, 24], [8, 8, 26]],
        [[0, 6, 23], [6, 2, 26], [8, 4, 23], [12, 2, 19], [14, 2, 17]],
      ],
    },
    // 決戰主題（小調，16 小節，後面的關卡）：A 段 Em C G D | Em C Am B、B 段 C D Em Em | C D B B（VI–VII–i 往上推）。
    // 旋律用長音加四度、五度的大跳（英雄主題的感覺）；編曲是 epic：奔馳的貝斯、搖滾鼓、銅管強音、主旋律疊低八度
    epic: {
      title: '決戰主題', root: 52, tempo: 136, style: 'epic',
      chords: [C_(0, 'm'), C_(8, 'M'), C_(3, 'M'), C_(10, 'M'), C_(0, 'm'), C_(8, 'M'), C_(5, 'm'), C_(7, 'M'),
        C_(8, 'M'), C_(10, 'M'), C_(0, 'm'), C_(0, 'm'), C_(8, 'M'), C_(10, 'M'), C_(7, 'M'), C_(7, 'M')],
      melody: [
        [[0, 8, 19], [8, 4, 24], [12, 4, 26]],
        [[0, 6, 27], [6, 2, 26], [8, 4, 24], [12, 4, 22]],
        [[0, 8, 22], [8, 4, 19], [12, 4, 22]],
        [[0, 6, 17], [6, 2, 19], [8, 8, 22]],
        [[0, 8, 19], [8, 4, 24], [12, 4, 26]],
        [[0, 6, 27], [6, 2, 29], [8, 4, 27], [12, 4, 24]],
        [[0, 4, 20], [4, 4, 24], [8, 4, 29], [12, 4, 27]],
        [[0, 8, 26], [8, 4, 23], [12, 4, 19]],
        [[0, 4, 20], [4, 4, 24], [8, 8, 27]],
        [[0, 4, 22], [4, 4, 26], [8, 8, 29]],
        [[0, 6, 31], [6, 2, 29], [8, 4, 27], [12, 4, 26]],
        [[0, 12, 24], [12, 4, 26]],
        [[0, 4, 27], [4, 4, 24], [8, 4, 20], [12, 4, 24]],
        [[0, 4, 26], [4, 4, 22], [8, 4, 17], [12, 4, 22]],
        [[0, 8, 23], [8, 4, 26], [12, 4, 31]],
        [[0, 8, 26], [8, 8, 23]],
      ],
    },
    // 終極決戰主題（小調，16 小節，隱藏關卡「噬星黑洞」專用）：
    // A 段 i bVII bVI V ×2（安達魯西亞終止式：和弦一路往下走，悲壯的感覺）、B 段 bVI bIII bVII i | iv bII V V（拿坡里和弦 bII 推上最高潮）。
    // 主旋律是「噠噠——當」的號角動機（兩個 16 分音符的引子＋長音），V 和弦上用屬七和弦往下的琶音接回開頭；
    // 編曲是 finale：太空合唱、宇宙銅管＋高八度的晶體微光、16 分音符推進的貝斯、雙大鼓、喪鐘、每 8 小節最後的上升音效
    finale: {
      title: '終極決戰主題（第一版）', root: 49, tempo: 150, style: 'finale',
      chords: [C_(0, 'm'), C_(10, 'M'), C_(8, 'M'), C_(7, 'M'), C_(0, 'm'), C_(10, 'M'), C_(8, 'M'), C_(7, 'M'),
        C_(8, 'M'), C_(3, 'M'), C_(10, 'M'), C_(0, 'm'), C_(5, 'm'), C_(1, 'M'), C_(7, 'M'), C_(7, 'M')],
      melody: [
        [[0, 1, 19], [1, 1, 19], [2, 6, 24], [8, 4, 27], [12, 2, 26], [14, 2, 24]],
        [[0, 1, 22], [1, 1, 22], [2, 6, 26], [8, 4, 29], [12, 4, 26]],
        [[0, 1, 20], [1, 1, 20], [2, 6, 24], [8, 4, 27], [12, 2, 29], [14, 2, 27]],
        [[0, 8, 23], [8, 4, 26], [12, 4, 31]],
        [[0, 1, 24], [1, 1, 24], [2, 6, 31], [8, 4, 27], [12, 2, 26], [14, 2, 24]],
        [[0, 1, 22], [1, 1, 22], [2, 6, 29], [8, 4, 26], [12, 4, 22]],
        [[0, 4, 20], [4, 4, 24], [8, 4, 27], [12, 4, 32]],
        [[0, 6, 31], [6, 2, 29], [8, 4, 26], [12, 2, 23], [14, 2, 19]],
        [[0, 6, 32], [6, 2, 31], [8, 8, 27]],
        [[0, 6, 31], [6, 2, 29], [8, 4, 27], [12, 4, 22]],
        [[0, 6, 29], [6, 2, 27], [8, 4, 26], [12, 4, 22]],
        [[0, 12, 24], [12, 2, 26], [14, 2, 27]],
        [[0, 1, 29], [1, 1, 29], [2, 6, 32], [8, 4, 29], [12, 4, 24]],
        [[0, 1, 25], [1, 1, 25], [2, 6, 29], [8, 8, 32]],
        [[0, 8, 31], [8, 4, 26], [12, 4, 23]],
        [[0, 4, 31], [4, 4, 29], [8, 4, 26], [12, 4, 23]],
      ],
    },
    // 終局之戰（小調，16 小節，隱藏關卡「噬星黑洞」專用，陰森的版本）：前 8 小節 D 小調 i iv bVII biii bVI iv V V
    // （第 4 小節是 F 小調和弦，旋律的 E 變成小大七和弦的詭異色彩）；後 8 小節往下沉到 C 小調：從 A 大調直接掉進 C 小調（半音關係的轉換），
    // 經過 Eb（D 小調的 bII）與 Ab（跟 D 差三全音，最不安的和弦），最後兩小節 Bb–A 轉回 D 小調接回開頭。
    // 主旋律是長音、大跳的主題（後半段跟著往下移）。編曲 last：一直響著的主音低音持續音、太空管風琴的和弦（建造中）、
    // 「五度–小六度–五度」的頑固音型（驚悚配樂常用的威脅感）、戰鼓「咚、咚咚」與每小節最後往下走的低音鼓、
    // 管風琴的主旋律疊低八度的宇宙銅管，首領戰再加銅管齊奏
    last: {
      title: '終局之戰', root: 50, tempo: 132, style: 'last',
      chords: [C_(0, 'm'), C_(5, 'm'), C_(10, 'M'), C_(3, 'm'), C_(8, 'M'), C_(5, 'm'), C_(7, 'M'), C_(7, 'M'),
        C_(10, 'm'), C_(3, 'm'), C_(8, 'M'), C_(1, 'M'), C_(6, 'M'), C_(3, 'm'), C_(8, 'M'), C_(7, 'M')],
      melody: [
        [[0, 4, 19], [4, 4, 24], [8, 6, 27], [14, 2, 26]],
        [[0, 8, 24], [8, 4, 22], [12, 4, 20]],
        [[0, 6, 22], [6, 2, 26], [8, 8, 29]],
        [[0, 8, 27], [8, 4, 26], [12, 4, 24]],
        [[0, 6, 20], [6, 2, 24], [8, 4, 27], [12, 4, 32]],
        [[0, 6, 31], [6, 2, 29], [8, 4, 27], [12, 4, 24]],
        [[0, 8, 26], [8, 4, 23], [12, 4, 19]],
        [[0, 12, 23], [12, 4, 26]],
        [[0, 4, 22], [4, 4, 25], [8, 8, 29]],
        [[0, 6, 27], [6, 2, 25], [8, 4, 24], [12, 4, 22]],
        [[0, 8, 24], [8, 4, 27], [12, 4, 24]],
        [[0, 6, 25], [6, 2, 27], [8, 8, 29]],
        [[0, 6, 30], [6, 2, 29], [8, 4, 27], [12, 4, 25]],
        [[0, 6, 27], [6, 2, 25], [8, 8, 22]],
        [[0, 6, 27], [6, 2, 26], [8, 4, 24], [12, 4, 20]],
        [[0, 8, 23], [8, 4, 26], [12, 4, 19]],
      ],
    },
    // 事件視界（小調，16 小節；工程模式的備選曲，預設沒有用在任何一關：隱藏關卡「噬星黑洞」陰森、安靜、幾乎沒有節奏的版本）：72 BPM，一直響著的主音 D 持續低音上，
    // 和弦是小三和弦之間的半音、三全音關係：Dm Dm(maj7) Bbm A | Dm F#m Gm A | Bb Gm Ebm Dm | Abm Bbm A Dm
    // （Ebm、Abm 跟底下的 D 差小二度、三全音，說不出的不安）。主旋律是很慢的搖籃曲：C# 在下一小節變成 Bbm 的 Db（同一個音換了意思）、
    // A 和弦上 Bb 往下嘆到 A；第 8、16 小節是空的——只剩持續低音和一聲玻璃般的高音（寂靜），前一小節的尾音、回音在這裡散掉。
    // 編曲 horizon：建造中是走音的音樂盒、暗暗的 Pad、遠方的喪鐘與虛空的風聲；戰鬥中換成特雷門琴的主旋律、低聲合唱、很慢的心跳；
    // 首領戰心跳快一倍、樂句後半低音銅管漸強；樂句結尾高音弦樂的顫音漸強、往下滑，然後突然安靜
    horizon: {
      title: '事件視界', root: 50, tempo: 72, style: 'horizon',
      chords: [C_(0, 'm'), C_(0, 'm', 11), C_(8, 'm'), C_(7, 'M'), C_(0, 'm'), C_(4, 'm'), C_(5, 'm'), C_(7, 'M'),
        C_(8, 'M'), C_(5, 'm'), C_(1, 'm'), C_(0, 'm'), C_(6, 'm'), C_(8, 'm'), C_(7, 'M'), C_(0, 'm')],
      melody: [
        [[0, 4, 19], [4, 4, 15], [8, 4, 14], [12, 4, 12]],
        [[0, 12, 11]],
        [[0, 4, 11], [4, 4, 15], [8, 8, 20]],
        [[0, 6, 20], [6, 10, 19]],
        [[0, 4, 19], [4, 4, 15], [8, 4, 14], [12, 4, 12]],
        [[0, 6, 23], [6, 2, 19], [8, 8, 16]],
        [[0, 4, 17], [4, 4, 20], [8, 4, 24], [12, 4, 25]],
        [],
        [[0, 8, 24], [8, 4, 27], [12, 4, 26]],
        [[0, 6, 24], [6, 2, 20], [8, 8, 17]],
        [[0, 4, 20], [4, 4, 16], [8, 8, 13]],
        [[0, 12, 12]],
        [[0, 6, 25], [6, 2, 21], [8, 8, 18]],
        [[0, 4, 15], [4, 4, 20], [8, 8, 23]],
        [[0, 6, 23], [6, 4, 20], [10, 6, 19]],
        [],
      ],
    },
    // 主選單主題（大調，8 小節）：C G Am F | C G F G，明亮可愛
    menu: {
      title: '主選單主題', root: 60, tempo: 104, menu: true,
      chords: [C_(0, 'M'), C_(7, 'M'), C_(9, 'm'), C_(5, 'M'), C_(0, 'M'), C_(7, 'M'), C_(5, 'M'), C_(7, 'M')],
      melody: [
        [[0, 3, 16], [3, 3, 19], [6, 2, 24], [8, 2, 23], [10, 4, 19], [14, 2, 16]],
        [[0, 3, 14], [3, 3, 19], [6, 2, 23], [8, 4, 21], [12, 4, 19]],
        [[0, 3, 24], [3, 3, 23], [6, 2, 21], [8, 4, 16], [12, 2, 21], [14, 2, 23]],
        [[0, 4, 24], [4, 4, 21], [8, 8, 19]],
        [[0, 3, 16], [3, 3, 19], [6, 2, 24], [8, 2, 23], [10, 4, 19], [14, 2, 16]],
        [[0, 3, 14], [3, 3, 19], [6, 2, 23], [8, 4, 21], [12, 4, 19]],
        [[0, 3, 21], [3, 3, 24], [6, 2, 21], [8, 4, 19], [12, 2, 17], [14, 2, 16]],
        [[0, 4, 14], [4, 2, 16], [6, 2, 19], [8, 8, 19]],
      ],
    },
  };
  // 原本的音色（鋸齒波合成器的主旋律、鈴聲、和弦短刷）：旋律、和弦、節奏與上面兩首相同，只是不用太空音色。
  // 工程模式「音樂・音效」可以試聽，也可以指定給任何一關
  SONGS.battleClassic = Object.assign({}, SONGS.battle, { title: '戰鬥主題（原本的音色）', tone: 'classic' });
  SONGS.epicClassic = Object.assign({}, SONGS.epic, { title: '決戰主題（原本的音色）', tone: 'classic' });
  let intensity = 0;
  // 效能統計（測試用）：音樂合成了幾份、合成總耗時、主執行緒排音符的耗時、實際產生 / 因同時發聲上限略過的音效數
  const stats = { renders: 0, renderMs: 0, buildMs: 0, sfx: 0, sfxDrop: 0 };
  /** 音樂強度：0 = 建造中（輕鼓組、旋律用鈴聲）、1 = 波次進行中（完整舞曲節奏）、2 = 首領登場（更密集）；在下一個小節線切換 */
  function setIntensity(n) {
    intensity = Math.max(0, Math.min(2, n | 0));
    if (player && !player.menu) { switchLevel(player); pump(player); }
  }

  // ---- 樂器 ----
  /** Pad：每個和弦音兩個微微走音的鋸齒波；pump = 每拍音量先壓低再回來（側鏈壓縮的「呼吸」律動） */
  function mPad(t, notes, beats, spb, v, cut, pump) {
    const dur = beats * spb, b = ctx.createBiquadFilter(), g = ctx.createGain();
    b.type = 'lowpass'; b.Q.value = 0.6; b.frequency.value = cut;
    g.gain.setValueAtTime(0.0001, t);
    if (pump) for (let k = 0; k < beats; k++) { const tb = t + k * spb; g.gain.setValueAtTime(v * 0.2, tb); g.gain.linearRampToValueAtTime(v, tb + spb * 0.55); }
    else g.gain.linearRampToValueAtTime(v, t + 0.3);
    g.gain.setValueAtTime(v, t + dur - 0.06); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.2);
    for (const m of notes) for (const det of [-9, 9]) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = det;
      o.connect(b); o.start(t); o.stop(t + dur + 0.25);
    }
    b.connect(g); route(g, 'm', 0, 0.35, 0);
  }
  /** 和弦短刷（反拍的節奏感來源）：鋸齒波＋濾波器快速關閉 */
  function mStab(t, notes, v, pan) {
    const b = ctx.createBiquadFilter(), g = ctx.createGain();
    b.type = 'lowpass'; b.Q.value = 1.6; b.frequency.setValueAtTime(3000, t); b.frequency.exponentialRampToValueAtTime(800, t + 0.11);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
    for (const m of notes) for (const det of [-7, 7]) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = det;
      o.connect(b); o.start(t); o.stop(t + 0.19);
    }
    b.connect(g); route(g, 'm', pan, 0.18, 0.1);
  }
  /** 銅管式強音（決戰主題）：根音＋五度＋八度的鋸齒波，濾波器慢慢收合，比和弦短刷長、厚 */
  function mHit(t, m, v, dur) {
    const b = ctx.createBiquadFilter(), g = ctx.createGain(), end = dur + 0.25;
    b.type = 'lowpass'; b.Q.value = 1.2; b.frequency.setValueAtTime(2600, t); b.frequency.exponentialRampToValueAtTime(700, t + end);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.012); g.gain.setTargetAtTime(v * 0.55, t + 0.03, 0.12);
    g.gain.setValueAtTime(v * 0.5, t + dur); g.gain.exponentialRampToValueAtTime(0.0001, t + end);
    for (const k of [0, 7, 12]) for (const det of [-8, 8]) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m + k); o.detune.value = det;
      o.connect(b); o.start(t); o.stop(t + end + 0.05);
    }
    b.connect(g); route(g, 'm', 0, 0.3, 0);
  }
  /** 貝斯：鋸齒波（帶共振的濾波器快速收合＝有彈性的撥弦感）＋同音正弦波墊厚度 */
  function mBass(t, m, dur, v) {
    const f = hz(m), o = ctx.createOscillator(), s = ctx.createOscillator(), b = ctx.createBiquadFilter(), sg = ctx.createGain(), g = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.value = f; s.type = 'sine'; s.frequency.value = f;
    b.type = 'lowpass'; b.Q.value = 4; b.frequency.setValueAtTime(1700, t); b.frequency.exponentialRampToValueAtTime(360, t + 0.13);
    sg.gain.value = 0.85;
    o.connect(b); b.connect(g); s.connect(sg); sg.connect(g);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.004); g.gain.setTargetAtTime(v * 0.7, t + 0.02, 0.07);
    g.gain.setValueAtTime(v * 0.7, t + Math.max(0.04, dur - 0.04)); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.02);
    route(g, 'm', 0, 0, 0);
    o.start(t); s.start(t); o.stop(t + dur + 0.05); s.stop(t + dur + 0.05);
  }
  /** 撥弦琶音（首領戰、主選單的閃爍感） */
  function mPluck(t, m, v, pan) {
    const o = ctx.createOscillator(), b = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'square'; o.frequency.value = hz(m);
    b.type = 'lowpass'; b.Q.value = 2; b.frequency.setValueAtTime(3600, t); b.frequency.exponentialRampToValueAtTime(700, t + 0.09);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o.connect(b); b.connect(g); route(g, 'm', pan, 0.15, 0.25);
    o.start(t); o.stop(t + 0.22);
  }
  /** 鈴聲（建造中用鈴聲輕輕帶出主旋律）：三角波＋二、三倍泛音 */
  function mBell(t, m, dur, v, pan) {
    const f = hz(m), sum = ctx.createGain(), g = ctx.createGain(), end = Math.min(1.6, dur + 0.5);
    for (const [type, mul, vv] of [['triangle', 1, 1], ['sine', 2, 0.35], ['sine', 3.01, 0.12]]) {
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.type = type; o.frequency.value = f * mul; og.gain.value = vv;
      o.connect(og); og.connect(sum); o.start(t); o.stop(t + end);
    }
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.005); g.gain.setTargetAtTime(0.0001, t + 0.02, Math.min(0.35, 0.12 + dur * 0.25));
    sum.connect(g); route(g, 'm', pan, 0.3, 0.22);
  }
  /** 主旋律：鋸齒波＋方波（soft = 三角波＋方波、比較柔），延遲出現的顫音 */
  function mLead(t, m, dur, v, pan, soft) {
    const f = hz(m), b = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
    b.type = 'lowpass'; b.Q.value = 0.9;
    b.frequency.setValueAtTime(soft ? 2400 : 4600, t); b.frequency.exponentialRampToValueAtTime(soft ? 1500 : 2700, t + 0.25);
    lfo.frequency.value = 5.6; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * 0.006, t + Math.min(0.35, dur));
    lfo.connect(lg);
    const oscs = (soft ? [['triangle', 0, 1], ['square', 6, 0.45]] : [['sawtooth', -6, 0.8], ['square', 6, 0.6]]).map(([type, det, k]) => {
      const o = ctx.createOscillator(), og = ctx.createGain(); o.type = type; o.frequency.value = f; o.detune.value = det; og.gain.value = k;
      lg.connect(o.frequency); o.connect(og); og.connect(b); return o;
    });
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.012); g.gain.setTargetAtTime(v * 0.8, t + 0.05, 0.2);
    g.gain.setValueAtTime(v * 0.8, t + Math.max(0.06, dur - 0.03)); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.12);
    b.connect(g); route(g, 'm', pan, 0.3, 0.2);
    for (const x of oscs.concat([lfo])) { x.start(t); x.stop(t + dur + 0.2); }
  }
  /* ---- 太空音色（遊戲中的兩首歌；主選單維持原本的合成器）---- */
  /**
   * FM 晶體合成器：正弦載波＋正弦調變（比例 o.ratio），調變量從 o.i0 掉到 o.i1（o.it 秒內）＝敲下去亮、之後變透明的玻璃／晶體聲。
   * o.att 起音、o.sus 持續音量比例（0 = 一直衰減）、o.dk 衰減時間常數、o.rel 放開後的尾巴；
   * o.from + o.glide：從前一個音滑上來；o.vib：延遲出現的顫音；o.air：高八度的正弦微光；o.wet / o.echo：殘響與回音
   */
  function mFM(t, m, dur, v, pan, o) {
    const f = hz(m), end = dur + (o.rel || 0.15), oscs = [];
    const car = ctx.createOscillator(), mod = ctx.createOscillator(), mg = ctx.createGain(), g = ctx.createGain();
    car.type = 'sine'; mod.type = 'sine';
    const pitch = (osc, mul) => {
      if (o.glide && o.from !== undefined && o.from !== m) { osc.frequency.setValueAtTime(hz(o.from) * mul, t); osc.frequency.exponentialRampToValueAtTime(f * mul, t + o.glide); }
      else osc.frequency.setValueAtTime(f * mul, t);
    };
    pitch(car, 1); pitch(mod, o.ratio);
    mg.gain.setValueAtTime(f * o.i0, t); mg.gain.exponentialRampToValueAtTime(Math.max(0.01, f * o.i1), t + o.it);
    mod.connect(mg); mg.connect(car.frequency); car.connect(g); oscs.push(car, mod);
    if (o.vib) {
      const lfo = ctx.createOscillator(), lg = ctx.createGain();
      lfo.frequency.value = 5.4; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * 0.007, t + Math.min(0.4, dur));
      lfo.connect(lg); lg.connect(car.frequency); oscs.push(lfo);
    }
    if (o.wow) {
      // 走音（事件視界的音樂盒）：每個音隨機偏一點、再慢慢飄（o.wow = 飄的幅度，cents；載波和調變一起動，音色不變）
      const w = ctx.createOscillator(), wg = ctx.createGain(), off = R(-0.6, 0.6) * o.wow;
      car.detune.value = off; mod.detune.value = off;
      w.frequency.value = R(0.5, 0.9); wg.gain.value = o.wow; w.connect(wg); wg.connect(car.detune); wg.connect(mod.detune); oscs.push(w);
    }
    if (o.air) { const a = ctx.createOscillator(), ag = ctx.createGain(); a.type = 'sine'; pitch(a, 2); ag.gain.value = o.air; a.connect(ag); ag.connect(g); oscs.push(a); }
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + o.att);
    if (o.sus > 0) {
      g.gain.setTargetAtTime(v * o.sus, t + o.att, o.dk);
      g.gain.setValueAtTime(v * o.sus, t + Math.max(o.att + 0.01, dur)); g.gain.exponentialRampToValueAtTime(0.0001, t + end);
    } else g.gain.setTargetAtTime(0.0001, t + o.att, o.dk);
    route(g, 'm', pan, o.wet, o.echo);
    for (const x of oscs) { x.start(t); x.stop(t + end + 0.05); }
  }
  // 戰鬥主題（晶體）：主旋律、建造中的星光鈴、反拍的晶體短和弦；兩首歌首領戰的晶體琶音；決戰主題建造中的星雲撥弦
  const FM_LEAD = { ratio: 2, i0: 2.4, i1: 1.0, it: 0.35, att: 0.008, sus: 0.72, dk: 0.2, rel: 0.2, glide: 0.05, vib: true, air: 0.16, wet: 0.32, echo: 0.3 };
  const FM_LOW = { ratio: 1, i0: 1.5, i1: 0.8, it: 0.3, att: 0.01, sus: 0.7, dk: 0.2, rel: 0.2, glide: 0.05, wet: 0.3, echo: 0.15 };
  const FM_BELL = { ratio: 4, i0: 3, i1: 0.15, it: 0.9, att: 0.002, sus: 0, dk: 0.35, rel: 1.0, air: 0.1, wet: 0.4, echo: 0.35 };
  const FM_STAB = { ratio: 2, i0: 1.8, i1: 0.3, it: 0.12, att: 0.003, sus: 0.25, dk: 0.06, rel: 0.12, wet: 0.2, echo: 0.12 };
  const FM_PLUCK = { ratio: 3, i0: 2.2, i1: 0.2, it: 0.15, att: 0.002, sus: 0, dk: 0.08, rel: 0.22, wet: 0.25, echo: 0.3 };
  const FM_NEBULA = { ratio: 2, i0: 1.6, i1: 0.2, it: 0.6, att: 0.003, sus: 0, dk: 0.45, rel: 0.9, air: 0.12, wet: 0.4, echo: 0.38 };
  // 喪鐘（終極決戰主題）：調變比例不是整數＝不和諧的泛音，像金屬大鐘；敲下去很亮、尾巴很長
  const FM_DOOM = { ratio: 1.4, i0: 3.5, i1: 0.5, it: 1.4, att: 0.002, sus: 0, dk: 1.1, rel: 2.2, wet: 0.5, echo: 0.15 };
  // 音樂盒（事件視界的建造中）：1:7 的調變＝金屬簧片「叮」一聲之後變成乾淨的正弦波；每個音都有點走音、慢慢飄，回音多
  const FM_BOX = { ratio: 7, i0: 1.2, i1: 0.05, it: 0.35, att: 0.002, sus: 0, dk: 0.6, rel: 1.4, air: 0.1, wet: 0.55, echo: 0.4, wow: 14 };
  /** 太空合唱（終極決戰主題的和弦）：每個和弦音（再加高八度）兩把走音的鋸齒波＋緩慢的合唱顫音，
   *  通過「啊」母音的三個共振峰（並聯的帶通濾波器），慢慢浮現的人聲感長音 */
  function mChoir(t, notes, beats, spb, v, single) {
    const dur = beats * spb, sum = ctx.createGain(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain(), oscs = [lfo];
    lfo.frequency.value = 4.6; lg.gain.value = 7; lfo.connect(lg); // 顫音 ±7 cents
    for (const m of single ? notes : notes.concat(notes.map(x => x + 12))) for (const det of [-10, 10]) { // single：不疊高八度（輕一半）
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = det;
      lg.connect(o.detune); o.connect(sum); oscs.push(o);
    }
    for (const [f, q, k] of [[750, 6, 1], [1150, 8, 0.55], [2600, 10, 0.22]]) {
      const b = ctx.createBiquadFilter(), bg = ctx.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; bg.gain.value = k;
      sum.connect(b); b.connect(bg); bg.connect(g);
    }
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + spb * 0.8);
    g.gain.setValueAtTime(v, t + dur - 0.1); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.35);
    route(g, 'm', 0, 0.55, 0.1);
    for (const o of oscs) { o.start(t); o.stop(t + dur + 0.4); }
  }
  /** 主音的持續低音（終局之戰）：正弦波＋低通的鋸齒波，每小節接力。頻率微調成「一小節剛好整數個週期」，
   *  接力時新舊兩段的相位一樣，交叉淡入淡出不會互相抵消（不會每小節「嗚」一下） */
  function mDrone(t, m, beats, spb, v) {
    const dur = beats * spb, f = Math.max(1, Math.round(hz(m) * dur)) / dur;
    const s = ctx.createOscillator(), w = ctx.createOscillator(), b = ctx.createBiquadFilter(), wg = ctx.createGain(), g = ctx.createGain();
    s.type = 'sine'; s.frequency.value = f; w.type = 'sawtooth'; w.frequency.value = f;
    b.type = 'lowpass'; b.frequency.value = 240; b.Q.value = 0.7; wg.gain.value = 0.6;
    s.connect(g); w.connect(b); b.connect(wg); wg.connect(g);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.2);
    g.gain.setValueAtTime(v, t + dur); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.2);
    route(g, 'm', 0, 0.15, 0);
    for (const o of [s, w]) { o.start(t); o.stop(t + dur + 0.25); }
  }
  /** 戰鼓（終局之戰）：比大鼓高的正弦波快速降音、長一點的尾巴，再加一點鼓皮的噪音 */
  function mTom(t, f, v) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(f * 1.6, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.09);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(v * 0.45, t + 0.1); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    o.connect(g); route(g, 'm', 0, 0.25, 0); o.start(t); o.stop(t + 0.52);
    mNoise(t, v * 0.25, 'bandpass', 900, 1, 0.05, 0, 0.1);
  }
  /** 上升音效（每 8 小節最後一小節的後兩拍，帶進下一段）：噪音通過慢慢升高的帶通濾波器 */
  function mRiser(t, dur, v) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.Q.value = 2.5;
    b.frequency.setValueAtTime(300, t); b.frequency.exponentialRampToValueAtTime(7000, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + dur * 0.95); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.04);
    s.connect(b); b.connect(g); route(g, 'm', 0, 0.35, 0);
    s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.08);
  }
  /** 太空 Pad：每個和弦音兩把走音的鋸齒波＋最高音高八度的正弦微光，濾波器被慢速 LFO 推著緩緩開合（像星雲在流動），殘響比較多 */
  function mSpacePad(t, notes, beats, spb, v, cut, pump) {
    const dur = beats * spb, b = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
    b.type = 'lowpass'; b.Q.value = 1.4; b.frequency.value = cut;
    lfo.frequency.value = 0.3; lg.gain.value = cut * 0.35; lfo.connect(lg); lg.connect(b.frequency);
    g.gain.setValueAtTime(0.0001, t);
    if (pump) for (let k = 0; k < beats; k++) { const tb = t + k * spb; g.gain.setValueAtTime(v * 0.2, tb); g.gain.linearRampToValueAtTime(v, tb + spb * 0.55); }
    else g.gain.linearRampToValueAtTime(v, t + 0.45);
    g.gain.setValueAtTime(v, t + dur - 0.06); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.4);
    const oscs = [lfo];
    for (const m of notes) for (const det of [-11, 11]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = det; o.connect(b); oscs.push(o); }
    { const a = ctx.createOscillator(), ag = ctx.createGain(); a.type = 'sine'; a.frequency.value = hz(notes[notes.length - 1] + 12); ag.gain.value = 1.2; a.connect(ag); ag.connect(g); oscs.push(a); } // 和弦最高音的高八度微光
    b.connect(g); route(g, 'm', 0, 0.5, 0.08);
    for (const o of oscs) { o.start(t); o.stop(t + dur + 0.45); }
  }
  /** 宇宙銅管（決戰主題的主旋律）：三把走音的鋸齒波，濾波器隨起音慢慢打開（老科幻電影的合成器銅管），從前一個音滑上來、延遲出現的顫音 */
  function mCosmicBrass(t, m, dur, v, pan, from) {
    const f = hz(m), b = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
    b.type = 'lowpass'; b.Q.value = 2.2;
    b.frequency.setValueAtTime(600, t); b.frequency.linearRampToValueAtTime(3600, t + 0.09); b.frequency.setTargetAtTime(2200, t + 0.1, 0.25);
    lfo.frequency.value = 5.2; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * 0.008, t + Math.min(0.45, dur)); lfo.connect(lg);
    const oscs = [-12, 0, 12].map(det => {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.detune.value = det;
      if (from !== undefined && from !== m) { o.frequency.setValueAtTime(hz(from), t); o.frequency.exponentialRampToValueAtTime(f, t + 0.045); } else o.frequency.setValueAtTime(f, t);
      lg.connect(o.frequency); o.connect(b); return o;
    });
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + Math.min(0.035, dur * 0.4)); g.gain.setTargetAtTime(v * 0.85, t + 0.05, 0.2);
    g.gain.setValueAtTime(v * 0.85, t + Math.max(0.06, dur - 0.02)); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.15);
    b.connect(g); route(g, 'm', pan, 0.36, 0.24);
    for (const x of oscs.concat([lfo])) { x.start(t); x.stop(t + dur + 0.2); }
  }
  /** 太空風琴（決戰主題疊在低八度）：正弦波的 8'、4'、2' 音栓＋顫音（tremolo），像在太空站裡迴盪的管風琴 */
  function mSpaceOrgan(t, m, dur, v, pan) {
    const f = hz(m), sum = ctx.createGain(), trem = ctx.createGain(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain(), oscs = [lfo];
    for (const [mul, vv] of [[1, 1], [2, 0.6], [4, 0.28]]) {
      const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'sine'; o.frequency.value = f * mul; og.gain.value = vv;
      o.connect(og); og.connect(sum); oscs.push(o);
    }
    trem.gain.value = 0.85; lfo.frequency.value = 5.8; lg.gain.value = 0.15; lfo.connect(lg); lg.connect(trem.gain);
    sum.connect(trem); trem.connect(g);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.03);
    g.gain.setValueAtTime(v, t + Math.max(0.05, dur - 0.03)); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.25);
    route(g, 'm', pan, 0.45, 0.12);
    for (const o of oscs) { o.start(t); o.stop(t + dur + 0.3); }
  }
  /* ---- 事件視界（工程模式的備選曲）的樂器 ---- */
  /** 特雷門琴（主旋律）：正弦波＋一點三角波，每個音都從前一個音滑過來（0.22 秒），慢慢加深的寬顫音，起音和收尾都很柔 */
  function mTheremin(t, m, dur, v, pan, from) {
    const f = hz(m), b = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
    b.type = 'lowpass'; b.frequency.value = 2400; b.Q.value = 0.5;
    lfo.frequency.value = 5.3; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * 0.011, t + Math.min(0.7, dur)); lfo.connect(lg);
    const oscs = [['sine', 1], ['triangle', 0.22]].map(([type, k]) => {
      const o = ctx.createOscillator(), og = ctx.createGain(); o.type = type; og.gain.value = k;
      if (from !== undefined && from !== m) { o.frequency.setValueAtTime(hz(from), t); o.frequency.exponentialRampToValueAtTime(f, t + 0.22); } else o.frequency.setValueAtTime(f, t);
      lg.connect(o.frequency); o.connect(og); og.connect(b); return o;
    });
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.14);
    g.gain.setValueAtTime(v, t + Math.max(0.15, dur - 0.05)); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.45);
    b.connect(g); route(g, 'm', pan, 0.45, 0.28);
    for (const x of oscs.concat([lfo])) { x.start(t); x.stop(t + dur + 0.5); }
  }
  /** 心跳：「咚—咚」兩下很低的悶聲（三角波往下滑、濾掉高頻，沒有鼓的「喀」聲），第二下輕一點 */
  function mHeart(t, v) {
    for (const [dt, k, f] of [[0, 1, 62], [0.3, 0.7, 55]]) {
      const t0 = t + dt, o = ctx.createOscillator(), b = ctx.createBiquadFilter(), g = ctx.createGain();
      o.type = 'triangle'; o.frequency.setValueAtTime(f * 1.5, t0); o.frequency.exponentialRampToValueAtTime(f, t0 + 0.06); o.frequency.exponentialRampToValueAtTime(f * 0.75, t0 + 0.3);
      b.type = 'lowpass'; b.frequency.value = 260; b.Q.value = 0.7;
      g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(v * k, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.32);
      o.connect(b); b.connect(g); route(g, 'm', 0, 0.12, 0); o.start(t0); o.stop(t0 + 0.34);
    }
  }
  /** 虛空的風聲：噪音通過帶通濾波器，頻率慢慢升上去再降下來，音量跟著浮現再散掉 */
  function mBreath(t, dur, v, pan) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.Q.value = 4;
    b.frequency.setValueAtTime(380, t); b.frequency.exponentialRampToValueAtTime(1300, t + dur * 0.5); b.frequency.exponentialRampToValueAtTime(500, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + dur * 0.45); g.gain.linearRampToValueAtTime(0.0001, t + dur);
    s.connect(b); b.connect(g); route(g, 'm', pan, 0.5, 0);
    s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  }
  /** 玻璃般的高音（寂靜的小節）：兩個差幾 cents 的正弦波（慢慢地「嗡嗡」互相干擾）＋ 2.76 倍的不和諧泛音，浮出來又消失，像耳鳴、像摩擦玻璃杯 */
  function mGlass(t, m, dur, v, pan) {
    const f = hz(m), g = ctx.createGain(), oscs = [];
    for (const [mul, k, det] of [[1, 1, 0], [1, 0.6, 7], [2.76, 0.18, 0]]) {
      const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'sine'; o.frequency.value = f * mul; o.detune.value = det; og.gain.value = k;
      o.connect(og); og.connect(g); oscs.push(o);
    }
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + dur * 0.4); g.gain.linearRampToValueAtTime(0.0001, t + dur);
    route(g, 'm', pan, 0.6, 0.3);
    for (const o of oscs) { o.start(t); o.stop(t + dur + 0.05); }
  }
  /** 高音弦樂的顫音：小二度的兩個音（每個兩把走音的鋸齒波）、每秒 9 下的音量顫動，整段漸強、同時往下滑半音（被黑洞往下拉），最後突然收掉 */
  function mTremolo(t, notes, dur, v) {
    const b = ctx.createBiquadFilter(), trem = ctx.createGain(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain(), oscs = [lfo];
    b.type = 'lowpass'; b.frequency.value = 3000; b.Q.value = 0.7;
    trem.gain.value = 0.6; lfo.frequency.value = 9; lg.gain.value = 0.4; lfo.connect(lg); lg.connect(trem.gain);
    for (const m of notes) for (const det of [-8, 8]) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.detune.value = det;
      o.frequency.setValueAtTime(hz(m), t); o.frequency.exponentialRampToValueAtTime(hz(m - 1), t + dur);
      o.connect(b); oscs.push(o);
    }
    b.connect(trem); trem.connect(g);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + dur * 0.94); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.05);
    route(g, 'm', 0, 0.5, 0);
    for (const o of oscs) { o.start(t); o.stop(t + dur + 0.1); }
  }
  /** 低音銅管的漸強（首領戰）：根音、五度、八度的鋸齒波，濾波器跟著音量一起慢慢打開，整小節由弱到強再收掉 */
  function mSwell(t, m, dur, v) {
    const b = ctx.createBiquadFilter(), g = ctx.createGain(), oscs = [];
    b.type = 'lowpass'; b.Q.value = 1.5; b.frequency.setValueAtTime(180, t); b.frequency.exponentialRampToValueAtTime(1100, t + dur * 0.9);
    for (const k of [0, 7, 12]) for (const det of [-7, 7]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m + k); o.detune.value = det; o.connect(b); oscs.push(o); }
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + dur * 0.9); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.25);
    b.connect(g); route(g, 'm', 0, 0.35, 0);
    for (const o of oscs) { o.start(t); o.stop(t + dur + 0.3); }
  }
  function mNoise(t, v, type, f, q, decay, pan, wet) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q;
    const g = ctx.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    s.connect(b); b.connect(g); route(g, 'm', pan, wet, 0);
    s.start(t, Math.random() * 1.5); s.stop(t + decay + 0.02);
  }
  /** 大鼓：正弦波快速降音＋一點點起音的「喀」聲 */
  function mKick(t, v) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(170, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.1);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(v * 0.5, t + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
    o.connect(g); route(g, 'm', 0, 0, 0); o.start(t); o.stop(t + 0.36);
    mNoise(t, v * 0.16, 'highpass', 2600, 0.7, 0.012, 0, 0);
  }
  /** 拍手：三下很快的噪音（拍手的層次）＋一段尾音 */
  function mClap(t, v) {
    for (const [dt, k] of [[0, 1], [0.012, 0.8], [0.024, 0.65]]) mNoise(t + dt, v * k, 'bandpass', 1450, 1.2, 0.02, 0.04, 0);
    mNoise(t + 0.03, v * 0.6, 'bandpass', 1300, 0.9, 0.2, 0.04, 0.3);
  }
  function mSnare(t, v) {
    mNoise(t, v, 'bandpass', 2000, 0.7, 0.15, 0.05, 0.2);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(240, t); o.frequency.exponentialRampToValueAtTime(170, t + 0.06);
    g.gain.setValueAtTime(v * 0.5, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    o.connect(g); route(g, 'm', 0, 0.1, 0); o.start(t); o.stop(t + 0.1);
  }
  const mHat = (t, v, open, pan) => mNoise(t, v, 'highpass', 8200, 0.6, open ? 0.22 : 0.035, pan || 0.18, 0);
  const mCrash = (t, v) => mNoise(t, v, 'highpass', 5000, 0.4, 1.6, -0.12, 0.4);

  // 終極決戰主題各聲部的音量（整體響度對齊決戰主題）
  const FIN = { choir1: 0.027, choir2: 0.033, pad0: 0.011, pad1: 0.006, hit: 0.04, bass: [0.19, 0.17, 0.14], lead: 0.044, shine: 0.026, organ: 0.034, arp1: 0.016,
    doom0: 0.045, doom1: 0.04, riser0: 0.026, riser1: 0.04, crash: [0.05, 0.06] };
  // 終局之戰各聲部的音量（整體響度對齊決戰主題）
  const LAST = { pad0: 0.012, pad1: 0.011, organ0: 0.024, hit: 0.04, ost1: 0.03, ost2: 0.026, bass: [0.18, 0.18, 0.16],
    organLead: 0.05, lowBrass: 0.032, brass: 0.028, drone: [0.05, 0.045, 0.04], kick: 0.54, tom: [0.3, 0.26, 0.22] }; // 首領戰的低音鼓四下連打，尾巴會疊在一起：小聲一點
  // 事件視界各聲部的音量（[建造中, 波次中, 首領戰]）：沒有鼓組和貝斯，整體比其他關卡的音樂安靜
  const HOR = { drone: [0.05, 0.05, 0.048], pad: 0.02, choir: [0, 0.034, 0.042], box: 0.1, lead: [0, 0.09, 0.1], organ: 0.026,
    heart: [0, 0.3, 0.36], doom: [0.036, 0.04, 0.046], breath: [0.026, 0.028, 0.032], trem: [0, 0.014, 0.018], glass: 0.016, swell: 0.036 };
  /** 事件視界的編曲（拿來當主選單音樂的話照建造中）：sched(第幾個 16 分音符, 時間) 把那一格的聲音排進目前的 ctx。
   *  每個聲音都在一小節＋0.6 秒內結束（合成時排好的節點過了這段時間就斷開），喪鐘、風聲、音樂盒的長度都算過 */
  function horizonSched(song, root, spb, L, mel, into) {
    const s16 = spb / 4, nBars = song.chords.length, lv = Math.max(0, L), V = HOR;
    // 喪鐘、音樂盒的餘音跟著速度縮放：在工程模式調成比較快的速度時，也一樣在一小節＋0.6 秒內響完（不會響到一半被斷開、發出爆音）
    const BELL = Object.assign({}, FM_DOOM, { dk: Math.min(FM_DOOM.dk, spb * 1.1), rel: spb * 2.5 });
    const BOX = Object.assign({}, FM_BOX, { dk: Math.min(FM_BOX.dk, spb * 0.9), rel: Math.min(FM_BOX.rel, spb * 2 + 0.5) });
    return function sched(st, t) {
      const bi = Math.floor(st / 16) % nBars, s = st % 16, c = song.chords[bi];
      const quiet = bi % 8 === 7; // 第 8、16 小節：寂靜
      if (s === 0) {
        // 主音的持續低音（寂靜的小節小聲一點）；和弦：建造中是很暗的 Pad，戰鬥中換成低聲合唱（不疊 Pad：合唱已經很厚，
        // 這首歌一圈 53 秒，少一層整小節的長音合成快很多），首領戰在樂句後半加低音銅管的漸強；寂靜的小節沒有和弦，只在第 2 拍浮出一聲玻璃般的高音
        mDrone(t, into(root, 36), 4, spb, V.drone[lv] * (quiet ? 0.7 : 1));
        if (quiet) mGlass(t + spb, into(root + c.r + 7, 86), spb * 3, V.glass, bi === 7 ? 0.3 : -0.3);
        else {
          const tones = [c.r, c.r + (c.q === 'm' ? 3 : 4), c.r + 7].concat(c.add === undefined ? [] : [c.r + c.add]);
          const voice = tones.map(x => into(root + x, 50)).sort((a, b) => a - b); // D3～C#4：低而暗
          if (lv === 0) mSpacePad(t, voice, 4, spb, V.pad, 750, false);
          else mChoir(t, voice.map(m => m + 12), 4, spb, V.choir[lv], true); // 合唱高八度（D4～C#5 的「啊」比較清楚）、不再疊八度
          if (lv === 2 && bi % 4 >= 2) mSwell(t, into(root + c.r, 38), spb * 4, V.swell);
        }
        // 遠方的喪鐘：建造中每 8 小節、戰鬥中每 4 小節、首領戰每 2 小節（鐘聲自己會衰減，一拍半＋兩拍半的尾巴＝剛好一小節）
        if (bi % [8, 4, 2][lv] === 0) mFM(t, into(root, 43), spb * 1.5, V.doom[lv], 0, BELL);
        // 高音弦樂的顫音：整小節漸強、往下滑，下一小節一開始突然收掉（戰鬥中在寂靜的小節之前，首領戰每個樂句的第 3 小節）
        if ((lv === 1 && (bi === 6 || bi === 14)) || (lv === 2 && bi % 4 === 2)) { const m = into(root + c.r, 74); mTremolo(t, [m, m + 1], spb * 4, V.trem[lv]); }
      }
      // 虛空的風聲：每兩小節從第 3 拍開始、持續一小節，左右交替
      if (s === 8 && bi % 2 === 1) mBreath(t, spb * 4, V.breath[lv], bi % 4 === 1 ? -0.45 : 0.45);
      // 很慢的心跳：戰鬥中每小節一下、首領戰每兩拍一下（寂靜的小節也在跳）
      if (lv >= 1 && (s === 0 || (lv === 2 && s === 8))) mHeart(t, V.heart[lv]);
      // 主旋律：建造中是走音的音樂盒（高八度），戰鬥中是特雷門琴（從前一個音滑過來），首領戰疊低八度的太空風琴
      const n = mel.get(st % (nBars * 16));
      if (n) {
        const m = root + n.n, dur = n.len * s16;
        if (lv === 0) mFM(t, m + 12, Math.min(dur, spb * 2), V.box, 0.1, BOX); // 音樂盒的音自己會衰減：長音也最多響兩拍＋尾巴
        else {
          mTheremin(t, m, dur, V.lead[lv], 0.06, root + n.p);
          if (lv === 2) mSpaceOrgan(t, m - 12, dur * 0.95, V.organ, -0.12);
        }
      }
    };
  }
  /** 編曲：回傳 sched(第幾個 16 分音符, 時間)，把那一格的音符排進目前的 ctx（L = 強度；主選單 -1） */
  function arrange(cfg, L) {
    const song = SONGS[cfg.song] || SONGS.battle, root = cfg.root || 57;
    const spb = 60 / (cfg.tempo || 122), s16 = spb / 4, nBars = song.chords.length;
    const mel = new Map();
    song.melody.forEach((bar, bi) => bar.forEach(([st, len, n]) => mel.set(bi * 16 + st, { len, n })));
    // 每個旋律音記住前一個音（循環到開頭時接最後一個音）：太空音色從前一個音滑上來
    const mk = [...mel.keys()].sort((a, b) => a - b);
    mk.forEach((k, i) => { mel.get(k).p = mel.get(mk[(i + mk.length - 1) % mk.length]).n; });
    const into = (m, lo) => { while (m < lo) m += 12; while (m >= lo + 12) m -= 12; return m; };
    if (song.style === 'horizon') return horizonSched(song, root, spb, L, mel, into);
    return function sched(st, t) {
      const bi = Math.floor(st / 16) % nBars, s = st % 16, c = song.chords[bi];
      const tri = [c.r, c.r + (c.q === 'm' ? 3 : 4), c.r + 7].map(x => root + x);
      const voice = tri.map(m => into(m, 55)).sort((a, b) => a - b);   // 和弦音放在 G3～F#4 一帶
      const fill = bi % 8 === 7;                                         // 每 8 小節最後一小節加過門
      const epic = song.style === 'epic';                                // 決戰主題：奔馳貝斯、搖滾鼓、銅管強音
      const finale = song.style === 'finale';                            // 終極決戰主題（第一版）：太空合唱、16 分音符貝斯、雙大鼓、喪鐘
      const last = song.style === 'last';                                // 終局之戰：太空管風琴、頑固音型、戰鼓
      const space = L >= 0 && song.tone !== 'classic';                   // 遊戲中用太空音色（主選單與「原本的音色」版本不用）
      // Pad（每小節一個和弦；舞曲風格在戰鬥中跟著拍子「呼吸」，決戰主題是厚實的長音）
      // 遊戲中是緩緩流動的太空 Pad（音量比原本的鋸齒波 Pad 稍低：多了高八度的微光），主選單維持原本的 Pad
      if (s === 0) {
        if (last && space) {
          // 終局之戰：太空 Pad；建造中再加太空管風琴的和弦（陰森的大教堂）。戰鬥中不加：主旋律已經疊了管風琴，
          // 而且和弦的管風琴整小節都在響（每個音十幾個節點），合成會慢一倍
          mSpacePad(t, voice, 4, spb, L === 0 ? LAST.pad0 : LAST.pad1, L === 2 ? 1600 : 1100, false); // 濾波器收得比較暗
          if (L === 0) for (const m of voice) mSpaceOrgan(t, m, spb * 4 - 0.05, LAST.organ0, 0);
        } else if (finale && space) {
          // 終極決戰主題：建造中是暗一點的太空 Pad；戰鬥中太空合唱，底下墊一層小聲的 Pad
          if (L >= 1) { mChoir(t, voice, 4, spb, L === 2 ? FIN.choir2 : FIN.choir1); mSpacePad(t, voice, 4, spb, FIN.pad1, 1500, false); }
          else mSpacePad(t, voice, 4, spb, FIN.pad0, 1300, false);
        } else if (space) mSpacePad(t, voice, 4, spb, 0.011 + 0.0015 * L, L === 2 ? 2600 : 1900, !epic);
        else mPad(t, voice, 4, spb, L < 0 ? 0.016 : 0.014 + 0.002 * Math.max(0, L), L === 2 ? 2600 : 1900, L >= 0 && !epic);
      }
      if (last) {
        // 終局之戰：首領戰每小節第 1 拍的銅管強音（其他時候交給頑固音型，不要太滿）
        if (L === 2 && s === 0) mHit(t, into(root + c.r, 48), LAST.hit, spb * 1.5);
      } else if (finale) {
        // 銅管強音：每小節第 1 拍（首領戰再加第 3 拍）
        if (L >= 1 && (L === 2 ? [0, 8] : [0]).includes(s)) mHit(t, into(root + c.r, 48), FIN.hit, s === 0 ? spb * 1.5 : spb * 0.9);
      } else if (epic) {
        // 銅管強音：落在第 1 拍與第 3 拍後半（切分），首領戰再加第 2 拍後半
        if (L >= 1 && (L === 2 ? [0, 6, 10] : [0, 10]).includes(s)) mHit(t, into(root + c.r, 48), L === 2 ? 0.05 : 0.044, s === 0 ? spb * 1.2 : spb * 0.7);
      } else if ((L >= 1 ? [2, 6, 10, 14] : [6, 14]).includes(s)) {
        // 和弦短刷：戰鬥中每個反拍，建造中與主選單只在第 2、4 拍的後半（遊戲中是晶體短和弦，主選單維持合成器）
        const sv = L >= 1 ? 0.036 + 0.006 * (L - 1) : 0.028, sp = s % 8 === 2 ? -0.2 : 0.2;
        if (space) for (const m of voice) mFM(t, m + 12, s16 * 1.1, sv * 0.85, sp, FM_STAB);
        else mStab(t, voice.map(m => m + 12), sv, sp);
      }
      // 貝斯：建造中 / 主選單是穩定的根音；舞曲風格跟著 3-3-2 切分加八度跳動、首領戰八分音符八度彈跳；
      // 決戰主題是「噠噠咚」的奔馳節奏（每拍 8 分＋兩個 16 分），首領戰最後一下跳八度
      const rb = into(root + c.r, 33);
      const gallop = oct => [0, 4, 8, 12].flatMap(b => [[b, 2, 0], [b + 2, 1, 0], [b + 3, 1, oct]]);
      // 主音的持續低音（終局之戰）：和弦怎麼換，底下一直是 D（遇到 Eb、Ab 和弦時是小二度、三全音，最不安）
      if (last && s === 0) mDrone(t, into(root, 36), 4, spb, LAST.drone[Math.max(0, L)]);
      // 頑固音型（終局之戰）：根音、五度、小六度、五度（驚悚配樂常用的威脅感）不停循環的弦樂式短音，左右交替（戰鬥中八分音符、首領戰 16 分音符）
      if (last && L >= 1 && (L === 2 || s % 2 === 0)) {
        const k = [0, 7, 8, 7][(L === 2 ? s : s >> 1) % 4];
        mStab(t, [into(root + c.r, 43) + k], L === 2 ? LAST.ost2 : LAST.ost1, s % 4 < 2 ? -0.25 : 0.25);
      }
      // 終局之戰：建造中全音符、戰鬥中四分音符（第 4 拍後半跳八度）、首領戰八分音符的八度跳動
      // 終極決戰主題：建造中長音、戰鬥中八分音符（第 2、4 拍的後半跳八度）、首領戰一直推進的 16 分音符
      const BP = last ? (L <= 0 ? [[0, 16, 0]] : L === 1 ? [[0, 4, 0], [4, 4, 0], [8, 4, 0], [12, 2, 0], [14, 2, 12]]
        : [[0, 2, 0], [2, 2, 12], [4, 2, 0], [6, 2, 12], [8, 2, 0], [10, 2, 12], [12, 2, 0], [14, 2, 12]])
        : finale ? (L <= 0 ? [[0, 12, 0], [12, 4, 12]] : L === 1 ? [[0, 2, 0], [2, 2, 0], [4, 2, 12], [6, 2, 0], [8, 2, 0], [10, 2, 0], [12, 2, 12], [14, 2, 0]]
        : Array.from({ length: 16 }, (_, k) => [k, 1, k % 4 === 2 ? 12 : 0]))
        : L <= 0 ? (epic ? [[0, 8, 0], [8, 8, 0]] : [[0, 6, 0], [6, 2, 0], [8, 6, 0], [14, 2, 12]])
        : epic ? gallop(L === 2 ? 12 : 0)
          : L === 1 ? [[0, 3, 0], [3, 3, 0], [6, 2, 12], [8, 3, 0], [11, 3, 0], [14, 2, 12]]
            : [[0, 2, 0], [2, 2, 12], [4, 2, 0], [6, 2, 12], [8, 2, 0], [10, 2, 12], [12, 2, 0], [14, 2, 12]];
      for (const [bs, len, o] of BP) if (bs === s) mBass(t, rb + o, len * s16 * 0.9, L < 0 ? 0.17 : finale ? FIN.bass[L] : last ? LAST.bass[L] : 0.19);
      // 主旋律：主選單柔和的合成器；
      // 戰鬥主題（晶體）= 建造中星光鈴、戰鬥中晶體合成器（從前一個音滑上來，首領戰疊低八度）；
      // 決戰主題（科幻）= 建造中星雲撥弦、戰鬥中宇宙銅管＋低八度的太空風琴
      const n = mel.get((st % (nBars * 16)));
      if (n) {
        const m = root + n.n, dur = n.len * s16 * 0.92, from = root + n.p;
        if (L < 0) mLead(t, m, dur, 0.085, 0.06, true);
        else if (!space) { // 原本的音色：建造中鈴聲、戰鬥中明亮的主音，首領戰與決戰主題疊低八度
          if (L === 0) mBell(t, m, dur, 0.05, 0.08);
          else {
            mLead(t, m, dur, 0.075, 0.06, false);
            if (L === 2 || epic) mLead(t, m - 12, dur, epic ? 0.045 : 0.04, -0.12, false);
          }
        }
        else if (L === 0) mFM(t, m, dur, epic || finale ? 0.07 : 0.065, 0.08, epic || finale ? FM_NEBULA : FM_BELL);
        else if (last) {
          // 終局之戰：管風琴的主旋律（大教堂的陰森感）＋低八度的宇宙銅管，首領戰再加銅管齊奏
          mSpaceOrgan(t, m, dur, LAST.organLead, 0.06);
          mCosmicBrass(t, m - 12, dur, LAST.lowBrass, -0.12, from - 12);
          if (L === 2) mCosmicBrass(t, m, dur, LAST.brass, 0.1, from);
        } else if (finale) {
          // 終極決戰主題：宇宙銅管的主旋律＋高八度的晶體微光，首領戰再疊低八度的太空風琴
          mCosmicBrass(t, m, dur, FIN.lead, 0.06, from);
          mFM(t, m + 12, dur, FIN.shine, -0.1, Object.assign({ from: from + 12 }, FM_LEAD));
          if (L === 2) mSpaceOrgan(t, m - 12, dur, FIN.organ, -0.12);
        } else if (epic) {
          mCosmicBrass(t, m, dur, 0.046, 0.06, from);
          mSpaceOrgan(t, m - 12, dur, 0.04, -0.12);
        } else {
          mFM(t, m, dur, 0.1, 0.06, Object.assign({ from }, FM_LEAD));
          if (L === 2) mFM(t, m - 12, dur, 0.055, -0.12, Object.assign({ from: from - 12 }, FM_LOW));
        }
      }
      // 琶音：主選單八分音符、首領戰十六分音符（終極決戰主題在波次中也有小聲的 16 分音符琶音）
      if ((L < 0 || L === 2 || (finale && L === 1)) && !last) { // 終局之戰用頑固音型，不加琶音
        const arp = [voice[0] + 12, voice[1] + 12, voice[2] + 12, voice[0] + 24];
        const AP = L < 0 ? [0, 1, 2, 3, 2, 1, 2, 1] : [0, 1, 2, 3, 1, 2, 3, 2, 0, 1, 2, 3, 2, 3, 2, 1];
        if (L >= 1) { if (space) mFM(t, arp[AP[s]], s16 * 0.9, L === 2 ? 0.03 : FIN.arp1, s % 2 ? 0.35 : -0.35, FM_PLUCK); else mPluck(t, arp[AP[s]], 0.026, s % 2 ? 0.35 : -0.35); } // 首領戰琶音（太空音色是晶體撥弦）
        else if (s % 2 === 0) mPluck(t, arp[AP[s >> 1]], 0.022, (s >> 1) % 2 ? 0.35 : -0.35);
      }
      // 喪鐘（終極決戰主題）：建造中每 4 小節、戰鬥中每 2 小節敲一下；上升音效：每 8 小節最後一小節的後兩拍
      if (finale && s === 0 && bi % (L >= 1 ? 2 : 4) === 0) mFM(t, into(root, 43), spb * 4, L >= 1 ? FIN.doom1 : FIN.doom0, 0, FM_DOOM);
      if (finale && fill && s === 8) mRiser(t, spb * 2 - s16, L >= 1 ? FIN.riser1 : FIN.riser0); // 在下一段的第一拍之前收掉（不跟鈸、大鼓疊在一起）
      // 鼓組
      if (last) {
        if (L <= 0) {
          // 建造中：半速的戰鼓「咚——咚」
          if (s === 0) { mKick(t, 0.42); mTom(t, 65, LAST.tom[0]); }
          if (s === 8) mTom(t, 82, LAST.tom[0] * 0.8);
          if (s % 4 === 2) mHat(t, 0.025);
        } else {
          // 戰鬥中：大鼓「咚、咚咚」（首領戰每拍），小鼓在 2、4 拍；每小節最後的低音鼓往下走（戰鬥中兩下、首領戰四下），八分（首領戰 16 分）的鈸
          if (L === 2 ? (s % 4 === 0 || s === 6) : (s === 0 || s === 8 || s === 10)) mKick(t, LAST.kick);
          if (s === 4 || s === 12) { mSnare(t, 0.15); mClap(t, 0.07); }
          if (L === 2 ? s >= 12 : s >= 14) mTom(t, [118, 100, 84, 70][s - 12], LAST.tom[L]);
          if (L === 2 || s % 2 === 0) mHat(t, s % 4 === 0 ? 0.042 : 0.028, false, 0.2);
          if (fill && s >= 8 && s % 2 === 0) mSnare(t, 0.07 + (s - 8) * 0.012);
          if (bi % 4 === 0 && s === 0) mCrash(t, L === 2 ? 0.065 : 0.05);
        }
      } else if (finale) {
        if (L <= 0) {
          // 建造中：心跳「咚、咚」
          if (s === 0 || s === 8) mKick(t, 0.44);
          if (s === 3 || s === 11) mKick(t, 0.28);
          if (s === 12) mClap(t, 0.08);
          if (s % 4 === 2) mHat(t, 0.03);
        } else {
          // 戰鬥中：四拍大鼓＋小鼓在 2、4 拍、八分音符的鈸；首領戰：八分音符的雙大鼓（每拍最後再補 16 分音符）、16 分音符的鈸、小鼓的裝飾音
          if (L === 2 ? s % 2 === 0 : (s % 4 === 0 || s === 14)) mKick(t, L === 2 ? 0.48 : 0.54);
          if (L === 2 && (s === 13 || s === 15)) mKick(t, 0.32); // 雙大鼓補的 16 分音符：輕一點（重音留在拍點上）
          if (s === 4 || s === 12) { mSnare(t, 0.15); mClap(t, 0.08); }
          if (L === 2 && s === 14) mSnare(t, 0.06);
          if (L === 2 || s % 2 === 0) mHat(t, s % 4 === 0 ? 0.045 : 0.03, false, 0.2);
          if (fill && s >= 8 && (L === 2 || s % 2 === 0)) mSnare(t, 0.07 + (s - 8) * 0.012);
          if (bi % 4 === 0 && s === 0) mCrash(t, FIN.crash[L - 1]);
        }
      } else if (L < 0 || L === 0) {
        if (s === 0 || s === 8) mKick(t, L < 0 ? 0.42 : 0.46);
        if (s === 4 || s === 12) mClap(t, L < 0 ? 0.1 : 0.12);
        if (s % 4 === 2) mHat(t, 0.045);
        if (fill && s >= 12 && L === 0) mSnare(t, 0.05 + (s - 12) * 0.02);
      } else if (epic) {
        // 搖滾鼓：大鼓在 1、2 拍後半、3 拍（首領戰再加 3 拍後半的 16 分與第 4 拍後半），小鼓在 2、4 拍，八分音符的鈸
        if ((L === 2 ? [0, 6, 8, 11, 14] : [0, 6, 8]).includes(s)) mKick(t, 0.56);
        if (s === 4 || s === 12) { mSnare(t, 0.15); mClap(t, 0.08); }
        if (L === 2 || s % 2 === 0) mHat(t, s % 4 === 0 ? 0.045 : 0.032, false, 0.2);
        if (fill && s >= 8 && s % 2 === 0) mSnare(t, 0.08 + (s - 8) * 0.012);
        if (bi % 8 === 0 && s === 0) mCrash(t, L === 2 ? 0.07 : 0.05);
      } else {
        if (s % 4 === 0 || (L === 2 && s === 14)) mKick(t, 0.55);
        if (s === 4 || s === 12) mClap(t, 0.2);
        if (s % 4 === 2) mHat(t, 0.06, true, -0.15);                    // 反拍開放鈸＝舞曲的「動次」感
        else if (L === 2 || s % 2 === 0) mHat(t, s % 2 ? 0.028 : 0.04, false, 0.2);
        if (fill && s >= 12) mSnare(t, 0.07 + (s - 12) * 0.03);
        if (L === 2 && bi % 8 === 0 && s === 0) mCrash(t, 0.06);
      }
    };
  }

  /* ---------- 背景音樂的播放 ----------
   * 以前是主執行緒每 50ms 即時排音符（只往前排 0.3 秒）：遊戲一卡（編譯著色器、建模型、產生貼圖、GC）音樂就斷。
   * 現在每首歌（每個強度各一份）先用 OfflineAudioContext 在背景執行緒合成成一段可以無縫循環的音檔，
   * 播放時是循環的 AudioBufferSourceNode，完全交給音訊執行緒 → 主執行緒怎麼卡，音樂都不會斷；
   * 也省掉每秒上百個即時合成的節點。三個強度的音檔一樣長、同時循環，切換強度＝在下一個小節線交叉淡入淡出。 */
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const TAIL = 2.5;            // 多合成 2.5 秒的尾巴（回音、延音），加回開頭 → 循環的接縫聽不出來
  const songCache = new Map(); // 已合成的歌（最多留 2 首：主選單＋目前的關卡；戰鬥曲每個強度約 20 MB，首領戰用到才合成）
  let player = null;           // 目前播放（或合成中）的歌
  let rendering = 0;           // 正在背景合成的份數（自動畫質在這段時間先不判斷：暫時的 CPU 負載不該變成永久降級）
  const songKey = cfg => JSON.stringify({ song: cfg.song, root: cfg.root, tempo: cfg.tempo, menu: !!cfg.menu });
  function songEntry(cfg) {
    const key = songKey(cfg);
    let e = songCache.get(key);
    if (e) songCache.delete(key);
    else {
      const song = SONGS[cfg.song] || SONGS.battle, spb = 60 / (cfg.tempo || 122), nBars = song.chords.length;
      const loopN = Math.round(nBars * 4 * spb * ctx.sampleRate);
      e = { key, cfg: Object.assign({}, cfg), spb, nBars, loopN, loopSec: loopN / ctx.sampleRate, bufs: {}, pend: {} };
    }
    songCache.set(key, e); // 放到最後＝最近用過
    for (const k of songCache.keys()) if (songCache.size > 2 && k !== key && !(player && player.e.key === k)) songCache.delete(k);
    return e;
  }
  /** 合成一首歌的某個強度（非同步）。樂器函式照舊，只是排音符時把 ctx 與音樂匯流排暫時換成離線的 */
  function renderLevel(e, L) {
    if (e.bufs[L]) return Promise.resolve(e.bufs[L]);
    if (e.pend[L]) return e.pend[L];
    const sr = ctx.sampleRate, tailN = Math.round(TAIL * sr), s16 = e.spb / 4, bar = e.spb * 4, steps = e.nBars * 16;
    // 合成出 3 個聲道：0、1 = 乾訊號（含回音）、2 = 送殘響的訊號。殘響不在這裡算（2.6 秒的捲積是合成時最貴的部分），
    // 播放時把第 3 聲道接到本來就在跑的即時殘響（音效也用同一個），聽起來跟以前一樣
    const oc = new OAC(3, e.loopN + tailN, sr);
    const mg = oc.createChannelMerger(3); mg.connect(oc.destination);
    const out = oc.createGain(), sp = oc.createChannelSplitter(2);
    out.channelCount = 2; out.channelCountMode = 'explicit'; // 單聲道的音（沒有聲像）跟以前一樣左右各一份
    out.connect(sp); sp.connect(mg, 0, 0); sp.connect(mg, 1, 1);
    const wet = oc.createGain(); wet.channelCount = 1; wet.channelCountMode = 'explicit'; wet.connect(mg, 0, 2);
    const d = oc.createDelay(2.0), dT = oc.createBiquadFilter(), dF = oc.createGain();
    d.delayTime.value = Math.min(1.9, e.spb * 0.75); dT.type = 'lowpass'; dT.frequency.value = 3200; dF.gain.value = 0.3;
    d.connect(dT); dT.connect(dF); dF.connect(d); dF.connect(out);
    const sched = arrange(e.cfg, e.cfg.menu ? -1 : L);
    let st = 0;
    const groups = [], sh = new Map(), beat = e.spb, ahead = beat * 2, keepFor = bar + 0.6;
    const build = upto => {
      const t0 = performance.now(), keep = [ctx, music, musicWet, dly];
      ctx = oc; music = out; musicWet = wet; dly = d; outs = []; shared = sh;
      try { for (; st < steps && st * s16 < upto; st++) sched(st, st * s16); } finally {
        groups.push({ t: upto, n: outs }); outs = null; shared = null;
        [ctx, music, musicWet, dly] = keep; stats.buildMs += performance.now() - t0;
      }
    };
    // 一次只排兩拍的音符，合成到下一拍時再補；最長的音（Pad 一整小節＋釋音）播完的就斷開（同時存在的節點少，合成快很多）
    build(ahead);
    if (typeof oc.suspend === 'function') {
      for (let k = 1; (k - 1) * beat + ahead < e.loopSec; k++) oc.suspend(k * beat).then(() => {
        const now = k * beat;
        try {
          while (groups.length && groups[0].t + keepFor < now) for (const x of groups.shift().n) x.disconnect();
          build(now + ahead);
        } finally { oc.resume(); } // 就算排音符出錯也要繼續，否則合成會永遠停在這裡
      });
    } else build(Infinity);
    const t0 = performance.now();
    rendering++;
    const pr = oc.startRendering().then(buf => {
      // 超過一圈的尾巴（回音、延音、送殘響的訊號）加回開頭：循環播放時接縫跟一直彈下去一樣。
      // 直接改在合成結果上（播放時 loopEnd 設在一圈的長度，後面那段尾巴不會再播），不用另外複製 10 MB 的音檔
      for (let c = 0; c < buf.numberOfChannels; c++) { const dd = buf.getChannelData(c); for (let i = 0; i < tailN; i++) dd[i] += dd[e.loopN + i]; }
      e.bufs[L] = buf; delete e.pend[L];
      rendering--; stats.renders++; stats.renderMs += performance.now() - t0;
      return buf;
    }, err => { rendering--; delete e.pend[L]; throw err; });
    e.pend[L] = pr;
    return pr;
  }
  const levelsOf = p => (p.menu ? [-1] : [0, 1, 2]);
  const wantLevel = p => (p.menu ? -1 : intensity);
  /** 接上已合成好的強度，再依優先順序合成還沒有的（目前要的強度先；一次只合成一份，不跟遊戲搶 CPU）。
   *  即時合成頂著的時候，要等「即時合成正在播的強度」好了才交棒，交棒那一刻強度才不會跳 */
  function pump(p) {
    if (player !== p) return;
    const e = p.e;
    for (const L of [wantLevel(p)].concat(levelsOf(p))) if (e.bufs[L] && !p.srcs[L] && (p.gate || !p.live || L === p.live.L)) attach(p, L);
    if (p.busy) return;
    // 首領戰（強度 2）等真的需要時才合成：開局少合成一份，不跟遊戲搶 CPU；還沒好之前先維持波次中的音樂
    const next = (p.menu ? [-1] : [wantLevel(p), 1, 0]).find(L => !e.bufs[L]);
    if (next === undefined) return;
    p.busy = true;
    renderLevel(e, next).then(() => { p.busy = false; pump(p); }, err => { p.busy = false; console.warn('音樂合成失敗', err); });
  }
  /** 合成好的強度接上播放：第一份 → 開始播放（淡出上一首）；之後的 → 對齊同一個起點、音量 0 待命 */
  function attach(p, L) {
    const e = p.e, now = ctx.currentTime;
    const tri = n => { n.channelCount = 3; n.channelCountMode = 'explicit'; n.channelInterpretation = 'discrete'; return n; };
    if (!p.gate) {
      p.level = L;
      // 3 聲道的音檔：前兩個聲道 → 音樂匯流排、第 3 聲道 → 即時殘響
      p.gate = tri(ctx.createGain()); p.gate.gain.value = 0;
      const sp = ctx.createChannelSplitter(3), mg = ctx.createChannelMerger(2);
      p.gate.connect(sp); sp.connect(mg, 0, 0); sp.connect(mg, 1, 1); mg.connect(music); sp.connect(musicWet, 2);
      p.outs = [sp, mg];
      if (p.live) {
        // 冷啟動時先用即時合成頂著的：在下一個小節線（已經排好的音符之後）交給音檔，時間軸沿用即時合成的起點 → 聽不出來換過
        const lv = p.live, bar = e.loopSec / e.nBars;
        const tb = lv.T0 + Math.ceil((Math.max(lv.nextT, now + 0.15) - lv.T0) / bar) * bar;
        lv.handoff = tb; p.t0 = lv.T0;
        p.gate.gain.setTargetAtTime(1, tb, 0.004);
        for (const b of [lv.dry, lv.wet]) b.gain.setTargetAtTime(0, tb, 0.004);
        setTimeout(() => stopLive(p, tb), (tb - now) * 1000 + 200);
      } else { p.t0 = now + 0.05; p.gate.gain.setTargetAtTime(1, p.t0, 0.04); }
      if (p.prev) { fadeOut(p.prev); p.prev = null; }
    }
    const src = ctx.createBufferSource(), g = tri(ctx.createGain());
    src.buffer = e.bufs[L]; src.loop = true; src.loopStart = 0; src.loopEnd = e.loopSec;
    g.gain.value = L === p.level ? 1 : 0;
    src.connect(g); g.connect(p.gate);
    const ts = Math.max(now + 0.05, p.t0);
    src.start(ts, (ts - p.t0) % e.loopSec);
    p.srcs[L] = { src, g };
    switchLevel(p);
  }
  /** 切換到目前要的強度：在下一個小節線交叉淡入淡出（還沒合成好就先維持原本的，合成好時 attach 會再呼叫） */
  function switchLevel(p) {
    if (player !== p || !p.gate) return;
    const w = wantLevel(p);
    if (w === p.level || !p.srcs[w]) return;
    const now = ctx.currentTime, bar = p.e.loopSec / p.e.nBars;
    const tb = p.t0 + Math.max(0, Math.ceil((now + 0.05 - p.t0) / bar)) * bar;
    for (const k of Object.keys(p.srcs)) {
      const gg = p.srcs[k].g.gain, on = +k === w;
      gg.cancelScheduledValues(tb);
      gg.setTargetAtTime(on ? 1 : 0, tb, on ? 0.006 : 0.05);
    }
    p.level = w;
  }
  function fadeOut(p) {
    if (!p) return;
    if (p.live) stopLive(p);
    if (!p.gate) return;
    const now = ctx.currentTime, gate = p.gate;
    gate.gain.cancelScheduledValues(now); gate.gain.setTargetAtTime(0, now, 0.08);
    for (const k of Object.keys(p.srcs)) p.srcs[k].src.stop(now + 0.7);
    const nodes = [gate].concat(p.outs || []);
    setTimeout(() => { for (const n of nodes) try { n.disconnect(); } catch (err) { /* 已斷開 */ } }, 1000);
  }
  /** 開始播放：cfg = { song 'battle' / 'epic' / 'menu', root 主音 MIDI, tempo, menu 主選單 }；
   *  now = 馬上換（工程模式試聽、進關卡）：音檔還沒好就先即時合成，不等舊曲；給秒數＝即時合成一開始就往前排這麼多秒
   *  （進關卡接著要編譯著色器、預先建模型，主執行緒會卡幾秒：先排好的音符由音訊執行緒播放，不會斷） */
  function startMusic(cfg, now) {
    if (!ctx || !OAC || !cfg) return;
    if (player && player.e.key === songKey(cfg)) return;
    const old = player;
    const p = player = { e: songEntry(cfg), menu: !!cfg.menu, t0: 0, gate: null, srcs: {}, level: null, busy: false, prev: null, live: null };
    // 新曲合成好之前舊曲繼續播（合成好時交叉淡入，不會突然安靜一段）
    if (old) p.prev = old.gate || old.live ? old : old.prev;
    const go = () => {
      if (player !== p) return;
      if (!p.e.bufs[wantLevel(p)] && (!p.prev || now)) { // 冷啟動（沒有舊曲、音檔也還沒好）或要馬上換：先即時合成頂著
        if (p.prev) { fadeOut(p.prev); p.prev = null; }
        startLive(p);
        if (typeof now === 'number') p.live.extend(now);
      }
      pump(p);
    };
    // 給秒數（進關卡）：現在就開始（強度已經先設好，接著主執行緒要卡一陣子，等不到這一輪結束）；
    // 其他情況等同一輪的 setIntensity 設好，再決定先合成哪個強度
    if (typeof now === 'number') go(); else Promise.resolve().then(go);
  }

  /* ---------- 冷啟動用的即時合成 ----------
   * 第一次點擊時主選單音樂可能還在背景合成：這段時間先即時合成（每 0.1 秒往前排 1 秒的音符；共用聲像／殘響節點、
   * 播完的音符會斷開），合成好的音檔在下一個小節線接手。 */
  const LIVE_AHEAD = 1.0;
  function startLive(p) {
    const e = p.e, s16 = e.spb / 4, bar = e.spb * 4, steps = e.nBars * 16;
    const dry = ctx.createGain(), wet = ctx.createGain(), dl = ctx.createDelay(2.0), dT = ctx.createBiquadFilter(), dF = ctx.createGain();
    dl.delayTime.value = Math.min(1.9, e.spb * 0.75); dT.type = 'lowpass'; dT.frequency.value = 3200; dF.gain.value = 0.3;
    dl.connect(dT); dT.connect(dF); dF.connect(dl); dF.connect(dry);
    dry.connect(music); wet.connect(musicWet);
    const lv = p.live = { dry, wet, nodes: [dry, wet, dl, dT, dF], T0: ctx.currentTime + 0.1, step: 0, groups: [], sh: new Map(), scheds: {}, L: null, handoff: Infinity };
    lv.nextT = lv.T0;
    const tick = ahead => {
      if (p.live !== lv) return;
      const now = ctx.currentTime;
      // 主執行緒卡太久、來不及排的音符直接跳過（時間軸不變，交棒時仍然對齊）
      if (lv.nextT < now) { const k = Math.ceil((now + 0.05 - lv.nextT) / s16); lv.step += k; lv.nextT += k * s16; }
      while (lv.groups.length && lv.groups[0].t + bar + 0.6 < now) for (const x of lv.groups.shift().n) x.disconnect();
      const until = Math.min(now + (ahead || LIVE_AHEAD), lv.handoff);
      if (lv.nextT >= until) return;
      const keep = [music, musicWet, dly];
      music = dry; musicWet = wet; dly = dl; outs = []; shared = lv.sh;
      try {
        for (; lv.nextT < until; lv.step++, lv.nextT += s16) {
          const st = lv.step % steps;
          if (st % 16 === 0 || lv.L === null) lv.L = wantLevel(p); // 強度在小節開頭才換
          (lv.scheds[lv.L] || (lv.scheds[lv.L] = arrange(e.cfg, lv.L)))(st, lv.nextT);
        }
      } finally { lv.groups.push({ t: lv.nextT, n: outs }); outs = null; shared = null; [music, musicWet, dly] = keep; }
      if (!p.gate && p.e.bufs[lv.L]) pump(p); // 即時合成換了強度、而那個強度的音檔已經好了 → 交棒
    };
    tick();
    lv.timer = setInterval(() => tick(), 100);
    lv.extend = tick;
  }
  /** 主執行緒馬上要卡一陣子（開始關卡：建場景、產生貼圖、編譯著色器）：即時合成的音樂先往前多排 sec 秒。
   *  排好的音符由音訊執行緒播放，卡住也不會斷；已經在播音檔的不受影響，不用管 */
  function brace(sec) {
    for (const p of [player, player && player.prev]) if (p && p.live) p.live.extend(sec);
  }
  /** 停掉即時合成：fadeAt = 已經排好在那個時間淡出（交棒）；沒給就現在淡出。音符與回音的尾巴放幾秒後斷開 */
  function stopLive(p, fadeAt) {
    const lv = p.live;
    if (!lv) return;
    p.live = null; clearInterval(lv.timer);
    const now = ctx.currentTime;
    if (fadeAt === undefined) for (const b of [lv.dry, lv.wet]) { b.gain.cancelScheduledValues(now); b.gain.setTargetAtTime(0, now, 0.06); }
    setTimeout(() => { for (const g of lv.groups) for (const x of g.n) x.disconnect(); for (const n of lv.nodes) n.disconnect(); }, Math.max(0, (fadeAt || now) - now) * 1000 + 3000);
  }
  /** 預先合成（不播放）：網頁載入後先合成主選單音樂（第一次點擊時馬上就有音樂；離線合成不受自動播放限制）、
   *  選關畫面先合成最新解鎖那一關的戰鬥音樂（開始關卡時不用等） */
  function prerender(cfg, L) {
    init();
    if (!ctx || !OAC || !cfg) return;
    renderLevel(songEntry(cfg), cfg.menu ? -1 : (L | 0)).catch(() => { /* 播放時會再試 */ });
  }
  function stopMusic() {
    if (!player) return;
    fadeOut(player.prev); fadeOut(player);
    player = null;
  }
  /** 工程模式用：曲目清單、音效清單、目前播放中的曲子 */
  const songs = () => Object.keys(SONGS).map(id => { const S = SONGS[id]; return { id, title: S.title, bars: S.chords.length, minor: S.chords[0].q === 'm', root: S.root, tempo: S.tempo, menu: !!S.menu }; });
  const fxList = () => Object.keys(FX).map(name => ({ name, weapon: !!WEAPON[name] }));
  const nowPlaying = () => (player ? Object.assign({}, player.e.cfg, { level: intensity, ready: !!(player.gate || player.live), live: !!player.live && !player.gate }) : null);
  const perfStats = reset => { const o = Object.assign({}, stats); if (reset) Object.keys(stats).forEach(k => { stats[k] = 0; }); return o; };
  /** 測試用：目前的歌已合成好的強度、循環長度；各強度音檔的峰值、每一秒音量最小的那一秒（確認整圈都有聲音）、
   *  循環接縫的跳動與整段最大跳動（確認接縫沒有爆音） */
  const musicInfo = () => {
    if (!player) return null;
    const e = player.e, peak = {}, peakAt = {}, minSec = {}, seam = {}, rms = {}, sr = ctx.sampleRate;
    for (const L of Object.keys(e.bufs)) {
      const d = e.bufs[L].getChannelData(0);
      let m = 0, mi = 0, j = 0, lo = 1, acc = 0, all = 0;
      for (let i = 1; i < e.loopN; i++) {
        const v = d[i]; if (Math.abs(v) > m) { m = Math.abs(v); mi = i; }
        const dj = Math.abs(v - d[i - 1]); if (dj > j) j = dj;
        acc += v * v; all += v * v;
        if (i % sr === 0) { lo = Math.min(lo, Math.sqrt(acc / sr)); acc = 0; }
      }
      peak[L] = +m.toFixed(3); peakAt[L] = +(mi / sr).toFixed(3); minSec[L] = +lo.toFixed(4); rms[L] = +Math.sqrt(all / e.loopN).toFixed(4);
      seam[L] = [+Math.abs(d[0] - d[e.loopN - 1]).toFixed(4), +j.toFixed(4)];
    }
    return { levels: Object.keys(e.bufs).map(Number), loopSec: +e.loopSec.toFixed(3), playing: player.level, peak, peakAt, minSec, seam, rms, cached: songCache.size };
  };
  return { init, resume, play, startMusic, stopMusic, prerender, brace, setIntensity, songs, fxList, nowPlaying, perfStats, musicInfo, vol, applyVol, get ready() { return !!ctx; }, get rendering() { return rendering > 0; } };
})();
