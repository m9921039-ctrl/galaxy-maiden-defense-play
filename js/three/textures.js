'use strict';
/* =========================================================
 *  星娘防線 — three/textures.js
 *  以 2D Canvas 程序生成的貼圖：動漫臉部、星空、行星、星環、地表
 * ========================================================= */

/* ---------- 值雜訊（可水平循環，供等距柱狀投影貼圖使用） ---------- */
function makeNoise(seed, period) {
  const rnd = mulberry32(seed);
  const N = 256, perm = new Uint8Array(N * 2), vals = new Float32Array(N);
  for (let i = 0; i < N; i++) { perm[i] = i; vals[i] = rnd(); }
  for (let i = N - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; const t = perm[i]; perm[i] = perm[j]; perm[j] = t; }
  for (let i = 0; i < N; i++) perm[i + N] = perm[i];
  const P = period || 0;
  const h = (x, y) => vals[perm[(perm[x & 255] + y) & 511] & 255];
  const sm = t => t * t * (3 - 2 * t);
  function n2(x, y) {
    let xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    let x1 = xi + 1;
    if (P) { xi = ((xi % P) + P) % P; x1 = ((x1 % P) + P) % P; }
    const a = h(xi, yi), b = h(x1, yi), c = h(xi, yi + 1), d = h(x1, yi + 1);
    const u = sm(xf), v = sm(yf);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  return function fbm(x, y, oct) {
    let s = 0, amp = 0.5, f = 1, norm = 0;
    oct = oct || 4;
    for (let o = 0; o < oct; o++) {
      s += amp * n2(x * f, y * f);
      norm += amp; amp *= 0.5; f *= 2;
      if (P) { /* 週期隨頻率倍增 */ }
    }
    return s / norm;
  };
}
function texFromCanvas(c, opt) {
  opt = opt || {};
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  if (opt.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  if (opt.wrapX) t.wrapS = THREE.RepeatWrapping;
  if (opt.aniso) t.anisotropy = opt.aniso;
  if (opt.nomip) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }
  return t;
}

/* ---------- 動漫臉部 ---------- */
const FACE = { phiStart: Math.PI / 2 - 1.0, phiLen: 2.0, thetaStart: 0.95, thetaLen: 1.5, W: 512, H: 384 };
function _eyeShape(g) {
  g.beginPath();
  g.moveTo(-40, 6);
  g.bezierCurveTo(-38, -40, 28, -50, 44, -10);
  g.bezierCurveTo(42, 34, -24, 52, -40, 6);
  g.closePath();
}
/** 圓眼（最可愛的眼型）：外眼角不尖、接近橢圓 */
function _eyeShapeRound(g) {
  g.beginPath();
  g.moveTo(-41, 8);
  g.bezierCurveTo(-42, -46, 40, -52, 46, 0);
  g.bezierCurveTo(47, 44, -32, 56, -41, 8);
  g.closePath();
}
/** 眼睛參數：w / h 寬高倍率、tilt 外眼角上揚（負值 = 下垂眼）、lid 上眼瞼蓋下來的比例（半瞇眼）、
 *  iris 虹膜大小、hl 高光樣式（round / sparkle / small / sharp / star）、lash 'long' = 外眼角多幾根長睫毛、
 *  shape 'round' = 圓眼輪廓（外眼角不尖） */
const EYE_DEFAULT = { w: 1, h: 1, tilt: 0, lid: 0, iris: 1, hl: 'round', lash: '' };
function eyeSpace(g, cx, cy, mirror, E, k) {
  g.translate(cx, cy);
  g.rotate(-mirror * E.tilt);
  g.scale(mirror * E.w * k, E.h * k);
}
function drawAnimeEye(g, cx, cy, sc, S, mirror, E) {
  E = Object.assign({}, EYE_DEFAULT, E || {});
  const ir = E.iris, d = E.lid * 60; // d：上眼瞼往下壓的量
  const round = E.shape === 'round';
  // 上緣曲線（睫毛、半瞇眼的眼瞼都沿著它）：起點、兩個控制點、終點
  const T = round ? [-43, 7, -43, -48 + d, 41, -54 + d, 48, -1] : [-43, 5, -39, -43 + d, 29, -53 + d, 46, -11];
  g.save();
  eyeSpace(g, cx, cy, mirror, E, sc);
  (round ? _eyeShapeRound : _eyeShape)(g);
  g.fillStyle = '#fbf8ff';
  g.fill();
  g.save();
  g.clip();
  const ig = g.createLinearGradient(0, -46, 0, 48);
  ig.addColorStop(0, S.eyeD); ig.addColorStop(0.42, S.eye); ig.addColorStop(1, S.eyeL);
  g.fillStyle = ig;
  ellipsePath(g, 3, 4, 33 * ir, 44 * ir); g.fill();
  g.strokeStyle = rgba(S.eyeD, 0.75); g.lineWidth = 3.5; g.stroke();
  // 虹膜紋理
  g.strokeStyle = rgba(S.eyeL, 0.35); g.lineWidth = 1.6;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    g.beginPath(); g.moveTo(3 + Math.cos(a) * 12 * ir, 4 + Math.sin(a) * 16 * ir); g.lineTo(3 + Math.cos(a) * 28 * ir, 4 + Math.sin(a) * 38 * ir); g.stroke();
  }
  g.fillStyle = shade(S.eyeD, -0.45);
  ellipsePath(g, 3, 2, 14 * ir, 20 * ir); g.fill();
  g.fillStyle = rgba(S.eyeL, 0.7);
  ellipsePath(g, 3, 4 + 26 * ir, 22 * ir, 11 * ir); g.fill();
  const sh = g.createLinearGradient(0, -52 + d, 0, -6 + d);
  sh.addColorStop(0, 'rgba(40,12,48,0.6)'); sh.addColorStop(1, 'rgba(40,12,48,0)');
  g.fillStyle = sh; g.fillRect(-60, -60, 120, 56 + d);
  g.restore();
  // 半瞇眼：上眼瞼沿著原本的上緣往下壓，蓋掉上方的眼白與虹膜
  if (d > 0) {
    g.beginPath();
    g.moveTo(-66, 14); g.lineTo(T[0], T[1]);
    g.bezierCurveTo(T[2], T[3], T[4], T[5], T[6], T[7]);
    g.lineTo(72, -14); g.lineTo(72, -72); g.lineTo(-66, -72); g.closePath();
    g.fillStyle = S.skin; g.fill();
  }
  // 睫毛（沿著上眼瞼）
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = S.lash;
  g.lineWidth = 8.5;
  g.beginPath(); g.moveTo(T[0], T[1]); g.bezierCurveTo(T[2], T[3], T[4], T[5], T[6], T[7]); g.stroke();
  const fl = d * 0.35;
  g.lineWidth = 6;
  const o = round ? [42, -16, 55, -19, 62, -31] : [38, -24, 52, -26, 60, -38];
  g.beginPath(); g.moveTo(o[0], o[1] + fl); g.quadraticCurveTo(o[2], o[3] + fl, o[4], o[5] + fl); g.stroke();
  g.lineWidth = 4;
  if (round) { g.beginPath(); g.moveTo(47, -2); g.quadraticCurveTo(58, 1, 64, -6); g.stroke(); }
  else { g.beginPath(); g.moveTo(44, -12); g.quadraticCurveTo(56, -8, 62, -16); g.stroke(); }
  // 不畫下眼瞼線：遊戲裡的大小看起來像眼睛下面一道黑線（眼白本身就是下緣）
  if (!d) {
    g.strokeStyle = rgba(S.lash, 0.45); g.lineWidth = 2.6;
    if (round) { g.beginPath(); g.moveTo(-30, -44); g.quadraticCurveTo(10, -64, 42, -40); g.stroke(); }
    else { g.beginPath(); g.moveTo(-28, -40); g.quadraticCurveTo(10, -60, 40, -36); g.stroke(); }
  }
  if (E.lash === 'long') {
    g.strokeStyle = S.lash;
    g.lineWidth = 4.5;
    g.beginPath(); g.moveTo(30, -36 + d * 0.7); g.quadraticCurveTo(44, -44 + d * 0.7, 50, -58 + d * 0.7); g.stroke();
    g.lineWidth = 3.5;
    g.beginPath(); g.moveTo(17, -42 + d * 0.8); g.quadraticCurveTo(27, -54 + d * 0.8, 29, -64 + d * 0.8); g.stroke();
  }
  g.restore();
  drawEyeHighlight(g, cx, cy, sc * E.w, sc * E.h, E.hl, E.lid);
}
/** 眼睛高光（兩眼都在左上，光源方向一致） */
function drawEyeHighlight(g, cx, cy, sx, sy, style, lid) {
  const dy = (lid || 0) * 26;
  const dot = (x, y, rx, ry, a) => { g.globalAlpha = a === undefined ? 1 : a; ellipsePath(g, cx + x * sx, cy + (y + dy) * sy, rx * sx, ry * sy); g.fill(); };
  g.fillStyle = '#ffffff';
  if (style === 'star') {
    star4(g, cx - 11 * sx, cy + (-12 + dy) * sy, 18 * sx, 0.3);
    dot(14, 20, 4.5, 4.5); dot(5, -24, 2.6, 2.6, 0.85);
  } else if (style === 'small') {
    dot(-10, -10, 7, 8); dot(12, 18, 3.6, 3.6);
  } else if (style === 'sharp') {
    dot(-11, -12, 6.5, 7.5); dot(12, 10, 9, 2.2, 0.75);
  } else if (style === 'sparkle') {
    dot(-12, -14, 12, 14); dot(14, 20, 6, 6); dot(6, -22, 3.5, 3.5, 0.85); dot(-20, 14, 3, 3, 0.8); dot(18, -4, 2.4, 2.4, 0.8);
  } else {
    dot(-12, -14, 11, 13); dot(14, 20, 5.5, 5.5); dot(6, -22, 3.5, 3.5, 0.85);
  }
  g.globalAlpha = 1;
}
function star4(g, x, y, r, t) {
  g.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4 - Math.PI / 2, rr = i % 2 ? r * t : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  g.closePath(); g.fill();
}
/** 眉形（左眉，右眉左右對稱）：p0 外端、c 控制點、p1 內端（畫布寬高的比例），w 粗細 */
const BROWS = {
  arch: { p0: [0.21, 0.27], c: [0.3, 0.21], p1: [0.38, 0.25], w: 4 },
  thin: { p0: [0.22, 0.265], c: [0.3, 0.235], p1: [0.38, 0.255], w: 2.6 },
  sharp: { p0: [0.2, 0.235], c: [0.3, 0.225], p1: [0.39, 0.285], w: 4.4 },
  thick: { p0: [0.2, 0.26], c: [0.29, 0.17], p1: [0.385, 0.22], w: 6.5 },
  raised: { p0: [0.2, 0.235], c: [0.29, 0.15], p1: [0.385, 0.205], w: 4.5 },
  soft: { p0: [0.21, 0.262], c: [0.3, 0.235], p1: [0.38, 0.222], w: 3.2 },
  thinArch: { p0: [0.215, 0.255], c: [0.3, 0.175], p1: [0.385, 0.225], w: 2.6 },
};
function drawBrow(g, W, H, b, right) {
  const X = x => (right ? 1 - x : x) * W;
  g.lineWidth = b.w;
  g.beginPath(); g.moveTo(X(b.p0[0]), b.p0[1] * H); g.quadraticCurveTo(X(b.c[0]), b.c[1] * H, X(b.p1[0]), b.p1[1] * H); g.stroke();
}
function drawBlush(g, W, H, S, type) {
  if (type === 'none') return;
  for (const bx of [W * 0.17, W * 0.83]) {
    const circle = type === 'circle', r = circle ? 36 : 40;
    const bg = g.createRadialGradient(bx, H * 0.7, 2, bx, H * 0.7, r);
    bg.addColorStop(0, rgba(S.blush, circle ? 0.62 : 0.5));
    if (circle) bg.addColorStop(0.6, rgba(S.blush, 0.5));
    bg.addColorStop(1, rgba(S.blush, 0));
    g.fillStyle = bg; g.fillRect(bx - 44, H * 0.7 - 44, 88, 88);
    if (type === 'lines') {
      g.strokeStyle = rgba(shade(S.blush, -0.15), 0.6); g.lineWidth = 2.4; g.lineCap = 'round';
      for (let k = -1; k <= 1; k++) { g.beginPath(); g.moveTo(bx + k * 11 - 4, H * 0.7 + 6); g.lineTo(bx + k * 11 + 4, H * 0.7 - 6); g.stroke(); }
    }
  }
}
function drawFreckles(g, W, H, S) {
  g.fillStyle = rgba(shade(S.skinS, -0.32), 0.7);
  for (const m of [-1, 1]) for (const [x, y] of [[-14, -6], [0, 4], [12, -4], [-6, 11], [16, 9]]) {
    ellipsePath(g, W * 0.5 + m * (78 + x), H * 0.665 + y, 2.4, 2.2); g.fill();
  }
}
function drawMole(g, W, H, S, where) {
  g.fillStyle = rgba(shade(S.skinS, -0.55), 0.85);
  if (where === 'eye') ellipsePath(g, W * 0.7 + 40, H * 0.655, 3, 3);
  else ellipsePath(g, W * 0.5 + 30, H * 0.875, 2.7, 2.7);
  g.fill();
}
function drawEyeshadow(g, ex, ey, E, col) {
  for (let i = 0; i < 2; i++) {
    const x = ex[i] + (i ? 10 : -10), y = ey - 40 * E.h;
    g.save();
    g.translate(x, y); g.scale(1, 0.48);
    const gr = g.createRadialGradient(0, 0, 4, 0, 0, 66);
    gr.addColorStop(0, rgba(col, 0.4)); gr.addColorStop(1, rgba(col, 0));
    g.fillStyle = gr; g.fillRect(-70, -70, 140, 140);
    g.restore();
  }
}
function roundRectPath(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
}
/** 眼鏡（畫在臉部貼圖上，眨眼時也保留） */
function drawGlasses(g, ex, ey, E, col) {
  const hw = 58 * E.w, hh = 46 * E.h;
  g.save();
  g.lineJoin = 'round'; g.lineCap = 'round';
  for (const x of ex) {
    roundRectPath(g, x - hw, ey - hh + 6, hw * 2, hh * 2, 18);
    g.fillStyle = 'rgba(220,255,245,0.08)'; g.fill();
    g.strokeStyle = col; g.lineWidth = 5; g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(x + hw * 0.3, ey - hh * 0.62); g.lineTo(x + hw * 0.72, ey - hh * 0.05); g.stroke();
    g.beginPath(); g.moveTo(x + hw * 0.62, ey - hh * 0.66); g.lineTo(x + hw * 0.82, ey - hh * 0.38); g.stroke();
  }
  g.strokeStyle = col; g.lineWidth = 5;
  g.beginPath(); g.moveTo(ex[0] + hw, ey - 10); g.quadraticCurveTo((ex[0] + ex[1]) / 2, ey - 24, ex[1] - hw, ey - 10); g.stroke();
  g.beginPath(); g.moveTo(ex[0] - hw, ey - 12); g.lineTo(ex[0] - hw - 40, ey - 18); g.stroke();
  g.beginPath(); g.moveTo(ex[1] + hw, ey - 12); g.lineTo(ex[1] + hw + 40, ey - 18); g.stroke();
  g.restore();
}
/** 嘴型：cat 小貓嘴（預設）、open 張嘴笑、grin 露齒大笑、small 小嘴、smirk 嘴角上揚、flat 平嘴、gentle 擦了唇彩的微笑 */
function drawMouth(g, W, H, F) {
  const mx = W * 0.5, my = H * 0.82, type = F.mouth || 'cat';
  g.save();
  g.translate(mx, my); g.scale(1.3, 1.3); g.translate(-mx, -my);
  g.lineCap = 'round'; g.lineJoin = 'round';
  let fang = null;
  if (type === 'open' || type === 'grin') {
    const grin = type === 'grin', hw = grin ? 21 : 15, dep = grin ? 16 : 18;
    const path = () => {
      g.beginPath(); g.moveTo(mx - hw, my - 3);
      g.quadraticCurveTo(mx, my + (grin ? -1 : 3), mx + hw, my - 3);
      g.quadraticCurveTo(mx + hw * 0.8, my + dep, mx, my + dep);
      g.quadraticCurveTo(mx - hw * 0.8, my + dep, mx - hw, my - 3); g.closePath();
    };
    path(); g.fillStyle = '#7a2033'; g.fill();
    g.save(); path(); g.clip();
    g.fillStyle = '#ff7f96'; ellipsePath(g, mx, my + dep - 1, hw * 0.55, 6); g.fill();
    if (grin) { g.fillStyle = '#ffffff'; g.fillRect(mx - hw, my - 7, hw * 2, 7.5); }
    g.restore();
    path(); g.strokeStyle = '#5a1424'; g.lineWidth = 2.6; g.stroke();
    fang = grin ? [mx + 10, my + 0.5] : [mx + 7, my + 1];
  } else if (type === 'small') {
    g.strokeStyle = '#9a4058'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(mx - 8, my + 1); g.quadraticCurveTo(mx, my + 5, mx + 8, my + 1); g.stroke();
  } else if (type === 'smirk') {
    g.strokeStyle = '#8a3048'; g.lineWidth = 3.4;
    g.beginPath(); g.moveTo(mx - 12, my + 2); g.quadraticCurveTo(mx + 2, my + 5, mx + 13, my - 4); g.stroke();
    g.lineWidth = 2.2;
    g.beginPath(); g.moveTo(mx + 13, my - 4); g.lineTo(mx + 16, my - 1); g.stroke();
  } else if (type === 'flat') {
    g.strokeStyle = '#8a3a4c'; g.lineWidth = 3.2;
    g.beginPath(); g.moveTo(mx - 9, my + 2); g.quadraticCurveTo(mx, my + 4, mx + 9, my + 2); g.stroke();
  } else if (type === 'gentle') {
    g.fillStyle = rgba(F.lips || '#ff7fa8', 0.55);
    ellipsePath(g, mx, my + 5, 12, 4.5); g.fill();
    g.strokeStyle = '#8a3048'; g.lineWidth = 3.2;
    g.beginPath(); g.moveTo(mx - 16, my); g.quadraticCurveTo(mx, my + 9, mx + 16, my); g.stroke();
  } else {
    g.strokeStyle = '#8a3048'; g.lineWidth = 3.6;
    g.beginPath(); g.moveTo(mx - 18, H * 0.815); g.quadraticCurveTo(mx - 9, H * 0.85, mx, H * 0.82);
    g.quadraticCurveTo(mx + 9, H * 0.85, mx + 18, H * 0.815); g.stroke();
    g.fillStyle = 'rgba(255,120,150,0.55)';
    ellipsePath(g, mx, H * 0.845, 6, 3); g.fill();
    fang = [mx + 9.5, H * 0.838];
  }
  // 虎牙
  if (F.fang && fang) {
    const [fx, fy] = fang;
    g.fillStyle = '#ffffff'; g.strokeStyle = 'rgba(90,20,36,0.75)'; g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(fx - 3.6, fy); g.lineTo(fx + 3.6, fy); g.lineTo(fx, fy + 7.5); g.closePath(); g.fill(); g.stroke();
  }
  g.restore();
}
/** 臉部貼圖（睜眼 / 閉眼兩張）。S.face 決定每個人的長相：eye 眼型、brow 眉形（字串或 [左, 右]）、mouth 嘴型、
 *  blush 腮紅（lines / soft / circle / none）、fang 虎牙、freckles 雀斑、mole 痣（eye / mouth）、glasses 眼鏡框顏色、
 *  shadow 眼影顏色、lips 唇彩顏色 */
