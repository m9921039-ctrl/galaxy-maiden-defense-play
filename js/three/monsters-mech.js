'use strict';
/* =========================================================
 *  星娘防線 — three/monsters-mech.js
 *  怪物造型 2「機械改造」：蟲群被機械智慧捕獲、改造——
 *   ・甲殼保留本關的配色（當成塗裝），加上斜切的裝甲板、鋼框、鉚釘
 *   ・眼睛換成面罩式感測器（黑色外殼裡一條發光的橫槽）或單眼鏡頭
 *   ・腳換成塗裝的大腿＋關節軸＋鋼管小腿＋液壓活塞，背上有發光的能量導管與推進器
 *  骨骼名稱、動畫節奏都沿用原本的造型（monsters3d.js），體型、飛行高度、判定都不變
 * ========================================================= */
const MONSTER_BUILD_MECH = {};

/* ---------- 共用部件 ---------- */
/** 六角柱（裝甲、外殼）：固定 6 邊，低畫質也不會變成方塊 */
function mechHex(rt, rb, h) { return new THREE.CylinderGeometry(rt, rb, h, 6); }
/**
 * 機械腳：塗裝的六角大腿＋橫向的關節軸＋鋼管小腿＋金屬爪尖（中畫質以上大腿下有液壓活塞）。
 * 參數、骨骼名稱、回傳值都跟 addLeg 一樣（legAnim 通用）；mat 是大腿的塗裝（預設本關甲殼色）
 */
function mechLeg(T, A, name, sx, hip, a, L1, L2, r, mat, parent) {
  const dx = sx * Math.cos(a), dz = Math.sin(a);
  const knee = [hip[0] + dx * L1 * 0.8, hip[1] + L1 * 0.5, hip[2] + dz * L1 * 0.8];
  const foot = [knee[0] + dx * L2 * 0.45, 0.4, knee[2] + dz * L2 * 0.45];
  const up = T.bone(name, parent || 'body', hip);
  const kn = T.bone(name + 'k', name, knee);
  A(name, mat || 'p:shell', rod(r * 1.2, r * 0.95, hip, knee, 6));
  const ax = [-dz * r * 1.1, 0, dx * r * 1.1]; // 關節軸：腳所在平面的法線（水平）
  A(name + 'k', 'p:metalD', rod(r * 0.95, r * 0.95, vAdd(knee, ax, -1), vAdd(knee, ax), sg(10, 6)));
  const ankle = [foot[0], foot[1] + 1.6, foot[2]];
  A(name + 'k', 'p:steel', rod(r * 0.6, r * 0.36, knee, ankle, sg(6, 4)));
  A(name + 'k', 'p:metal', spike(r * 0.55, ankle, [foot[0] + dx * 1.3, 0, foot[2] + dz * 1.3], 4));
  if (GQ.level >= 2) { // 液壓活塞（黃銅缸＋鋼桿），貼在大腿下方
    const o = [0, -r * 1.05, 0], p1 = vAdd(vMix(hip, knee, 0.12), o), p2 = vAdd(vMix(hip, knee, 0.88), o), pm = vMix(p1, p2, 0.55);
    A(name, 'p:brass', rod(r * 0.42, r * 0.42, p1, pm, 6));
    A(name, 'p:steel', rod(r * 0.22, r * 0.22, pm, p2, 4));
  }
  return { up, kn, sx, phase: 0 };
}
/** 機械腳一整組（跟 addLegs 一樣的參數） */
function mechLegs(T, A, rows, hipY, hipX, L1, L2, r, gait) { return addLegs(T, A, rows, hipY, hipX, L1, L2, r, gait, mechLeg); }
/**
 * 面罩：貼著頭部前方的弧形黑色外殼＋一條發光的橫槽。
 * c 是頭在面罩高度的中心，rx / rz 是頭在這個高度的半徑，h 是發光槽的高度，arc 是包覆的角度（弧度），tilt 往下低頭的角度
 */
function mechVisor(A, bone, c, rx, rz, h, arc, tilt) {
  arc = arc || 2.2;
  const band = (k, hh, ar) => { const g = new THREE.CylinderGeometry(1, 1, hh, sg(14, 6), 1, true, -ar / 2, ar); g.scale(rx * k, 1, rz * k); return g; };
  const o = { r: [tilt || 0, 0, 0], p: c };
  A(bone, 'p:black', band(1.03, h * 1.9, arc * 1.12), o);
  A(bone, 'p:eye', band(1.08, h * 0.62, arc), o);
}
/** 單眼鏡頭：鋼框圓筒＋發光鏡片，dir 是鏡頭朝向（單位向量） */
function mechLens(A, bone, p, r, dir) {
  A(bone, 'p:metalD', rod(r, r * 1.1, vAdd(p, dir, -r * 0.4), vAdd(p, dir, r * 0.35), sg(12, 6)));
  A(bone, 'p:eye', rod(r * 0.66, r * 0.66, vAdd(p, dir, r * 0.3), vAdd(p, dir, r * 0.5), sg(12, 6)));
}
/** 推進器：喇叭狀的鋼噴嘴＋噴口裡發光的圓盤；dir 是噴氣方向（單位向量），r 噴口半徑，len 長度 */
function mechThruster(A, bone, p, dir, r, len) {
  const end = vAdd(p, dir, len);
  A(bone, 'p:metal', rod(r * 0.7, r, p, end, sg(10, 6)));
  A(bone, 'p:glow', rod(r * 0.78, r * 0.78, vAdd(end, dir, -0.25), vAdd(end, dir, 0.08), sg(10, 6)));
  if (GQ.level >= 2) A(bone, 'p:metalD', GEO.torus(r * 0.95, Math.max(0.25, r * 0.13), 3, sg(12, 6)), { r: dirEuler(dir), p: end });
}
/** 讓預設朝 +z 的圓環 / 圓盤面向 dir 的旋轉（只看 dir 的方向） */
function dirEuler(dir) {
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(dir[0], dir[1], dir[2]).normalize());
  const e = new THREE.Euler().setFromQuaternion(q);
  return [e.x, e.y, e.z];
}
/** 能量導管：沿曲線的發光細管（低畫質省略） */
function mechConduit(A, bone, pts, r, minLevel) {
  if (GQ.level < (minLevel === undefined ? 1 : minLevel)) return;
  A(bone, 'p:glow', strand(pts, () => r * 2, () => r * 2, { out: [0, 1, 0], along: 6, around: 4 }));
}
/** 天線桿：鋼桿＋尖端發光的小珠（中畫質以上） */
function mechMast(A, bone, base, tip, r) {
  A(bone, 'p:steel', rod(r * 0.55, r, tip, base, 4));
  if (GQ.level >= 2) A(bone, 'p:glow', GEO.sphere(r * 1.5, 6, 4), { p: tip });
}
/** 排氣管：深色鋼管，管口一圈發光 */
function mechExhaust(A, bone, base, tip, r) {
  A(bone, 'p:metalD', rod(r, r * 1.1, base, tip, sg(8, 5)));
  const d = vAdd(tip, base, -1), L = Math.hypot(d[0], d[1], d[2]) || 1, u = [d[0] / L, d[1] / L, d[2] / L];
  A(bone, 'p:glow', rod(r * 0.8, r * 0.8, vAdd(tip, u, -0.2), vAdd(tip, u, 0.12), sg(8, 5)));
}
/** 一排鉚釘（高畫質） */
function mechRivets(A, bone, pts, r) {
  if (GQ.level < 3) return;
  for (const p of pts) A(bone, 'p:steel', GEO.sphere(r, 5, 3), { p });
}
/** 鋼鉗大顎：剖面是菱形的金屬鉗（左右各一，掛在 bone+'L' / bone+'R'） */
function mechMandibles(A, bone, x, y, z, len, w) {
  for (const sx of [-1, 1]) {
    A(bone + (sx < 0 ? 'L' : 'R'), 'p:steel', strand([[sx * x, y, z], [sx * (x + len * 0.4), y - 0.3, z + len * 0.5], [sx * x * 0.25, y - 0.6, z + len]], taper(w, 0.8), taper(w * 0.55, 0.8), { out: [0, 1, 0], along: 5, around: 4 }));
  }
}

/* ---------- 各怪物 ---------- */
MONSTER_BUILD_MECH.skitter = (T, A) => {
  T.unit = 20;
  T.bone('body', 'root', [0, 8, 0]); T.bone('head', 'body', [0, 8.5, 8]);
  T.bone('headL', 'head', [-2, 7, 13]); T.bone('headR', 'head', [2, 7, 13]);
  // 腹部：塗裝的甲殼＋背上一塊斜切的六角裝甲板，板上兩條發光的散熱槽；尾端是推進器
  A('body', 'p:shell', GEO.ellipsoid(6.6, 5, 9.2), { p: [0, 8.3, -7] });
  A('body', 'p:light', mechHex(4.6, 5.6, 2.2), { s: [1, 1, 1.55], r: [0.1, Math.PI / 6, 0], p: [0, 12.2, -6.8] });
  for (const sx of [-1, 1]) A('body', 'p:glow', GEO.box(0.8, 0.6, 7.5), { r: [0.1, 0, 0], p: [sx * 2, 13.35, -6.6] });
  mechRivets(A, 'body', [[-4.2, 12.6, -2.6], [4.2, 12.6, -2.6], [-4.2, 12, -11], [4.2, 12, -11]], 0.45);
  mechThruster(A, 'body', [0, 8.6, -15], [0, 0, -1], 2.4, 2.4);
  // 胸部：鋼製的六角艙段＋深色的接環；背上兩根排氣管
  A('body', 'p:metal', mechHex(4.4, 4.9, 7.4), { r: [Math.PI / 2, 0, 0], p: [0, 8.9, 1.6] });
  A('body', 'p:metalD', GEO.torus(4.6, 0.7, 4, sg(16, 8)), { p: [0, 8.9, -2] });
  for (const sx of [-1, 1]) mechExhaust(A, 'body', [sx * 2.2, 11.8, 0.5], [sx * 3.3, 15.4, -3.2], 0.85);
  // 頭：塗裝的頭殼＋面罩感測器；鋼鉗大顎；天線
  A('head', 'p:shell', GEO.ellipsoid(4.4, 3.7, 4.7), { p: [0, 8.2, 9.5] });
  mechVisor(A, 'head', [0, 9.2, 9.5], 4.3, 4.6, 1.2, 2.3);
  A('head', 'p:metalD', GEO.ellipsoid(3, 1.4, 2.2), { p: [0, 6.3, 12.5] }); // 下顎座
  mechMandibles(A, 'head', 2, 7, 13, 6, 2.2);
  for (const sx of [-1, 1]) mechMast(A, 'head', [sx * 1.6, 11.2, 11.5], [sx * 3.6, 14.2, 15.2], 0.5);
  const legs = mechLegs(T, A, [[4, 0.7], [1, 0], [-2, -0.7]], 8, 4, 6.5, 9, 1.1);
  T.anim = (P, s) => {
    const ph = s.walk * 9 + s.t * 2;
    legAnim(P, legs, ph, 0.38, 0.35);
    P.p[T.boneIdx.body * 3 + 1] = Math.abs(Math.sin(ph)) * 0.6;
    const m = Math.sin(s.t * 9) * 0.25;
    P.r[T.boneIdx.headL * 3 + 1] = m; P.r[T.boneIdx.headR * 3 + 1] = -m;
  };
};