function makeFaceTextures(S) {
  const F = S.face || {}, E = Object.assign({}, EYE_DEFAULT, F.eye || {});
  const c = makeCanvas(FACE.W, FACE.H), l = makeCanvas(FACE.W, FACE.H);
  paintFace(c.getContext('2d'), S, F, E, false);
  // 眨眼用：整張臉（閉眼版），不透明 → 可與其他零件共用同一個材質
  paintFace(l.getContext('2d'), S, F, E, true);
  return { face: c, lids: l };
}
/**
 * 瀏海陰影（動畫常見的前髮影）：每一束瀏海往下錯開一點、加寬一點，畫成實心的膚色陰影（S.skinS），髮根一帶整條都是陰影。
 * 瀏海的形狀跟模型同一份（bangStrands），臉貼圖的座標就是頭的球座標（FACE），所以陰影剛好在每一束瀏海的下方，
 * 臉和瀏海之間有一道清楚的分界，不用描線
 */
const BANG_SHADOW = { drop: 0.075, widen: 1.2, alpha: 0.95 }; // 往下錯開（弧度，髮尖處）、加寬倍率、陰影濃度
function drawBangShadow(g, W, H, S) {
  const X = ph => (ph - FACE.phiStart) / FACE.phiLen * W, Yv = th => (th - FACE.thetaStart) / FACE.thetaLen * H;
  g.save();
  g.fillStyle = rgba(S.skinS, BANG_SHADOW.alpha);
  g.fillRect(0, 0, W, Yv(1.2)); // 髮根：頭頂的頭髮蓋住的地方
  for (const b of bangStrands(S, 9)) {
    const L = [], Rt = [];
    for (let k = 0; k <= 12; k++) {
      const s = k / 12, ph = lerp(b.ph0, b.ph1, s), th = lerp(b.th0, b.th1, s) + BANG_SHADOW.drop * s;
      const hw = (b.width(s) * 0.5 * BANG_SHADOW.widen) / (b.r(s) * Math.sin(th)); // 半寬（弧度）
      L.push([X(ph - hw), Yv(th)]); Rt.push([X(ph + hw), Yv(th)]);
    }
    g.beginPath();
    L.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
    for (let i = Rt.length - 1; i >= 0; i--) g.lineTo(Rt[i][0], Rt[i][1]);
    g.closePath(); g.fill();
  }
  g.restore();
}
/** 畫整張臉；closed = 閉眼版（其他部位完全相同，眨眼時只有眼睛在變） */
function paintFace(g, S, F, E, closed) {
  const W = FACE.W, H = FACE.H;
  g.fillStyle = S.skin; g.fillRect(0, 0, W, H);
  drawBangShadow(g, W, H, S);
  const ex = [W * 0.3, W * 0.7], ey = H * 0.5;
  drawBlush(g, W, H, S, F.blush || 'lines');
  if (F.freckles) drawFreckles(g, W, H, S);
  if (F.shadow) drawEyeshadow(g, ex, ey, E, F.shadow);
  // 眉毛
  g.strokeStyle = rgba(S.brow, 0.9); g.lineCap = 'round';
  const brows = Array.isArray(F.brow) ? F.brow : [F.brow || 'arch', F.brow || 'arch'];
  drawBrow(g, W, H, BROWS[brows[0]] || BROWS.arch, false);
  drawBrow(g, W, H, BROWS[brows[1]] || BROWS.arch, true);
  for (let i = 0; i < 2; i++) {
    const m = i ? 1 : -1;
    if (!closed) { drawAnimeEye(g, ex[i], ey, 1.0, S, m, E); continue; }
    g.save(); eyeSpace(g, ex[i], ey, m, E, 1);
    g.strokeStyle = S.lash; g.lineWidth = 7; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-42, 4); g.quadraticCurveTo(2, 24, 46, -2); g.stroke();
    g.lineWidth = 4.5;
    g.beginPath(); g.moveTo(40, 0); g.quadraticCurveTo(52, -2, 58, -10); g.stroke();
    g.restore();
  }
  // 鼻
  g.strokeStyle = rgba(S.skinS, 0.9); g.lineWidth = 2.5;
  g.beginPath(); g.moveTo(W * 0.5 + 2, H * 0.66); g.lineTo(W * 0.5 - 2, H * 0.69); g.stroke();
  drawMouth(g, W, H, F);
  if (F.mole) drawMole(g, W, H, S, F.mole);
  if (F.glasses) drawGlasses(g, ex, ey, E, F.glasses);
}