/* ---------- 一般怪物：幼體、鐮刃戰蟲、棘背獵犬、酸囊噴吐蟲、孵化母蟲、巨角甲獸（各自的小工具放在區塊裡） ---------- */
(() => {
  // 這個檔案自己用的小工具
  /** 硬邊：拆成不共用頂點的三角形、每面各自的法線（斜切的裝甲看起來有稜有角；三角形數不變） */
  const facet = g => { const n = g.toNonIndexed(); n.computeVertexNormals(); return n; };
  /** 平放的六角裝甲板：w 左右半寬、d 前後半長、h 厚度、top 頂面縮小比例（斜切的邊）；long = 尖角朝前後（否則尖角朝左右） */
  function hexPlate(w, d, h, top, long) {
    const g = new THREE.CylinderGeometry(top === undefined ? 0.78 : top, 1, h, 6);
    if (long) g.scale(w / 0.866, 1, d);
    else { g.rotateY(Math.PI / 6); g.scale(w, 1, d / 0.866); }
    return facet(g);
  }
  /** 鰭片：yz 平面上的多邊形（點是 [往後, 往上]），沿 x 擠出 th 厚 */
  function finGeo(pts, th) { const g = GEO.shape(pts, th); g.rotateY(Math.PI / 2); return g; }
  /** 橢球的上蓋（塗裝外殼）：從頂點往下蓋到極角 th（π/2 = 赤道）；中畫質以上下緣一圈鋼邊（rim 材質） */
  function capShell(A, bone, mat, c, rx, ry, rz, th, rim) {
    const g = new THREE.SphereGeometry(1, sg(16, 6), sg(8, 3), 0, TAU, 0, th);
    g.scale(rx, ry, rz);
    A(bone, mat, g, { p: c });
    if (rim && GQ.level >= 1) {
      const k = Math.sin(th);
      A(bone, rim, GEO.torus(1, 0.06, 3, sg(20, 8)), { s: [rx * k, rz * k, rx * k], r: [Math.PI / 2, 0, 0], p: [c[0], c[1] + ry * Math.cos(th), c[2]] });
    }
  }
  /**
   * 拱形裝甲環（一節節蓋在腹部上）：剖面是多邊形的拱（n 面，從頂端往兩側各展開 a0 弧度），厚 th、前後長 len（沿 z）。
   * rx / ry 是拱的內緣半徑（多邊形的面剛好貼著這個橢圓）
   */
  function archBand(rx, ry, th, len, n, a0) {
    const k = 1 / Math.cos(a0 / n), out = [], inn = [];
    for (let i = 0; i <= n; i++) {
      const f = -a0 + (2 * a0 * i) / n, sf = Math.sin(f), cf = Math.cos(f);
      inn.push([rx * k * sf, ry * k * cf]);
      out.push([(rx * k + th) * sf, (ry * k + th) * cf]);
    }
    return GEO.shape(out.concat(inn.reverse()), len);
  }
  /** 貼著橢球（中心 c、半徑 r）前方的一塊面甲：方位 arc（以 +z 為中心）、極角 t0～t1（0 = 頂端） */
  function facePlate(c, r, arc, t0, t1) {
    const g = new THREE.SphereGeometry(1, sg(12, 5), sg(5, 2), Math.PI / 2 - arc / 2, arc, t0, t1 - t0);
    g.scale(r[0], r[1], r[2]); g.translate(c[0], c[1], c[2]);
    return g;
  }
  /** 橢球（中心 c、半徑 r）表面 (x, y) 處的一條細槽：長 len、寬 wid，slant 是傾斜角 */
  function surfSlit(A, bone, mat, c, r, x, y, len, wid, slant) {
    const u = (x - c[0]) / r[0], v = (y - c[1]) / r[1], w = Math.sqrt(Math.max(0, 1 - u * u - v * v));
    const g = GEO.box(len, wid, 0.36); g.rotateZ(slant || 0);
    A(bone, mat, g, { r: dirEuler([u / r[0], v / r[1], w / r[2]]), p: [x, y, c[2] + r[2] * w] });
  }
  /** 橫跨頭頂的面罩帶（從一側繞過頭頂到另一側）：c 帶子中心、rx / ry 頭在這裡的剖面半徑、w 帶寬（沿 z）、arc 包覆角度、tilt 前傾 */
  function bandVisor(A, bone, c, rx, ry, w, arc, tilt) {
    const band = (k, ww, ar) => { const g = new THREE.CylinderGeometry(1, 1, ww, sg(14, 6), 1, true, -ar / 2, ar); g.rotateX(-Math.PI / 2); g.scale(rx * k, ry * k, 1); return g; };
    const o = { r: [tilt || 0, 0, 0], p: c };
    A(bone, 'p:black', band(1.03, w, arc * 1.08), o);
    A(bone, 'p:eye', band(1.075, w * 0.34, arc), o);
  }
  /** 橢球（中心 c、半徑 r）表面上的點與法線：sx 左右、e 仰角（0 = 側面赤道）、z 前後位置 */
  function ellPt(c, r, sx, e, z) {
    const t = (z - c[2]) / r[2], k = Math.sqrt(Math.max(0, 1 - t * t));
    const p = [sx * r[0] * k * Math.cos(e), c[1] + r[1] * k * Math.sin(e), z];
    const n = [p[0] / r[0] ** 2, (p[1] - c[1]) / r[1] ** 2, (z - c[2]) / r[2] ** 2], L = Math.hypot(n[0], n[1], n[2]);
    return { p, n: n.map(v => v / L) };
  }
  /** 舷窗：鋼框裡透出發光的蛋（p 表面點、n 朝外的法線、r 半徑）；低畫質的框是六角形 */
  function porthole(A, bone, p, n, r) {
    const e = dirEuler(n);
    A(bone, 'p:glow', GEO.sphere(r, 8, 6), { s: [1, 1, 0.5], r: e, p: vAdd(p, n, 0.15) });
    if (GQ.level >= 2) A(bone, 'p:steel', GEO.torus(r * 1.08, r * 0.24, 3, sg(12, 6)), { r: e, p: vAdd(p, n, 0.2) });
    else A(bone, 'p:metalD', between(new THREE.CylinderGeometry(r * 1.25, r * 1.25, 0.9, 6, 1, true), vAdd(p, n, -0.3), vAdd(p, n, 0.6)));
  }
  /** 刀身（blade 同一條曲線）凹側刃口上的一條發光細條：w 是刀身寬，wid / th 是細條的寬與厚 */
  function bladeEdge(pts, w, wid, th) {
    const V = p => new THREE.Vector3(p[0], p[1], p[2]);
    const curve = new THREE.CatmullRomCurve3(pts.map(V), false, 'catmullrom', 0.5);
    const c = pts.reduce((a, p) => a.add(V(p)), new THREE.Vector3()).multiplyScalar(1 / pts.length);
    const P = new THREE.Vector3(), Tg = new THREE.Vector3(), O = new THREE.Vector3(), B = new THREE.Vector3();
    const at = s => { curve.getPointAt(s, P); curve.getTangentAt(s, Tg).normalize(); O.set(1, 0, 0).addScaledVector(Tg, -Tg.x).normalize(); B.crossVectors(Tg, O).normalize(); };
    at(0.5);
    const side = B.dot(c.clone().sub(P)) > 0 ? 1 : -1, edge = [];
    for (let i = 0; i <= 8; i++) {
      const s = 0.06 + (i / 8) * 0.9;
      at(s);
      const hw = (w * Math.sin(Math.PI * Math.min(1, 0.12 + s * 0.88)) + 0.2) / 2 * side * 0.92;
      edge.push([P.x + B.x * hw, P.y + B.y * hw, P.z + B.z * hw]);
    }
    return strand(edge, s => wid * (1 - 0.6 * s), s => th * (1 - 0.7 * s) + 0.35, { out: [1, 0, 0], along: 8, around: 4 });
  }

  Object.assign(MONSTER_BUILD_MECH, {
    /* 幼體：小小的無人機蟲——軟軟的幼蟲身體上蓋著圓滾滾的塗裝外殼、前面一顆單眼鏡頭、背上一節發光的電池、細細的機械腳 */
    broodling(T, A) {
      T.unit = 20;
      T.bone('body', 'root', [0, 7, 0]);
      A('body', 'p:flesh', GEO.ellipsoid(6.1, 4.7, 8.6), { p: [0, 7.6, -5.2] });
      capShell(A, 'body', 'p:shell', [0, 7.6, -5.2], 6.5, 5.05, 9, 1.2, 'p:metalD');
      // 背上的電池：發光的六角柱＋兩端的鋼蓋
      const cell = new THREE.CylinderGeometry(1.5, 1.5, 5.6, 6);
      A('body', 'p:glow', cell, { r: [Math.PI / 2 + 0.02, 0, 0], p: [0, 12.5, -5.2] });
      for (const z of [-2, -8.4]) A('body', 'p:metalD', new THREE.CylinderGeometry(1.95, 1.95, 1, 6), { r: [Math.PI / 2, 0, 0], p: [0, 12.5, z] });
      mechThruster(A, 'body', [0, 7.4, -13.1], [0, 0, -1], 1.7, 1.4);
      // 頭：塗裝的感測艙＋單眼鏡頭；頭頂一塊六角護甲；鋼牙
      A('body', 'p:shell', GEO.ellipsoid(4.8, 4.2, 5.4), { p: [0, 7.6, 3] });
      if (GQ.level >= 1) A('body', 'p:light', hexPlate(3.4, 3.4, 1.1, 0.75, true), { r: [-0.18, 0, 0], p: [0, 11.3, 3.4] });
      mechLens(A, 'body', [0, 8.2, 8.1], 2, [0, -0.1, 0.995]);
      for (const sx of [-1, 1]) A('body', 'p:steel', spike(0.9, [sx * 1.9, 6, 7], [sx * 0.8, 5.2, 11], 4));
      if (GQ.level >= 1) for (const sx of [-1, 1]) mechMast(A, 'body', [sx * 1.5, 11.2, 4.6], [sx * 2.8, 13.4, 7.4], 0.45);
      mechRivets(A, 'body', [[-4.6, 10.6, -1.5], [4.6, 10.6, -1.5], [-4.6, 10.4, -9], [4.6, 10.4, -9]], 0.4);
      const legs = mechLegs(T, A, [[3, 0.6], [-1, -0.2], [-4, -0.8]], 7, 3.5, 5.5, 8, 0.9);
      T.anim = (P, s) => { legAnim(P, legs, s.walk * 11 + s.t * 2, 0.4, 0.4); };
    },

    /* 鐮刃戰蟲：鋼製鐮刃（凹側一道發光的刃口）、六角肩甲、一節節裝甲環包住的腹部、背上一排深色散熱鰭片、面罩＋兩顆小鏡頭 */
    warrior(T, A) {
      T.unit = 22;
      T.bone('body', 'root', [0, 13, 0]); T.bone('head', 'body', [0, 17, 10]);
      T.bone('headL', 'head', [-2, 15, 15]); T.bone('headR', 'head', [2, 15, 15]);
      // 腹部：塗裝的甲殼＋四節拱形裝甲環（往後疊）
      A('body', 'p:shell', GEO.ellipsoid(9, 7, 12.5), { p: [0, 13, -10] });
      const abK = z => Math.sqrt(Math.max(0, 1 - ((z + 10) / 12.5) ** 2));
      [[-3.4, 5.6], [-8.2, 5.4], [-13, 5], [-17.6, 4.4], [-21, 2.8]].forEach(([z, len]) => {
        const kk = Math.max(abK(z + len / 2 - 0.6), abK(z));
        A('body', 'p:light', archBand(9 * kk + 0.1, 7 * kk + 0.1, 1.2, len, 3, 1.25), { r: [0.12, 0, 0], p: [0, 13.3, z] });
      });
      // 背上的散熱鰭片：一排橫向的薄片（梯形，越往後越矮；中畫質以上頂端發紅熱的光），根部一道發光的導管
      const topY = z => 13 + 7 * abK(z) * 1.08 + 1.2;
      const nf = GQ.level >= 1 ? 5 : 4;
      for (let k = 0; k < nf; k++) {
        const t = k / (nf - 1), z = lerp(-2.2, -17.5, t), h = lerp(5.6, 3.4, t), w = lerp(2.3, 1.6, t), y = topY(z) - 0.6;
        A('body', 'p:dark', GEO.shape([[-w, 0], [w, 0], [w * 0.55, h], [-w * 0.55, h]], 0.42), { r: [-0.45, 0, 0], p: [0, y, z] });
        if (GQ.level >= 2) A('body', 'p:glow', GEO.box(w * 1.1, 0.42, 0.5), { r: [-0.45, 0, 0], p: [0, y + h * Math.cos(0.45), z - h * Math.sin(0.45)] });
      }
      mechConduit(A, 'body', [[0, topY(-1) + 0.2, -1], [0, topY(-9) + 0.2, -9], [0, topY(-18.5) + 0.1, -18.5]], 0.45);
      // 腹部兩側的發光散熱槽（鋼框）
      for (const sx of [-1, 1]) {
        A('body', 'p:metalD', GEO.box(0.8, 2.2, 7.4), { p: [sx * 8.75, 12.6, -10] });
        A('body', 'p:glow', GEO.box(0.5, 1.1, 6.4), { p: [sx * 9.1, 12.6, -10] });
      }
      // 胸部：鋼製的六角艙段＋腹面；頸部的鋼環
      A('body', 'p:metal', facet(new THREE.CylinderGeometry(5, 6.2, 9, 6)), { r: [Math.PI / 2 - 0.35, 0, 0], p: [0, 15, 3] });
      A('body', 'p:dark', GEO.ellipsoid(6, 4, 10, 12, 8), { p: [0, 9.5, -6] });
      if (GQ.level >= 1) A('body', 'p:metalD', GEO.torus(4.4, 0.8, 4, sg(16, 8)), { r: [-0.5, 0, 0], p: [0, 17.2, 8.6] });
      // 頭：塗裝的頭殼＋黑色面甲上四道斜的發光細槽（原本的四顆眼）；頭頂三根鋼刺；鋼鉗大顎
      const hc = [0, 17.5, 13], hr = [5, 4.6, 6.2];
      A('head', 'p:shell', GEO.ellipsoid(hr[0], hr[1], hr[2]), { p: hc });
      A('head', 'p:black', facePlate(hc, hr.map(v => v * 1.03), 1.75, 0.82, 1.56));
      for (const sx of [-1, 1]) for (const [x, y, len] of [[1.35, 20.1, 1.9], [2.6, 18.5, 2.1]]) surfSlit(A, 'head', 'p:eye', hc, hr.map(v => v * 1.05), sx * x, y, len, 0.5, sx * 0.4);
      for (const sx of [-1, 0, 1]) A('head', 'p:steel', spike(1.2, [sx * 2.5, 20.5, 11], [sx * 4.5, 26, 5], 4));
      mechMandibles(A, 'head', 2, 15, 17, 6, 2.2);
      // 肩甲：斜切的六角板（中畫質以上後面一根排氣管）
      for (const sx of [-1, 1]) {
        A('body', 'p:light', hexPlate(3.5, 3.3, 1.7, 0.7), { r: [0.3, 0, -sx * 0.5], p: [sx * 5.8, 19.4, 7.4] });
        if (GQ.level >= 2) mechExhaust(A, 'body', [sx * 6.2, 20.2, 5.2], [sx * 8.4, 23.4, 2.8], 0.62);
      }
      // 鐮刃臂：塗裝的上臂、鋼關節軸、鋼刀身＋凹側發光刃口
      for (const sx of [-1, 1]) {
        const ab = sx < 0 ? 'armL' : 'armR';
        T.bone(ab, 'body', [sx * 5, 17, 8]);
        T.bone(ab + 'b', ab, [sx * 9.5, 21, 14]);
        A(ab, 'p:shell', rod(1.9, 1.6, [sx * 5, 17, 8], [sx * 9.5, 21, 14], 6));
        const bp = [[sx * 9.5, 21, 14], [sx * 11.5, 24, 21], [sx * 10, 17, 28], [sx * 6.5, 10, 25]];
        A(ab + 'b', 'p:steel', blade(bp, 5.5, 1.6));
        A(ab + 'b', 'p:glow', bladeEdge(bp, 5.5, 0.9, 1.6));
        A(ab + 'b', 'p:metalD', rod(1.7, 1.7, [sx * 8.2, 21, 14], [sx * 10.8, 21, 14], sg(10, 6)));
      }
      const legs = mechLegs(T, A, [[0, 0.3], [-7, -0.5]], 12, 5.5, 9, 14, 1.4, 'quad');
      T.anim = (P, s) => {
        const ph = s.walk * 7 + s.t * 1.5;
        legAnim(P, legs, ph, 0.35, 0.3);
        const sw = Math.sin(s.t * 3) * 0.12;
        P.r[T.boneIdx.armL * 3] = sw; P.r[T.boneIdx.armR * 3] = -sw;
        P.r[T.boneIdx.armLb * 3] = 0.15 + Math.sin(s.t * 3 + 1) * 0.15; P.r[T.boneIdx.armRb * 3] = 0.15 - Math.sin(s.t * 3 + 1) * 0.15;
        const m = Math.sin(s.t * 7) * 0.2;
        P.r[T.boneIdx.headL * 3 + 1] = m; P.r[T.boneIdx.headR * 3 + 1] = -m;
      };
    },

    /* 棘背獵犬：修長的裝甲身體、背上左右成對的散熱鰭片（中間一道發光導管）、長吻＋面罩、鋼顎鋼牙、一節節的鋼尾＋發光的刃尖、臀部兩具小推進器 */
    hound(T, A) {
      T.unit = 22;
      T.bone('body', 'root', [0, 15, 0]); T.bone('head', 'body', [0, 16, 15]); T.bone('jaw', 'head', [0, 14.5, 17]);
      T.bone('tail1', 'body', [0, 15, -14]); T.bone('tail2', 'tail1', [0, 14, -22]);
      A('body', 'p:shell', GEO.ellipsoid(6.6, 5.8, 15), { p: [0, 15, -1] });
      A('body', 'p:shell', GEO.ellipsoid(7.6, 7, 7.4), { p: [0, 15.8, 8] });
      A('body', 'p:dark', GEO.ellipsoid(5.5, 3.5, 13, 12, 8), { p: [0, 11, 0] });
      // 兩側的斜切裝甲板（肩、腰各一塊）
      for (const sx of [-1, 1]) {
        A('body', 'p:light', hexPlate(3.2, 5, 1.2, 0.7, true), { r: [0, 0, sx * 1.15], p: [sx * 6.6, 16.6, 8.4] });
        A('body', 'p:light', hexPlate(2.6, 6.2, 1.1, 0.7, true), { r: [0.04, 0, sx * 1.2], p: [sx * 5.7, 15.6, -5.5] });
      }
      // 背上左右成對的散熱鰭片（往後掠、往外斜，越往後越矮），中間一道發光導管
      const topY = z => Math.max(15 + 5.8 * Math.sqrt(Math.max(0, 1 - ((z + 1) / 15) ** 2)), 15.8 + 7 * Math.sqrt(Math.max(0, 1 - ((z - 8) / 7.4) ** 2)));
      const n = GQ.level >= 2 ? 6 : 4;
      for (let k = 0; k < n; k++) {
        const t = k / (n - 1), z = lerp(9.5, -10, t), y = topY(z) - 1, h = 1 - t * 0.45;
        for (const sx of [-1, 1]) A('body', 'p:dark', finGeo([[-1.4, 0], [1.8, 0], [3.8, 4.8 * h], [2.2, 4.8 * h]], 0.42), { r: [0, 0, -sx * 0.5], p: [sx * 1.7, y, z] });
      }
      mechConduit(A, 'body', [[0, topY(12) - 0.2, 12], [0, topY(3) + 0.1, 3], [0, topY(-6) + 0.1, -6], [0, topY(-14) - 0.5, -14]], 0.55);
      // 臀部兩具小推進器（衝刺用）
      if (GQ.level >= 1) for (const sx of [-1, 1]) mechThruster(A, 'body', [sx * 4.2, 18.2, -10.5], [sx * 0.2, 0.2, -0.96], 1.15, 1.8);
      // 頭：長吻（頂上一塊斜切護甲）＋面罩；上顎兩根鋼牙
      A('head', 'p:shell', GEO.ellipsoid(5, 4.4, 7.5), { p: [0, 17, 20] });
      A('head', 'p:light', hexPlate(2.6, 4.6, 1, 0.7, true), { r: [-0.12, 0, 0], p: [0, 20.7, 20.6] });
      bandVisor(A, 'head', [0, 17, 22.6], 4.7, 4.15, 2.3, 3.4, 0.2);
      for (const sx of [-1, 1]) A('head', 'p:steel', spike(1.1, [sx * 2, 15.5, 25], [sx * 1, 14, 29.5], 4));
      // 下顎：鋼顎＋一排鋼牙
      A('jaw', 'p:metal', GEO.ellipsoid(4, 1.8, 6.5, 12, 6), { p: [0, 13.5, 22] });
      const nt = GQ.level >= 2 ? 3 : 1;
      for (const sx of [-1, 1]) for (let k = 0; k < nt; k++) {
        const z = 26 - k * 1.8, x = sx * (2.4 + k * 0.45);
        A('jaw', 'p:steel', spike(0.55, [x, 14.2, z], [x * 0.95, 16, z + 0.4], 4));
      }
      // 尾：一節節的鋼管（深色接環），尾端發光的刃
      A('tail1', 'p:metal', rod(2.4, 1.9, [0, 15, -14], [0, 14, -22], 6));
      A('tail2', 'p:steel', rod(1.7, 0.9, [0, 14, -22], [0, 15, -30], 6));
      for (const [b, p, r] of [['tail1', [0, 14.6, -17.2], 2.55], ['tail2', [0, 14, -22], 2.15], ['tail2', [0, 14.5, -26.5], 1.6]]) {
        A(b, 'p:metalD', new THREE.CylinderGeometry(r, r, 1.1, 6), { r: [Math.PI / 2 - 0.12, 0, 0], p });
      }
      A('tail2', 'p:glow', GEO.octa(1), { s: [0.5, 2, 4.6], r: [0.54, 0, 0], p: [0, 17.3, -32.6] });
      const legs = mechLegs(T, A, [[8, 0.35], [-9, -0.45]], 14, 5.5, 10, 15, 1.4, 'quad');
      T.anim = (P, s) => {
        const ph = s.walk * 6 + s.t * 1.5;
        legAnim(P, legs, ph, 0.5, 0.4);
        P.p[T.boneIdx.body * 3 + 1] = Math.abs(Math.sin(ph)) * 1.0;
        P.r[T.boneIdx.jaw * 3] = 0.15 + Math.sin(s.t * 6) * 0.15;
        P.r[T.boneIdx.tail1 * 3 + 1] = Math.sin(s.t * 4) * 0.3;
        P.r[T.boneIdx.tail2 * 3 + 1] = Math.sin(s.t * 4 - 0.8) * 0.4;
      };
    },

    /* 酸囊噴吐蟲：背上的酸囊換成鋼籠裡發光的反應槽（跟著脈動），前面一門鋼砲管＋發光砲口，一圈小排氣口，兩顆鏡頭 */
    spitter(T, A) {
      T.unit = 22;
      T.bone('body', 'root', [0, 10, 0]); T.bone('sac', 'body', [0, 18, -4]);
      A('body', 'p:shell', GEO.ellipsoid(11, 7.5, 12), { p: [0, 10, 0] });
      A('body', 'p:dark', GEO.ellipsoid(9.5, 4, 10.5, 12, 8), { p: [0, 6.5, 0] });
      A('body', 'p:light', hexPlate(6.4, 3.6, 1.6, 0.72), { r: [0.32, 0, 0], p: [0, 15.2, 6.6] });
      // 反應槽：發光的槽體＋鋼籠（赤道環、上緣環、跨過頂端的鋼條）＋頂蓋
      const sc = [0, 18, -4], R = 8.6, ky = 0.85, kz = 1.1;
      A('sac', 'p:glow', GEO.sphere(R, 18, 14), { s: [1, ky, kz], p: sc });
      const ring = (y, r, tube) => A('sac', 'p:metalD', GEO.torus(r, tube, 3, sg(22, 8)), { s: [1, kz, 1], r: [Math.PI / 2, 0, 0], p: [0, y, sc[2]] });
      ring(sc[1] + 0.4, R * 1.04, 0.6);
      if (GQ.level >= 1) { const a = 0.75; ring(sc[1] + R * ky * Math.sin(a), R * Math.cos(a) * 1.07, 0.45); }
      const nb = GQ.level >= 2 ? 3 : 2;
      for (let k = 0; k < nb; k++) {
        const f = (k / nb) * Math.PI + 0.35, h = 1 / Math.sqrt(Math.cos(f) ** 2 + (Math.sin(f) / kz) ** 2);
        A('sac', 'p:steel', GEO.torus(R * 1.05, 0.42, 3, sg(14, 6), Math.PI), { s: [h, ky, 1], r: [0, f, 0], p: sc });
      }
      A('sac', 'p:metal', facet(new THREE.CylinderGeometry(2.6, 3.6, 1.8, 6)), { p: [0, sc[1] + R * ky + 0.2, sc[2]] });
      if (GQ.level >= 2) mechMast(A, 'sac', [1, sc[1] + R * ky + 0.9, sc[2] - 0.6], [1.8, sc[1] + R * ky + 4.2, sc[2] - 1.6], 0.42);
      // 一圈小排氣口（原本的一圈棘）：鋼管＋發光的管口
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU, ca = Math.cos(a), sa = Math.sin(a);
        const p0 = [ca * 9.4, 12.6, sa * 9 - 2], p1 = [ca * 11.2, 15.4, sa * 10.8 - 2];
        if (GQ.level >= 1) mechExhaust(A, 'body', p0, p1, 0.75);
        else A('body', 'p:metalD', rod(0.75, 0.85, p0, p1, 4));
      }
      // 砲管：塗裝的砲座、鋼砲管、深色的砲口制退器＋發光的砲口
      const b0 = [0, 11, 9.6], b1 = [0, 13.3, 18.2], bd = [0, 2.3 / 8.9, 8.6 / 8.9];
      A('body', 'p:light', between(facet(new THREE.CylinderGeometry(3.2, 3.7, 2.6, 6)), vAdd(b0, bd, -0.4), vAdd(b0, bd, 2.2)));
      A('body', 'p:metal', rod(2, 2.1, b0, b1, 10));
      A('body', 'p:metalD', rod(2.7, 2.7, vAdd(b1, bd, -1.6), vAdd(b1, bd, 0.1), 6));
      A('body', 'p:glow', rod(1.55, 1.55, vAdd(b1, bd, -0.2), vAdd(b1, bd, 0.25), 8));
      // 兩顆鏡頭
      for (const sx of [-1, 1]) mechLens(A, 'body', [sx * 4.3, 13.3, 10.3], 1.15, [sx * 0.38, 0.15, 0.91]);
      const legs = mechLegs(T, A, [[6, 0.6], [0, 0], [-6, -0.6]], 8, 8.5, 6, 8, 1.3);
      const iSac = T.boneIdx.sac * 3;
      T.anim = (P, s) => {
        legAnim(P, legs, s.walk * 8 + s.t * 1.2, 0.32, 0.3);
        const k = 1 + Math.sin(s.t * 3.5) * 0.06;
        P.s[iSac] = k; P.s[iSac + 1] = k; P.s[iSac + 2] = k;
      };
    },

    /* 孵化母蟲：巨大的肚子換成裝甲孵化艙——塗裝的艙殼、鋼箍、兩側一排排發光的舷窗（裡面是蛋）、背上的艙蓋、後面的孵化口；小小的頭戴著面罩；八隻機械腳 */
    brood(T, A) {
      T.unit = 24;
      T.bone('body', 'root', [0, 11, 0]); T.bone('belly', 'body', [0, 14, -6]);
      T.bone('headL', 'body', [-2, 9, 17]); T.bone('headR', 'body', [2, 9, 17]);
      const bc = [0, 14, -6], br = [13.5, 11, 15.5];
      A('belly', 'p:shell', GEO.ellipsoid(br[0], br[1], br[2], 20, 16), { p: bc });
      // 鋼箍：三圈繞著艙殼的粗鋼環
      if (GQ.level >= 1) for (const z of [1.5, -6, -13.5]) {
        const t = (z - bc[2]) / br[2], k = Math.sqrt(1 - t * t) * 1.02;
        A('belly', 'p:metalD', GEO.torus(1, 0.045, 3, sg(24, 10)), { s: [br[0] * k, br[1] * k, br[0] * k], p: [0, bc[1], z] });
      }
      // 背上的三塊艙蓋（順著艙殼的弧度）
      for (const z of [2.6, -6, -14.6]) {
        const t = (z - bc[2]) / br[2], k = Math.sqrt(1 - t * t), slope = Math.atan((br[1] / br[2]) * t / k);
        A('belly', 'p:light', hexPlate(5.2, 3.2, 1.3, 0.72), { r: [slope, 0, 0], p: [0, bc[1] + br[1] * k + 0.15, z] });
      }
      // 兩側的舷窗：每一節一個（中畫質以上上下兩排）
      const rows = GQ.level >= 2 ? [0.18, 0.72] : [0.48];
      for (const sx of [-1, 1]) for (const e of rows) for (const z of [5.2, -2.3, -9.7, -17]) {
        const q = ellPt(bc, br, sx, e, z);
        porthole(A, 'belly', q.p, q.n, e > 0.6 ? 1.8 : 2.1);
      }
      // 後面的孵化口
      const hb = [0, 13.4, -20.8], hd = [0, 0.05, -1];
      A('belly', 'p:metalD', between(facet(new THREE.CylinderGeometry(3.4, 4.2, 1.8, 6)), vAdd(hb, hd, -0.6), vAdd(hb, hd, 1.2)));
      A('belly', 'p:glow', between(new THREE.CylinderGeometry(2.7, 2.7, 0.4, 6), vAdd(hb, hd, 0.9), vAdd(hb, hd, 1.3)));
      // 胸、頭（塗裝＋面罩），鋼鉗大顎，天線
      A('body', 'p:shell', GEO.ellipsoid(6.5, 5.5, 6.5), { p: [0, 10.5, 9] });
      A('body', 'p:light', hexPlate(4.4, 3.4, 1.2, 0.72), { r: [-0.25, 0, 0], p: [0, 15.6, 9.8] });
      A('body', 'p:shell', GEO.ellipsoid(4.6, 4, 5), { p: [0, 10, 15] });
      mechVisor(A, 'body', [0, 11.2, 15], 4.4, 4.78, 1, 2.3);
      mechMandibles(A, 'head', 2, 9, 17, 5.5, 2);
      if (GQ.level >= 1) for (const sx of [-1, 1]) mechMast(A, 'body', [sx * 2.4, 14.6, 10.6], [sx * 4.4, 19.4, 7.6], 0.5);
      const legs = mechLegs(T, A, [[10, 0.8], [6, 0.3], [2, -0.2], [-2, -0.7]], 10, 5, 8, 12, 1.05);
      const iB = T.boneIdx.belly * 3;
      T.anim = (P, s) => {
        legAnim(P, legs, s.walk * 7 + s.t, 0.3, 0.28);
        const k = 1 + Math.sin(s.t * 2.2) * 0.05;
        P.s[iB] = k; P.s[iB + 1] = 1 + Math.sin(s.t * 2.2 + 0.5) * 0.05; P.s[iB + 2] = k;
      };
    },

    /* 巨角甲獸：重裝甲的坦克甲蟲——左右兩片厚裝甲殼（中間一道發光的接縫導管、鋼邊、螺栓）、巨角換成鋼鑽頭（一圈圈的鋼箍）、鋼獠牙、面罩、背後兩根排氣管、粗壯的機械腳 */
    behemoth(T, A) {
      T.unit = 24;
      T.bone('body', 'root', [0, 14, 0]); T.bone('head', 'body', [0, 14, 17]);
      // 兩片裝甲殼（左右分開，中間留一道縫）＋縫裡深色的內殼
      const sc = [0, 17, -3], sr = [8.4, 10, 19], gap = 0.9;
      for (const sx of [-1, 1]) {
        const g = new THREE.SphereGeometry(1, sg(18, 6), sg(12, 4), sx < 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI, 0, Math.PI);
        g.scale(sr[0], sr[1], sr[2]); g.translate(sx * gap, sc[1], sc[2]);
        A('body', 'p:shell', g);
      }
      A('body', 'p:dark', GEO.ellipsoid(sr[0] * 0.9, sr[1] * 0.96, sr[2] * 0.97, 10, 6), { p: sc });
      // 接縫：發光導管＋兩側的鋼邊（中畫質以上）
      const arc = (dx, k, a0, a1, n) => Array.from({ length: n }, (_, i) => { const a = lerp(a0, a1, i / (n - 1)); return [dx, sc[1] + sr[1] * k * Math.sin(a), sc[2] + sr[2] * k * Math.cos(a)]; });
      A('body', 'p:glow', strand(arc(0, 0.985, 0.42, 2.85, 6), () => 1.5, () => 1.1, { out: [0, 1, 0], along: 10, around: 4 }));
      if (GQ.level >= 1) for (const sx of [-1, 1]) A('body', 'p:metalD', strand(arc(sx * (gap + 0.25), 1.01, 0.42, 2.85, 6), () => 0.8, () => 0.8, { out: [0, 1, 0], along: 10, around: 4 }));
      // 螺栓：沿著殼的兩側各一排（原本的斑點）
      if (GQ.level >= 2) for (const sx of [-1, 1]) for (let k = 0; k < 5; k++) {
        const z = -16 + k * 7, t = (z - sc[2]) / sr[2], kk = Math.sqrt(1 - t * t), e = 0.62 - Math.abs(z + 3) * 0.012;
        const p = [sx * (gap + sr[0] * kk * Math.cos(e)), sc[1] + sr[1] * kk * Math.sin(e), z];
        const n = [Math.cos(e) * sx / sr[0], Math.sin(e) / sr[1], t / sr[2]], L = Math.hypot(n[0], n[1], n[2]);
        A('body', 'p:steel', between(new THREE.CylinderGeometry(0.85, 0.85, 0.7, 6), p, vAdd(p, n, 0.5 / L)));
      }
      // 背後兩根排氣管
      if (GQ.level >= 1) for (const sx of [-1, 1]) mechExhaust(A, 'body', [sx * 3.4, 21.5, -15.5], [sx * 4.4, 27.2, -19.6], 1.05);
      // 腹面、前胸（塗裝的厚甲，頂上一塊斜切裝甲板）
      A('body', 'p:dark', GEO.ellipsoid(13, 5, 18), { p: [0, 10, -2] });
      { // 前胸：切成多面的厚甲（低面數＋硬邊，像機械加工的裝甲）
        const g = new THREE.SphereGeometry(1, 8, 5); g.scale(11.5, 8, 8.5);
        A('body', 'p:light', facet(g), { r: [-0.25, Math.PI / 8, 0], p: [0, 18, 12] });
      }
      bands(A, 'body', sc, sr[0] + gap, sr[1], sr[2], [-13, -4, 5], 'p:metalD');
      mechRivets(A, 'body', [[-3.4, 24.4, 13.4], [3.4, 24.4, 13.4], [-6.6, 24.1, 11.6], [6.6, 24.1, 11.6]], 0.6);
      // 頭：塗裝的頭殼＋面罩；鋼鑽頭（底座的深色鋼環＋一圈圈鋼箍）；兩根鋼獠牙
      A('head', 'p:shell', GEO.ellipsoid(6.5, 5.5, 6.5), { p: [0, 14, 21] });
      mechVisor(A, 'head', [0, 15, 21], 6.4, 6.4, 0.8, 1.35);
      const d0 = [0, 18.2, 23.4], d1 = [0, 38.6, 31.8], dl = Math.hypot(d1[1] - d0[1], d1[2] - d0[2]), dd = [0, (d1[1] - d0[1]) / dl, (d1[2] - d0[2]) / dl];
      A('head', 'p:metalD', between(facet(new THREE.CylinderGeometry(4.3, 4.9, 2.2, 6)), vAdd(d0, dd, -1.6), vAdd(d0, dd, 0.6)));
      A('head', 'p:steel', between(new THREE.ConeGeometry(3.9, dl, sg(12, 8)), d0, d1));
      for (const t of GQ.level >= 2 ? [0.14, 0.32, 0.5, 0.68] : [0.2, 0.5]) A('head', 'p:metalD', GEO.torus(3.9 * (1 - t) + 0.1, 0.42 * (1 - t * 0.6), 3, sg(12, 6)), { r: dirEuler(dd), p: vAdd(d0, dd, dl * t) });
      for (const sx of [-1, 1]) A('head', 'p:steel', strand([[sx * 4, 12, 24], [sx * 8, 11, 29], [sx * 9, 13, 34]], taper(3.2, 1), taper(3, 1), { out: [0, 1, 0], along: 7 }));
      const legs = mechLegs(T, A, [[9, 0.6], [0, 0], [-10, -0.6]], 12, 9.5, 9, 12, 2.6);
      T.anim = (P, s) => {
        const ph = s.walk * 5 + s.t * 0.8;
        legAnim(P, legs, ph, 0.25, 0.2);
        P.r[T.boneIdx.body * 3 + 2] = Math.sin(ph) * 0.03;
        P.r[T.boneIdx.head * 3] = Math.sin(s.t * 1.5) * 0.05;
      };
    },
  });
})();