/* ---------- 星空（等距柱狀） ---------- */
function makeSkyTexture(theme, seed) {
  const W = 2048, H = 1024;
  const c = makeCanvas(W, H), g = c.getContext('2d');
  const rnd = mulberry32(seed || 7);
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, theme.space1); bg.addColorStop(0.5, theme.space2); bg.addColorStop(1, theme.space1);
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  // 星雲帶
  g.globalCompositeOperation = 'lighter';
  const neb = theme.nebula;
  for (let i = 0; i < 260; i++) {
    const t = rnd();
    const x = t * W;
    const y = H * (0.5 + Math.sin(t * TAU * 1.0 + 1.3) * 0.22 + (rnd() - 0.5) * 0.28);
    const r = 40 + rnd() * 220;
    const col = neb[(rnd() * neb.length) | 0];
    const a = 0.025 + rnd() * 0.06;
    for (const ox of [0, -W, W]) softDot(g, x + ox, y, r, col, a);
  }
  // 亮星雲核心
  for (let i = 0; i < 12; i++) {
    const x = rnd() * W, y = H * (0.3 + rnd() * 0.4);
    softDot(g, x, y, 120 + rnd() * 160, neb[i % neb.length], 0.08);
  }
  g.globalCompositeOperation = 'source-over';
  // 暗塵帶
  for (let i = 0; i < 90; i++) {
    const t = rnd(), x = t * W, y = H * (0.5 + Math.sin(t * TAU + 1.3) * 0.22 + (rnd() - 0.5) * 0.12);
    softDot(g, x, y, 30 + rnd() * 90, '#000000', 0.12);
  }
  // 星星
  for (let i = 0; i < 4200; i++) {
    const x = rnd() * W, y = rnd() * H, b = rnd();
    g.fillStyle = b > 0.97 ? '#ffe6c0' : b > 0.93 ? '#c0d8ff' : '#ffffff';
    g.globalAlpha = 0.25 + rnd() * 0.75;
    const s = b > 0.985 ? 2.2 : b > 0.9 ? 1.5 : 1;
    g.fillRect(x, y, s, s);
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 70; i++) {
    const x = rnd() * W, y = rnd() * H;
    softDot(g, x, y, 6 + rnd() * 10, '#cfe0ff', 0.5);
    g.strokeStyle = 'rgba(220,235,255,0.5)'; g.lineWidth = 1;
    const L = 8 + rnd() * 14;
    g.beginPath(); g.moveTo(x - L, y); g.lineTo(x + L, y); g.moveTo(x, y - L); g.lineTo(x, y + L); g.stroke();
  }
  g.globalCompositeOperation = 'source-over';
  const t = texFromCanvas(c, { wrapX: true });
  return t;
}

/* ---------- 行星表面（等距柱狀） ---------- */
function makePlanetTextures(P, seed) {
  const W = 1024, H = 512;
  const c = makeCanvas(W, H), g = c.getContext('2d');
  const e = makeCanvas(W, H), eg = e.getContext('2d');
  eg.fillStyle = '#000'; eg.fillRect(0, 0, W, H);
  const img = g.createImageData(W, H), d = img.data;
  const eimg = eg.getImageData(0, 0, W, H), ed = eimg.data;
  const nz = makeNoise(seed || 11, 16), nz2 = makeNoise((seed || 11) + 99, 32);
  const A = hexToRgb(P.base), B = hexToRgb(P.c2), C = hexToRgb(P.c3);
  const glowing = P.kind === 'lava' || P.kind === 'hive';
  for (let y = 0; y < H; y++) {
    const lat = (y / H - 0.5) * 2; // -1..1
    for (let x = 0; x < W; x++) {
      const u = (x / W) * 16, v = (y / H) * 8;
      let r, gg, b, er = 0, eg2 = 0, eb = 0;
      const n = nz(u, v, 5), n2 = nz2(u * 2, v * 2, 3);
      if (P.kind === 'gas') {
        const band = Math.sin(lat * 14 + n * 3.2) * 0.5 + 0.5;
        const t2 = Math.sin(lat * 31 + n2 * 4) * 0.5 + 0.5;
        r = lerp(lerp(A.r, B.r, band), C.r, t2 * 0.35); gg = lerp(lerp(A.g, B.g, band), C.g, t2 * 0.35); b = lerp(lerp(A.b, B.b, band), C.b, t2 * 0.35);
      } else if (P.kind === 'desert') {
        const band = Math.sin(lat * 9 + n * 5) * 0.5 + 0.5;
        r = lerp(A.r, B.r, band * 0.7 + n2 * 0.3); gg = lerp(A.g, B.g, band * 0.7 + n2 * 0.3); b = lerp(A.b, B.b, band * 0.7 + n2 * 0.3);
        const dk = Math.max(0, n - 0.62) * 2.2;
        r = lerp(r, C.r, dk); gg = lerp(gg, C.g, dk); b = lerp(b, C.b, dk);
      } else if (P.kind === 'ice') {
        const t = Math.min(1, Math.max(0, (n - 0.35) * 2));
        r = lerp(A.r, B.r, t); gg = lerp(A.g, B.g, t); b = lerp(A.b, B.b, t);
        const crack = Math.abs(n2 - 0.5) < 0.018 ? 1 : 0;
        r = lerp(r, C.r, crack * 0.8); gg = lerp(gg, C.g, crack * 0.8); b = lerp(b, C.b, crack * 0.8);
      } else if (P.kind === 'lava') {
        r = A.r * (0.7 + n * 0.6); gg = A.g * (0.7 + n * 0.6); b = A.b * (0.7 + n * 0.6);
        const crack = Math.max(0, 1 - Math.abs(n2 - 0.5) * 26);
        const hot = Math.max(0, (n - 0.66) * 3);
        const k = Math.min(1, crack + hot);
        r = lerp(r, B.r, k); gg = lerp(gg, B.g, k); b = lerp(b, B.b, k);
        er = B.r * k; eg2 = (B.g * 0.7 + C.g * 0.3) * k; eb = B.b * k;
      } else if (P.kind === 'hive') {
        r = A.r * (0.6 + n * 0.8); gg = A.g * (0.6 + n * 0.8); b = A.b * (0.6 + n * 0.8);
        const vein = Math.max(0, 1 - Math.abs(n2 - 0.5) * 20);
        r = lerp(r, B.r, vein); gg = lerp(gg, B.g, vein); b = lerp(b, B.b, vein);
        er = C.r * vein * 0.8; eg2 = C.g * vein * 0.8; eb = C.b * vein * 0.8;
      } else if (P.kind === 'void') {
        // 黑洞：幾乎全黑，只留極淡的漩渦紋（光被吞掉的球體）；發光的是外面的吸積盤與光環
        const sw = Math.sin(lat * 7 + n * 5 + u * 0.35) * 0.5 + 0.5;
        r = lerp(A.r, B.r, sw * 0.7) + C.r * n2 * 0.12; gg = lerp(A.g, B.g, sw * 0.7) + C.g * n2 * 0.12; b = lerp(A.b, B.b, sw * 0.7) + C.b * n2 * 0.12;
      } else { // terran
        const land = n > 0.53 ? Math.min(1, (n - 0.53) * 7) : 0;
        r = lerp(A.r * (0.8 + n2 * 0.3), B.r, land); gg = lerp(A.g * (0.8 + n2 * 0.3), B.g, land); b = lerp(A.b * (0.8 + n2 * 0.3), B.b, land);
        const cloud = Math.max(0, (nz2(u * 1.3 + 7, v * 1.3, 4) - 0.55) * 3);
        const polar = Math.max(0, (Math.abs(lat) - 0.8) * 6);
        const wk = Math.min(1, cloud + polar);
        r = lerp(r, C.r, wk); gg = lerp(gg, C.g, wk); b = lerp(b, C.b, wk);
      }
      const i = (y * W + x) * 4;
      d[i] = r; d[i + 1] = gg; d[i + 2] = b; d[i + 3] = 255;
      if (glowing) { ed[i] = er; ed[i + 1] = eg2; ed[i + 2] = eb; ed[i + 3] = 255; }
    }
  }
  g.putImageData(img, 0, 0);
  if (glowing) eg.putImageData(eimg, 0, 0);
  if (P.kind === 'gas') {
    // 大風暴
    g.save(); g.translate(W * 0.62, H * 0.62); g.scale(1, 0.5);
    for (let k = 6; k > 0; k--) { g.fillStyle = rgba(k % 2 ? P.c3 : P.c2, 0.35); ellipsePath(g, 0, 0, 12 + k * 9, 10 + k * 8); g.fill(); }
    g.restore();
  }
  if (P.kind === 'desert' || P.kind === 'ice') {
    const rnd = mulberry32(seed || 5);
    for (let k = 0; k < 40; k++) {
      const x = rnd() * W, y = H * (0.15 + rnd() * 0.7), r = 3 + rnd() * 16;
      g.fillStyle = 'rgba(0,0,0,0.18)'; ellipsePath(g, x, y, r, r * 0.8); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.15)'; g.lineWidth = 1.5; g.beginPath(); g.arc(x - 1, y - 1, r, Math.PI, Math.PI * 1.6); g.stroke();
    }
  }
  return { map: texFromCanvas(c, { wrapX: true }), emap: glowing ? texFromCanvas(e, { wrapX: true }) : null };
}
function makeRingTexture(color, seed) {
  const W = 512, H = 16;
  const c = makeCanvas(W, H), g = c.getContext('2d');
  const rnd = mulberry32(seed || 3);
  const col = hexToRgb(color);
  for (let x = 0; x < W; x++) {
    const t = x / W;
    let a = (0.35 + 0.65 * Math.sin(t * 40 + rnd() * 0.6) ** 2) * (0.5 + rnd() * 0.5);
    if (t < 0.06 || t > 0.95) a *= Math.min(t / 0.06, (1 - t) / 0.05);
    if (t > 0.55 && t < 0.6) a *= 0.15;
    const shadeV = 0.75 + rnd() * 0.25;
    g.fillStyle = `rgba(${col.r * shadeV | 0},${col.g * shadeV | 0},${col.b * shadeV | 0},${a.toFixed(3)})`;
    g.fillRect(x, 0, 1, H);
  }
  const t = texFromCanvas(c);
  return t;
}
/** 黑洞的吸積盤：內緣白熱、往外轉成橘紅再淡出，夾著幾道明暗的氣流環（u = 半徑方向，0 = 內緣） */
function makeDiskTexture(color, seed, hotC, coolC) {
  const W = 512, H = 16;
  const c = makeCanvas(W, H), g = c.getContext('2d');
  const rnd = mulberry32(seed || 9);
  const hot = hexToRgb(hotC || '#fff0c8'), mid = hexToRgb(color), cool = hexToRgb(coolC || '#b82a16'); // 內緣最熱、外緣冷卻（地圖風格可以換）
  for (let x = 0; x < W; x++) {
    const t = x / W;
    const k = Math.min(1, t * 3), k2 = Math.min(1, Math.max(0, t * 3 - 1) / 1.6);
    let r = lerp(hot.r, mid.r, k), gg = lerp(hot.g, mid.g, k), b = lerp(hot.b, mid.b, k);
    r = lerp(r, cool.r, k2); gg = lerp(gg, cool.g, k2); b = lerp(b, cool.b, k2);
    let a = Math.pow(1 - t, 1.4) * (0.82 + 0.18 * Math.sin(t * 30 + rnd() * 0.6) ** 2) * (0.9 + rnd() * 0.1);
    if (t < 0.025) a *= t / 0.025; // 內緣不要硬邊
    g.fillStyle = `rgba(${r | 0},${gg | 0},${b | 0},${Math.min(1, a).toFixed(3)})`;
    g.fillRect(x, 0, 1, H);
  }
  return texFromCanvas(c);
}