/* ---------- 特殊怪物：幽影刺客、再生蠕蟲、飛刺蟲、孢子水母、蝠翼掠食者（各自的小工具放在區塊裡） ---------- */
(() => {
  // 這個檔案自己用的小工具
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const len = a => Math.hypot(a[0], a[1], a[2]);
  const nrm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  /** 六角柱從 a 到 b（固定 6 邊；ra 在 a 端、rb 在 b 端） */
  const hexRod = (ra, rb, a, b) => between(mechHex(rb, ra, len(sub(b, a))), a, b);
  /** 開口的管子（兩端埋在別的零件裡時省掉端蓋）：圓管 / 六角管，ra 在 a 端、rb 在 b 端 */
  const tube = (ra, rb, a, b, rs) => between(GEO.cyl(rb, ra, len(sub(b, a)), rs, true), a, b);
  const hexTube = (ra, rb, a, b) => between(new THREE.CylinderGeometry(rb, ra, len(sub(b, a)), 6, 1, true), a, b);
  /** 平面著色：每個面各自的法線，看起來像切削出來的金屬面 */
  function facet(g) {
    if (!g.index) { g.computeVertexNormals(); return g; }
    const n = g.toNonIndexed();
    g.dispose();
    n.computeVertexNormals();
    return n;
  }
  /** 沿 z 軸的六角外殼：prof = [[半徑, z], ...]（z 由小到大）；flat = 平頂（左右是尖稜） */
  function hull(prof, flat) {
    const g = new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(p[0], p[1])), 6, flat ? Math.PI / 6 : 0);
    g.rotateX(Math.PI / 2);
    return facet(g);
  }
  /** 沿 z 軸的平頂六角柱（方向跟 hull 一樣）：r1 在後端、r2 在前端，長 w */
  function hexZ(r1, r2, w) {
    const g = mechHex(r2, r1, w);
    g.rotateY(Math.PI / 6); g.rotateX(Math.PI / 2);
    return facet(g);
  }
  /** 側面輪廓擠出的裝甲：pts 是 [z, y] 輪廓，沿 x 厚 w（置中），bev 倒角 */
  function slab(pts, w, bev) {
    const g = GEO.shape(pts, w, bev);
    g.rotateY(-Math.PI / 2);
    return g;
  }
  /** 翅面座標 [X 往外, Y 往前] → 模型座標：先攤平成水平面，再掃角 sw（繞 y）、上反角 dh（繞 z），左右 sx，根部在 o */
  function wingPt(X, Y, sw, dh, sx, o) {
    const cs = Math.cos(sw), ss = Math.sin(sw), cd = Math.cos(dh), sd = Math.sin(dh);
    const x1 = X * cs + Y * ss, z1 = -X * ss + Y * cs;
    return [o[0] + sx * x1 * cd, o[1] + x1 * sd, o[2] + z1];
  }
  /** 平的翅膜（單層多邊形；翅膜材質是雙面、沒有描邊） */
  function wingPanel(poly, sw, dh, sx, o) {
    const s = new THREE.Shape();
    poly.forEach((p, i) => (i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])));
    const g = new THREE.ShapeGeometry(s), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const q = wingPt(P.getX(i), P.getY(i), sw, dh, sx, o); P.setXYZ(i, q[0], q[1], q[2]); }
    g.computeVertexNormals();
    return g;
  }
  /** 往前收窄：z0 之後的寬度（x）逐漸縮到 k 倍（z1 處） */
  function taperX(g, z0, z1, k) {
    const P = g.attributes.position;
    for (let i = 0; i < P.count; i++) P.setX(i, P.getX(i) * lerp(1, k, clamp((P.getZ(i) - z0) / (z1 - z0), 0, 1)));
    g.computeVertexNormals();
    return g;
  }

  Object.assign(MONSTER_BUILD_MECH, {
    /* 幽影刺客：深色隱形塗裝的斜切外殼、窄縫面罩、發光刃緣的鋼臂刃、鋼椎尾＋發光毒針、細長的機械腳 */
    shade(T, A) {
      T.unit = 22;
      T.bone('body', 'root', [0, 13, 0]);
      // 胸部：平頂、兩側尖稜的六角外殼（深色），背上一塊本關甲殼色的箭形裝甲板；尖稜上一條發光的隱形導線
      A('body', 'p:dark', hull([[1.4, -7], [3.6, -5.2], [4.6, -1], [4.6, 4], [3.6, 8.5], [2.2, 10.8]], true), { s: [1, 0.9, 1], p: [0, 13, 0] });
      A('body', 'p:shell', mechHex(2.6, 3.4, 1.2), { s: [1, 1, 2], p: [0, 16.8, 1.4] });
      for (const sx of [-1, 1]) A('body', 'p:glow', GEO.box(0.35, 0.4, 6.5), { p: [sx * 4.6, 13, 1.5] });
      mechRivets(A, 'body', [[-1.8, 17.45, -1], [1.8, 17.45, -1], [-1.8, 17.45, 3.8], [1.8, 17.45, 3.8]], 0.35);
      // 腹部：往後收窄的六角外殼＋背甲；兩側一排發光的隱形發射器
      A('body', 'p:dark', hull([[3.2, -16], [3.9, -13], [4, -7], [3.4, -1.5]], true), { s: [1, 0.95, 1], p: [0, 12.3, 0] });
      A('body', 'p:shell', mechHex(2.2, 2.9, 1.1), { s: [1, 1, 1.9], p: [0, 15.6, -8.5] });
      if (GQ.level >= 2) for (const sx of [-1, 1]) for (const [z, x] of [[-5, 3.8], [-8.5, 4], [-12, 3.9]]) A('body', 'p:glow', mechHex(0.55, 0.7, 0.5), { r: [0, 0, sx * Math.PI / 2], p: [sx * x, 12.3, z] });
      // 頭：往前收尖的楔形頭盔，斜面上一道 V 形的窄縫面罩；頭頂兩片往後掠的鋼鰭；頸部接環
      A('body', 'p:dark', taperX(slab([[8.4, 12.1], [8.8, 15.9], [12.6, 16.9], [16.4, 14.6], [17.2, 13.4], [14.5, 11.4]], 4.4, 0.5), 10.5, 17.6, 0.42));
      for (const sx of [-1, 1]) { // 斜面：0.534z + 0.846y = 21.53
        const z = 14.9, y = (21.53 - 0.534 * z) / 0.846;
        if (GQ.level >= 1) A('body', 'p:black', GEO.box(2.3, 0.2, 0.95), { r: [0.563, sx * 0.51, 0], p: [sx * 0.86, y + 0.04, z + 0.02] });
        A('body', 'p:eye', GEO.box(2.1, 0.3, 0.34), { r: [0.563, sx * 0.51, 0], p: [sx * 0.86, y + 0.1, z + 0.06] });
      }
      A('body', 'p:metalD', hull([[3.1, 7.6], [3.4, 9.2]], true), { s: [1, 0.85, 1], p: [0, 13.6, 0] });
      if (GQ.level >= 1) for (const sx of [-1, 1]) A('body', 'p:steel', strand([[sx * 1.3, 16.8, 12.2], [sx * 2.1, 18.4, 9.4], [sx * 2.8, 19.4, 6]], taper(1.5, 0.8), taper(0.45, 0.8), { out: [1, 0, 0], along: 5, around: 4 }));
      // 尾巴：一節節的椎骨（鋼環中間包一圈本關甲殼色的護甲，外側一片鋼鰭），中間是深色的脊索
      let prev = 'body', pz = -14, py = 13;
      const segs = [[0, 18, -19], [0, 25, -20], [0, 31, -15], [0, 33, -8], [0, 31, -2]];
      segs.forEach((p, i) => {
        const b = 'tail' + i;
        T.bone(b, prev, [0, py, pz]);
        const a = [0, py, pz], c = segs[i + 1] || [0, 30, 1];
        const t = nrm(sub(c, a)), n = [0, t[2], -t[1]]; // 切線、往外的方向
        const r = 2.6 - i * 0.22, lo = GQ.level < 1; // 極低畫質：只留塗裝的護甲（拉長）
        A(b, 'p:metalD', tube(1, 0.8, a, p, 5));
        if (!lo) A(b, 'p:steel', hexRod(r * 0.92, r * 0.8, vAdd(p, t, -2), vAdd(p, t, 2)));
        A(b, 'p:shell', hexRod(r * 1.08, r * 1.0, vAdd(p, t, lo ? -2 : -1.25), vAdd(p, t, lo ? 2 : 1.25)));
        if (GQ.level >= 2) A(b, 'p:steel', strand([vAdd(p, n, r * 0.8), vAdd(vAdd(p, n, r * 1.6), t, -0.9), vAdd(vAdd(p, n, r * 2.05), t, -1.9)], taper(1.4, 0.9), taper(0.35, 0.6), { out: [1, 0, 0], along: 4, around: 4 }));
        prev = b; py = p[1]; pz = p[2];
      });
      // 毒針：鋼殼裡的發光能量艙＋長鋼針，針尖發光
      T.bone('sting', prev, [0, py, pz]);
      const sd = nrm([0, -4, 5]), s0 = [0, 30.6, 0.2];
      A('sting', 'p:metalD', hexRod(1.5, 1.8, vAdd(s0, sd, -1.4), vAdd(s0, sd, 1.4)));
      A('sting', 'p:glow', (GQ.level >= 1 ? hexRod : hexTube)(1.95, 1.95, vAdd(s0, sd, -0.45), vAdd(s0, sd, 0.45)));
      A('sting', 'p:steel', spike(0.8, vAdd(s0, sd, 1.3), vAdd(s0, sd, 5.6), 6));
      A('sting', 'p:glow', spike(0.42, vAdd(s0, sd, 4.4), vAdd(s0, sd, 7.6), 5));
      // 臂刃：塗裝的六角上臂＋關節軸＋鋼刃（刃緣發光：底下一層比較寬的發光刃）
      for (const sx of [-1, 1]) {
        const ab = sx < 0 ? 'armL' : 'armR';
        T.bone(ab, 'body', [sx * 3.5, 14, 9]);
        const sh = [sx * 3.5, 14, 9], el = [sx * 7.2, 16.8, 14.6];
        A(ab, 'p:dark', hexRod(1.3, 1.0, sh, el));
        if (GQ.level >= 1) A(ab, 'p:metalD', rod(1.05, 1.05, [sx * 6.2, 16.8, 14.6], [sx * 8.2, 16.8, 14.6], sg(10, 6)));
        const bp = [el, [sx * 6.8, 15.2, 19.5], [sx * 5.2, 12.2, 23.4], [sx * 3, 9, 25]];
        const wf = s => 3.2 * Math.sin(Math.PI * (0.25 + 0.75 * s));
        A(ab, 'p:glow', strand(bp, s => wf(s) + 0.4, () => 0.45, { out: [1, 0, 0], along: 10, around: 6 }));
        A(ab, 'p:steel', strand(bp, s => wf(s) * 0.8, s => 0.95 * (1 - 0.5 * s) + 0.1, { out: [1, 0, 0], along: 10, around: 6 }));
      }
      // 細長的腳：塗裝的六角大腿＋關節軸＋細鋼管小腿＋鋼爪尖
      const leg = (T, A, name, sx, hip, a, L1, L2, r) => {
        const dx = sx * Math.cos(a), dz = Math.sin(a);
        const knee = [hip[0] + dx * L1 * 0.8, hip[1] + L1 * 0.5, hip[2] + dz * L1 * 0.8];
        const foot = [knee[0] + dx * L2 * 0.45, 0.4, knee[2] + dz * L2 * 0.45];
        const up = T.bone(name, 'body', hip), kn = T.bone(name + 'k', name, knee);
        const toe = [foot[0] + dx * 1.2, 0, foot[2] + dz * 1.2];
        A(name, 'p:shell', (GQ.level < 1 ? hexTube : hexRod)(r * 1.3, r * 1.05, hip, knee)); // 極低畫質大腿不封口
        const ax = [-dz * r * 1.15, 0, dx * r * 1.15];
        if (GQ.level >= 1) A(name + 'k', 'p:metalD', rod(r * 0.95, r * 0.95, vAdd(knee, ax, -1), vAdd(knee, ax), sg(10, 6)));
        if (GQ.level < 2) { // 低畫質：小腿是一根收尖到腳尖的鋼管
          A(name + 'k', 'p:steel', tube(r * 0.62, 0.08, knee, toe, 4));
        } else { // 鋼管小腿＋金屬爪尖＋液壓活塞（貼在大腿下方）
          const ankle = [foot[0], foot[1] + 1.8, foot[2]];
          A(name + 'k', 'p:steel', rod(r * 0.42, r * 0.62, knee, ankle, sg(6, 4)));
          A(name + 'k', 'p:metal', spike(r * 0.5, ankle, toe, 4));
          const o = [0, -r * 1.1, 0], p1 = vAdd(vMix(hip, knee, 0.15), o), p2 = vAdd(vMix(hip, knee, 0.85), o), pm = vMix(p1, p2, 0.55);
          A(name, 'p:brass', rod(r * 0.38, r * 0.38, p1, pm, 6));
          A(name, 'p:steel', rod(r * 0.2, r * 0.2, pm, p2, 4));
        }
        return { up, kn, sx, phase: 0 };
      };
      const legs = addLegs(T, A, [[3, 0.4], [-5, -0.5]], 12, 3.5, 9, 13, 0.75, 'quad', leg);
      T.anim = (P, s) => {
        legAnim(P, legs, s.walk * 7 + s.t * 1.4, 0.4, 0.35);
        for (let i = 0; i < 5; i++) P.r[T.boneIdx['tail' + i] * 3] = Math.sin(s.t * 2.5 - i * 0.6) * 0.06;
        P.r[T.boneIdx.armL * 3] = Math.sin(s.t * 2) * 0.1; P.r[T.boneIdx.armR * 3] = -Math.sin(s.t * 2) * 0.1;
      };
    },

    /* 再生蠕蟲：一節節塗裝的六角裝甲筒，節與節之間是發光的奈米修復環；嘴是一圈鋼齒的研磨環，尾端有排氣口 */
    regen(T, A) {
      T.unit = 22;
      const R = [7.2, 6.8, 6.3, 5.7, 5, 4.2], segZ = [10, 3, -4, -10.5, -16.5, -21.5];
      const zf = [16.3, 6.5, -0.5, -7.25, -13.5, -19], zb = [6.5, -0.5, -7.25, -13.5, -19, -25.2]; // 每節的前、後端
      const Y = 7.2, sy = 0.92;
      let prev = 'root';
      R.forEach((r, i) => {
        const b = 'seg' + i;
        T.bone(b, prev, [0, Y, segZ[i] + (i ? r * 0.6 : 0)]);
        const f = zf[i] - (i ? 0.35 : 0), k = zb[i] + 0.35, c = Math.min(1.4, (f - k) * 0.2), mz = (f + k) / 2;
        // 裝甲筒：平頂、兩側尖稜，前後斜切
        A(b, 'p:shell', hull([[r * 0.72, k], [r, k + c], [r, f - c], [r * (i ? 0.72 : 0.88), f]], true), { s: [1, sy, 1], p: [0, Y, 0] });
        // 奈米修復環：嵌在前一節之間的溝裡（第一節的在最後一節的尾端另外處理）
        if (i > 0) { const rr = (R[i - 1] + r) / 2 * 0.84; A(b, 'p:glow', hexZ(rr, rr, 1.5), { s: [1, sy, 1], p: [0, Y, zf[i]] }); }
        // 背甲（淺色）與兩根鋼刺；中畫質以上前緣一圈鋼箍、高畫質背甲四角有鉚釘
        if (GQ.level >= 1) {
          const pl = mechHex(r * 0.42, r * 0.52, 0.9); pl.rotateY(Math.PI / 6);
          const py = Y + r * 0.797 * (i ? 1 : 0.98) + 0.2, sz = (f - k) * 0.3 / (r * 0.45);
          A(b, 'p:light', facet(pl), { s: [1, 1, sz], p: [0, py, mz] });
          if (i > 0) for (const sx of [-1, 1]) A(b, 'p:steel', spike(0.85, [sx * r * 0.36, Y + r * 0.75, mz - 0.4], [sx * r * 0.6, Y + r * 1.45, mz - 2.2], 4));
          const e = r * 0.43 * 0.866 * sz * 0.7;
          mechRivets(A, b, [[-r * 0.2, py + 0.45, mz - e], [r * 0.2, py + 0.45, mz - e], [-r * 0.2, py + 0.45, mz + e], [r * 0.2, py + 0.45, mz + e]], 0.3);
        }
        if (GQ.level >= 2 && i > 0) A(b, 'p:steel', hull([[r * 1.025, f - c - 0.7], [r * 1.025, f - c]], true), { s: [1, sy, 1], p: [0, Y, 0] });
        // 兩側的短腳：低畫質是一根金屬刺，中畫質以上是深色的大腿＋鋼爪
        if (i < 5) for (const sx of [-1, 1]) {
          const z = segZ[i];
          if (GQ.level < 2) { A(b, 'p:metal', spike(0.65, [sx * r * 0.7, 4, z], [sx * r * 1.25, 0.3, z + 1], 4)); continue; }
          const hip = [sx * r * 0.66, 4.6, z - 0.3], knee = [sx * (r * 1.02 + 0.4), 2.6, z + 0.3], toe = [sx * (r * 1.25 + 0.4), 0, z + 1.3];
          A(b, 'p:metalD', rod(0.42, 0.62, hip, knee, 5));
          A(b, 'p:steel', spike(0.5, knee, toe, 4));
        }
        prev = b;
      });
      // 嘴：研磨環（深色鋼框）＋一圈往內咬的鋼齒，黑色的喉嚨深處有發光的核心
      A('seg0', 'p:metalD', hull([[3.7, 16], [6.4, 16.2], [6.2, 17.5], [3.9, 17.8], [3.7, 16]], true), { s: [1, sy, 1], p: [0, Y, 0] });
      A('seg0', 'p:black', hexZ(4, 4, 0.4), { s: [1, sy, 1], p: [0, Y, 16.2] });
      A('seg0', 'p:glow', hexZ(1.9, 1.3, 1), { s: [1, sy, 1], p: [0, Y, 16.6] });
      const nt = GQ.level >= 2 ? 10 : 6;
      for (let k = 0; k < nt; k++) { const a = (k / nt) * TAU + 0.3, ca = Math.cos(a), sa = Math.sin(a) * sy; A('seg0', 'p:steel', spike(0.8, [ca * 4.4, Y + sa * 4.4, 17.3], [ca * 1.9, Y + sa * 1.9, 18.9], 4)); }
      // 尾端：發光的排氣口
      mechThruster(A, 'seg5', [0, Y, -24.6], [0, 0, -1], 2.3, 1.3);
      const idx = R.map((_, i) => T.boneIdx['seg' + i] * 3);
      T.anim = (P, s) => {
        const ph = s.walk * 5 + s.t * 2;
        for (let i = 0; i < idx.length; i++) { P.r[idx[i] + 1] = Math.sin(ph - i * 0.9) * 0.22; P.p[idx[i] + 1] = Math.max(0, Math.sin(ph - i * 0.9)) * 0.8; }
      };
    },

    /* 飛刺蟲：無人機——塗裝的膠囊機身、單眼鏡頭、鋼框裡的薄翅膜（四片照樣拍動），尾端是針槍，槍口發光 */
    stinger(T, A) {
      T.unit = 18;
      T.bone('body', 'root', [0, 0, 0]);
      // 感測頭：塗裝的圓頭＋一顆單眼鏡頭；兩根天線桿
      A('body', 'p:shell', GEO.sphere(3.3, 12, 10), { p: [0, 0.2, 9.2] });
      mechLens(A, 'body', [0, 0.7, 12], 2, nrm([0, 0.22, 1]));
      if (GQ.level >= 1) for (const sx of [-1, 1]) mechMast(A, 'body', [sx * 1.2, 2.8, 10.8], [sx * 3.4, 6, 14], 0.42);
      // 胸部：裝翅膀馬達的六角艙段（塗裝）＋背上的淺色裝甲板；前後接環
      A('body', 'p:shell', hull([[2.6, -0.8], [3.9, 0.8], [4, 4.6], [3, 6.4]], true), { s: [1, 0.95, 1] });
      const pl = mechHex(1.8, 2.3, 0.7); pl.rotateY(Math.PI / 6);
      A('body', 'p:light', facet(pl), { s: [1, 1, 1.3], p: [0, 3.45, 2.8] });
      if (GQ.level >= 1) {
        A('body', 'p:metalD', hexZ(2.5, 2.8, 1.5), { p: [0, 0.1, 6.6] });
        A('body', 'p:metalD', hexZ(2.3, 2.6, 1.4), { p: [0, -0.5, -1] });
      }
      // 腹部：塗裝的膠囊機身＋三道鋼環＋背上一條發光導管；尾端是針槍（能量艙、深色槍管、鋼製槍口、發光的針）
      A('body', 'p:shell', GEO.lathe([[0.01, -15.2], [1.7, -14.7], [2.9, -12], [3.3, -7.5], [3.05, -3], [2.3, -0.8], [0.01, -0.5]], 14), { r: [Math.PI / 2, 0, 0], p: [0, -1, 0] });
      if (GQ.level >= 2) for (const [z, rr] of [[-4, 3.2], [-8, 3.3], [-12, 2.92]]) A('body', 'p:steel', GEO.torus(rr, 0.42, 4, 14), { p: [0, -1, z] });
      mechConduit(A, 'body', [[0, 1.4, -1.6], [0, 2.38, -5], [0, 2.38, -9.5], [0, 1.4, -13]], 0.3, 2);
      A('body', 'p:glow', GEO.sphere(1.55, 8, 6), { p: [0, -1.5, -15.3] });
      const g0 = [0, -1.7, -15.8], g1 = [0, -2.9, -20.4], gd = nrm(sub(g1, g0));
      A('body', 'p:metalD', rod(0.62, 0.8, g0, g1, 6));
      if (GQ.level >= 1) A('body', 'p:steel', rod(0.95, 0.95, vAdd(g1, gd, -1.4), vAdd(g1, gd, -0.3), 6));
      A('body', 'p:glow', spike(0.45, vAdd(g1, gd, -0.4), vAdd(g1, gd, 1.6), 5));
      // 翅膀：鋼製的前緣主樑＋後緣框（低畫質只有主樑）中間繃著薄翅膜；翅根有馬達
      for (const sx of [-1, 1]) for (const [z, L, k] of [[4.5, 15, 'f'], [1.5, 12, 'b']]) {
        const b = 'w' + k + (sx < 0 ? 'l' : 'r'), o = [sx * 2.5, 2.4, z], sw = k === 'f' ? -0.25 : 0.35, dh = 0.24;
        T.bone(b, 'body', o);
        const lead = [[0.3, 0.9], [L * 0.3, 2.5], [L * 0.85, 1.7], [L, 0.3]], trail = [[L, 0.3], [L * 0.74, -1.5], [L * 0.3, -2], [0.3, -0.9]];
        const W = p => wingPt(p[0], p[1], sw, dh, sx, o);
        A(b, 'membrane', wingPanel(lead.concat(trail.slice(1)), sw, dh, sx, o));
        A(b, 'p:steel', strand(lead.map(W), taper(0.75, 0.6), taper(0.75, 0.6), { out: [0, 1, 0], along: 7, around: 4 }));
        if (GQ.level >= 2) A(b, 'p:steel', strand(trail.map(W), s => 0.32 + 0.2 * s, s => 0.32 + 0.2 * s, { out: [0, 1, 0], along: 7, around: 4 }));
        if (GQ.level >= 2) A(b, 'p:metalD', strand([[L * 0.3, 2.4], [L * 0.36, 0.2], [L * 0.3, -1.9]].map(W), () => 0.3, () => 0.3, { out: [0, 1, 0], along: 3, around: 4 })); // 中間的橫樑
        if (GQ.level >= 1) A(b, 'p:metalD', rod(0.85, 0.85, [sx * 1.7, 2.4, z], [sx * 3.3, 2.4, z], sg(10, 6)));
      }
      // 兩根垂下的起落架（深色鋼管＋鋼爪）
      for (const sx of [-1, 1]) {
        A('body', 'p:metalD', rod(0.42, 0.55, [sx * 2, -2.5, 3], [sx * 3.3, -6.2, 4.8], 5));
        if (GQ.level >= 1) A('body', 'p:steel', spike(0.45, [sx * 3.3, -6.2, 4.8], [sx * 3.6, -7.3, 5.9], 4));
      }
      const W = ['wfl', 'wfr', 'wbl', 'wbr'].map(n => T.boneIdx[n] * 3);
      T.anim = (P, s) => {
        const f = Math.sin(s.t * 38) * 0.55;
        P.r[W[0] + 2] = f; P.r[W[1] + 2] = -f; P.r[W[2] + 2] = -f * 0.8; P.r[W[3] + 2] = f * 0.8;
        P.p[T.boneIdx.body * 3 + 1] = Math.sin(s.t * 4) * 0.8;
      };
    },

    /* 孢子水母：多面的玻璃罩（翅膜材質）罩著反應爐——發光的核心、陀螺儀般的鋼環、一圈能量艙；
       傘緣是塗裝的裝甲環；觸手換成一節節塗裝的六角纜線，關節是發光的菱形節點、末端是小鋼爪 */
    jelly(T, A) {
      T.unit = 22;
      T.bone('bell', 'root', [0, 2, 0]);
      const lo = GQ.level < 1, ns = lo ? 8 : 12; // 玻璃罩的面數
      const lathe = (pts, n) => facet(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n));
      A('bell', 'membrane', lathe([[0.01, 15], [7, 14], [12.5, 10], [15.5, 4], [16, 0], [14.6, -1.2]], ns));
      // 罩子的骨架：沿著稜線的塗裝肋條（隔一條稜一根），頂端是深色的艙蓋＋天線
      for (let k = 0; k < ns; k += 2) {
        const a = (k / ns) * TAU, sa = Math.sin(a), ca = Math.cos(a);
        A('bell', 'p:shell', strand([[2.2, 15], [7, 14.1], [12.5, 10.1], [15.5, 4], [16, 0]].map(([r, y]) => [sa * r, y, ca * r]), s => 1.1 - 0.35 * s, () => 0.6, { center: [0, 4, 0], along: 6, around: 4 }));
      }
      A('bell', 'p:metalD', lathe(lo ? [[0.01, 15.8], [2.6, 15.1], [2.7, 14.4]] : [[0.01, 15.8], [1.6, 15.7], [2.6, 14.9], [2.7, 14.4]], 6));
      if (GQ.level >= 1) mechMast(A, 'bell', [0, 15.6, 0], [0, 17.4, 0], 0.4);
      // 傘緣：塗裝的裝甲環（中畫質以上外側一圈發光的指示燈）
      A('bell', 'p:shell', lathe(lo ? [[14.3, -1.7], [16.8, -0.4], [15.3, 1.1], [14.3, -1.7]] : [[14.3, -1.7], [16.7, -1], [16.8, 0.4], [15.3, 1.1], [14.3, -1.7]], ns));
      if (GQ.level >= 2) for (let k = 0; k < 6; k++) { const a = (k / 6 + 1 / 12) * TAU; A('bell', 'p:glow', GEO.box(1.2, 0.6, 0.4), { r: [0, a, 0], p: [Math.sin(a) * 16.85, -0.2, Math.cos(a) * 16.85] }); }
      // 反應爐：深色的底座、中柱、發光的核心外面套三道鋼環（陀螺儀；低畫質一道）、一圈直立的能量艙（高畫質加鋼蓋）
      A('bell', 'p:dark', lathe(lo ? [[9.8, 0.6], [8.2, 2.6], [0.01, 2.8]] : [[0.01, 0.4], [9.8, 0.6], [8.2, 2.6], [0.01, 2.8]], ns));
      A('bell', 'p:metalD', mechHex(1.6, 2.2, 4), { p: [0, 4.6, 0] });
      A('bell', 'p:glow', GEO.sphere(2.9, 10, 8), { p: [0, 9, 0] });
      for (const [rx, rz, R] of (GQ.level < 2 ? [[Math.PI / 2, 0, 4.4]] : [[Math.PI / 2, 0, 4.4], [0.35, 0.5, 4], [-0.35, -0.6, 3.7]])) A('bell', 'p:steel', GEO.torus(R, 0.42, 3, 16), { r: [rx, 0, rz], p: [0, 9, 0] });
      const nc = GQ.level >= 2 ? 6 : 4;
      for (let k = 0; k < nc; k++) {
        const a = (k / nc + 1 / 12) * TAU, p = [Math.sin(a) * 6.4, 4.4, Math.cos(a) * 6.4];
        A('bell', 'p:glow', GQ.level < 2 ? new THREE.CylinderGeometry(1.1, 1.1, 3.2, 6, 1, true) : mechHex(1.1, 1.1, 3.2), { p });
        if (GQ.level >= 3) A('bell', 'p:steel', mechHex(1.25, 1.35, 0.5), { p: vAdd(p, [0, 1.75, 0]) });
      }
      // 底下的孢子噴口：深色的六角柱＋鋼環＋往下發光的噴嘴
      if (GQ.level >= 1) {
        A('bell', 'p:metalD', mechHex(1.5, 2.1, 5.2), { p: [0, -2, 0] });
        A('bell', 'p:steel', mechHex(2.2, 2.2, 0.7), { p: [0, -3.6, 0] });
        A('bell', 'p:glow', spike(1.4, [0, -4.4, 0], [0, -8.4, 0], 6));
      }
      // 觸手：每節一截塗裝的六角纜線（前兩節不封口，接頭被發光節點蓋住；極低畫質都不封口），關節是發光的菱形節點；
      // 末端三根小鋼爪（極低畫質省略；中畫質以上有鋼製爪座），高畫質每節下端一圈鋼箍
      const claw = (r, a, b) => between(new THREE.ConeGeometry(r, len(sub(b, a)), 3, 1, true), a, b);
      const tent = [];
      const nt = GQ.level >= 1 ? 6 : 4;
      for (let k = 0; k < nt; k++) {
        const a = (k / nt) * TAU + 0.3, x = Math.cos(a) * 9, z = Math.sin(a) * 9;
        let prev = 'bell', y = -1, zz = z;
        for (let j = 0; j < 3; j++) {
          const b = 't' + k + '_' + j;
          const p1 = [x * (1 - j * 0.1), y, zz];
          T.bone(b, prev, p1);
          const y2 = y - 7, z2 = zz - 3.5, p2 = [x * (1 - (j + 1) * 0.1), y2, z2], d = nrm(sub(p2, p1));
          A(b, 'p:shell', (j < 2 || lo ? hexTube : hexRod)(1.1 - j * 0.2, 0.9 - j * 0.2, vAdd(p1, d, 0.5), vAdd(p2, d, j < 2 ? -0.2 : 0)));
          A(b, 'p:glow', GEO.octa(1.3 - j * 0.2), { p: p1 });
          if (GQ.level >= 3) A(b, 'p:steel', hexRod(1.02 - j * 0.2, 1.02 - j * 0.2, vAdd(p2, d, -1.6), vAdd(p2, d, -0.9)));
          if (j === 2 && !lo) { // 末端的小鋼爪
            if (GQ.level >= 2) A(b, 'p:steel', hexRod(0.6, 0.42, vAdd(p2, d, -0.3), vAdd(p2, d, 0.5)));
            for (let c = 0; c < 3; c++) {
              const ca = c * TAU / 3 + a, o = [Math.cos(ca) * 1.2, 0, Math.sin(ca) * 1.2];
              A(b, 'p:steel', claw(0.36, vAdd(p2, d, 0.2), vAdd(vAdd(p2, d, 1.9), o)));
            }
          }
          tent.push({ i: T.boneIdx[b] * 3, k, j });
          prev = b; y = y2; zz = z2;
        }
      }
      T.anim = (P, s) => {
        const pulse = Math.sin(s.t * 2.4);
        const ib = T.boneIdx.bell * 3;
        P.s[ib] = 1 + pulse * 0.07; P.s[ib + 1] = 1 - pulse * 0.08; P.s[ib + 2] = 1 + pulse * 0.07;
        P.p[ib + 1] = pulse * 1.2;
        for (const t of tent) P.r[t.i] = Math.sin(s.t * 2.4 - t.j * 0.9 + t.k) * 0.28;
      };
    },

    /* 蝠翼掠食者：塗裝的斜切機身、背上兩具小噴射推進器；頭上有面罩和鋼喙；
       蝠翼是鋼骨架（塗裝的上臂、鋼前臂與指骨、關節軸）繃著翅膜；尾巴是鋼椎＋刃緣發光的尾刃 */
    raptor(T, A) {
      T.unit = 22;
      T.bone('body', 'root', [0, 0, 0]); T.bone('neck', 'body', [0, 1, 8]); T.bone('tail', 'body', [0, 0, -10]);
      const lo = GQ.level < 1;
      // 機身：平頂、兩側尖稜的六角外殼（塗裝），腹部一塊深色的龍骨，背上淺色的裝甲板
      A('body', 'p:shell', hull([[1.6, -11], [4.4, -8], [6, -2.5], [6, 3], [4.6, 8], [2.8, 10.6]], true), { s: [1, 0.8, 1] });
      A('body', 'p:dark', hull([[1, -9], [3.4, -5.5], [3.8, 3], [2.4, 8]]), { s: [1, 0.75, 1], p: [0, -2.4, 0] });
      if (GQ.level >= 1) {
        const pl = mechHex(2.6, 3.3, 1);
        A('body', 'p:light', facet(pl), { s: [1, 1, 1.6], p: [0, 4.3, 3.2] });
        mechRivets(A, 'body', [[-1.9, 4.85, 1.2], [1.9, 4.85, 1.2], [-1.9, 4.85, 5.2], [1.9, 4.85, 5.2]], 0.32);
      }
      // 背上的噴射推進器：塗裝的引擎艙＋往後的噴嘴（噴口發光）
      for (const sx of [-1, 1]) {
        if (!lo) A('body', 'p:shell', hexRod(1.5, 1.75, [sx * 2.5, 3.3, 0.5], [sx * 2.6, 3.7, -4]));
        mechThruster(A, 'body', [sx * 2.6, 3.7, -3.6], nrm([0, 0.08, -1]), 1.55, 2.4);
      }
      // 脖子與頭：塗裝的六角頸、圓頭上的面罩、鋼喙（上喙鋼、下顎深色），頭頂一片往後掠的鋼冠
      A('neck', (lo ? 'p:shell' : 'p:shell'), hexRod(2.3, 2.1, [0, 1, 8], [0, 3, 15]));
      if (!lo) A('neck', 'p:metalD', hexRod(2.6, 2.6, [0, 1.1, 8.6], [0, 1.6, 10.2]));
      A('neck', 'p:shell', GEO.ellipsoid(3.5, 3.1, 5.6), { p: [0, 3.5, 18] });
      mechVisor(A, 'neck', [0, 4.3, 18.3], 3.33, 5.3, 0.75, 1.9);
      A('neck', 'p:steel', spike(1.5, [0, 3.4, 21.6], [0, 1.4, 27.4], 4));
      A('neck', 'p:metalD', spike(1, [0, 2.1, 21.2], [0, 1.3, 25], 4));
      A('neck', 'p:steel', strand([[0, 5.9, 18], [0, 7.8, 14.5], [0, 9, 10.8]], taper(2.4, 0.8), taper(0.5, 0.6), { out: [1, 0, 0], along: 5, around: 4 }));
      if (GQ.level >= 2) for (const sx of [-1, 1]) A('neck', 'p:steel', strand([[sx * 1.6, 5.4, 18.5], [sx * 3, 7, 15], [sx * 4.2, 7.6, 11.5]], taper(1.2, 0.8), taper(0.45, 0.8), { out: [0, 1, 0], along: 5, around: 4 }));
      // 尾巴：深色的脊管串著鋼椎骨，末端是刃緣發光的鋼尾刃
      A('tail', 'p:metalD', (lo ? tube : rod)(1.2, 0.7, [0, 0, -10], [0, 1, -22], 5));
      if (GQ.level >= 2) for (const t of [0.2, 0.45, 0.7]) { const p = vMix([0, 0, -10], [0, 1, -22], t), r = 1.9 - t * 1.1; A('tail', 'p:steel', hexRod(r, r * 0.85, vAdd(p, [0, 0.08, -1], -0.8), vAdd(p, [0, 0.08, -1], 0.8))); }
      const tb = [[0, 0.9, -20.6], [0, 1.4, -24.4], [0, 2, -28.6]], twf = s => 3.1 * Math.sin(Math.PI * (0.12 + 0.88 * s)) * (1 - 0.25 * s);
      if (!lo) A('tail', 'p:glow', strand(tb, s => twf(s) + 0.45, () => 0.4, { out: [0, 1, 0], along: 8, around: 5 }));
      A('tail', 'p:steel', strand(tb, s => twf(s) * (lo ? 1 : 0.8), s => 0.8 * (1 - 0.6 * s) + 0.1, { out: [0, 1, 0], along: 8, around: 5 }));
      // 蝠翼：塗裝的六角上臂、鋼前臂與三根指骨（極低畫質不封口），關節軸、拇指鉤爪；翅膜照原本的形狀
      for (const sx of [-1, 1]) {
        const b = sx < 0 ? 'wingL' : 'wingR';
        T.bone(b, 'body', [sx * 4.5, 2, 3]);
        const sh = [sx * 4.5, 2, 3], el = [sx * 15, 5, 6], wr = [sx * 26, 3, 2];
        A(b, 'p:shell', (lo ? hexTube : hexRod)(1.6, 1.25, sh, el));
        A(b, 'p:steel', (lo ? hexTube : hexRod)(1.05, 0.85, el, wr));
        const tips = [[sx * 34, 1, -6], [sx * 28, 0, -12], [sx * 18, 0, -12]];
        for (const tp of tips) A(b, 'p:steel', (lo ? tube : rod)(0.62, 0.28, wr, tp, 5));
        if (GQ.level >= 2) for (const j of [el, wr]) A(b, 'p:metalD', rod(1.35, 1.35, vAdd(j, [0, 0, -1.1]), vAdd(j, [0, 0, 1.1]), sg(10, 6))); // 關節軸（中畫質以上）
        if (!lo) A(b, 'p:steel', spike(0.55, vAdd(wr, [0, 0.6, 0.6]), vAdd(wr, [sx * 1.2, 2.2, 3.2]), 4));
        if (GQ.level >= 2) mechConduit(A, b, [vAdd(sh, [0, 1.3, 0]), vAdd(vMix(sh, el, 0.5), [0, 1.55, 0]), vAdd(el, [0, 1.3, 0])], 0.28, 2);
        const m = new THREE.BufferGeometry();
        const v = [sh, el, wr, tips[0], tips[1], tips[2], [sx * 6, 1, -7]];
        const tri = [0, 1, 6, 1, 2, 6, 2, 5, 6, 2, 4, 5, 2, 3, 4];
        const pos = [];
        for (const i of tri) pos.push(v[i][0], v[i][1], v[i][2]);
        m.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        m.computeVertexNormals();
        A(b, 'membrane', m);
      }
      T.anim = (P, s) => {
        const f = Math.sin(s.t * 6) * 0.5;
        P.r[T.boneIdx.wingL * 3 + 2] = -f; P.r[T.boneIdx.wingR * 3 + 2] = f;
        P.p[T.boneIdx.body * 3 + 1] = -f * 1.5;
        P.r[T.boneIdx.tail * 3 + 1] = Math.sin(s.t * 2) * 0.2;
        P.r[T.boneIdx.neck * 3 + 1] = Math.sin(s.t * 1.3) * 0.12;
      };
    },
  });
})();

/* ---------- 首領：鐮刃領主、沙穴巨蠕（＋身體節段）、霜淵巨鯨、熔岩巨蠍、寄生機甲、噬星主母（各自的小工具放在區塊裡） ---------- */
(() => {
  // 這個檔案自己用的小工具
  const nrm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  /** 平面著色（每個面各自的法線）：六角裝甲的稜角才看得出來，不會像圓柱 */
  const flat = g => { const n = g.toNonIndexed(); n.computeVertexNormals(); g.dispose(); return n; };
  /** 固定 6 邊的錐管（a → b）：低畫質也是六角形 */
  const hexRod = (rt, rb, a, b) => between(flat(new THREE.CylinderGeometry(rt, rb, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), 6)), a, b);
  /** 前後是平邊的六角板（先轉 30° 再縮放，拉長後仍左右對稱） */
  const hexP = (rt, rb, h) => flat(mechHex(rt, rb, h).rotateY(Math.PI / 6));
  /** 六角環（環面朝 +z） */
  const hexRing = (R, r) => GEO.torus(R, r, 3, 6);
  /** 沿 z 軸的六角艙（平頂平底）：剖面 [半徑, z]，固定 6 邊 */
  const hexCaps = prof => flat(new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(p[0], p[1])), 6, Math.PI / 6).rotateX(Math.PI / 2));
  /** 六角柱轉成沿 z 軸（平頂平底） */
  const hexZ = (rt, rb, h) => flat(mechHex(rt, rb, h).rotateY(Math.PI / 6).rotateX(Math.PI / 2));
  /** 剖面半徑的線性內插（prof 同 hexCaps，依 z 排序） */
  const profR = (prof, z) => {
    for (let i = 1; i < prof.length; i++) if (z <= prof[i][1]) { const a = prof[i - 1], b = prof[i]; return lerp(a[0], b[0], (z - a[1]) / ((b[1] - a[1]) || 1)); }
    return prof[prof.length - 1][0];
  };
  /** strand 某處的一圈箍環：剖面寬 w、厚 th 的橢圓（扁平方向跟 strand 的 out 一致） */
  function bandOn(pts, s, w, th, out, tube) {
    const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2])), false, 'catmullrom', 0.5);
    const P = c.getPointAt(s), Tg = c.getTangentAt(s).normalize();
    const O = new THREE.Vector3(out[0], out[1], out[2]); O.addScaledVector(Tg, -O.dot(Tg)).normalize();
    const B = new THREE.Vector3().crossVectors(O, Tg).normalize(); // (B, O, Tg) 右手座標
    const rr = tube * 4 / (w + th), g = GEO.torus(1, rr, 3, sg(12, 6)); // 往外凸約 tube、沿曲線寬約 1
    g.scale(w / 2, th / 2, 0.5 / rr);
    return g.applyMatrix4(new THREE.Matrix4().makeBasis(B, O, Tg).setPosition(P));
  }
  /** 往後掠的鰭片（立在 yz 平面、根部在原點，高 h、根部長 len、厚 th） */
  const finG = (h, len, th) => GEO.shape([[-len / 2, 0], [len / 2, 0], [len * 0.95 + h * 0.45, h], [len * 0.45 + h * 0.45, h]], th).rotateY(Math.PI / 2);
  /** 能量排氣口：深色的六角座沿 dir 立起，上半截是發光的能量柱（中畫質以下用方塊） */
  function ventStack(A, bone, base, dir, r, h) {
    const mid = vAdd(base, dir, h * 0.42), top = vAdd(base, dir, h);
    if (GQ.level >= 2) {
      A(bone, 'p:metalD', hexRod(r * 0.92, r, base, mid));
      A(bone, 'p:glow', hexRod(r * 0.56, r * 0.7, vAdd(mid, dir, -0.4), top));
    } else {
      A(bone, 'p:metalD', between(GEO.box(r * 1.6, h * 0.42, r * 1.6), base, mid));
      A(bone, 'p:glow', between(GEO.box(r * 1.1, h * 0.58 + 0.4, r * 1.1), vAdd(mid, dir, -0.4), top));
    }
  }
  /** 散熱槽：黑色外殼＋ n 條發光橫槽（槽開在 sx 那一側，外殼可繞 y 轉 ry） */
  function vent(A, bone, p, sx, len, h, n, ry) {
    const r = [0, ry || 0, 0];
    A(bone, 'p:black', GEO.box(1.4, h, len), { r, p });
    for (let i = 0; i < n; i++) A(bone, 'p:glow', GEO.box(0.5, h * 0.2, len * 0.8).translate(sx * 0.6, (i - (n - 1) / 2) * h * 0.34, 0), { r, p });
  }

  Object.assign(MONSTER_BUILD_MECH, {
    /* ===== 鐮刃領主：四把鋼鐮刃（保留刀身的發光紋）、胸口鋼籠裡的反應爐、鰭片頭冠、六角重甲＋面罩 ===== */
    scythelord(T, A) {
      T.unit = 30;
      T.bone('body', 'root', [0, 17, 0]); T.bone('head', 'body', [0, 24, 12]); T.bone('core', 'body', [0, 20, 11]);
      T.bone('headL', 'head', [-2.5, 21, 18]); T.bone('headR', 'head', [2.5, 21, 18]);
      const lv = GQ.level;
      // 腹部：塗裝的甲殼；背上四塊六角裝甲板，板縫透出發光的散熱槽；背脊一排鋼散熱鰭（原本的棘）
      A('body', 'p:shell', GEO.ellipsoid(10.6, 8.6, 15.5), { p: [0, 17, -13] });
      if (lv >= 1) A('body', 'p:dark', GEO.ellipsoid(8, 5, 14), { p: [0, 12, -8] });
      const backY = z => { const t = (z + 13) / 15.5; return 17 + 8.6 * Math.sqrt(Math.max(0, 1 - t * t)); };
      const backTilt = z => Math.atan2((z + 13) / (15.5 * 15.5), (backY(z) - 17) / (8.6 * 8.6));
      for (let k = 0; k < 4; k++) {
        const z = -3.5 - k * 6.6, w = 6.6 - k * 0.7;
        A('body', 'p:light', hexP(w * 0.8, w, 2), { s: [1.3, 1, 0.5], r: [backTilt(z), 0, 0], p: [0, backY(z) + 0.1, z] });
        if (k) A('body', 'p:glow', GEO.box(w * 1.5, 0.7, 0.9), { r: [backTilt(z + 3.3), 0, 0], p: [0, backY(z + 3.3) + 0.1, z + 3.3] });
      }
      const nf = lv >= 1 ? 6 : 3;
      for (let k = 0; k < nf; k++) {
        const t = k / (nf - 1), z = lerp(-1, -24, t), h = lerp(9, 5.5, t);
        A('body', 'p:steel', finG(h, 3.6, 0.7), { p: [0, backY(z) - 0.6, z] });
      }
      for (const sx of [-1, 1]) for (const z of [-8, -16]) vent(A, 'body', [sx * 10, 18, z], sx, 5.4, 3.4, lv >= 2 ? 2 : 1, sx * (z + 13) * 0.02);
      bands(A, 'body', [0, 17, -13], 10.6, 8.6, 15.5, [-6.8, -13.4, -20], 'p:metalD');
      mechThruster(A, 'body', [0, 16.6, -27.6], nrm([0, -0.1, -1]), 3.2, 3);
      mechRivets(A, 'body', [[-6.4, 25.2, -6.6], [6.4, 25.2, -6.6], [-6, 25.4, -13.2], [6, 25.4, -13.2], [-5.4, 24.4, -19.8], [5.4, 24.4, -19.8]], 0.5);
      // 胸部：塗裝的甲殼＋腰間的六角鋼環
      A('body', 'p:shell', GEO.ellipsoid(8.3, 8.3, 8.8), { r: [-0.4, 0, 0], p: [0, 20, 3] });
      A('body', 'p:metalD', hexRing(8.4, 1), { p: [0, 18.6, -3.2] });
      // 胸口的反應爐：發光核心（core 骨骼，會脈動）裝在鋼製六角框＋籠條裡
      A('core', 'p:glow', GEO.sphere(4.3, 12, 10), { p: [0, 20, 11] });
      A('body', 'p:steel', hexRing(5.3, 0.85), { p: [0, 20, 12] });
      if (lv >= 1) for (let k = 0; k < 3; k++) A('body', 'p:metalD', GEO.torus(5.1, 0.42, 3, 8, Math.PI), { r: [Math.PI / 2, 0, k * Math.PI / 3 + Math.PI / 6], order: 'ZYX', p: [0, 20, 11.2] });
      // 頭：塗裝頭殼＋頭頂六角盔板＋面罩（上方兩顆鏡頭）；鋼鉗大顎
      A('head', 'p:shell', GEO.ellipsoid(6.3, 5.8, 7.3), { p: [0, 24.5, 16] });
      A('head', 'p:light', hexP(4.2, 5.2, 1.8), { s: [1.05, 1, 1.25], r: [-0.18, 0, 0], p: [0, 29.6, 15.2] });
      mechVisor(A, 'head', [0, 25.2, 16], 6.3, 7.3, 1.3, 2.3, 0.08);
      if (lv >= 1) for (const sx of [-1, 1]) mechLens(A, 'head', [sx * 2.2, 27.8, 21.2], 1, nrm([sx * 0.3, 0.3, 1]));
      for (const sx of [-1, 1]) A('head', 'p:light', GEO.box(4.4, 1.1, 2.4), { r: [0.35, sx * 0.3, sx * 0.32], p: [sx * 2.3, 29.4, 20.2] }); // 往中間壓低的眉甲（凶一點）
      mechMandibles(A, 'head', 2.5, 21, 18, 7, 2.6);
      // 頭冠：五片往後上方張開的鋼鰭，尖端發光
      for (let k = 0; k < 5; k++) {
        const a = lerp(-0.9, 0.9, k / 4), s = Math.sin(a), tip = [s * 12, 40, 4];
        A('head', 'p:steel', strand([[s * 4, 28, 14], [s * 9, 35, 10], tip], taper(3, 0.8), taper(1, 0.6), { out: [s, 0, -1], along: 6, around: 4 }));
        A('head', 'p:glow', GEO.octa(1.5), { s: [1, 1.5, 1], p: tip });
      }
      // 肩甲：六角板＋往後上方的鋼棘；反應爐沿胸側往後的發光導管
      for (const sx of [-1, 1]) {
        A('body', 'p:light', hexP(3.6, 4.5, 2.4), { s: [1, 1, 1.1], r: [0.3, 0, -sx * 0.55], p: [sx * 8, 27, 8.4] });
        A('body', 'p:steel', spike(1.3, [sx * 9.4, 28.6, 7.6], [sx * 13.6, 33.4, 3.4], 5));
        mechConduit(A, 'body', [[sx * 3.6, 23.6, 11], [sx * 6.6, 25.4, 5], [sx * 7.4, 24.4, -1.5], [sx * 8.2, 23.6, -5]], 0.45);
      }
      // 四隻鐮刃臂：塗裝的六角上臂＋液壓活塞，肘部鋼軸，鋼鐮刃中間一道發光紋（鐮刃領主的招牌）
      for (const sx of [-1, 1]) for (const [lvl, y, z] of [['u', 24, 9], ['d', 18, 9]]) {
        const ab = 'arm' + lvl + (sx < 0 ? 'L' : 'R');
        T.bone(ab, 'body', [sx * 7, y, z]);
        T.bone(ab + 'b', ab, [sx * 13, y + 5, z + 7]);
        const sh = [sx * 7, y, z], el = [sx * 13, y + 5, z + 7];
        A(ab, 'p:shell', hexRod(2.3, 1.9, sh, el));
        if (lv >= 2) {
          const o = [0, -2.2, 0], p1 = vAdd(vMix(sh, el, 0.1), o), p2 = vAdd(vMix(sh, el, 0.9), o), pm = vMix(p1, p2, 0.55);
          A(ab, 'p:brass', rod(0.75, 0.75, p1, pm, 6)); A(ab, 'p:steel', rod(0.4, 0.4, pm, p2, 4));
        }
        const bp = [el, [sx * 16, y + 9, z + 16], [sx * 14, y + 1, z + 25], [sx * 9, y - 7, z + 22]];
        A(ab + 'b', 'p:steel', blade(bp, 7, 2));
        A(ab + 'b', 'p:glow', strand(bp, s => 1.7 * Math.sin(Math.PI * Math.min(1, 0.12 + s * 0.88)) + 0.15, s => 2 * (1 - 0.7 * s) + 0.6, { out: [1, 0, 0], along: 10, around: 6 }));
        A(ab + 'b', 'p:light', hexRod(1.7, 2.3, el, vMix(el, bp[1], 0.42))); // 刀根的塗裝護套
        A(ab + 'b', 'p:metalD', rod(2.3, 2.3, vAdd(el, [1.8, 0, 0], -1), vAdd(el, [1.8, 0, 0]), 8));
        A(ab + 'b', 'p:glow', GEO.cyl(1.3, 1.3, 0.5, 8), { r: [0, 0, Math.PI / 2], p: vAdd(el, [sx * 1.9, 0, 0]) });
      }
      const legs = mechLegs(T, A, [[2, 0.5], [-7, 0], [-15, -0.6]], 15, 7.5, 12, 17, 2.1);
      const arms = ['armuL', 'armuR', 'armdL', 'armdR'].map(n => [T.boneIdx[n] * 3, T.boneIdx[n + 'b'] * 3]);
      T.anim = (P, s) => {
        const ph = s.walk * 4.5 + s.t;
        legAnim(P, legs, ph, 0.28, 0.25);
        arms.forEach(([a, b], k) => { const w = Math.sin(s.t * 2.4 + k * 1.3); P.r[a] = w * 0.15; P.r[b] = 0.2 + w * 0.25; });
        const c = 1 + Math.sin(s.t * 5) * 0.12, ic = T.boneIdx.core * 3;
        P.s[ic] = c; P.s[ic + 1] = c; P.s[ic + 2] = c;
        const m = Math.sin(s.t * 6) * 0.2;
        P.r[T.boneIdx.headL * 3 + 1] = m; P.r[T.boneIdx.headR * 3 + 1] = -m;
      };
    },

    /* ===== 沙穴巨蠕（頭）：六角裝甲艙＋三片鋼鑽爪（箍環）、口中的反應爐、鏡頭群、鰭冠＋排氣管 ===== */
    wyrm(T, A) {   // 身體節段由 wyrmSeg 另外繪製
      T.unit = 24;
      T.bone('head', 'root', [0, 11, 0]);
      T.bone('jawU', 'head', [0, 15, 10]); T.bone('jawL', 'head', [-5, 8, 10]); T.bone('jawR', 'head', [5, 8, 10]);
      const lv = GQ.level;
      // 頭殼：平頂的六角裝甲艙，前端收窄成口；頂上三塊六角裝甲板；後端接頸部的鋼環
      const prof = [[0.01, -13], [6.4, -12.6], [10.4, -8.6], [11.6, -2.5], [11.4, 3.5], [9.8, 8.6], [7.8, 11.2], [0.01, 11.4]], KY = 0.88;
      A('head', 'p:shell', hexCaps(prof), { s: [1, KY, 1], p: [0, 11, 0] });
      const topY = z => 11 + profR(prof, z) * 0.866 * KY;
      for (const z of lv >= 1 ? [5, -1.6, -8.2] : [4, -5]) A('head', 'p:light', hexP(4.6, 5.4, 1.3), { s: [1, 1, 0.62], p: [0, topY(z) + 0.35, z] });
      A('head', 'p:metalD', hexRing(9.4, 1.3), { s: [1, KY, 1], p: [0, 11, -11.4] });
      // 口：黑色六角口框裡的反應爐（發光核心＋鋼環），一圈往內的鋼齒
      A('head', 'p:black', hexZ(7.2, 7.6, 1.6), { s: [1, KY, 1], p: [0, 11, 10.8] });
      A('head', 'p:glow', GEO.sphere(3.4, 12, 10), { p: [0, 11, 11.4] });
      A('head', 'p:steel', hexRing(4.6, 0.75), { p: [0, 11, 12.2] });
      const nt = lv >= 2 ? 12 : 6;
      for (let k = 0; k < nt; k++) { const a = (k / nt) * TAU + 0.26, c = Math.cos(a), s = Math.sin(a); A('head', 'p:steel', spike(0.8, [c * 6.3, 11 + s * 5.5, 11.8], [c * 4.2, 11 + s * 3.7, 14.2], 4)); }
      // 眼睛換成兩側斜面上的鏡頭群（一大兩小）
      for (const sx of [-1, 1]) {
        const d = nrm([sx * 0.6, 0.38, 0.7]);
        mechLens(A, 'head', [sx * 7.4, 15, 8.4], 1.55, d);
        if (lv >= 1) mechLens(A, 'head', [sx * 4.9, 17.2, 8.2], 0.95, d);
        if (lv >= 2) mechLens(A, 'head', [sx * 9.2, 12.6, 7.4], 0.95, d);
      }
      // 頭冠：一圈往後掠的鋼鰭，中間兩根排氣管
      const nc = lv >= 2 ? 7 : 4;
      for (let k = 0; k < nc; k++) {
        const a = lerp(-1.1, 1.1, k / (nc - 1)), R = 9, h = 6.2 - Math.abs(a) * 1.2;
        A('head', 'p:steel', finG(h, 5, 0.9), { r: [0, 0, -a], p: [Math.sin(a) * R, 11 + Math.cos(a) * R * KY, -4.6] });
      }
      if (lv >= 1) for (const sx of [-1, 1]) mechExhaust(A, 'head', [sx * 2.4, 18.4, -7.5], [sx * 3, 21.4, -12.6], 1.15);
      // 三片鑽爪：鋼爪身＋深色箍環，爪根是塗裝的護套（張合沿用原本的動畫）
      const jaw = (b, root, dir) => {
        const pts = [root, [root[0] + dir[0] * 4, root[1] + dir[1] * 4, root[2] + 7], [root[0] + dir[0] * 2, root[1] + dir[1] * 2, root[2] + 14], [root[0] - dir[0] * 2, root[1] - dir[1] * 2, root[2] + 18]];
        const wf = s => 5.5 * Math.pow(1 - s, 0.8) + 0.2, thf = s => 3 * (1 - 0.6 * s), out = [dir[0], dir[1], 0];
        A(b, 'p:steel', strand(pts, wf, thf, { out, along: 8, around: 6 }));
        if (lv >= 1) for (const s of lv >= 2 ? [0.22, 0.44, 0.66] : [0.42]) A(b, 'p:metalD', bandOn(pts, s, wf(s), thf(s), out, 0.4));
        A(b, 'p:light', hexRod(2.6, 3.1, vAdd(root, [-dir[0], -dir[1], -1.6]), vAdd(root, [dir[0] * 1.4, dir[1] * 1.4, 2.4])));
      };
      jaw('jawU', [0, 15, 10], [0, 1]); jaw('jawL', [-5, 8, 10], [-0.87, -0.5]); jaw('jawR', [5, 8, 10], [0.87, -0.5]);
      T.anim = (P, s) => {
        const o = 0.25 + Math.sin(s.t * 3) * 0.22;
        P.r[T.boneIdx.jawU * 3] = -o; P.r[T.boneIdx.jawL * 3 + 1] = -o * 0.8; P.r[T.boneIdx.jawR * 3 + 1] = o * 0.8;
        P.r[T.boneIdx.jawL * 3] = o * 0.4; P.r[T.boneIdx.jawR * 3] = o * 0.4;
      };
    },
    /* 身體節段：塗裝的六角裝甲環節，中間一圈發光帶；背上兩片鋼鰭、兩側散熱槽與小穩定翼（一隻要畫 8 節以上，面數壓低） */
    wyrmSeg(T, A) {
      T.unit = 24;
      const lv = GQ.level, KY = 0.9;
      A('root', 'p:shell', hexCaps([[0.01, -6.6], [7.4, -6.6], [9.8, -4.6], [9.8, 4.6], [7.4, 6.6], [0.01, 6.6]]), { s: [1, KY, 1], p: [0, 10, 0] });
      A('root', 'p:glow', hexZ(10.2, 10.2, 1.5), { s: [1, KY, 1], p: [0, 10, 0] });
      A('root', 'p:light', hexP(5.4, 6.4, 1.6), { s: [1.05, 1, 0.78], p: [0, 18.3, 0] });
      if (lv >= 1) A('root', 'p:dark', hexP(6.6, 5.6, 1.6), { s: [1, 1, 0.8], p: [0, 2.6, 0] });
      for (const sx of [-1, 1]) {
        A('root', 'p:steel', finG(5.6, 4.2, 0.8), { r: [0, 0, -sx * 0.32], p: [sx * 2.8, 18.6, 1.4] });
        A('root', 'p:metalD', spike(0.8, [sx * 8, 4, 0], [sx * 11, 0.2, 1], 4));
        if (lv >= 1) vent(A, 'root', [sx * 9.7, 10, -3.2], sx, 3.6, 3, 1);
        if (lv >= 2) A('root', 'p:metal', GEO.box(3, 0.5, 3.4), { r: [0, 0, sx * 0.3], p: [sx * 10.4, 6.8, 2.6] });
      }
      if (lv >= 3) for (const z of [-5.5, 5.5]) A('root', 'p:metalD', hexRing(8.9, 0.5), { s: [1, KY, 1], p: [0, 10, z] });
    },

    /* ===== 霜淵巨鯨：裝甲飛艇鯨——塗裝船身＋發光舷窗、背上的能量排氣口、鋼骨翼＋引擎吊艙、雙垂直尾翼 ===== */
    leviathan(T, A) {
      T.unit = 30;
      T.bone('body', 'root', [0, 0, 0]);
      const lv = GQ.level;
      const topY = (x, z) => 8 * Math.sqrt(Math.max(0, 1 - (x / 13) ** 2 - (z / 26) ** 2));
      // 船身：塗裝的鯨身、深色的龍骨艙、環形接縫；背脊一道塗裝的龍骨
      A('body', 'p:shell', GEO.ellipsoid(13, 8, 26, 22, 14));
      A('body', 'p:dark', GEO.ellipsoid(10.5, 4.6, 21), { p: [0, -4, 1] });
      bands(A, 'body', [0, 0, 0], 13, 8, 26, [-15, -6, 3, 12], 'p:metalD');
      if (lv >= 1) A('body', 'p:light', strand([[0, topY(0, 21) - 0.5, 21], [0, topY(0, 8) + 0.3, 8], [0, topY(0, -8) + 0.3, -8], [0, topY(0, -21) - 0.5, -21]], s => 3.8 - s * 1.4, s => 1.8, { out: [0, 1, 0], along: 8, around: 4 }));
      mechRivets(A, 'body', [-15, -6, 3, 12].map(z => [0, topY(0, z) + 1.1, z]), 0.5);
      // 前端：橫向的面罩、下方的黑色口縫；兩側的鏡頭（原本的眼睛）
      mechVisor(A, 'body', [0, 2.4, 0], 12.4, 24.8, 1.5, 1.5, 0);
      A('body', 'p:black', GEO.box(10, 1, 2), { p: [0, -1.4, 25.2] });
      if (lv >= 1) for (const sx of [-1, 1]) mechLens(A, 'body', [sx * 9.2, -1.4, 18.2], 1.3, nrm([sx * 0.75, -0.05, 0.66]));
      // 兩側一排發光舷窗（極低畫質不畫）
      if (lv >= 1) for (const sx of [-1, 1]) for (const z of lv >= 3 ? [11, 5, -1, -7, -13] : lv >= 2 ? [10, 3.5, -3, -9.5] : [6, -6]) {
        const x = 13 * Math.sqrt(1 - (z / 26) ** 2) * 0.99, n = nrm([x / 169, 0, z / 676]), p = [x, -0.4, z];
        A('body', 'p:glow', rod(0.95, 0.95, vAdd(p, n, -0.4), vAdd(p, n, 0.16), 8));
        if (lv >= 3) A('body', 'p:metalD', GEO.torus(1.1, 0.26, 3, 8), { r: dirEuler(n), p: vAdd(p, n, 0.05) });
      }
      // 背上的能量排氣口（原本的發光水晶）：左右成對、往外後方斜立
      const nv = lv >= 2 ? 4 : lv >= 1 ? 3 : 2;
      for (let k = 0; k < nv; k++) {
        const z = lerp(13, -13, k / (nv - 1));
        for (const sx of [-1, 1]) { const x = sx * 4.4; ventStack(A, 'body', [x, topY(x, z) - 1, z], nrm([sx * 0.26, 1, -0.4]), 2.1, 6 + (k % 2) * 2); }
      }
      // 翅膀：塗裝的翼面＋鋼的前緣主樑、深色的面板接縫、外側鋼襟翼；翼下的引擎吊艙＋推進器；翼尖航行燈
      for (const sx of [-1, 1]) {
        const b = sx < 0 ? 'wingL' : 'wingR';
        T.bone(b, 'body', [sx * 10, 0, 6]);
        const wing = (pts, d, y) => { const g = GEO.shape(pts, d); g.rotateX(Math.PI / 2); if (sx < 0) mirrorX(g); g.translate(sx * 10, y || 0, 6); return g; };
        A(b, 'p:light', wing([[0, 14], [26, 4], [44, -10], [30, -12], [14, -14], [0, -10]], 1.4));
        A(b, 'p:steel', strand([[sx * 10, 0.5, 18], [sx * 30, 0.8, 11], [sx * 54, 0.5, -3]], taper(2.6, 1), taper(2, 1), { out: [0, 1, 0], along: 8 }));
        if (lv >= 1) {
          A(b, 'p:metal', wing([[16, -10.5], [30, -8.6], [41, -7.4], [44, -10], [30, -12], [14, -14]], 0.6, 0.65)); // 後緣的鋼襟翼
          if (lv >= 2) for (const [x2, z2] of [[29, -6.6], [16, -5.4]]) A(b, 'p:metalD', strand([[sx * 12, 0.85, 12], [sx * (12 + (x2 - 12) * 0.55), 0.95, z2 * 0.3 + 5], [sx * x2, 0.85, z2]], taper(1.1, 0.3), taper(0.6, 0.3), { out: [0, 1, 0], along: 6, around: 4 }));
          A(b, 'p:glow', GEO.octa(1.3), { s: [1.6, 1, 1], p: [sx * 52.6, 0.6, -2.4] });
        }
        const px = sx * 27;
        if (lv >= 1) {
          A(b, 'p:shell', hexRod(2.1, 2.3, [px, -2.4, 11], [px, -2.4, -2.5]));
          A(b, 'p:glow', hexZ(1.6, 1.6, 0.5), { p: [px, -2.4, 11.1] }); // 進氣口發光
          A(b, 'p:metalD', GEO.box(0.7, 1.8, 7), { p: [px, -1.1, 3.5] }); // 吊架
        }
        mechThruster(A, b, [px, -2.4, -2.5], [0, 0, -1], 2.1, 2.6);
      }
      // 尾巴：一節節的六角裝甲＋關節鋼環；尾端的水平尾翼＋兩片往外斜的垂直尾翼
      let prev = 'body', z = -22;
      for (let i = 0; i < 4; i++) {
        const b = 'tl' + i, rx = 4.5 - i * 0.9, ry = 3.5 - i * 0.6;
        T.bone(b, prev, [0, 0, z]);
        A(b, 'p:shell', hexZ(rx, rx * 0.8, 6.8), { s: [1, ry / rx, 1], p: [0, 0, z - 3] });
        if (lv >= 3) A(b, 'p:metalD', hexRing(rx * 0.9, 0.42), { s: [1, ry / rx, 1], p: [0, 0, z - 0.1] });
        prev = b; z -= 6;
      }
      const fin = GEO.shape([[0, 0], [10, -6], [0, -3], [-10, -6]], 1); fin.rotateX(Math.PI / 2); fin.translate(0, 0, z + 2);
      A(prev, 'p:metal', fin);
      for (const sx of [-1, 1]) A(prev, 'p:light', finG(5.6, 3.2, 0.7), { r: [0, 0, -sx * 0.3], p: [sx * 6.4, 0.2, z - 1.2] });
      const tails = [0, 1, 2, 3].map(i => T.boneIdx['tl' + i] * 3);
      T.anim = (P, s) => {
        const f = Math.sin(s.t * 1.6);
        P.r[T.boneIdx.wingL * 3 + 2] = -f * 0.32; P.r[T.boneIdx.wingR * 3 + 2] = f * 0.32;
        P.p[T.boneIdx.body * 3 + 1] = -f * 2;
        tails.forEach((i, k) => { P.r[i] = Math.sin(s.t * 1.6 - k * 0.7) * 0.15; P.r[i + 1] = Math.sin(s.t * 0.9 - k * 0.5) * 0.12; });
      };
    },

    /* ===== 熔岩巨蠍：液壓鋼鉗、裂開的六角背甲間透出熔岩縫、一節節的裝甲尾＋發光關節、電漿長槍尾針 ===== */
    scorpion(T, A) {
      T.unit = 30;
      T.bone('body', 'root', [0, 13, 0]);
      const lv = GQ.level;
      // 頭胸甲：塗裝甲殼＋深色腹甲；背上左右成對的六角裝甲板，中間一道發光的熔岩縫（招牌）；兩側的熔岩縫
      A('body', 'p:shell', GEO.ellipsoid(12.5, 7.5, 13), { p: [0, 13, 4] });
      A('body', 'p:dark', GEO.ellipsoid(11, 4, 12), { p: [0, 8.5, 2] });
      const cy = (x, z) => 13 + 7.5 * Math.sqrt(Math.max(0, 1 - (x / 12.5) ** 2 - ((z - 4) / 13) ** 2));
      for (const z of lv >= 1 ? [10.5, 4.6, -1.3] : [9, 1]) for (const sx of [-1, 1]) {
        const x = sx * 4.4, y = cy(x, z), n = [x / 156, (y - 13) / 56, (z - 4) / 169];
        A('body', 'p:light', hexP(3.4, 4, 1.4), { s: [1, 1, 1.15], r: [Math.atan2(n[2], n[1]), 0, -Math.atan2(n[0], n[1])], p: [x, y + 0.1, z] });
      }
      A('body', 'p:glow', strand([[0, 21.2, 10], [0, 21.4, 3], [0, 20.6, -5], [0, 19.6, -11], [0, 18.6, -17], [0, 17.6, -23]], s => 1.6, s => 1.1, { out: [1, 0, 0], along: 10, around: 4 }));
      if (lv >= 1) for (const sx of [-1, 1]) A('body', 'p:glow', strand([[sx * 9.4, 15, 12], [sx * 12, 15, 6], [sx * 11.5, 15, 0], [sx * 8.5, 15, -5]], s => 1.1, s => 0.5, { out: [sx, 0, 0], along: 8, around: 4 }));
      // 前端：面罩＋頭頂兩顆鏡頭（原本的眼睛）
      mechVisor(A, 'body', [0, 16.4, 4], 11, 11.5, 1.1, 1.7, 0.05);
      if (lv >= 1) for (const sx of [-1, 1]) mechLens(A, 'body', [sx * 2.7, 18.3, 13.2], 1.1, nrm([sx * 0.2, 0.55, 1]));
      // 腹節：塗裝的六角環節（平頂），節間有深色接環
      for (let k = 0; k < 4; k++) {
        const w = 11 - k * 1.5, h = 6.5 - k * 0.6, z = -9 - k * 5.5;
        A('body', 'p:shell', hexCaps([[0.01, -2.9], [w * 0.8, -2.9], [w, -1.4], [w, 1.2], [w * 0.84, 2.9], [0.01, 2.9]]), { s: [1, h / (w * 0.866), 1], p: [0, 13.5 - k * 0.4, z] });
        if (lv >= 2) A('body', 'p:metalD', hexRing(w * 0.9, 0.5), { s: [1, h / (w * 0.866), 1], p: [0, 13.5 - k * 0.4, z + 3] });
      }
      // 鉗子：塗裝的六角手臂＋液壓活塞、腕部鋼軸、塗裝鉗座＋鋼製的鉗刃（內側發光的熔岩鋸齒）
      for (const sx of [-1, 1]) {
        const a = sx < 0 ? 'clL' : 'clR';
        T.bone(a, 'body', [sx * 8, 13, 14]);
        T.bone(a + 'c', a, [sx * 13, 14, 24]);
        T.bone(a + 'f', a + 'c', [sx * 12, 14, 30]);
        const sh = [sx * 8, 13, 14], wr = [sx * 13, 14, 24];
        A(a, 'p:shell', hexRod(2.2, 2.7, sh, wr));
        if (lv >= 1) {
          const o = [sx * 1.4, 2.3, 0], p1 = vAdd(vMix(sh, wr, 0.06), o), p2 = vAdd(vMix(sh, wr, 0.94), o), pm = vMix(p1, p2, 0.55);
          A(a, 'p:brass', rod(0.85, 0.85, p1, pm, 6)); A(a, 'p:steel', rod(0.45, 0.45, pm, p2, 4));
        }
        A(a + 'c', 'p:metalD', rod(2.4, 2.4, vAdd(wr, [0, 2.6, 0]), vAdd(wr, [0, -2.6, 0]), 8));
        A(a + 'c', 'p:shell', hexZ(4, 4.6, 9), { s: [1, 0.82, 1], p: [sx * 13, 14, 28.2] });
        A(a + 'c', 'p:light', hexP(2.6, 3.2, 1.2), { s: [1, 1, 1.6], p: [sx * 13, 17.6, 28.2] });
        A(a + 'c', 'p:steel', strand([[sx * 14, 14, 32], [sx * 15, 14, 37], [sx * 12, 14, 41]], taper(3.2, 1), taper(2.4, 1), { out: [0, 1, 0], along: 7, around: 4 }));
        A(a + 'f', 'p:steel', strand([[sx * 11, 14, 32], [sx * 9.5, 14, 37], [sx * 11.5, 14, 41]], taper(2.8, 1), taper(2.2, 1), { out: [0, 1, 0], along: 7, around: 4 }));
        if (lv >= 2) for (let k = 0; k < 3; k++) A(a + 'c', 'p:glow', spike(0.5, [sx * (13.4 - k * 0.2), 14, 33 + k * 2.4], [sx * (11.8 - k * 0.2), 14, 33.6 + k * 2.4], 4));
      }
      // 尾巴：一節節塗裝的六角裝甲，關節一圈發光的熔岩環（中畫質以上兩側有鋼箍），背上的小鋼鰭
      let prev = 'body';
      const tp = [[0, 15, -27], [0, 22, -31], [0, 30, -29], [0, 36, -23], [0, 39, -15], [0, 38, -8]];
      for (let i = 0; i < tp.length - 1; i++) {
        const b = 'tail' + i, r = 3.4 - i * 0.35;
        T.bone(b, prev, tp[i]);
        const d = vAdd(tp[i + 1], tp[i], -1), L = Math.hypot(d[0], d[1], d[2]), u = [d[0] / L, d[1] / L, d[2] / L];
        A(b, 'p:shell', hexRod(r * 0.9, r, vAdd(tp[i], u, 0.4), vAdd(tp[i + 1], u, -0.3)));
        const ro = { r: [Math.atan2(-u[1], u[2]), 0, 0] };
        A(b, 'p:glow', GEO.torus(r + 0.1, 0.6, 4, 14), Object.assign({ p: tp[i] }, ro));
        if (lv >= 2) for (const k of [-1, 1]) A(b, 'p:metal', hexRing(r + 0.05, 0.45), Object.assign({ p: vAdd(tp[i], u, k * 1.15) }, ro));
        if (lv >= 1) {
          const m = vMix(tp[i], tp[i + 1], 0.5), n = [0, u[2], -u[1]];
          A(b, 'p:steel', finG(3.4 - i * 0.2, 2.8, 0.6), { r: [Math.atan2(n[2], n[1]), 0, 0], p: vAdd(m, n, r * 0.7) });
        }
        prev = b;
      }
      // 尾針：鋼籠裡的電漿室（發光核心）＋鋼製長槍，槍尖發光、中畫質以上有發光的線圈
      T.bone('sting', prev, tp[tp.length - 1]);
      A('sting', 'p:glow', GEO.sphere(2.9, 12, 10), { p: [0, 37, -6] });
      A('sting', 'p:metalD', hexRing(3.2, 0.55), { r: [0, Math.PI / 2, 0], p: [0, 37, -6] });
      if (lv >= 1) A('sting', 'p:metalD', hexRing(3.2, 0.55), { r: [Math.PI / 2, 0, 0], p: [0, 37, -6] });
      const lance = [[0, 35.4, -3.6], [0, 33, 0.6], [0, 29.2, 2.7]], lw = s => 2.5 - s * 1.2;
      A('sting', 'p:steel', strand(lance, lw, lw, { out: [0, 0, 1], along: 6, around: 6 }));
      A('sting', 'p:glow', spike(0.75, [0, 29.6, 2.6], [0, 25.4, 3.4], 6));
      if (lv >= 2) for (const s of [0.4, 0.75]) A('sting', 'p:glow', bandOn(lance, s, lw(s), lw(s), [0, 0, 1], 0.32));
      const legs = mechLegs(T, A, [[8, 0.7], [3, 0.2], [-2, -0.3], [-7, -0.8]], 12, 9, 10, 14, 1.6);
      T.anim = (P, s) => {
        legAnim(P, legs, s.walk * 6 + s.t * 1.2, 0.3, 0.25);
        for (let i = 0; i < 5; i++) P.r[T.boneIdx['tail' + i] * 3] = Math.sin(s.t * 2 - i * 0.5) * 0.05;
        const o = Math.max(0, Math.sin(s.t * 2.6)) * 0.35;
        P.r[T.boneIdx.clLf * 3 + 1] = -o; P.r[T.boneIdx.clRf * 3 + 1] = o;
        P.r[T.boneIdx.clL * 3 + 1] = Math.sin(s.t * 1.3) * 0.1; P.r[T.boneIdx.clR * 3 + 1] = -Math.sin(s.t * 1.3) * 0.1;
      };
    },
    /* ===== 寄生機甲：寄生組織清乾淨、全面升級的戰爭機甲——塗裝的六角機身、腰部發光導管、雙管砲塔、面罩駕駛艙、飛彈莢艙、四條塗裝機械腳 ===== */
    mech(T, A) {
      T.unit = 30;
      T.bone('body', 'root', [0, 22, 0]);
      const lv = GQ.level, hexY = { r: [0, Math.PI / 6, 0] };
      // 機身：塗裝的六角艙（上層淺色、下層深色），五個側面各一條發光的導管槽（正面是駕駛艙）
      A('body', 'p:shell', flat(new THREE.CylinderGeometry(14, 15, 9, 6)), Object.assign({ p: [0, 22, 0] }, hexY));
      A('body', 'p:light', flat(new THREE.CylinderGeometry(11, 13.5, 4, 6)), Object.assign({ p: [0, 28.5, 0] }, hexY));
      A('body', 'p:dark', flat(new THREE.CylinderGeometry(13, 10, 4, 6)), Object.assign({ p: [0, 15.5, 0] }, hexY));
      for (let k = 1; k < 6; k++) {
        const a = k * Math.PI / 3;
        A('body', 'p:glow', GEO.box(7, 0.9, 0.6), { r: [0, a, 0], p: [Math.sin(a) * 12.7, 22.6, Math.cos(a) * 12.7] });
      }
      // 駕駛艙：深色外殼＋一條發光的面罩窗，兩側各一顆感測鏡頭
      A('body', 'p:metalD', GEO.box(9.5, 5.4, 4.4), { p: [0, 24, 13.6] });
      A('body', 'p:cockpit', GEO.box(7.6, 1.5, 0.7), { p: [0, 24.9, 15.9] });
      if (lv >= 1) for (const sx of [-1, 1]) mechLens(A, 'body', [sx * 3.3, 22.4, 15.7], 0.95, [0, 0, 1]);
      // 砲塔：深色底座＋塗裝的砲塔殼、兩根鋼砲管（砲口發光，中畫質以上有散熱套）
      A('body', 'p:metalD', flat(new THREE.CylinderGeometry(5, 5.6, 2, 6)), Object.assign({ p: [0, 31.4, -1] }, hexY));
      A('body', 'p:shell', GEO.box(9, 3.6, 8.4), { p: [0, 34.2, -0.6] });
      if (lv >= 1) A('body', 'p:light', GEO.box(7, 0.8, 6), { p: [0, 36.3, -1.2] });
      for (const sx of [-1, 1]) {
        A('body', 'p:steel', rod(1.05, 1.15, [sx * 2.2, 34.2, 3], [sx * 2.2, 34.2, 15], sg(8, 5)));
        A('body', 'p:glow', rod(0.8, 0.8, [sx * 2.2, 34.2, 14.8], [sx * 2.2, 34.2, 15.3], sg(8, 5)));
        if (lv >= 2) A('body', 'p:metalD', rod(1.55, 1.55, [sx * 2.2, 34.2, 5], [sx * 2.2, 34.2, 7.6], sg(8, 5)));
      }
      // 飛彈莢艙（兩側，前面一排發光的發射口）、天線、排氣管、鉚釘
      if (lv >= 1) for (const sx of [-1, 1]) {
        A('body', 'p:shell', GEO.box(4.4, 3.2, 6.6), { p: [sx * 8.6, 31.3, -4.6] });
        A('body', 'p:metalD', GEO.box(4.8, 0.7, 7), { p: [sx * 8.6, 29.5, -4.6] });
        if (lv >= 2) for (const dx of [-1, 1]) for (const dy of [-0.75, 0.75]) A('body', 'p:glow', rod(0.5, 0.5, [sx * 8.6 + dx * 1.1, 31.3 + dy, -1.5], [sx * 8.6 + dx * 1.1, 31.3 + dy, -1.15], 6));
      }
      mechMast(A, 'body', [-5, 30.5, -6], [-6.2, 41, -7.5], 0.6);
      for (const sx of [-1, 1]) mechExhaust(A, 'body', [sx * 4, 26.6, -11.4], [sx * 4.8, 31, -14.4], 1);
      mechRivets(A, 'body', [0, 1, 2, 3, 4, 5].map(k => { const a = k * Math.PI / 3 + Math.PI / 6; return [Math.sin(a) * 13.2, 26.7, Math.cos(a) * 13.2]; }), 0.55);
      // 腳：深色的髖關節球、塗裝的六角大腿（上面一條發光導管）、膝關節球、鋼小腿＋淺色護甲、深色腳掌
      const legs = [];
      [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([sx, sz], i) => {
        const n = 'leg' + i;
        const hip = [sx * 11, 20, sz * 8], knee = [sx * 22, 28, sz * 16], foot = [sx * 25, 0.5, sz * 20];
        T.bone(n, 'body', hip); T.bone(n + 'k', n, knee);
        A(n, 'p:metalD', GEO.sphere(3.4, sg(10, 6), sg(8, 5)), { p: hip });
        A(n, 'p:shell', hexRod(2.6, 3.1, hip, knee));
        if (lv >= 1) mechConduit(A, n, [vAdd(hip, [0, 2.7, 0]), vAdd(vMix(hip, knee, 0.5), [0, 3.1, 0]), vAdd(knee, [0, 2.4, 0])], 0.35);
        A(n + 'k', 'p:metalD', GEO.sphere(3, sg(10, 6), sg(8, 5)), { p: knee });
        const ankle = [foot[0], 3, foot[2]];
        A(n + 'k', 'p:steel', rod(2.2, 1.6, knee, ankle, sg(8, 5)));
        A(n + 'k', 'p:light', hexRod(2.4, 2.8, vMix(knee, ankle, 0.12), vMix(knee, ankle, 0.55)));
        if (lv >= 2) { // 小腿外側的液壓活塞
          const o = [sx * 2.4, 0, sz * 1.2], p1 = vAdd(vMix(knee, ankle, 0.15), o), p2 = vAdd(vMix(knee, ankle, 0.85), o), pm = vMix(p1, p2, 0.5);
          A(n + 'k', 'p:brass', rod(0.75, 0.75, p1, pm, 6)); A(n + 'k', 'p:steel', rod(0.4, 0.4, pm, p2, 4));
        }
        A(n + 'k', 'p:metalD', GEO.cyl(4, 4.5, 1.6, 8), { p: [foot[0], 0.8, foot[2]] });
        legs.push({ up: T.boneIdx[n], kn: T.boneIdx[n + 'k'], sx, phase: (i === 0 || i === 3) ? 0 : Math.PI });
      });
      T.anim = (P, s) => {
        const ph = s.walk * 4 + s.t * 0.6;
        legAnim(P, legs, ph, 0.22, 0.18);
        P.p[T.boneIdx.body * 3 + 1] = Math.abs(Math.sin(ph)) * 1.2;
        P.r[T.boneIdx.body * 3 + 1] = Math.sin(s.t * 0.8) * 0.06;
      };
    },
    /* ===== 噬星主母：機械女王——塗裝的孵化工廠艙（兩側一排排發光的卵艙）、鋼尖塔王冠＋黃銅冠環、大面罩與額頭鏡頭、機械翼骨撐著翼膜 ===== */
    matriarch(T, A) {
      T.unit = 32;
      T.bone('body', 'root', [0, 18, 0]); T.bone('head', 'body', [0, 27, 13]); T.bone('belly', 'body', [0, 19, -16]);
      T.bone('headL', 'head', [-3, 23, 21]); T.bone('headR', 'head', [3, 23, 21]);
      const lv = GQ.level;
      // 腹部：六角的孵化工廠艙（塗裝）、深色的底板、背上一排淺色裝甲板＋中間的發光導管、尾端鋼針
      const bp = [[0.01, -22], [8, -21], [13, -15], [15.5, -6], [15.5, 4], [13, 13], [8, 19.5], [0.01, 21]];
      A('belly', 'p:shell', hexCaps(bp), { s: [1, 0.82, 1], p: [0, 19, -17] });
      A('belly', 'p:dark', GEO.ellipsoid(12.5, 5.5, 18, sg(14, 8), sg(8, 5)), { p: [0, 11.8, -17] });
      const np = lv >= 1 ? 5 : 3;
      for (let k = 0; k < np; k++) {
        const t = k / (np - 1), z = lerp(-5, -30, t), y = lerp(31, 27, t) - 0.4, w = lerp(5.6, 3.6, t);
        A('belly', 'p:light', hexP(w, w + 1, 1.5), { s: [1, 1, 1.3], r: [0.1, 0, 0], p: [0, y, z] });
      }
      if (lv >= 1) A('belly', 'p:glow', strand([[0, 30.6, -2], [0, 31, -10], [0, 29.8, -20], [0, 27, -30], [0, 23.4, -36]], () => 1.2, () => 0.8, { out: [1, 0, 0], along: 8, around: 4 }));
      // 卵艙：深色的六角框＋發光的卵（沿著艙的兩側）
      const ne = lv >= 2 ? 12 : 6;
      for (let k = 0; k < ne; k++) {
        const sx = k % 2 ? 1 : -1, z = -8 - (k >> 1) * (lv >= 2 ? 4.2 : 8.4), x = sx * (14.6 - Math.abs(z + 17) * 0.2), y = 18 + (k % 3);
        A('belly', 'p:metalD', hexRing(2.7, 0.55), { r: [0, Math.PI / 2, 0], p: [x + sx * 0.4, y, z] });
        A('belly', 'p:glow', GEO.sphere(2.2, sg(10, 6), sg(8, 4)), { s: [0.7, 1, 1], p: [x, y, z] });
      }
      A('belly', 'p:steel', spike(2.4, [0, 17, -37], [0, 12, -46], 6));
      if (lv >= 2) A('belly', 'p:metalD', hexRing(2.9, 0.6), { r: [0.4, 0, 0], p: [0, 16.8, -37.4] });
      // 胸部：塗裝的六角艙、深色腹板
      A('body', 'p:shell', hexCaps([[0.01, -9], [8, -8.5], [11, -3], [11, 4], [8, 9.5], [0.01, 10.5]]), { s: [1, 0.9, 1], r: [-0.3, 0, 0], p: [0, 22, 4] });
      A('body', 'p:dark', GEO.ellipsoid(10, 6, 16, sg(14, 8), sg(8, 5)), { p: [0, 13, -4] });
      // 頭：塗裝的頭殼＋大面罩、額頭的發光鏡頭（寶石）、鋼鉗大顎
      A('head', 'p:shell', GEO.ellipsoid(7.6, 7, 8.5, sg(16, 8), sg(12, 6)), { p: [0, 27, 18] });
      mechVisor(A, 'head', [0, 28.2, 18], 7.3, 8.3, 1.5, 2.5);
      mechLens(A, 'head', [0, 32.6, 22.2], 1.9, [0, 0.42, 0.91]);
      mechMandibles(A, 'head', 3, 23, 21, 8, 2.8);
      // 王冠：一圈往上翹的鋼尖塔（尖端發光）＋黃銅冠環
      const nh = lv >= 1 ? 7 : 4;
      for (let k = 0; k < nh; k++) {
        const a = lerp(-1.1, 1.1, k / (nh - 1)), h = 1 - Math.abs(a) * 0.35;
        const tip = [Math.sin(a) * 11, 50 * h + 1, 11.5];
        A('head', 'p:steel', strand([[Math.sin(a) * 5, 32, 16], [Math.sin(a) * 8.5, 40 * h + 3, 15], tip], taper(2.6, 1), taper(2.1, 1), { out: [Math.sin(a), 0, -1], along: 6, around: 4 }));
        A('head', 'p:glow', GEO.sphere(1.5, 6, 5), { p: tip });
        if (lv >= 2) A('head', 'p:glow', bandOn([[Math.sin(a) * 5, 32, 16], [Math.sin(a) * 8.5, 40 * h + 3, 15], tip], 0.45, 1.6, 1.3, [Math.sin(a), 0, -1], 0.3));
      }
      A('head', 'p:brass', GEO.torus(6.6, 0.95, 5, sg(22, 10)), { r: [Math.PI / 2 - 0.3, 0, 0], p: [0, 32.2, 16.2] });
      // 翅膀：鋼翼骨（前緣）＋往後的輔助支架、翼膜；中畫質以上前緣有一條發光的導管
      for (const sx of [-1, 1]) for (const [k, y, z, L] of [['f', 31, 4, 46], ['b', 29, -6, 38]]) {
        const b = 'wg' + k + (sx < 0 ? 'L' : 'R');
        T.bone(b, 'body', [sx * 6, y, z]);
        const root = [sx * 6, y, z], tip = [sx * (6 + L), y + 10, z - L * 0.55], mid = [sx * (6 + L * 0.55), y + 12, z - L * 0.1];
        const back = [sx * (6 + L * 0.5), y - 2, z - L * 0.75], inner = [sx * 8, y - 1, z - L * 0.4];
        A(b, 'p:steel', strand([root, mid, tip], taper(2.6, 1), taper(2.2, 1), { out: [0, 1, 0], along: 7, around: 4 }));
        A(b, 'p:metalD', hexRod(1.4, 1.8, root, root.map((v, i) => v + (mid[i] - root[i]) * 0.18))); // 翼根的關節套
        if (lv >= 1) A(b, 'p:metal', rod(0.9, 0.6, vMix(root, mid, 0.35), back, 5));
        if (lv >= 2) mechConduit(A, b, [vAdd(root, [0, 1.6, -0.6]), vAdd(mid, [0, 1.5, -0.8]), vAdd(vMix(mid, tip, 0.6), [0, 1.1, -0.6])], 0.4, 2);
        const m = new THREE.BufferGeometry();
        const pts = [root, mid, tip, back, inner], pos = [];
        for (const [a, b2, c] of [[0, 1, 4], [1, 3, 4], [1, 2, 3]]) pos.push(...pts[a], ...pts[b2], ...pts[c]);
        m.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        m.computeVertexNormals();
        A(b, 'membrane', m);
      }
      const legs = mechLegs(T, A, [[6, 0.6], [-2, 0], [-10, -0.6]], 15, 9, 13, 18, 2.4);
      const wg = ['wgfL', 'wgfR', 'wgbL', 'wgbR'].map(n => T.boneIdx[n] * 3);
      const iB = T.boneIdx.belly * 3;
      T.anim = (P, s) => {
        legAnim(P, legs, s.walk * 4 + s.t * 0.7, 0.25, 0.2);
        const f = Math.sin(s.t * 1.8);
        P.r[wg[0] + 2] = -0.1 - f * 0.25; P.r[wg[1] + 2] = 0.1 + f * 0.25;
        P.r[wg[2] + 2] = -0.1 - Math.sin(s.t * 1.8 - 0.6) * 0.22; P.r[wg[3] + 2] = 0.1 + Math.sin(s.t * 1.8 - 0.6) * 0.22;
        const k = 1 + Math.sin(s.t * 2) * 0.04;
        P.s[iB] = k; P.s[iB + 1] = k; P.s[iB + 2] = 1 + Math.sin(s.t * 2 + 1) * 0.03;
        const m = Math.sin(s.t * 5) * 0.2;
        P.r[T.boneIdx.headL * 3 + 1] = m; P.r[T.boneIdx.headR * 3 + 1] = -m;
      };
    },
  });
})();