/* ---------- 戰場地表 ---------- */
/** 生成島嶼頂面貼圖（含戰場、危險地、熔岩、裝飾），涵蓋世界範圍 [x0,x1]×[z0,z1] */
function makeGroundTexture(stage, terrain, bounds, ppu) {
  const T = stage.theme;
  const W = Math.round((bounds.x1 - bounds.x0) * ppu), H = Math.round((bounds.z1 - bounds.z0) * ppu);
  const c = makeCanvas(W, H), g = c.getContext('2d');
  const img = g.createImageData(W, H), d = img.data;
  const nz = makeNoise(hashStr(stage.key) % 10000), nz2 = makeNoise(hashStr(stage.key + 'b') % 10000);
  const A = hexToRgb(T.ground), B = hexToRgb(T.ground2), C = hexToRgb(T.ground3);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const u = x / ppu, v = y / ppu;
      const n = nz(u * 0.45, v * 0.45, 5), m = nz2(u * 2.2, v * 2.2, 3);
      let t = Math.min(1, Math.max(0, (n - 0.35) * 2.2));
      let r = lerp(A.r, B.r, t), gg = lerp(A.g, B.g, t), b = lerp(A.b, B.b, t);
      const dk = Math.max(0, 0.42 - n) * 1.8 + (m < 0.3 ? (0.3 - m) * 0.8 : 0);
      r = lerp(r, C.r, Math.min(1, dk)); gg = lerp(gg, C.g, Math.min(1, dk)); b = lerp(b, C.b, Math.min(1, dk));
      const fine = (m - 0.5) * 18;
      const i = (y * W + x) * 4;
      d[i] = r + fine; d[i + 1] = gg + fine; d[i + 2] = b + fine; d[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const rnd = mulberry32(hashStr(stage.key + 'deco'));
  const toPx = (wxv, wzv) => [(wxv - bounds.x0) * ppu, (wzv - bounds.z0) * ppu];
  // 主題細節：地表花紋（預設是關卡自己的；地圖風格可以用 theme.deco 換成別的花紋，也可以給陣列疊好幾種）
  const decos = [].concat(T.deco || stage.key);
  const cells = (W * H) / (ppu * ppu); // 地表面積（格數）：花紋的數量依面積算，各畫質的密度一樣
  g.save();
  for (const deco of decos) {
  if (deco === 'aethra') {
    for (let k = 0; k < 900; k++) { g.fillStyle = rgba(T.detail, 0.08 + rnd() * 0.2); const r = 1 + rnd() * 3; ellipsePath(g, rnd() * W, rnd() * H, r, r); g.fill(); }
    for (let k = 0; k < 60; k++) { softDot(g, rnd() * W, rnd() * H, 10 + rnd() * 26, T.detail, 0.12); }
  } else if (deco === 'tarsa') {
    g.strokeStyle = T.duneLine || 'rgba(255,220,170,0.10)'; g.lineWidth = 2;
    for (let k = 0; k < 140; k++) {
      const x = rnd() * W, y = rnd() * H, L = 40 + rnd() * 120;
      g.beginPath(); g.moveTo(x, y);
      for (let s = 0; s <= 10; s++) g.lineTo(x + (s / 10) * L, y + Math.sin(s * 0.9 + k) * 4);
      g.stroke();
    }
  } else if (deco === 'glacia') {
    g.strokeStyle = T.crackLine || 'rgba(70,120,180,0.35)'; g.lineWidth = 1.6;
    for (let k = 0; k < 70; k++) {
      let x = rnd() * W, y = rnd() * H;
      g.beginPath(); g.moveTo(x, y);
      for (let s = 0; s < 6; s++) { x += (rnd() - 0.5) * 60; y += (rnd() - 0.5) * 60; g.lineTo(x, y); }
      g.stroke();
    }
    for (let k = 0; k < 500; k++) { g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(rnd() * W, rnd() * H, 1.5, 1.5); }
  } else if (deco === 'ignis') {
    g.lineCap = 'round';
    for (let k = 0; k < 55; k++) {
      let x = rnd() * W, y = rnd() * H;
      const pts = [[x, y]];
      for (let s = 0; s < 7; s++) { x += (rnd() - 0.5) * 70; y += (rnd() - 0.5) * 70; pts.push([x, y]); }
      g.strokeStyle = T.lavaGlow || 'rgba(255,90,20,0.25)'; g.lineWidth = 7;
      g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke();
      g.strokeStyle = T.lavaCore || 'rgba(255,190,80,0.8)'; g.lineWidth = 1.8; g.stroke();
    }
  } else if (deco === 'venom') {
    for (let k = 0; k < 120; k++) softDot(g, rnd() * W, rnd() * H, 8 + rnd() * 30, T.blotch || '#0a1006', 0.35);
    for (let k = 0; k < 400; k++) { g.fillStyle = rgba(T.detail, 0.15 + rnd() * 0.3); const r = 1 + rnd() * 2.2; ellipsePath(g, rnd() * W, rnd() * H, r, r); g.fill(); }
  } else if (deco === 'hive') {
    g.lineCap = 'round';
    for (let k = 0; k < 90; k++) {
      let x = rnd() * W, y = rnd() * H;
      g.strokeStyle = rgba(T.detail, 0.18 + rnd() * 0.2); g.lineWidth = 1.5 + rnd() * 3;
      g.beginPath(); g.moveTo(x, y);
      for (let s = 0; s < 5; s++) { const nx = x + (rnd() - 0.5) * 120, ny = y + (rnd() - 0.5) * 120; g.quadraticCurveTo((x + nx) / 2 + (rnd() - 0.5) * 50, (y + ny) / 2 + (rnd() - 0.5) * 50, nx, ny); x = nx; y = ny; }
      g.stroke();
    }
    for (let k = 0; k < 70; k++) { const x = rnd() * W, y = rnd() * H, r = 3 + rnd() * 7; g.fillStyle = rgba(T.detail, 0.35); ellipsePath(g, x, y, r, r); g.fill(); g.fillStyle = 'rgba(255,255,255,0.3)'; ellipsePath(g, x - r * 0.3, y - r * 0.3, r * 0.3, r * 0.3); g.fill(); }
  } else if (deco === 'nyx') {
    // 黑洞：撒滿星塵的黑色地表＋虛空滲出來的紫色發光裂紋
    for (let k = 0; k < 800; k++) { g.fillStyle = rgba(k % 4 ? '#ffffff' : T.detail, 0.08 + rnd() * 0.32); const r = 0.6 + rnd() * 1.5; ellipsePath(g, rnd() * W, rnd() * H, r, r); g.fill(); }
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (let k = 0; k < 42; k++) {
      let x = rnd() * W, y = rnd() * H;
      const pts = [[x, y]];
      for (let s = 0; s < 6; s++) { x += (rnd() - 0.5) * 80; y += (rnd() - 0.5) * 80; pts.push([x, y]); }
      g.strokeStyle = rgba(T.detail, 0.16); g.lineWidth = 7;
      g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke();
      g.strokeStyle = T.crackCore || 'rgba(236,222,255,0.55)'; g.lineWidth = 1.4; g.stroke();
    }
  } else if (deco === 'honeycomb') {
    // 蜂巢：六角格（深色的縫＋淡淡的亮邊），用雜訊把發光的琥珀蜜聚成一塊一塊，蜜上有光澤
    const R = ppu * 0.42, hx = R * 1.5, hy = R * Math.sqrt(3);
    const hex = (cx, cy, r) => { g.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; i ? g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r) : g.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } g.closePath(); };
    for (let c = -1; c * hx < W + R; c++) {
      for (let r = -1; r * hy < H + hy; r++) {
        const cx = c * hx, cy = r * hy + (c & 1 ? hy / 2 : 0);
        const v = nz(cx / ppu * 0.55 + 3, cy / ppu * 0.55 + 7, 3);
        hex(cx, cy, R * 0.92);
        if (v > 0.55) {
          g.fillStyle = rgba(T.detail, Math.min(0.46, 0.15 + (v - 0.55) * 1.3)); g.fill();
          softDot(g, cx - R * 0.28, cy - R * 0.3, R * 0.38, '#fff4d0', 0.22);
        } else if (v < 0.3) { g.fillStyle = 'rgba(0,0,0,0.18)'; g.fill(); } // 空的深格
        g.strokeStyle = 'rgba(0,0,0,0.42)'; g.lineWidth = Math.max(2, R * 0.16); g.stroke();
        g.strokeStyle = rgba(T.detail, 0.12); g.lineWidth = 1; g.stroke();
      }
    }
  } else if (deco === 'biolume') {
    // 深海螢光：會分岔的發光菌絲網路（外層光暈＋細亮芯），分岔與末端是亮的節點，再撒一些浮游光點
    g.lineCap = 'round'; g.lineJoin = 'round';
    const nodes = [];
    const grow = (x, y, a, len, depth) => {
      const pts = [[x, y]];
      for (let s = 0; s < len; s++) { a += (rnd() - 0.5) * 0.7; x += Math.cos(a) * ppu * 0.32; y += Math.sin(a) * ppu * 0.32; pts.push([x, y]); }
      const path = () => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); };
      path(); g.strokeStyle = rgba(T.detail, 0.07); g.lineWidth = 10 - depth * 2.5; g.stroke();
      path(); g.strokeStyle = rgba(T.detail, 0.55 - depth * 0.13); g.lineWidth = 2.2 - depth * 0.55; g.stroke();
      nodes.push([x, y, depth]);
      if (depth < 2) for (let b = 0; b < 2; b++) if (rnd() < 0.75) grow(x, y, a + (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.6), Math.max(3, Math.round(len * 0.7)), depth + 1);
    };
    for (let k = 0; k < 26; k++) grow(rnd() * W, rnd() * H, rnd() * TAU, 9 + ((rnd() * 6) | 0), 0);
    for (const [x, y, d] of nodes) { softDot(g, x, y, ppu * (0.3 - d * 0.06), T.detail, 0.4); softDot(g, x, y, ppu * 0.07, '#ffffff', 0.7); }
    for (let k = 0; k < 520; k++) { g.fillStyle = rgba(T.detail, 0.08 + rnd() * 0.3); g.fillRect(rnd() * W, rnd() * H, 1.6, 1.6); }
  } else if (deco === 'flesh') {
    // 肉質巢壁：幾片較亮的薄膜、平順的粗血管（暗色外緣＋紅色＋細高光）並分出細支，一顆顆發亮的膿包
    for (let k = 0; k < 14; k++) softDot(g, rnd() * W, rnd() * H, ppu * (1.2 + rnd() * 1.6), T.ground2, 0.5);
    g.lineCap = 'round'; g.lineJoin = 'round';
    const vessel = (x, y, a, n, w, branch) => {
      const pts = [[x, y]];
      for (let s = 0; s < n; s++) { a += (rnd() - 0.5) * 0.45; x += Math.cos(a) * ppu * 0.4; y += Math.sin(a) * ppu * 0.4; pts.push([x, y]); }
      const path = () => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); };
      path(); g.strokeStyle = 'rgba(24,0,8,0.5)'; g.lineWidth = w + 3; g.stroke();
      path(); g.strokeStyle = rgba(T.detail, 0.55); g.lineWidth = w; g.stroke();
      path(); g.strokeStyle = 'rgba(255,205,205,0.25)'; g.lineWidth = Math.max(1, w * 0.25); g.stroke();
      if (branch) for (let b = 0; b < 2; b++) if (rnd() < 0.7) { const p = pts[2 + ((rnd() * (n - 3)) | 0)]; vessel(p[0], p[1], a + (rnd() < 0.5 ? -1 : 1) * (0.7 + rnd() * 0.6), (n * 0.5) | 0, w * 0.5, false); }
    };
    for (let k = 0; k < 24; k++) vessel(rnd() * W, rnd() * H, rnd() * TAU, 10 + ((rnd() * 8) | 0), 4 + rnd() * 5, true);
    for (let k = 0; k < 60; k++) {
      const x = rnd() * W, y = rnd() * H, r = 3 + rnd() * 8;
      g.fillStyle = rgba(T.detail, 0.5); ellipsePath(g, x, y, r, r); g.fill();
      g.fillStyle = 'rgba(255,232,205,0.45)'; ellipsePath(g, x - r * 0.3, y - r * 0.35, r * 0.32, r * 0.32); g.fill();
    }
  } else if (deco === 'mycelium') {
    // 白色菌絲：細細的白線交織成網，幾塊深色孢子斑，散著紫色的小菇傘
    for (let k = 0; k < 30; k++) softDot(g, rnd() * W, rnd() * H, ppu * (0.6 + rnd()), T.ground3, 0.35);
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (let k = 0; k < 260; k++) {
      let x = rnd() * W, y = rnd() * H, a = rnd() * TAU;
      g.beginPath(); g.moveTo(x, y);
      const n = 6 + ((rnd() * 8) | 0);
      for (let s = 0; s < n; s++) { a += (rnd() - 0.5) * 1.1; x += Math.cos(a) * ppu * 0.25; y += Math.sin(a) * ppu * 0.25; g.lineTo(x, y); }
      g.strokeStyle = rgba(T.detail, 0.18 + rnd() * 0.3); g.lineWidth = 0.7 + rnd() * 1.1; g.stroke();
    }
    for (let k = 0; k < 90; k++) {
      const x = rnd() * W, y = rnd() * H, r = 2.5 + rnd() * 4;
      g.fillStyle = rgba(T.crystal, 0.75); ellipsePath(g, x, y, r, r * 0.8); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.7)'; ellipsePath(g, x - r * 0.25, y - r * 0.3, r * 0.35, r * 0.25); g.fill();
    }
  } else if (deco === 'meadow') {
    // 草原：一根根短草（三種深淺，各合成一條路徑一次畫完）＋開成一片一片的五瓣小花（花瓣 T.detail、花心 T.flowerCore）
    g.lineCap = 'round';
    for (const [col, al] of [[T.grass || T.ground2, 0.55], [T.ground3, 0.4], [T.grass || T.ground2, 0.3]]) {
      g.beginPath();
      for (let k = 0; k < cells * 4; k++) {
        const x = rnd() * W, y = rnd() * H, l = ppu * (0.07 + rnd() * 0.1), a = -Math.PI / 2 + (rnd() - 0.5) * 1.3;
        g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
      }
      g.strokeStyle = rgba(col, al); g.lineWidth = Math.max(1, ppu * 0.03); g.stroke();
    }
    for (let k = 0; k < cells * 1.2; k++) {
      const x = rnd() * W, y = rnd() * H, r = ppu * (0.045 + rnd() * 0.045), rot = rnd() * TAU;
      if (nz(x / ppu * 0.5 + 17, y / ppu * 0.5 + 3, 3) < 0.5) continue;
      g.fillStyle = rgba(T.detail, 0.8 + rnd() * 0.2);
      for (let q = 0; q < 5; q++) { const a = rot + q * TAU / 5; ellipsePath(g, x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.72, r * 0.72); g.fill(); }
      g.fillStyle = rgba(T.flowerCore || '#fff2a0', 0.95); ellipsePath(g, x, y, r * 0.5, r * 0.5); g.fill();
    }
  } else if (deco === 'lunar') {
    // 月壤：細碎的明暗顆粒＋大大小小的隕石坑（坑底暗、受光那側的坑緣亮、背光那側暗，大坑外圍有一圈噴濺）
    for (let k = 0; k < cells * 5; k++) { g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.09)'; const z = 1 + rnd() * 1.6; g.fillRect(rnd() * W, rnd() * H, z, z); }
    for (let k = 0; k < cells * 0.17; k++) {
      const x = rnd() * W, y = rnd() * H, r = ppu * (0.1 + Math.pow(rnd(), 2.4) * 1.1);
      if (r > ppu * 0.5) softDot(g, x, y, r * 1.7, T.detail, 0.08);
      const cg = g.createRadialGradient(x + r * 0.2, y + r * 0.2, r * 0.05, x, y, r);
      cg.addColorStop(0, 'rgba(0,0,0,0.32)'); cg.addColorStop(0.7, 'rgba(0,0,0,0.16)'); cg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = cg; g.fillRect(x - r, y - r, r * 2, r * 2);
      g.strokeStyle = rgba(T.detail, 0.4); g.lineWidth = Math.max(1, r * 0.14);
      g.beginPath(); g.arc(x, y, r * 0.86, Math.PI * 0.95, Math.PI * 1.8); g.stroke();
      g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = Math.max(1, r * 0.1);
      g.beginPath(); g.arc(x, y, r * 0.86, Math.PI * 1.95, Math.PI * 2.75); g.stroke();
    }
  } else if (deco === 'circuit') {
    // 甲板 / 地磚：兩格一塊的板子（對齊戰場格線；暗縫＋內側亮邊＋四角鉚釘，有的深一點），板縫間走著直角轉彎的發光電路（T.detail）
    const P = ppu * 2, [ox, oy] = toPx(-COLS / 2, -ROWS / 2);
    const sx = ((ox % P) + P) % P - P, sy = ((oy % P) + P) % P - P;
    for (let x = sx; x < W; x += P) for (let y = sy; y < H; y += P) {
      const v = rnd();
      if (v < 0.3) { g.fillStyle = 'rgba(0,0,0,0.16)'; g.fillRect(x, y, P, P); } else if (v > 0.85) { g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(x, y, P, P); }
      g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 2.5; g.strokeRect(x + 1, y + 1, P - 2, P - 2);
      g.strokeStyle = 'rgba(255,255,255,0.09)'; g.lineWidth = 1; g.strokeRect(x + 4, y + 4, P - 8, P - 8);
      g.fillStyle = 'rgba(255,255,255,0.2)';
      for (const [rx, ry] of [[7, 7], [P - 7, 7], [7, P - 7], [P - 7, P - 7]]) { ellipsePath(g, x + rx, y + ry, 1.6, 1.6); g.fill(); }
    }
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (let k = 0; k < cells * 0.035; k++) {
      let x = sx + Math.floor(rnd() * W / ppu) * ppu, y = sy + Math.floor(rnd() * H / ppu) * ppu, dir = (rnd() * 4) | 0;
      const pts = [[x, y]];
      for (let q = 0, n = 3 + ((rnd() * 4) | 0); q < n; q++) {
        const len = ppu * (1 + ((rnd() * 3) | 0));
        x += [len, 0, -len, 0][dir]; y += [0, len, 0, -len][dir]; pts.push([x, y]);
        dir = (dir + (rnd() < 0.5 ? 1 : 3)) % 4;
      }
      const path = () => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); };
      path(); g.strokeStyle = rgba(T.detail, 0.12); g.lineWidth = 7; g.stroke();
      path(); g.strokeStyle = rgba(T.detail, 0.7); g.lineWidth = 1.6; g.stroke();
      for (const p of [pts[0], pts[pts.length - 1]]) { softDot(g, p[0], p[1], 7, T.detail, 0.5); g.fillStyle = rgba(T.detail, 0.9); ellipsePath(g, p[0], p[1], 2.2, 2.2); g.fill(); }
    }
  } else if (deco === 'salt') {
    // 鹽殼 / 浮冰：歪斜的六角網格。頂點用整數座標編號再加偏移，相鄰格子共用的頂點位置一樣，接縫才接得起來；
    // 接縫是 T.detail 的脊（鹽湖是白色隆起、浮冰是深藍的海水縫，T.crackW 調粗細）＋一側的陰影，格子有深有淺
    const R = ppu * 0.95, hy = R * Math.sqrt(3), lw = T.crackW || 1;
    const seedN = hashStr(stage.key + 'salt') % 100000;
    const h2 = (a, b) => { let n = Math.imul(a, 374761393) + Math.imul(b, 668265263) + seedN; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
    const DX = [2, 1, -1, -2, -1, 1], DY = [0, 1, 1, 0, -1, -1];
    const vx = (X, Y) => X * R / 2 + (h2(X, Y) - 0.5) * R * 0.5, vy = (X, Y) => Y * hy / 2 + (h2(Y + 9173, X + 71) - 0.5) * R * 0.5;
    for (let c = -1; c * R * 1.5 < W + R; c++) {
      for (let r = -1; r * hy < H + hy; r++) {
        const Y0 = 2 * r + (c & 1);
        const poly = (dx, dy) => { g.beginPath(); for (let i = 0; i < 6; i++) { const X = 3 * c + DX[i], Y = Y0 + DY[i]; i ? g.lineTo(vx(X, Y) + dx, vy(X, Y) + dy) : g.moveTo(vx(X, Y) + dx, vy(X, Y) + dy); } g.closePath(); };
        const v = h2(c + 1000, r + 1000);
        poly(0, 0);
        if (v < 0.3) { g.fillStyle = 'rgba(0,0,0,0.07)'; g.fill(); } else if (v > 0.8) { g.fillStyle = 'rgba(255,255,255,0.06)'; g.fill(); }
        poly(1.5, 1.5); g.strokeStyle = 'rgba(0,0,0,0.16)'; g.lineWidth = 3 * lw; g.stroke();
        poly(0, 0); g.strokeStyle = rgba(T.detail, 0.5); g.lineWidth = 2 * lw; g.stroke();
      }
    }
  } else if (deco === 'shards') {
    // 水晶碎片：一簇簇細長的三角晶片（半透明 T.detail＋白色亮邊），底下一圈微光，四處有閃光點
    for (let k = 0; k < cells * 0.07; k++) {
      const x = rnd() * W, y = rnd() * H, n = 3 + ((rnd() * 4) | 0), base = rnd() * TAU;
      softDot(g, x, y, ppu * 0.5, T.detail, 0.14);
      for (let q = 0; q < n; q++) {
        const a = base + q * TAU / n + (rnd() - 0.5) * 0.6, L = ppu * (0.18 + rnd() * 0.3), w = L * 0.22;
        const tx = x + Math.cos(a) * L, ty = y + Math.sin(a) * L, nx = -Math.sin(a) * w, ny = Math.cos(a) * w;
        g.beginPath(); g.moveTo(x + nx, y + ny); g.lineTo(tx, ty); g.lineTo(x - nx, y - ny); g.closePath();
        g.fillStyle = rgba(T.detail, 0.45); g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = 1; g.stroke();
      }
    }
    for (let k = 0; k < cells * 0.3; k++) { g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(rnd() * W, rnd() * H, 1.3, 1.3); }
  } else if (deco === 'lilypad') {
    // 睡蓮：水面細細的漣漪，一叢叢圓形的蓮葉（缺一角、葉脈、一側陰影），少數葉子上開著蓮花（T.detail）
    g.strokeStyle = 'rgba(255,255,255,0.06)'; g.lineWidth = 1.2;
    for (let k = 0; k < cells * 0.12; k++) { const x = rnd() * W, y = rnd() * H, r = ppu * (0.2 + rnd() * 0.6); g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); }
    for (let k = 0; k < cells * 0.26; k++) {
      const x = rnd() * W, y = rnd() * H, r = ppu * (0.22 + rnd() * 0.3), a0 = rnd() * TAU, bloom = rnd() < 0.18;
      if (nz(x / ppu * 0.45 + 5, y / ppu * 0.45 + 9, 3) < 0.48) continue;
      const pad = (dx, dy) => { g.beginPath(); g.moveTo(x + dx, y + dy); g.arc(x + dx, y + dy, r, a0 + 0.35, a0 + TAU - 0.35); g.closePath(); };
      pad(1.5, 1.5); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fill();
      pad(0, 0); g.fillStyle = rgba(T.pad || '#2e6a3a', 0.95); g.fill();
      g.strokeStyle = rgba(T.padDark || '#1e4a2a', 0.8); g.lineWidth = 1;
      for (let q = 0; q < 6; q++) { const a = a0 + 0.6 + q * (TAU - 1.2) / 5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * r * 0.85, y + Math.sin(a) * r * 0.85); g.stroke(); }
      if (bloom) {
        const fr = r * 0.45;
        g.fillStyle = rgba(T.detail, 0.95);
        for (let q = 0; q < 8; q++) { const a = q * TAU / 8; ellipsePath(g, x + Math.cos(a) * fr * 0.55, y + Math.sin(a) * fr * 0.55, fr * 0.45, fr * 0.45); g.fill(); }
        g.fillStyle = 'rgba(255,240,170,0.95)'; ellipsePath(g, x, y, fr * 0.35, fr * 0.35); g.fill();
      }
    }
  }
  }
  g.restore();
  // 隕石坑
  for (let k = 0; k < 16; k++) {
    const x = rnd() * W, y = rnd() * H, r = (0.4 + rnd() * 1.2) * ppu;
    const cg = g.createRadialGradient(x, y, r * 0.2, x, y, r);
    cg.addColorStop(0, 'rgba(0,0,0,0.28)'); cg.addColorStop(0.8, 'rgba(0,0,0,0.12)'); cg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = cg; g.fillRect(x - r, y - r, r * 2, r * 2);
    g.strokeStyle = 'rgba(255,255,255,0.10)'; g.lineWidth = 2;
    g.beginPath(); g.arc(x, y, r * 0.85, Math.PI * 0.9, Math.PI * 1.7); g.stroke();
  }
  // 地圖格子特徵
  for (let r = 0; r < ROWS; r++) {
    for (let cc = 0; cc < COLS; cc++) {
      const t = terrain[r * COLS + cc];
      const [px, py] = toPx(wx(cc), wz(r));
      if (t === T_HAZARD) {
        const hz = hexToRgb(T.hazard);
        g.save();
        g.beginPath(); rrect(g, px + 1, py + 1, ppu - 2, ppu - 2, ppu * 0.18);
        g.fillStyle = `rgba(${hz.r},${hz.g},${hz.b},0.72)`; g.fill();
        g.clip();
        if (decos.includes('glacia')) {
          g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 1.5;
          for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(px + rnd() * ppu, py); g.lineTo(px + rnd() * ppu, py + ppu); g.stroke(); }
          softDot(g, px + ppu * 0.5, py + ppu * 0.5, ppu * 0.6, '#ffffff', 0.25);
        } else {
          for (let k = 0; k < 5; k++) softDot(g, px + rnd() * ppu, py + rnd() * ppu, ppu * (0.15 + rnd() * 0.25), T.detail, 0.35);
        }
        g.restore();
      } else if (t === T_CHASM) {
        // 裂谷：預設是熔岩（伊格尼斯），關卡可以在 theme.chasm 換成別的顏色（倪克斯的虛空裂隙是紫色）
        const cc = T.chasm || ['#ffe080', '#ff7a1a', '#8a1a04'];
        const lg = g.createRadialGradient(px + ppu / 2, py + ppu / 2, 2, px + ppu / 2, py + ppu / 2, ppu * 0.75);
        lg.addColorStop(0, cc[0]); lg.addColorStop(0.45, cc[1]); lg.addColorStop(1, cc[2]);
        g.fillStyle = lg; g.fillRect(px - 2, py - 2, ppu + 4, ppu + 4);
      } else if (t === T_ROCK) {
        softDot(g, px + ppu / 2, py + ppu / 2, ppu * 0.7, '#000000', 0.35);
      } else if (t === T_SPAWN) {
        softDot(g, px + ppu / 2, py + ppu / 2, ppu * 1.3, stage.mpal.dark, 0.85);
        softDot(g, px + ppu / 2, py + ppu / 2, ppu * 0.9, stage.mpal.glow, 0.25);
      } else if (t === T_EXIT) {
        softDot(g, px + ppu / 2, py + ppu / 2, ppu * 1.2, '#7fe8ff', 0.3);
      }
    }
  }
  // 戰場外圍稍暗，凸顯可建造區
  const [fx0, fz0] = toPx(-COLS / 2, -ROWS / 2), [fx1, fz1] = toPx(COLS / 2, ROWS / 2);
  g.fillStyle = 'rgba(0,0,0,0.28)';
  g.fillRect(0, 0, W, fz0); g.fillRect(0, fz1, W, H - fz1); g.fillRect(0, fz0, fx0, fz1 - fz0); g.fillRect(fx1, fz0, W - fx1, fz1 - fz0);
  g.strokeStyle = 'rgba(160,220,255,0.35)'; g.lineWidth = 3;
  g.strokeRect(fx0, fz0, fx1 - fx0, fz1 - fz0);
  return c;
}

/* ---------- 小貼圖 ---------- */
let _softTex = null;
function softTexture() {
  if (_softTex) return _softTex;
  const c = makeCanvas(64, 64), g = c.getContext('2d');
  const rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.3, 'rgba(255,255,255,0.55)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
  _softTex = new THREE.CanvasTexture(c);
  _softTex._shared = true;
  return _softTex;
}
function makeSwirlTexture(col) {
  const c = makeCanvas(256, 256), g = c.getContext('2d');
  g.translate(128, 128);
  const rg = g.createRadialGradient(0, 0, 0, 0, 0, 128);
  rg.addColorStop(0, 'rgba(0,0,0,1)'); rg.addColorStop(0.25, rgba(col, 0.25)); rg.addColorStop(0.7, rgba(col, 0.55)); rg.addColorStop(1, rgba(col, 0));
  g.fillStyle = rg; g.beginPath(); g.arc(0, 0, 128, 0, TAU); g.fill();
  g.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 6; k++) {
    g.rotate(TAU / 6);
    g.strokeStyle = rgba(col, 0.6); g.lineWidth = 6;
    g.beginPath();
    for (let s = 0; s <= 30; s++) { const t = s / 30; const r = 20 + t * 100, a = t * 2.6; const x = Math.cos(a) * r, y = Math.sin(a) * r; if (s) g.lineTo(x, y); else g.moveTo(x, y); }
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  return t;
}
function makeCliffTexture(theme) {
  const W = 256, H = 256;
  const c = makeCanvas(W, H), g = c.getContext('2d');
  const nz = makeNoise(hashStr(theme.cliff) % 9999, 8);
  const img = g.createImageData(W, H), d = img.data;
  const A = hexToRgb(theme.cliff), B = hexToRgb(theme.cliffDark), R = hexToRgb(theme.rockLight);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const n = nz(x / 32, y / 32 * 0.35, 4);
    const strata = Math.sin(y * 0.12 + n * 6) * 0.5 + 0.5;
    const t = Math.min(1, Math.max(0, n * 1.2 - 0.1));
    let r = lerp(B.r, A.r, t), gg = lerp(B.g, A.g, t), b = lerp(B.b, A.b, t);
    r = lerp(r, R.r, strata * 0.18); gg = lerp(gg, R.g, strata * 0.18); b = lerp(b, R.b, strata * 0.18);
    const i = (y * W + x) * 4; d[i] = r; d[i + 1] = gg; d[i + 2] = b; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return texFromCanvas(c, { repeat: true });
}
