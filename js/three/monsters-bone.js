'use strict';
/* =========================================================
 *  星娘防線 — three/monsters-bone.js
 *  怪物造型 3「骸骨幽影」：死去的蟲群化成幽影回來——
 *   ・甲殼大多剝落，露出骨頭：脊椎、肋骨籠、細長的骨腳
 *   ・剩下的甲殼是幾塊邊緣破碎的殘片（本關配色）
 *   ・肋骨籠裡燒著一團幽魂火（本關發光色的淡色版），頭骨的眼窩裡有魂火的瞳孔，尾端拖著幽魂的尾焰
 *  骨骼名稱、動畫節奏都沿用原本的造型（monsters3d.js），體型、飛行高度、判定都不變
 * ========================================================= */
const MONSTER_BUILD_BONE = {};

/* ---------- 共用部件 ---------- */
/**
 * 骨腳：兩端粗、中間細的腿骨，膝蓋是骨節，腳尖是舊骨色的爪。
 * 參數、骨骼名稱、回傳值都跟 addLeg 一樣（legAnim 通用）
 */
function boneLeg(T, A, name, sx, hip, a, L1, L2, r, mat, parent) {
  const dx = sx * Math.cos(a), dz = Math.sin(a);
  const knee = [hip[0] + dx * L1 * 0.8, hip[1] + L1 * 0.5, hip[2] + dz * L1 * 0.8];
  const foot = [knee[0] + dx * L2 * 0.45, 0.4, knee[2] + dz * L2 * 0.45];
  const up = T.bone(name, parent || 'body', hip);
  const kn = T.bone(name + 'k', name, knee);
  const mid = [lerp(hip[0], knee[0], 0.5), lerp(hip[1], knee[1], 0.5) + r * 0.3, lerp(hip[2], knee[2], 0.5)];
  const shaft = s => r * (1.25 - 0.6 * Math.sin(Math.PI * s)); // 兩端粗（關節）、中間細
  A(name, mat || 'p:bone', strand([hip, mid, knee], shaft, shaft, { out: [0, 1, 0], along: 5, around: 5 }));
  if (GQ.level >= 2) A(name, 'p:bone', GEO.sphere(r * 1.05, sg(8, 5), sg(6, 4)), { p: knee }); // 膝蓋的骨節（掛在大腿上，小腿轉動時也蓋得住接口；低畫質靠腿骨兩端加粗）
  const shin = [lerp(knee[0], foot[0], 0.42) + dx * r * 0.6, lerp(knee[1], foot[1], 0.42) + r * 0.3, lerp(knee[2], foot[2], 0.42) + dz * r * 0.6];
  const ankle = [foot[0], foot[1] + 1.5, foot[2]];
  A(name + 'k', mat || 'p:bone', strand([knee, shin, ankle], s => r * (1 - 0.5 * s) + 0.1, s => r * (0.9 - 0.45 * s) + 0.1, { out: [dx, 0, dz], along: 5, around: 4 }));
  A(name + 'k', 'p:boneD', spike(r * 0.42, ankle, [foot[0] + dx * 1.3, 0, foot[2] + dz * 1.3], 4));
  return { up, kn, sx, phase: 0 };
}
/** 低畫質減量：從 list 平均挑出 keep 比例（至少一個，頭尾保留） */
function lodPick(list, keep) {
  const n = Math.max(1, Math.round(list.length * keep));
  if (n >= list.length) return list;
  if (n === 1) return [list[0]];
  return Array.from({ length: n }, (_, i) => list[Math.round(i * (list.length - 1) / (n - 1))]);
}
/** 骨腳一整組（跟 addLegs 一樣的參數） */
function boneLegs(T, A, rows, hipY, hipX, L1, L2, r, gait) { return addLegs(T, A, rows, hipY, hipX, L1, L2, r, gait, boneLeg); }
/** 脊椎：沿著曲線 pts 排 n 節椎骨，中畫質以上每節有一根往後上方的棘突（舊骨色） */
function boneSpine(A, bone, pts, n, r) {
  if (GQ.level < 2) n = Math.ceil(n * (GQ.level < 1 ? 0.5 : 0.6));
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2])));
  const P = new THREE.Vector3(), Tg = new THREE.Vector3();
  for (let k = 0; k < n; k++) {
    const t = n > 1 ? k / (n - 1) : 0, rr = r * (1 - t * 0.35);
    curve.getPointAt(t, P); curve.getTangentAt(t, Tg);
    const p = [P.x, P.y, P.z];
    A(bone, 'p:bone', GEO.ellipsoid(rr * 1.25, rr * 0.9, rr * 0.8, sg(8, 5), sg(6, 4)), { r: [Math.atan2(-Tg.y, Math.hypot(Tg.x, Tg.z)) * 0.8, 0, 0], p });
    if (GQ.level >= 2) A(bone, 'p:boneD', spike(rr * 0.45, [p[0], p[1] + rr * 0.5, p[2]], [p[0], p[1] + rr * 2.1, p[2] - rr * 1.1], 4));
  }
}
/**
 * 肋骨籠：在幾個 z 位置，從背中線往兩側彎下來包住身體的肋骨（c 中心、rx / ry 半徑；ry 往下包到肚子下方一點）。
 * r 是肋骨粗細；低畫質少一半
 */
function boneRibs(A, bone, c, rx, ry, zs, r, mat) {
  zs = lodPick(zs, GQ.level < 1 ? 0.5 : GQ.level < 2 ? 0.75 : 1);
  for (const z of zs) for (const sx of [-1, 1]) {
    const pts = [[sx * 0.6, c[1] + ry * 0.95, z], [sx * rx * 0.78, c[1] + ry * 0.62, z - 0.3], [sx * rx, c[1] - ry * 0.05, z - 0.6], [sx * rx * 0.66, c[1] - ry * 0.72, z - 0.8]];
    A(bone, mat || 'p:bone', strand(pts, s => r * (1.1 - 0.5 * s), s => r * (0.75 - 0.3 * s), { center: [0, c[1], z], along: 6, around: 4 }));
  }
}
/**
 * 殘甲：橢球表面（中心 c、半徑 rx / ry / rz）的一塊碎片，邊緣參差不齊。
 * 範圍用球座標：phi 繞 y 軸（0 = -x、π/2 = +z、π = +x、-π/2 = -z），theta 從頂端 0 到底部 π
 */
function boneShard(A, bone, c, rx, ry, rz, phi0, phiLen, th0, thLen, seed, mat) {
  const rnd = mulberry32(seed || 7), nP = sg(7, 3), nT = sg(5, 3);
  const pos = [], idx = [];
  const ends = [];
  for (let j = 0; j <= nP; j++) ends.push(0.55 + 0.45 * rnd()); // 每一欄往下延伸到不同的長度 → 下緣破碎
  for (let j = 0; j <= nP; j++) {
    const ph = phi0 + phiLen * (j / nP);
    for (let i = 0; i <= nT; i++) {
      const th = th0 + thLen * ends[j] * (i / nT);
      pos.push(c[0] - rx * Math.cos(ph) * Math.sin(th), c[1] + ry * Math.cos(th), c[2] + rz * Math.sin(ph) * Math.sin(th));
    }
  }
  for (let j = 0; j < nP; j++) for (let i = 0; i < nT; i++) {
    const a = j * (nT + 1) + i, b = a + nT + 1;
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  A(bone, mat || 'p:shell', g);
}
/** 頭骨的眼窩：凹進去的黑洞＋裡面一點魂火的瞳孔（極低畫質只畫魂火） */
function boneSockets(A, bone, pts, r) {
  for (const p of pts) {
    if (GQ.level < 1) { A(bone, 'p:soul', GEO.sphere(r * 0.6, 6, 4), { p }); continue; }
    A(bone, 'p:black', GEO.sphere(r, sg(10, 5), sg(8, 4)), { s: [1, 0.85, 0.6], p });
    A(bone, 'p:soul', GEO.sphere(r * 0.38, 6, 4), { p: [p[0], p[1], p[2] + r * 0.42] });
  }
}
/** 骨顎：舊骨色的彎顎（左右各一，掛在 bone+'L' / bone+'R'），中畫質以上內側有一根小骨齒 */
function boneMandibles(A, bone, x, y, z, len, w) {
  for (const sx of [-1, 1]) {
    const b = bone + (sx < 0 ? 'L' : 'R');
    A(b, 'p:bone', strand([[sx * x, y, z], [sx * (x + len * 0.35), y - 0.3, z + len * 0.55], [sx * x * 0.3, y - 0.6, z + len]], taper(w, 0.9), taper(w * 0.6, 0.8), { out: [0, 1, 0], along: 5, around: 4 }));
    if (GQ.level >= 2) A(b, 'p:boneD', spike(w * 0.22, [sx * (x + len * 0.2), y - 0.3, z + len * 0.5], [sx * (x - len * 0.05), y - 0.4, z + len * 0.55], 4));
  }
}
/** 幽魂火：實心發光的魂核＋外面一圈半透明的光暈（'ghost' 材質：疊加發光、不寫深度） */
function boneSoul(A, bone, p, r) {
  A(bone, 'p:soul', GEO.sphere(r * 0.55, sg(10, 6), sg(8, 4)), { p });
  A(bone, 'ghost', GEO.sphere(r, sg(12, 6), sg(10, 5)), { p });
}
/** 幽魂的火舌：沿著 pts 從根部往尖端越來越細的半透明光（外層寬、內層窄，疊起來中間比較亮） */
function boneWisp(A, bone, pts, w) {
  const flame = k => strand(pts, s => w * k * Math.pow(1 - s, 0.75) + 0.1, s => w * k * 0.75 * Math.pow(1 - s, 0.75) + 0.1, { out: [1, 0, 0], along: 8, around: 6 });
  A(bone, 'ghost', flame(1));
  if (GQ.level >= 2) A(bone, 'ghost', flame(0.45));
}

/* ---------- 各怪物 ---------- */
MONSTER_BUILD_BONE.skitter = (T, A) => {
  T.unit = 20;
  T.bone('body', 'root', [0, 8, 0]); T.bone('head', 'body', [0, 8.5, 8]);
  T.bone('headL', 'head', [-2, 7, 13]); T.bone('headR', 'head', [2, 7, 13]);
  // 腹部：脊椎＋肋骨籠，裡面一團魂火；背上剩兩塊破碎的甲殼；尾端拖著尾焰
  boneSoul(A, 'body', [0, 8.4, -7.5], 4);
  boneSpine(A, 'body', [[0, 11.6, 4], [0, 13.2, -2.5], [0, 12.8, -9], [0, 10, -15.5]], 8, 1.25);
  boneRibs(A, 'body', [0, 8.4, -7], 6.2, 4.8, [-2.5, -6, -9.5, -13], 0.95);
  boneShard(A, 'body', [0, 8.4, -7], 6.9, 5.5, 9.8, 0.15, 1.15, 0.12, 1.2, 3);
  if (GQ.level >= 2) boneShard(A, 'body', [0, 8.4, -7], 6.9, 5.5, 9.8, 1.95, 0.85, 0.2, 1.05, 11, 'p:dark');
  if (GQ.level >= 1) boneWisp(A, 'body', [[0, 9, -14.5], [0.5, 9.8, -17.6], [-0.8, 11.4, -20.2], [0.7, 13.4, -22.6], [-0.3, 15.8, -24.4]], 2.4);
  // 胸部：一節較小的骨塊＋深色的骨環；背上兩根斷掉的骨刺
  A('body', 'p:bone', GEO.ellipsoid(3.7, 3.1, 4.6), { p: [0, 8.9, 1.8] });
  if (GQ.level >= 2) A('body', 'p:boneD', GEO.torus(3.3, 0.6, 4, sg(14, 8)), { p: [0, 8.9, -1.6] });
  for (const sx of [-1, 1]) A('body', 'p:boneD', spike(1.1, [sx * 2, 11.3, 2], [sx * 3.6, 15.4, -1.8], 5));
  // 頭：頭骨＋眼窩裡的魂火；骨顎
  A('head', 'p:bone', GEO.ellipsoid(4.3, 3.6, 4.8), { p: [0, 8.4, 9.5] });
  if (GQ.level >= 1) A('head', 'p:boneD', GEO.ellipsoid(3.2, 1.3, 2.4), { p: [0, 6.6, 12.2] }); // 上顎
  boneSockets(A, 'head', [[-2.1, 9.6, 12.9], [2.1, 9.6, 12.9]], 1.3);
  boneMandibles(A, 'head', 2, 7, 13, 6, 2);
  const legs = boneLegs(T, A, [[4, 0.7], [1, 0], [-2, -0.7]], 8, 4, 6.5, 9, 0.85);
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
  /** 橢球（中心 c、半徑 rx / ry / rz）前表面在 (x, y) 的 z，再往內縮 d：眼窩貼在頭骨表面用 */
  const surfZ = (c, rx, ry, rz, x, y, d) => c[2] + rz * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2 - ((y - c[1]) / ry) ** 2)) - (d || 0);
  /** 一對肋骨：從左下繞過背中線到右下的一整根（比左右各一根省三角形）；c 中心、rx / ry 半徑、lean 下端往後斜多少 */
  function ribPair(A, bone, c, rx, ry, z, r, mat, lean) {
    const L = lean === undefined ? 0.8 : lean;
    const half = [[rx * 0.64, c[1] - ry * 0.74, z - L], [rx, c[1] - ry * 0.06, z - L * 0.75], [rx * 0.78, c[1] + ry * 0.62, z - L * 0.35]];
    const pts = half.map(p => [-p[0], p[1], p[2]]).concat([[0, c[1] + ry * 0.98, z]], half.slice().reverse());
    A(bone, mat || 'p:bone', strand(pts, s => r * (0.55 + 0.6 * Math.sin(Math.PI * s)), s => r * (0.45 + 0.35 * Math.sin(Math.PI * s)), { center: [0, c[1], z], along: 12, around: 4 }));
  }
  /** 肋骨籠：沿著橢球（c、rx / ry / rz）在 zs 各放一對肋骨，前後兩端跟著橢球變小；低畫質少一半 */
  function ribCage(A, bone, c, rx, ry, rz, zs, r, mat, lean) {
    for (const z of lodPick(zs, GQ.level < 1 ? 0.5 : GQ.level < 2 ? 0.75 : 1)) {
      const t = (z - c[2]) / rz, k = Math.sqrt(Math.max(0.25, 1 - t * t));
      ribPair(A, bone, c, rx * k, ry * k, z, r, mat, lean);
    }
  }
  /** 一節節的骨（尾椎）：一根 strand，寬度沿途鼓起 n 個骨節 */
  const knobs = (w, n) => s => w * (1 - 0.3 * s) * (0.7 + 0.45 * Math.sin(Math.PI * n * s) ** 2);
  /** 脊椎：中畫質以上用 boneSpine 一節節的椎骨；低畫質椎骨太少會斷成一顆顆，改畫一根連續、有骨節起伏的骨（尾端收尖） */
  function spine(A, bone, pts, n, r) {
    if (GQ.level >= 2) { boneSpine(A, bone, pts, n, r); return; }
    const end = s => Math.min(1, (1 - s) * 5);
    A(bone, 'p:bone', strand(pts, s => knobs(r * 2.3, 3)(s) * end(s), s => knobs(r * 1.7, 3)(s) * end(s), { out: [0, 1, 0], along: 14, around: 4 }));
  }
  const V3 = p => new THREE.Vector3(p[0], p[1], p[2]);
  const curveOf = pts => new THREE.CatmullRomCurve3(pts.map(V3), false, 'catmullrom', 0.5); // 跟 strand 同一種曲線
  /** strand 在 s 處的位置 P、切線 Tg、厚度方向 O（out 投影）、寬度方向 B（跟 strand 的算法一樣） */
  function frameAt(curve, s, out) {
    const P = curve.getPointAt(s), Tg = curve.getTangentAt(s).normalize();
    const O = V3(out).addScaledVector(Tg, -V3(out).dot(Tg)).normalize();
    return { P, Tg, O, B: new THREE.Vector3().crossVectors(Tg, O).normalize() };
  }
  /** 三角形列表 → 幾何：每個三角形 [a, b, c, o] 自動翻成背對參考點 o（朝外）；平面著色 */
  function triGeo(list) {
    const pos = [], ab = new THREE.Vector3(), ac = new THREE.Vector3(), n = new THREE.Vector3(), d = new THREE.Vector3();
    for (const [a, b, c, o] of list) {
      n.crossVectors(ab.subVectors(b, a), ac.subVectors(c, a));
      for (const v of n.dot(d.subVectors(a, o)) < 0 ? [a, c, b] : [a, b, c]) pos.push(v.x, v.y, v.z);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return g;
  }
  /**
   * 鋸齒刃口：沿著刃（pts / 寬 wf / 厚度方向 out，跟畫刃的 strand 一樣）靠 toward 那一側的邊緣，
   * 在 s0～s1 排 n 顆扁三角錐的齒（每顆 3 個三角形），齒尖往內、稍微朝刃尖
   */
  function sawTeeth(pts, wf, out, toward, n, len, th, s0, s1) {
    const curve = curveOf(pts), C = V3(toward), list = [];
    for (let i = 0; i < n; i++) {
      const s = lerp(s0, s1, n > 1 ? i / (n - 1) : 0.5), F = frameAt(curve, s, out), B = F.B;
      if (B.dot(C.clone().sub(F.P)) < 0) B.negate();
      const L = len * (0.75 + 0.25 * Math.sin(Math.PI * s)), h = L * 0.42;
      const E = F.P.clone().addScaledVector(B, wf(s) * 0.42);
      const v0 = E.clone().addScaledVector(F.Tg, -h).addScaledVector(F.O, th / 2), v1 = E.clone().addScaledVector(F.Tg, -h).addScaledVector(F.O, -th / 2);
      const v2 = E.clone().addScaledVector(F.Tg, h), tip = E.clone().addScaledVector(B, L).addScaledVector(F.Tg, L * 0.45);
      const o = v0.clone().add(v1).add(v2).add(tip).multiplyScalar(0.25);
      list.push([v0, v2, tip, o], [v1, tip, v2, o], [v0, tip, v1, o]);
    }
    return triGeo(list);
  }
  /** 套在 strand（pts / 寬 wf / 厚 thf / out）s 處的一圈環：環面垂直於曲線，跟著寬厚變形；tube 環的粗細 */
  function strandRing(pts, wf, thf, out, s, tube) {
    const F = frameAt(curveOf(pts), s, out), rw = wf(s) / 2 + tube * 0.25, rt = thf(s) / 2 + tube * 0.25;
    const g = GEO.torus(1, tube / rw, 4, 14);
    g.scale(rw, rt, rw);
    g.applyMatrix4(new THREE.Matrix4().makeBasis(F.B, F.O, F.Tg));
    g.translate(F.P.x, F.P.y, F.P.z);
    return g;
  }
  /** strand 表面上的一道裂痕：從 s0 到 s1，在環繞角 a 附近左右曲折（a：0 = 寬度方向、π/2 = 厚度方向） */
  function strandCrack(pts, wf, thf, out, s0, s1, a, zig, w) {
    const curve = curveOf(pts), cp = [];
    for (let i = 0; i <= 4; i++) {
      const s = lerp(s0, s1, i / 4), F = frameAt(curve, s, out), aa = a + (i % 2 ? zig : -zig) * (i ? 1 : 0.3);
      cp.push(F.P.clone().addScaledVector(F.B, Math.cos(aa) * wf(s) * 0.51).addScaledVector(F.O, Math.sin(aa) * thf(s) * 0.51).toArray());
    }
    return strand(cp, taper(w, 0.6), taper(w * 0.5, 0.6), { center: curve.getPointAt((s0 + s1) / 2).toArray(), along: 5, around: 3 });
  }

  Object.assign(MONSTER_BUILD_BONE, {
    broodling(T, A) {
      T.unit = 20;
      T.bone('body', 'root', [0, 7, 0]);
      // 腹部：肋骨籠裡一團魂火，脊椎沿著背，背上剩一兩片殘甲
      const c = [0, 7.6, -6];
      boneSoul(A, 'body', c, 3.6);
      ribCage(A, 'body', c, 5.8, 4.8, 8.6, [-1.8, -4.8, -7.8, -10.8], 0.8);
      spine(A, 'body', [[0, 11.6, 1], [0, 12.4, -4], [0, 11.8, -9], [0, 9.2, -13.4]], 6, 1.1);
      boneShard(A, 'body', c, 6.3, 5.4, 9, 0.1, 1.45, 0.1, 1.2, 5);
      if (GQ.level >= 2) boneShard(A, 'body', c, 6.3, 5.4, 9, 3.3, 1.0, 0.15, 1.0, 14, 'p:dark');
      // 頭骨（原本的前胸＋頭）：大眼窩、上顎、兩根小獠牙
      const hc = [0, 8, 3.8];
      A('body', 'p:bone', GEO.ellipsoid(4.4, 3.8, 4.7, 12, 8), { p: hc });
      boneSockets(A, 'body', [-1, 1].map(sx => [sx * 1.9, 8.9, surfZ(hc, 4.4, 3.8, 4.7, 1.9, 8.9, 0.45)]), 1.2);
      if (GQ.level >= 1) {
        A('body', 'p:boneD', GEO.ellipsoid(2.9, 1.2, 2.2, 10, 6), { p: [0, 6.3, 6.6] }); // 上顎
        for (const sx of [-1, 1]) A('body', 'p:boneD', spike(0.75, [sx * 1.4, 6.4, 7.6], [sx * 0.6, 5.6, 11.2], 4));
      }
      const legs = boneLegs(T, A, [[3, 0.6], [-1, -0.2], [-4, -0.8]], 7, 3.5, 5.5, 8, 0.85);
      T.anim = (P, s) => { legAnim(P, legs, s.walk * 11 + s.t * 2, 0.4, 0.4); };
    },

    warrior(T, A) {
      T.unit = 22;
      T.bone('body', 'root', [0, 13, 0]); T.bone('head', 'body', [0, 17, 10]);
      T.bone('headL', 'head', [-2, 15, 15]); T.bone('headR', 'head', [2, 15, 15]);
      // 腹部：肋骨籠＋魂火；脊椎上一排高高的棘突；左右兩片殘甲
      const c = [0, 13, -10];
      boneSoul(A, 'body', c, 5.2);
      ribCage(A, 'body', c, 8.4, 6.6, 12.5, [-1.5, -5, -8.5, -12, -15.5, -19], 1.1);
      spine(A, 'body', [[0, 19.4, 3], [0, 19.8, -4], [0, 19.2, -12], [0, 16.6, -19], [0, 13, -22.5]], 9, 1.45);
      const nP = GQ.level >= 2 ? 5 : 3;
      for (let k = 0; k < nP; k++) {
        const t = nP > 1 ? k / (nP - 1) : 0, z = lerp(-2, -17, t), y = lerp(20.3, 17.6, t), len = 6.4 * (1 - t * 0.45);
        A('body', 'p:bone', spike(1.0, [0, y - 1, z], [0, y + len, z - len * 0.55], 5));
      }
      boneShard(A, 'body', c, 9.3, 7.4, 13, -0.55, 1.45, 0.12, 1.2, 4);
      boneShard(A, 'body', c, 9.3, 7.4, 13, Math.PI + 0.2, 1.1, 0.15, 1.1, 9, 'p:dark');
      if (GQ.level >= 2) boneShard(A, 'body', c, 9.3, 7.4, 13, 1.95, 0.7, 0.2, 0.85, 15);
      boneWisp(A, 'body', [[0, 13.4, -21.6], [0.5, 14.4, -24], [-0.6, 16.4, -25.8], [0.4, 18.8, -27]], 2.6); // 腹部末端的尾焰
      // 胸部：深色的胸骨，上面蓋著一大片前胸殘甲（關卡配色）；胸腹之間一圈骨環
      A('body', 'p:boneD', GEO.ellipsoid(4.4, 4, 5.4, 12, 8), { p: [0, 15, 3] });
      boneShard(A, 'body', [0, 15.1, 3], 4.9, 4.6, 5.9, -0.5, 4.3, 0, 1.25, 6);
      if (GQ.level >= 2) A('body', 'p:boneD', GEO.torus(4.4, 0.7, 4, sg(16, 8)), { p: [0, 14.4, -2] });
      // 頭骨：四個眼窩、三根往後的骨角、上顎、骨顎
      const hc = [0, 17.6, 13], hr = [4.8, 4.3, 5.8];
      A('head', 'p:bone', GEO.ellipsoid(hr[0], hr[1], hr[2]), { p: hc });
      A('head', 'p:boneD', GEO.ellipsoid(3.3, 1.5, 2.6, 10, 6), { p: [0, 15.4, 17] }); // 上顎
      boneSockets(A, 'head', [-1, 1].map(sx => [sx * 2.4, 18.4, surfZ(hc, hr[0], hr[1], hr[2], 2.4, 18.4, 0.45)]), 1.2);
      boneSockets(A, 'head', [-1, 1].map(sx => [sx * 1.35, 20.2, surfZ(hc, hr[0], hr[1], hr[2], 1.35, 20.2, 0.35)]), 0.85);
      for (const sx of [-1, 0, 1]) A('head', 'p:boneD', spike(1.3, [sx * 2.5, 20.5, 11], [sx * 4.5, 26, 5], 5));
      boneMandibles(A, 'head', 2, 15, 17, 6, 2.2);
      // 肩胛骨（鐮刃臂的根部）＋一根往後的骨棘
      for (const sx of [-1, 1]) {
        A('body', 'p:bone', GEO.ellipsoid(3.3, 1.3, 3.9, 10, 6), { r: [0.3, 0, -sx * 0.5], p: [sx * 5.8, 19.2, 7.4] });
        if (GQ.level >= 2) A('body', 'p:boneD', spike(0.9, [sx * 6.6, 20.4, 6.6], [sx * 9.4, 24.2, 3.8], 5));
      }
      // 鐮刃臂：骨臂＋骨刃，刃的內側是一排深色的鋸齒
      for (const sx of [-1, 1]) {
        const ab = sx < 0 ? 'armL' : 'armR';
        T.bone(ab, 'body', [sx * 5, 17, 8]);
        T.bone(ab + 'b', ab, [sx * 9.5, 21, 14]);
        const sh = s => 1.6 * (1.25 - 0.55 * Math.sin(Math.PI * s));
        A(ab, 'p:bone', strand([[sx * 5, 17, 8], [sx * 7.3, 19.3, 11.2], [sx * 9.5, 21, 14]], sh, sh, { out: [0, 1, 0], along: 5, around: 5 }));
        if (GQ.level >= 1) A(ab + 'b', 'p:bone', GEO.sphere(1.6, 8, 6), { p: [sx * 9.5, 21, 14] });
        const bp = [[sx * 9.5, 21, 14], [sx * 11.5, 24, 21], [sx * 10, 17, 28], [sx * 6.5, 10, 25]];
        const bw = s => 5 * Math.sin(Math.PI * Math.min(1, 0.12 + s * 0.88)) + 0.2;
        A(ab + 'b', 'p:bone', strand(bp, bw, s => 1.5 * (1 - 0.7 * s) + 0.2, { out: [1, 0, 0], along: 10, around: 6 }));
        A(ab + 'b', 'p:boneD', sawTeeth(bp, bw, [1, 0, 0], [sx * 9, 17.5, 21], GQ.level >= 2 ? 7 : GQ.level >= 1 ? 5 : 4, 1.8, 0.9, 0.2, 0.86));
      }
      const legs = boneLegs(T, A, [[0, 0.3], [-7, -0.5]], 12, 5.5, 9, 14, 1.25, 'quad');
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

    hound(T, A) {
      T.unit = 22;
      T.bone('body', 'root', [0, 15, 0]); T.bone('head', 'body', [0, 16, 15]); T.bone('jaw', 'head', [0, 14.5, 17]);
      T.bone('tail1', 'body', [0, 15, -14]); T.bone('tail2', 'tail1', [0, 14, -22]);
      // 胸腔：深深的肋骨籠，裡面一團魂火；腰很細，只剩脊椎；骨盆在後腿上方
      const c = [0, 15.6, 4];
      boneSoul(A, 'body', c, 4.8);
      ribCage(A, 'body', c, 6.6, 6.6, 9.5, [10.5, 7, 3.5, 0, -3.5], 1.1);
      const sp = [[0, 19, 14], [0, 22, 7], [0, 21.6, -1], [0, 20, -9], [0, 16.4, -14.2]];
      spine(A, 'body', sp, 9, 1.5);
      // 棘背：脊椎上一排高高的棘突（越往後越短、往後斜）
      const cv = curveOf(sp), nS = GQ.level >= 2 ? 6 : 4;
      for (let k = 0; k < nS; k++) {
        const t = k / (nS - 1), p = cv.getPointAt(lerp(0.14, 0.74, t)), h = 1 - t * 0.55;
        A('body', 'p:bone', spike(0.85, [p.x, p.y, p.z], [p.x, p.y + 7.4 * h, p.z - 4.6], 5));
      }
      A('body', 'p:bone', GEO.ellipsoid(4, 2.2, 3.6, 10, 6), { r: [0.25, 0, 0], p: [0, 18.4, -10] }); // 骨盆
      if (GQ.level >= 2) for (const sx of [-1, 1]) A('body', 'p:bone', GEO.ellipsoid(1.2, 3, 3.4, 8, 6), { r: [0.3, 0, sx * 0.35], p: [sx * 4.2, 16.4, -9.4] }); // 髖骨
      if (GQ.level >= 1) for (const sx of [-1, 1]) A('body', 'p:bone', GEO.ellipsoid(1, 3.6, 3, 8, 6), { r: [0.35, 0, -sx * 0.3], p: [sx * 6, 17.2, 8.6] }); // 肩胛骨
      boneShard(A, 'body', c, 7.5, 7.4, 10.3, -0.35, 1.5, 0.1, 1.2, 5);
      if (GQ.level >= 1) boneShard(A, 'body', c, 7.5, 7.4, 10.3, 2.2, 1.2, 0.15, 1.05, 12, 'p:dark');
      // 長頭骨：腦殼＋長吻、眼窩、獠牙、上排牙
      const hc = [0, 17.6, 18.8], hr = [4.3, 3.9, 5.2];
      A('head', 'p:bone', GEO.ellipsoid(hr[0], hr[1], hr[2]), { p: hc });
      A('head', 'p:bone', GEO.ellipsoid(2.9, 2.2, 4.8, 10, 8), { r: [0.12, 0, 0], p: [0, 16.4, 24.2] }); // 吻部（上顎）
      boneSockets(A, 'head', [-1, 1].map(sx => [sx * 2.5, 18.5, surfZ(hc, hr[0], hr[1], hr[2], 2.5, 18.5, 0.45)]), 1.25);
      for (const sx of [-1, 1]) A('head', 'p:boneD', spike(1.1, [sx * 1.9, 15.4, 25.6], [sx * 1.1, 13.6, 29.6], 5));
      if (GQ.level >= 3) for (const sx of [-1, 1]) for (const z of [22, 24.4]) A('head', 'p:teeth', spike(0.45, [sx * 2.4, 15.2, z], [sx * 2.3, 13.6, z + 0.3], 4));
      // 下顎（張合動畫）＋牙
      A('jaw', 'p:bone', strand([[-2.6, 14.4, 17.6], [-2.4, 13.4, 22], [0, 13.2, 27], [2.4, 13.4, 22], [2.6, 14.4, 17.6]], s => 1.3, s => 0.9 + 0.5 * Math.sin(Math.PI * s), { out: [0, 1, 0], along: 9, around: 4 }));
      if (GQ.level >= 1) for (const sx of [-1, 1]) A('jaw', 'p:teeth', spike(0.55, [sx * 2.1, 13.8, 25.4], [sx * 2, 15.8, 26], 4));
      // 尾巴：一節節的尾椎，尾端拖著幽魂的尾焰
      A('tail1', 'p:bone', strand([[0, 15.4, -14.2], [0, 14.7, -18.2], [0, 14, -22.2]], knobs(2.2, 3), knobs(1.9, 3), { out: [0, 1, 0], along: 12, around: 5 }));
      A('tail2', 'p:bone', strand([[0, 14, -21.8], [0, 14.3, -25.6], [0, 15, -29]], knobs(1.6, 3), knobs(1.4, 3), { out: [0, 1, 0], along: 12, around: 5 }));
      boneWisp(A, 'tail2', [[0, 15, -28.6], [0.4, 16.2, -31], [-0.5, 18.2, -33.2], [0.3, 20.4, -34.8]], 2.6);
      const legs = boneLegs(T, A, [[8, 0.35], [-9, -0.45]], 14, 5.5, 10, 15, 1.25, 'quad');
      T.anim = (P, s) => {
        const ph = s.walk * 6 + s.t * 1.5;
        legAnim(P, legs, ph, 0.5, 0.4);
        P.p[T.boneIdx.body * 3 + 1] = Math.abs(Math.sin(ph)) * 1.0;
        P.r[T.boneIdx.jaw * 3] = 0.15 + Math.sin(s.t * 6) * 0.15;
        P.r[T.boneIdx.tail1 * 3 + 1] = Math.sin(s.t * 4) * 0.3;
        P.r[T.boneIdx.tail2 * 3 + 1] = Math.sin(s.t * 4 - 0.8) * 0.4;
      };
    },

    spitter(T, A) {
      T.unit = 22;
      T.bone('body', 'root', [0, 10, 0]); T.bone('sac', 'body', [0, 18, -4]);
      // 酸囊 → 半透明的幽魂氣泡，裡面一顆實心的魂核，外面一圈骨架像燈籠一樣籠住（都掛在 sac 上，跟著脈動）
      const sc = [0, 18, -4];
      A('sac', 'ghost', GEO.sphere(8.6, 18, 14), { s: [1, 0.85, 1.1], p: sc });
      A('sac', 'p:soul', GEO.sphere(3.6, 10, 8), { p: [0, 17.6, -4] });
      const nM = GQ.level >= 2 ? 6 : 4;
      for (let k = 0; k < nM; k++) {
        const a = (k / nM) * TAU + Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a);
        const pts = [-35, -8, 22, 50, 76].map(d => { const l = d * Math.PI / 180; return [ca * Math.cos(l) * 9.1, 18 + Math.sin(l) * 7.7, -4 + sa * Math.cos(l) * 10]; });
        A('sac', 'p:bone', strand(pts, s => 1.25 * (1 - 0.45 * s), s => 0.85 * (1 - 0.4 * s), { center: sc, along: 8, around: 4 }));
      }
      A('sac', 'p:bone', GEO.sphere(1.6, 8, 6), { p: [0, 25.6, -4] }); // 頂端的骨結
      if (GQ.level >= 1) A('sac', 'p:boneD', spike(0.8, [0, 26.4, -4], [0, 28.2, -4.6], 4));
      if (GQ.level >= 2) A('sac', 'p:boneD', GEO.torus(1, 0.07, 3, 24), { s: [9.1, 10, 9.1], r: [Math.PI / 2, 0, 0], p: [0, 18, -4] }); // 腰上一圈骨箍
      // 身體：深色的腹甲＋往兩側攤開的扁肋骨、兩側的殘甲、一圈斷掉的骨刺
      A('body', 'p:dark', GEO.ellipsoid(9, 2.6, 10, 12, 8), { p: [0, 7.4, 0] });
      if (GQ.level >= 1) ribCage(A, 'body', [0, 9.4, 0], 10.2, 4.4, 11.5, [7, 3.5, 0, -3.5, -7], 1.05);
      if (GQ.level >= 2) boneSpine(A, 'body', [[0, 13.2, 6], [0, 13.8, 0], [0, 13.2, -6], [0, 11, -11.5]], 6, 1.3);
      boneShard(A, 'body', [0, 10, 0], 11.4, 7.8, 12.4, -0.75, 1.3, 0.75, 0.9, 3);
      boneShard(A, 'body', [0, 10, 0], 11.4, 7.8, 12.4, Math.PI - 0.55, 1.3, 0.75, 0.9, 8, GQ.level >= 2 ? 'p:dark' : 'p:shell');
      for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; A('body', 'p:boneD', spike(1, [Math.cos(a) * 9, 12, Math.sin(a) * 9 - 2], [Math.cos(a) * 12.5, 16, Math.sin(a) * 12 - 2], 4)); }
      // 頭骨＋骨管嘴：管口燒著魂火
      const hc = [0, 11.4, 8.4], hr = [5.4, 4, 4.6];
      A('body', 'p:bone', GEO.ellipsoid(hr[0], hr[1], hr[2], 12, 8), { p: hc });
      boneSockets(A, 'body', [-1, 1].map(sx => [sx * 3.3, 12.6, surfZ(hc, hr[0], hr[1], hr[2], 3.3, 12.6, 0.45)]), 1.25);
      A('body', 'p:bone', rod(2.2, 1.7, [0, 11, 10], [0, 13, 17], 8));
      if (GQ.level >= 1) for (const t of GQ.level >= 2 ? [0.35, 0.7] : [0.5]) A('body', 'p:boneD', GEO.torus(lerp(2.2, 1.7, t) + 0.15, 0.4, 3, 10), { r: [-0.28, 0, 0], p: [0, lerp(11, 13, t), lerp(10, 17, t)] });
      A('body', 'p:boneD', GEO.torus(1.9, 0.55, 4, 10), { r: [-0.28, 0, 0], p: [0, 13, 17] });
      A('body', 'p:soul', GEO.cyl(1.5, 1.5, 0.4, 8), { r: [Math.PI / 2 - 0.28, 0, 0], p: [0, 13, 17.2] });
      if (GQ.level >= 2) A('body', 'ghost', GEO.sphere(2.3, 10, 8), { p: [0, 13.2, 17.6] }); // 管口的魂火光暈
      const legs = boneLegs(T, A, [[6, 0.6], [0, 0], [-6, -0.6]], 8, 8.5, 6, 8, 1.15);
      const iSac = T.boneIdx.sac * 3;
      T.anim = (P, s) => {
        legAnim(P, legs, s.walk * 8 + s.t * 1.2, 0.32, 0.3);
        const k = 1 + Math.sin(s.t * 3.5) * 0.06;
        P.s[iSac] = k; P.s[iSac + 1] = k; P.s[iSac + 2] = k;
      };
    },

    brood(T, A) {
      T.unit = 24;
      T.bone('body', 'root', [0, 11, 0]); T.bone('belly', 'body', [0, 14, -6]);
      T.bone('headL', 'body', [-2, 9, 17]); T.bone('headR', 'body', [2, 9, 17]);
      // 大肚子 → 一個大肋骨籠，裡面抱著幾顆魂卵＋一團幽光（都掛在 belly 上，跟著呼吸）
      const c = [0, 14, -6];
      ribCage(A, 'belly', c, 13, 10.6, 15.5, [6.5, 3, -0.5, -4, -7.5, -11, -14.5, -18], 1.35, 'p:bone', 1.8);
      spine(A, 'belly', [[0, 23.6, 7], [0, 25.2, -2], [0, 24.6, -11], [0, 20.4, -18.6], [0, 14.6, -21.6]], 10, 1.6);
      A('belly', 'ghost', GEO.sphere(1, 14, 10), { s: [9.4, 7.6, 11], p: [0, 13.4, -6.5] });
      const eggs = [[0, 12.4, -6.5, 3], [-4.2, 11.6, -3.4, 2.4], [4, 12, -9.6, 2.5], [-3.4, 15.2, -10.4, 2.3], [3.6, 15.6, -2.8, 2.3], [0.6, 17.4, -6.8, 2.1], [-4.4, 11.4, -11.6, 2], [4.2, 11.2, -0.8, 1.9]];
      for (const e of eggs.slice(0, GQ.level >= 2 ? 8 : GQ.level >= 1 ? 6 : 4)) A('belly', 'p:soul', GEO.sphere(1, 8, 6), { s: [e[3] * 0.85, e[3] * 0.85, e[3]], p: [e[0], e[1], e[2]] });
      boneShard(A, 'belly', c, 13.8, 11.4, 16.2, 0.25, 1.15, 0.08, 0.95, 2);
      boneShard(A, 'belly', c, 13.8, 11.4, 16.2, 2.0, 1.15, 0.1, 0.9, 7, 'p:dark');
      if (GQ.level >= 2) boneShard(A, 'belly', c, 13.8, 11.4, 16.2, -1.2, 0.9, 0.15, 0.8, 13);
      // 胸部（蓋著一片前胸殘甲）＋小頭骨、骨顎
      A('body', 'p:bone', GEO.ellipsoid(5.2, 4.4, 5.6, 12, 8), { p: [0, 10.8, 9] });
      boneShard(A, 'body', [0, 10.9, 9], 5.7, 4.9, 6.1, 0.3, 2.55, 0, 1.0, 6);
      if (GQ.level >= 2) A('body', 'p:boneD', GEO.torus(4.6, 0.65, 4, sg(16, 8)), { p: [0, 10.8, 5.2] });
      const hc = [0, 10.2, 15], hr = [4.2, 3.7, 4.6];
      A('body', 'p:bone', GEO.ellipsoid(hr[0], hr[1], hr[2], 12, 8), { p: hc });
      if (GQ.level >= 1) A('body', 'p:boneD', GEO.ellipsoid(2.8, 1.2, 2.2, 10, 6), { p: [0, 8.6, 18] }); // 上顎
      boneSockets(A, 'body', [-1, 1].map(sx => [sx * 2, 11.2, surfZ(hc, hr[0], hr[1], hr[2], 2, 11.2, 0.45)]), 1.15);
      boneMandibles(A, 'head', 2, 9, 17, 5.5, 2);
      const legs = boneLegs(T, A, [[10, 0.8], [6, 0.3], [2, -0.2], [-2, -0.7]], 10, 5, 8, 12, 0.95);
      const iB = T.boneIdx.belly * 3;
      T.anim = (P, s) => {
        legAnim(P, legs, s.walk * 7 + s.t, 0.3, 0.28);
        const k = 1 + Math.sin(s.t * 2.2) * 0.05;
        P.s[iB] = k; P.s[iB + 1] = 1 + Math.sin(s.t * 2.2 + 0.5) * 0.05; P.s[iB + 2] = k;
      };
    },

    behemoth(T, A) {
      T.unit = 24;
      T.bone('body', 'root', [0, 14, 0]); T.bone('head', 'body', [0, 14, 17]);
      // 巨大的肋骨籠，肋骨之間看得到魂火；背上、肩上是破碎的甲殼（關卡配色），底下一片深色的腹甲
      const c = [0, 16.4, -3], hi = GQ.level >= 2;
      boneSoul(A, 'body', c, 6.6);
      ribCage(A, 'body', c, 10.4, 9.6, 21, hi ? [11, 7, 3, -1, -5, -9, -13, -17] : [11, 6.5, 2, -2.5, -7, -11.5, -16], 1.7);
      spine(A, 'body', [[0, 22.6, 14.5], [0, 25.8, 6], [0, 26.6, -3], [0, 24.4, -13], [0, 19, -21.5]], 10, 2.1);
      const sh = [0, 17, -3], sr = [10.8, 10.8, 20];
      boneShard(A, 'body', [0, 18.6, 10.5], 12, 8.8, 9.2, 0.55, 2.05, 0.02, 0.95, 21); // 肩上的甲殼
      boneShard(A, 'body', sh, sr[0], sr[1], sr[2], Math.PI + 0.15, 1.2, 0.05, 1.15, 5);
      if (GQ.level >= 1) boneShard(A, 'body', sh, sr[0], sr[1], sr[2], -0.35, 1.0, 0.1, 1.05, 9, 'p:dark');
      if (hi) {
        boneShard(A, 'body', sh, sr[0], sr[1], sr[2], -1.55, 0.75, 0.12, 0.9, 17, 'p:dark');
        boneShard(A, 'body', sh, sr[0], sr[1], sr[2], 0.55, 0.7, 0.55, 0.7, 31);
      }
      A('body', 'p:dark', GEO.ellipsoid(11.5, 4, 16.5, 10, 6), { p: [0, 9.6, -2] });
      // 頭骨：眼窩、上顎、碎裂的巨大骨角（深色骨環＋裂痕）、兩根骨牙
      const hc = [0, 14.6, 21], hr = [6.2, 5.4, 6.4];
      A('head', 'p:bone', GEO.ellipsoid(hr[0], hr[1], hr[2]), { p: hc });
      if (GQ.level >= 1) A('head', 'p:boneD', GEO.ellipsoid(4.6, 2, 3.4, 10, 6), { p: [0, 11.4, 24.6] }); // 上顎
      boneSockets(A, 'head', [-1, 1].map(sx => [sx * 3.6, 15.8, surfZ(hc, hr[0], hr[1], hr[2], 3.6, 15.8, 0.5)]), 1.5);
      const hp = [[0, 17, 22], [0, 22, 29], [0, 31, 33], [0, 39, 30]], hw = taper(7.5, 1), ht = taper(6, 1);
      A('head', 'p:bone', strand(hp, hw, ht, { out: [0, 0, 1], along: 10, around: 8 }));
      if (GQ.level >= 1) for (const s of GQ.level >= 2 ? [0.2, 0.38, 0.56, 0.72] : [0.38]) A('head', 'p:boneD', strandRing(hp, hw, ht, [0, 0, 1], s, 0.6));
      if (hi) {
        A('head', 'p:boneD', strandCrack(hp, hw, ht, [0, 0, 1], 0.08, 0.34, 0.9, 0.3, 0.6));
        A('head', 'p:boneD', strandCrack(hp, hw, ht, [0, 0, 1], 0.42, 0.66, 2.2, 0.3, 0.5));
      }
      for (const sx of [-1, 1]) A('head', 'p:bone', strand([[sx * 4, 12, 24], [sx * 8, 11, 29], [sx * 9, 13, 34]], taper(3, 1), taper(2.8, 1), { out: [0, 1, 0], along: 7, around: 6 }));
      const legs = boneLegs(T, A, [[9, 0.6], [0, 0], [-10, -0.6]], 12, 9.5, 9, 12, 2.3);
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
  const _Z = new THREE.Vector3(0, 0, 1);
  /** 把沿 +z 的零件轉到方向 d（最短旋轉） */
  const aim = (g, d) => g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(_Z, new THREE.Vector3(d[0], d[1], d[2]).normalize()));
  const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  /**
   * 一節椎骨：沿 d 的椎體＋往 n 方向的棘突（舊骨色）；中畫質以上左右各一根細橫突。
   * r 椎體半徑、len 椎體半長
   */
  function vert(A, bone, p, d, n, r, len, side) {
    d = norm(d); n = norm(n);
    A(bone, 'p:bone', aim(GEO.ellipsoid(r, r * 0.85, len, sg(8, 5), sg(6, 4)), d), { p });
    A(bone, 'p:boneD', spike(r * 0.42, vAdd(p, n, r * 0.5), vAdd(vAdd(p, n, r * 2.1), d, -r * 0.9), 4));
    if (side && GQ.level >= 2) for (const sx of [-1, 1]) A(bone, 'p:bone', spike(r * 0.3, [p[0] + sx * r * 0.6, p[1], p[2]], vAdd([p[0] + sx * r * 2.1, p[1], p[2]], n, -r * 0.5), 4));
  }
  /**
   * 環形殘甲：繞 z 軸、半徑 R 的一段弧形甲片（角度 a0→a1，0 = +x、π/2 = 正上方），前後緣參差不齊、中間微微隆起。
   * c 中心、hz 前後半寬、sy 上下壓扁的比例
   */
  function bandShard(A, bone, c, R, hz, a0, a1, seed, mat, sy) {
    const rnd = mulberry32(seed || 5), nA = sg(8, 3), nZ = GQ.level >= 2 ? 3 : 2;
    const pos = [], idx = [];
    for (let j = 0; j <= nA; j++) {
      const a = a0 + (a1 - a0) * (j / nA), e = Math.sin(Math.PI * (0.15 + 0.7 * j / nA)); // 弧的兩端比較短
      const f = (0.25 + 0.75 * rnd()) * e, b = (0.25 + 0.75 * rnd()) * e, lift = 1 + 0.05 * (rnd() - 0.5);
      for (let i = 0; i <= nZ; i++) {
        const t = lerp(-b, f, i / nZ), rr = R * lift * (1 + 0.07 * (1 - t * t));
        pos.push(c[0] + Math.cos(a) * rr, c[1] + Math.sin(a) * rr * (sy || 1), c[2] + hz * t);
      }
    }
    for (let j = 0; j < nA; j++) for (let i = 0; i < nZ; i++) {
      const a = j * (nZ + 1) + i, b = a + nZ + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    A(bone, mat || 'p:shell', g);
  }
  /** 平的多邊形（xy 平面，可挖洞）：破爛的翼膜用，不擠出厚度（翼膜材質兩面都畫） */
  function flatShape(pts, holes) {
    const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
    for (const h of holes || []) s.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(p[0], p[1]))));
    return new THREE.ShapeGeometry(s, 1);
  }
  /** 兩端開口的細骨管（a→b，rs 邊）：翼骨等極低畫質的細骨用，比 rod 省掉兩個封口 */
  const tube = (rt, rb, a, b, rs) => between(GEO.cyl(rt, rb, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), rs || 4, true), a, b);

  Object.assign(MONSTER_BUILD_BONE, {
    /* 幽影刺客：細瘦的骨架、骨刃雙臂、一條椎骨長尾，尾端是一團幽魂火；隱形時整隻跟著變透明（不用 membrane） */
    shade(T, A) {
      T.unit = 22;
      T.bone('body', 'root', [0, 13, 0]);
      const lv = GQ.level;
      // 胸腔：脊椎＋肋骨籠，裡面一團魂火（極低畫質不畫光暈）
      if (lv >= 1) boneSoul(A, 'body', [0, 13.3, 1.5], 3.3);
      else A('body', 'p:soul', GEO.octa(2), { p: [0, 13.3, 1.5] });
      const back = [[0, 15.8, 8.5], [0, 16.5, 3], [0, 16, -3.5], [0, 14.8, -9.5], [0, 13.4, -13.6]];
      if (lv >= 1) boneSpine(A, 'body', back, 8, 1.05);
      else A('body', 'p:bone', strand(back, s => 1.9 - 0.6 * s, s => 1.6 - 0.5 * s, { out: [0, 1, 0], along: 6, around: 4 })); // 極低畫質：一整條脊骨
      boneRibs(A, 'body', [0, 13, 2], 4.2, 3.6, [6, 2, -2], 0.7);
      // 腹部：兩對浮肋（中畫質以上）＋破碎的甲殼（本關配色）
      if (lv >= 2) boneRibs(A, 'body', [0, 12.6, -8], 3.3, 2.6, [-6.5, -9.5], 0.55);
      boneShard(A, 'body', [0, 12.6, -8], 4.2, 3.5, 7.4, -2.9, 2.5, 0.05, 1.3, 5);
      if (lv >= 2) boneShard(A, 'body', [0, 12.6, -8], 4.5, 3.8, 7.8, 2.3, 1.1, 0.3, 1.05, 9, 'p:dark');
      // 頭骨：眼窩裡的魂火、上顎、往後掠的骨角
      A('body', 'p:bone', GEO.ellipsoid(3, 2.7, 3.6, sg(12, 6), sg(9, 4)), { p: [0, 14.8, 11.2] });
      if (lv >= 1) A('body', 'p:bone', GEO.ellipsoid(2, 1.4, 2.6, sg(10, 5), sg(7, 4)), { p: [0, 13.6, 14] });
      if (lv >= 2) A('body', 'p:boneD', GEO.ellipsoid(1.6, 0.8, 2.2, sg(8, 5), sg(6, 4)), { p: [0, 12.5, 13.2] }); // 下顎
      if (lv >= 1) boneSockets(A, 'body', [[-1.4, 15.3, 13.6], [1.4, 15.3, 13.6]], 1.05);
      else for (const sx of [-1, 1]) A('body', 'p:soul', GEO.octa(0.75), { p: [sx * 1.4, 15.3, 13.9] });
      if (lv >= 1) for (const sx of [-1, 1]) A('body', 'p:boneD', strand([[sx * 1.3, 16.8, 12], [sx * 2.4, 18.8, 8.8], [sx * 3.3, 19.8, 4.8]], taper(1, 0.8), taper(0.8, 0.8), { out: [0, 1, 0], along: 5, around: 4 }));
      boneShard(A, 'body', [0, 14.9, 10.6], 3.6, 3.3, 4.2, 2.3, 4.8, 0, 1.45, 4); // 殘甲兜帽：罩住頭骨的頂部與後方，臉露在外面
      // 尾巴：一節節椎骨往上捲到背上（中畫質以上每個尾骨骼兩節，低畫質一節長的），棘突朝捲曲的外側
      let prev = 'body', pp = [0, 13, -14];
      const segs = [[0, 18, -19], [0, 25, -20], [0, 31, -15], [0, 33, -8], [0, 31, -2]], C = [0, 24, -10];
      segs.forEach((p, i) => {
        const b = 'tail' + i;
        T.bone(b, prev, pp);
        const nx = segs[i + 1] || [0, 30, 1], r = 1.75 - i * 0.17;
        if (lv >= 2) {
          vert(A, b, p, sub(nx, pp), sub(p, C), r, 1.6 - i * 0.1, true);
          const m = vMix(pp, p, 0.5);
          vert(A, b, m, sub(p, pp), sub(m, C), r * 0.85, 1.35 - i * 0.08, false);
          A(b, 'ghost', strand([pp, vMix(pp, p, 0.5), p], s => 1.1, s => 1.1, { along: 3, around: 4 })); // 串起椎骨的魂絲
        } else {
          // 低畫質：一節兩端粗的骨頭接到下一節（看起來是連起來的尾巴），低畫質有棘突
          A(b, 'p:bone', strand([pp, vMix(pp, p, 0.5), p], s => r * (1.45 - 0.55 * Math.sin(Math.PI * s)), s => r * (1.3 - 0.5 * Math.sin(Math.PI * s)), { out: [1, 0, 0], along: 3, around: 4 }));
          const m = vMix(pp, p, 0.5), n = norm(sub(m, C));
          if (lv >= 1) A(b, 'p:boneD', spike(r * 0.42, vAdd(m, n, r * 0.4), vAdd(vAdd(m, n, r * 2.1), norm(sub(p, pp)), -r * 0.9), 4));
        }
        prev = b; pp = p;
      });
      // 尾尖：骨刺＋魂核，往上竄的幽魂火
      T.bone('sting', prev, pp);
      if (lv >= 1) {
        A('sting', 'p:bone', strand([[0, 30.6, 0.2], [0, 29.6, 3.4], [0, 27.6, 5.6], [0, 25, 7]], taper(1.5, 0.9), taper(1.5, 0.9), { out: [0, 1, 0], along: 6, around: 5 }));
        boneSoul(A, 'sting', [0, 30.6, 0.6], 2.3);
      } else {
        A('sting', 'p:bone', spike(0.8, [0, 30.4, 0.6], [0, 25, 7], 4));
        A('sting', 'p:soul', GEO.octa(1.4), { p: [0, 30.6, 0.6] });
      }
      boneWisp(A, 'sting', [[0, 31.2, 0.2], [0.5, 33.2, -0.9], [-0.5, 35.4, -0.2], [0.4, 37.6, -1.2], [0, 39.4, -0.6]], 2.6);
      // 骨刃雙臂：細臂骨＋彎長的骨刃（低畫質一整條），中畫質以上內緣有鋸齒
      for (const sx of [-1, 1]) {
        const ab = sx < 0 ? 'armL' : 'armR';
        T.bone(ab, 'body', [sx * 3.5, 14, 9]);
        const sh = [sx * 3.5, 14, 9], el = [sx * 7.3, 16.8, 14.6];
        if (lv >= 2) {
          A(ab, 'p:bone', strand([sh, [sx * 5.6, 15.9, 11.8], el], s => 0.9 * (1.2 - 0.5 * Math.sin(Math.PI * s)), s => 0.9 * (1.2 - 0.5 * Math.sin(Math.PI * s)), { out: [0, 1, 0], along: 4, around: 5 }));
          A(ab, 'p:bone', blade([el, [sx * 7.4, 15.8, 18.5], [sx * 6, 13, 23], [sx * 3, 9, 25]], 3.2, 0.9));
          A(ab, 'p:boneD', GEO.sphere(1, sg(8, 5), sg(6, 4)), { p: el });
        } else A(ab, 'p:bone', blade([sh, el, [sx * 7.4, 15.8, 18.5], [sx * 6, 13, 23], [sx * 3, 9, 25]], 3, 0.9));
        if (lv >= 2) for (const t of [0.3, 0.5, 0.7]) {
          const q = vMix([sx * 7.4, 15.8, 18.5], [sx * 4.5, 11, 24], t);
          A(ab, 'p:boneD', spike(0.45, [q[0] - sx * 0.6, q[1] - 0.6, q[2] - 0.5], [q[0] - sx * 2.1, q[1] - 1.9, q[2] - 0.6], 4));
        }
      }
      const legs = boneLegs(T, A, [[3, 0.4], [-5, -0.5]], 12, 3.5, 9, 13, 0.7, 'quad');
      T.anim = (P, s) => {
        legAnim(P, legs, s.walk * 7 + s.t * 1.4, 0.4, 0.35);
        for (let i = 0; i < 5; i++) P.r[T.boneIdx['tail' + i] * 3] = Math.sin(s.t * 2.5 - i * 0.6) * 0.06;
        P.r[T.boneIdx.armL * 3] = Math.sin(s.t * 2) * 0.1; P.r[T.boneIdx.armR * 3] = -Math.sin(s.t * 2) * 0.1;
      };
    },
    /* 再生蠕蟲：一串巨大的椎骨環，每一節後面套著一圈魂火環，環裡是半透明的幽魂身軀；口器是一圈骨牙圍著魂火 */
    regen(T, A) {
      T.unit = 22;
      const lv = GQ.level, Y = 7.2;
      const R = [7.2, 6.8, 6.3, 5.7, 5, 4.2], segZ = [10, 3, -4, -10.5, -16.5, -21.5];
      let prev = 'root';
      R.forEach((r, i) => {
        const b = 'seg' + i, z = segZ[i];
        T.bone(b, prev, [0, Y, z + (i ? r * 0.6 : 0)]);
        // 椎骨環（前後加厚的骨環）＋套在後面的魂火環（發光的椎間盤）＋貫穿各節的幽魂脊髓
        A(b, 'p:bone', GEO.torus(r * 0.82, r * 0.17, 5, 16), { s: [1, 0.92, 1.35], p: [0, Y, z] });
        A(b, 'p:soul', GEO.cyl(r * 0.74, r * 0.74, r * (lv >= 1 ? 0.22 : 0.45), 20, true), { s: [1, 1, 0.92], r: [Math.PI / 2, 0, 0], p: [0, Y, z - r * 0.52] }); // 極低畫質寬一點（沒有幽魂脊髓，身體才不會空空的）
        if (lv >= 1) A(b, 'ghost', GEO.ellipsoid(r * 0.42, r * 0.4, r * 0.95, sg(8, 5), sg(6, 4)), { p: [0, Y, z - r * 0.3] });
        // 棘突：背上往後傾的扁骨鰭（低畫質是細刺；中畫質以上兩側多一對小骨刺）
        if (lv >= 2) A(b, 'p:boneD', strand([[0, Y + r * 0.8, z + r * 0.1], [0, Y + r * 1.12, z - r * 0.15], [0, Y + r * 1.42, z - r * 0.5]], taper(r * 0.34, 0.8), taper(r * 0.12, 0.6), { out: [1, 0, 0], along: 4, around: 4 }));
        else A(b, 'p:boneD', spike(r * 0.14, [0, Y + r * 0.8, z], [0, Y + r * 1.42, z - r * 0.5], 4));
        if (lv >= 2 && i > 0) for (const sx of [-1, 1]) A(b, 'p:bone', spike(r * 0.1, [sx * r * 0.5, Y + r * 0.75, z], [sx * r * 0.85, Y + r * 1.3, z - r * 0.3], 4));
        // 橫突：從環的兩側往外下方伸出的扁骨，撐在地上當腳（極低畫質是細刺）
        if (i < 5) for (const sx of [-1, 1]) {
          const h = [sx * r * 0.86, Y - r * 0.42, z], f = [sx * r * 1.3, 0.3, z + 1];
          if (lv >= 1) A(b, 'p:bone', strand([h, [sx * r * 1.12, lerp(h[1], 0.3, 0.45) + 0.6, z + 0.5], f], s => r * 0.24 * (1 - 0.75 * s) + 0.15, s => r * 0.1 + 0.2, { out: [0, 0, 1], along: 4, around: 4 }));
          else A(b, 'p:boneD', spike(0.6, h, f, 4));
        }
        prev = b;
      });
      // 殘甲：幾片蓋在環上的破碎甲殼（本關配色）
      bandShard(A, 'seg0', [0, Y, 12.6], 7, 3.6, 0.55, 2.65, 3);
      bandShard(A, 'seg2', [0, Y, -4], 6.4, 2.2, 1.0, 2.5, 7);
      if (lv >= 2) bandShard(A, 'seg1', [0, Y, 3], 6.95, 2.3, 0.3, 1.55, 11, 'p:dark');
      if (lv >= 2) bandShard(A, 'seg4', [0, Y, -16.5], 5.1, 1.9, 1.5, 2.8, 13, 'p:dark');
      // 頭：骨籠連到口器，一圈骨牙圍著魂火
      A('seg0', 'p:bone', GEO.torus(4.7, 1.15, 6, 18), { p: [0, Y, 16.4] });
      A('seg0', 'p:black', GEO.cyl(3.8, 3.8, 0.5, 14), { r: [Math.PI / 2, 0, 0], p: [0, Y, 15.9] });
      A('seg0', 'p:soul', GEO.sphere(1.7, sg(10, 6), sg(8, 4)), { p: [0, Y, 16.3] }); // 喉嚨深處的魂火
      if (lv >= 1) A('seg0', 'ghost', GEO.sphere(3.4, sg(12, 6), sg(10, 5)), { s: [1, 1, 0.7], p: [0, Y, 16.8] });
      if (lv < 1) A('seg0', 'p:bone', GEO.cyl(4.9, 6.1, 4.8, 20, true), { s: [1, 1, 0.92], r: [Math.PI / 2, 0, 0], p: [0, Y, 13.8] }); // 極低畫質：骨籠改成一圈漏斗
      const nb = lv >= 2 ? 6 : lv >= 1 ? 4 : 0;
      for (let k = 0; k < nb; k++) {
        const a = (k / nb) * TAU + Math.PI / nb, ca = Math.cos(a), sa = Math.sin(a) * 0.92;
        A('seg0', 'p:bone', strand([[ca * 6, Y + sa * 6, 11.4], [ca * 6.4, Y + sa * 6.4, 13.8], [ca * 5.2, Y + sa * 5.2, 16.2]], s => 1.2 - 0.3 * s, s => 0.8, { center: [0, Y, 14], along: 4, around: 4 }));
      }
      const nt = lv >= 2 ? 10 : 6;
      for (let k = 0; k < nt; k++) { const a = (k / nt) * TAU; A('seg0', 'p:bone', spike(0.75, [Math.cos(a) * 4.6, Y + Math.sin(a) * 4.6, 16.8], [Math.cos(a) * 1.9, Y + Math.sin(a) * 1.9, 18.8], 4)); }
      if (lv >= 3) for (let k = 0; k < nt; k++) { const a = ((k + 0.5) / nt) * TAU; A('seg0', 'p:boneD', spike(0.45, [Math.cos(a) * 3.6, Y + Math.sin(a) * 3.6, 16.6], [Math.cos(a) * 1.6, Y + Math.sin(a) * 1.6, 17.8], 4)); }
      const idx = R.map((_, i) => T.boneIdx['seg' + i] * 3);
      T.anim = (P, s) => {
        const ph = s.walk * 5 + s.t * 2;
        for (let i = 0; i < idx.length; i++) { P.r[idx[i] + 1] = Math.sin(ph - i * 0.9) * 0.22; P.p[idx[i] + 1] = Math.max(0, Math.sin(ph - i * 0.9)) * 0.8; }
      };
    },
    /* 飛刺蟲：骨頭黃蜂——大眼窩的頭骨、肋骨籠的腹部裡一團魂火、骨刺尾針；翅膀是骨翼脈撐著的破爛翼膜 */
    stinger(T, A) {
      T.unit = 18;
      const lv = GQ.level;
      T.bone('body', 'root', [0, 0, 0]);
      // 頭骨：大大的眼窩（原本的大眼睛）、骨顎、細觸角
      A('body', 'p:bone', GEO.ellipsoid(3.3, 3.1, 3.4, sg(12, 6), sg(10, 5)), { p: [0, 0.2, 9] });
      if (lv >= 1) boneSockets(A, 'body', [[-1.95, 1, 11.1], [1.95, 1, 11.1]], 1.55);
      else for (const sx of [-1, 1]) A('body', 'p:soul', GEO.octa(1), { p: [sx * 1.95, 1, 11.6] });
      if (lv >= 2) for (const sx of [-1, 1]) A('body', 'p:boneD', strand([[sx * 1.2, -1.6, 11.2], [sx * 2.1, -1.9, 13], [sx * 0.5, -2.2, 14.4]], taper(1.1, 0.9), taper(0.7, 0.8), { out: [0, 1, 0], along: 4, around: 4 })); // 骨顎
      if (lv >= 1) for (const sx of [-1, 1]) A('body', 'p:boneD', strand([[sx * 1.1, 3, 11], [sx * 1.9, 5.2, 12.6], [sx * 3.4, 6.4, 14]], taper(0.5, 0.5), taper(0.5, 0.5), { out: [0, 1, 0], along: 4, around: 4 }));
      // 胸部：骨塊＋背上一塊破碎的甲殼（本關配色）；細細的腰
      A('body', 'p:bone', GEO.ellipsoid(2.6, 2.4, 3.5, sg(10, 6), sg(8, 4)), { p: [0, -0.2, 3.2] });
      boneShard(A, 'body', [0, 0, 3.2], 3.1, 2.9, 4.1, -0.95, 5.05, 0, 1.25, 6); // 背甲：罩住胸部上半，翅膀從這裡長出來
      if (lv >= 2) A('body', 'p:boneD', GEO.torus(2.2, 0.45, 3, sg(12, 6)), { s: [1, 0.9, 1], p: [0, 0, 6.4] }); // 頸部的骨環
      A('body', 'p:boneD', tube(1, 0.8, [0, -0.2, 0], [0, -0.6, -3], 5));
      // 腹部：脊椎＋肋骨籠，裡面一團魂火；尾端骨刺
      const back = [[0, 1.4, -2.6], [0, 1.6, -7], [0, 0.9, -11.5], [0, -0.6, -15]];
      if (lv >= 2) boneSpine(A, 'body', back, 4, 0.9);
      else A('body', 'p:bone', strand(back, s => 1.6 - 0.6 * s, s => 1.3 - 0.4 * s, { out: [0, 1, 0], along: 4, around: 4 })); // 低畫質：一整條脊骨
      // 肋環：一圈圈往後傾的骨環（原本腹部的環紋），環跟環之間看得到魂火
      for (const [z, rr] of lv >= 2 ? [[-4, 3], [-7.4, 3.05], [-10.8, 2.6], [-13.8, 1.9]] : [[-4.5, 3], [-8.6, 2.95], [-12.6, 2.2]]) A('body', 'p:bone', GEO.torus(rr, 0.42, 3, 14), { s: [1, 0.92, 1], r: [-0.35, 0, 0], p: [0, -0.9 + (z + 4) * 0.04, z] });
      boneSoul(A, 'body', [0, -0.9, -8], 2.8);
      if (lv >= 2) boneShard(A, 'body', [0, -1, -7.5], 3.5, 3.1, 8.4, 2.3, 1.2, 0.35, 1.0, 12, 'p:dark');
      A('body', 'p:bone', strand([[0, -1.1, -14.6], [0, -1.9, -17.4], [0, -3, -21]], taper(1.3, 0.9), taper(1.3, 0.9), { out: [0, 1, 0], along: 4, around: 5 }));
      if (lv >= 1) A('body', 'p:soul', GEO.sphere(1.2, 6, 4), { p: [0, -1.2, -15] }); // 尾針根部的魂火
      if (lv >= 2) A('body', 'p:boneD', GEO.torus(1.3, 0.35, 3, sg(10, 6)), { p: [0, -1.2, -15.6] }); // 尾針根部的骨環
      // 兩隻細骨腳
      for (const sx of [-1, 1]) {
        A('body', 'p:bone', tube(0.5, 0.3, [sx * 2, -2.3, 3], [sx * 3.5, -7, 5], 5));
      }
      // 翅膀：骨翼脈撐著的破爛翼膜（下緣撕裂，中畫質以上有破洞）
      for (const sx of [-1, 1]) for (const [z, L, k] of [[4.5, 15, 'f'], [1.5, 12, 'b']]) {
        const b = 'w' + k + (sx < 0 ? 'l' : 'r'), w = 5.5;
        T.bone(b, 'body', [sx * 2.5, 2.4, z]);
        const place = g => { g.rotateY(k === 'f' ? -0.25 : 0.35); if (sx < 0) mirrorX(g); g.translate(sx * 2.5, 2.4, z); return g; };
        const edge = lv >= 2
          ? [[L * 0.86, -w * 0.1], [L * 0.8, -w * 0.27], [L * 0.71, -w * 0.07], [L * 0.6, -w * 0.3], [L * 0.51, -w * 0.15], [L * 0.4, -w * 0.33], [L * 0.31, -w * 0.04], [L * 0.2, -w * 0.3], [L * 0.08, -w * 0.12]]
          : [[L * 0.8, -w * 0.25], [L * 0.68, -w * 0.06], [L * 0.52, -w * 0.3], [L * 0.32, -w * 0.05], [L * 0.18, -w * 0.3]];
        const out = [[0, 0.3], [L * 0.22, w * 0.5], [L * 0.62, w * 0.55], [L * 0.9, w * 0.22], [L, 0]].concat(edge);
        const holes = [];
        if (lv >= 2) holes.push([[L * 0.42, w * 0.16], [L * 0.5, w * 0.3], [L * 0.56, w * 0.2], [L * 0.5, w * 0.08]]);
        if (lv >= 3) holes.push([[L * 0.7, w * 0.12], [L * 0.76, w * 0.24], [L * 0.8, w * 0.14]]);
        A(b, 'membrane', place(flatShape(out, holes)));
        // 翼脈：前緣一根主骨，低畫質以上中間多一根
        const spar = [[0.3, 0.4, 0], [L * 0.24, w * 0.46, 0], [L * 0.62, w * 0.5, 0], [L * 0.93, w * 0.14, 0]];
        if (lv >= 1) A(b, 'p:bone', place(strand(spar, taper(0.75, 0.6), taper(0.55, 0.6), { out: [0, 0, 1], along: 6, around: 4 })));
        else A(b, 'p:bone', place(tube(0.45, 0.25, spar[0], spar[2])));
        if (lv >= 2) A(b, 'p:boneD', place(strand([[0.4, 0, 0], [L * 0.45, -w * 0.02, 0], [L * 0.84, -w * 0.02, 0]], taper(0.45, 0.6), taper(0.35, 0.6), { out: [0, 0, 1], along: 4, around: 3 })));
        if (lv >= 3) A(b, 'p:boneD', place(strand([[L * 0.3, w * 0.42, 0], [L * 0.36, w * 0.1, 0], [L * 0.44, -w * 0.22, 0]], taper(0.3, 0.5), taper(0.25, 0.5), { out: [0, 0, 1], along: 3, around: 3 })));
      }
      const W = ['wfl', 'wfr', 'wbl', 'wbr'].map(n => T.boneIdx[n] * 3);
      T.anim = (P, s) => {
        const f = Math.sin(s.t * 38) * 0.55;
        P.r[W[0] + 2] = f; P.r[W[1] + 2] = -f; P.r[W[2] + 2] = -f * 0.8; P.r[W[3] + 2] = f * 0.8;
        P.p[T.boneIdx.body * 3 + 1] = Math.sin(s.t * 4) * 0.8;
      };
    },
    /* 孢子水母：破爛的傘膜（傘緣垂著長短不一的碎條）、傘裡放射狀的傘骨與骨環，中間浮著一顆頭骨與魂火，觸手是一串串椎骨 */
    jelly(T, A) {
      T.unit = 22;
      const lv = GQ.level;
      T.bone('bell', 'root', [0, 2, 0]);
      A('bell', 'membrane', GEO.lathe([[0.01, 15], [7, 14], [12.5, 10], [15.5, 4], [16, 0.6]], 26));
      // 傘緣的碎條：貼著傘緣往下垂、往外微翻，長短不一、尖端參差
      const rnd = mulberry32(21), nr = lv >= 2 ? 14 : lv >= 1 ? 9 : 6;
      for (let k = 0; k < nr; k++) {
        const a = (k / nr) * TAU + rnd() * 0.25, L = 3 + rnd() * 6, w = 1.6 + rnd() * 1.4;
        const g = flatShape([[-w, 0.4], [w, 0.4], [w * 0.55, -L * 0.55], [w * 0.35 + 0.4, -L], [-w * 0.15, -L * 0.72], [-w * 0.6, -L * 0.45]]);
        g.rotateX(-0.28); g.rotateY(Math.atan2(Math.cos(a), Math.sin(a)));
        g.translate(Math.cos(a) * 15.7, 0.6, Math.sin(a) * 15.7);
        A('bell', 'membrane', g);
      }
      // 傘骨：沿著傘面的放射狀細骨，傘緣一圈舊骨色的骨環
      const ribN = lv >= 1 ? 8 : 4;
      for (let k = 0; k < ribN; k++) {
        const a = (k / ribN) * TAU + 0.2, ca = Math.cos(a), sa = Math.sin(a);
        A('bell', 'p:bone', strand([[3.5, 14.9], [7.1, 14.1], [12.6, 10.1], [15.6, 4.1], [16.1, 0.6]].map(([r, y]) => [ca * r, y, sa * r]), s => 1.25 - 0.45 * s, () => 0.6, { center: [0, 4, 0], along: 6, around: 3 }));
        if (lv >= 2) A('bell', 'p:boneD', GEO.sphere(0.75, 6, 4), { p: [ca * 16.1, 0.6, sa * 16.1] });
      }
      A('bell', 'p:boneD', GEO.torus(15.7, 0.65, 3, sg(30, 10)), { r: [Math.PI / 2, 0, 0], p: [0, 0.6, 0] });
      // 傘裡：一顆頭骨（眼窩朝前）＋頭頂上方的魂火（光暈透過傘膜看得到）
      A('bell', 'p:bone', GEO.ellipsoid(4.8, 4.2, 5, sg(12, 6), sg(10, 5)), { p: [0, 6.2, 0.4] });
      if (lv >= 1) A('bell', 'p:boneD', GEO.ellipsoid(3.4, 1.4, 2.8, sg(10, 6), sg(6, 4)), { p: [0, 2.6, 2.4] }); // 下顎
      boneSockets(A, 'bell', [[-2, 6.9, 4.4], [2, 6.9, 4.4]], 1.45);
      boneSoul(A, 'bell', [0, 10.6, 0], 4.2);
      // 原本的口腕：從頭骨下面垂下來的幽魂火舌
      if (lv >= 1) for (let k = 0; k < 2; k++) {
        const a = k * Math.PI + 0.8, ca = Math.cos(a), sa = Math.sin(a);
        boneWisp(A, 'bell', [[ca * 1.2, 2.2, sa * 1.2], [ca * 2.6 - sa * 1.2, -4, sa * 2.6 + ca * 1.2], [ca * 1.6 + sa * 1.6, -10, sa * 1.6 - ca * 1.6], [ca * 3, -15, sa * 3]], 2.2);
      }
      // 觸手：每一節是一根細骨，關節處一節椎骨（中畫質以上），末端舊骨色的鉤爪
      const tent = [];
      const nt = lv >= 1 ? 6 : 4;
      for (let k = 0; k < nt; k++) {
        const a = (k / nt) * TAU + 0.3, x = Math.cos(a) * 9, z = Math.sin(a) * 9;
        let prev = 'bell', y = -1, zz = z;
        for (let j = 0; j < 3; j++) {
          const b = 't' + k + '_' + j;
          const p0 = [x * (1 - j * 0.1), y, zz];
          T.bone(b, prev, p0);
          const y2 = y - 7, z2 = zz - 3.5, p1 = [x * (1 - (j + 1) * 0.1), y2, z2];
          A(b, 'p:bone', (lv >= 1 ? rod : tube)(0.6 - j * 0.13, 0.5 - j * 0.12, p0, p1, sg(6, 4)));
          if (lv >= 2) A(b, 'p:bone', GEO.ellipsoid(1.15 - j * 0.22, 1.15 - j * 0.22, 0.75, 6, 4), { r: [-0.45, 0, 0], p: p0 });
          if (j === 2 && lv >= 1) A(b, 'p:boneD', spike(0.45, vMix(p0, p1, 0.85), vAdd(p1, [0, -1.2, 1.4]), 4));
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
    /* 蝠翼掠食者：肋骨籠裡一團魂火、背上一塊殘甲，椎骨長頸接著鳥喙似的頭骨，骨翼（臂骨＋三根指骨）撐著下緣撕裂的翼膜，椎骨尾 */
    raptor(T, A) {
      T.unit = 22;
      const lv = GQ.level;
      T.bone('body', 'root', [0, 0, 0]); T.bone('neck', 'body', [0, 1, 8]); T.bone('tail', 'body', [0, 0, -10]);
      // 身體：脊椎（低畫質一整條）、肋骨籠、魂火、殘甲、胸骨
      const back = [[0, 4.4, 7], [0, 5, 2], [0, 4.6, -4], [0, 3.2, -9]];
      if (lv >= 2) boneSpine(A, 'body', back, 6, 1);
      else A('body', 'p:bone', strand(back, s => 1.7 - 0.5 * s, s => 1.4 - 0.4 * s, { out: [0, 1, 0], along: 4, around: 4 }));
      boneRibs(A, 'body', [0, 0, 0], 5.4, 4.4, [5, 1.6, -1.8, -5.2], 0.72);
      boneSoul(A, 'body', [0, -0.2, -0.6], 3.8);
      if (lv >= 1) boneShard(A, 'body', [0, 0, 0], 6.1, 5.1, 11, 0.25, 1.05, 0.2, 1.05, 9);
      if (lv >= 2) {
        boneShard(A, 'body', [0, 0, 0], 6.1, 5.1, 11, 2.05, 0.8, 0.25, 0.95, 4, 'p:dark');
        A('body', 'p:boneD', strand([[0, -3.6, 5.5], [0, -4.4, 0.5], [0, -3.8, -4.5]], () => 1.4, () => 0.7, { out: [1, 0, 0], along: 4, around: 4 })); // 胸骨
      }
      // 脖子：椎骨（極低畫質是一根細骨）；頭骨：長形的頭、鳥喙、眼窩、往後掠的骨冠
      if (lv >= 1) {
        const nk = lv >= 2 ? [0.25, 0.7] : [0.5];
        for (const t of nk) vert(A, 'neck', vMix([0, 1, 8], [0, 3, 15], t), [0, 2, 7], [0, 1, -0.25], 1.45, 1.8, false);
      } else A('neck', 'p:bone', tube(1, 0.85, [0, 1, 8], [0, 3, 15], 4));
      A('neck', 'p:bone', GEO.ellipsoid(3.4, 3, 5.4, sg(12, 6), sg(10, 5)), { p: [0, 3.6, 18] });
      A('neck', 'p:bone', spike(1.35, [0, 3.2, 21.8], [0, 1.6, 27], 4));
      if (lv >= 1) A('neck', 'p:boneD', spike(0.9, [0, 1.8, 21.2], [0, 1.2, 24.6], 4)); // 下顎
      boneSockets(A, 'neck', [[-2, 4.6, 20.3], [2, 4.6, 20.3]], 1.05);
      A('neck', 'p:boneD', spike(1, [0, 5.4, 16.2], [0, 8.6, 11.4], 4));
      if (lv >= 2) for (const sx of [-1, 1]) A('neck', 'p:bone', strand([[sx * 1.6, 5.6, 18.5], [sx * 3, 7.4, 15], [sx * 4.2, 8, 11.5]], taper(1, 0.8), taper(0.7, 0.8), { out: [0, 1, 0], along: 5, around: 4 }));
      // 尾巴：椎骨串，末端骨刺；中畫質以上拖著一小撮幽魂火
      const tl = [0, 0, -10], te = [0, 1, -22];
      if (lv >= 1) for (const t of lv >= 2 ? [0.12, 0.42, 0.72] : [0.2, 0.62]) vert(A, 'tail', vMix(tl, te, t), [0, 1, -12], [0, 1, 0.08], 1.3 - t * 0.6, 1.6, false);
      A('tail', 'p:bone', tube(0.75, 0.4, tl, te, lv >= 1 ? 5 : 4));
      A('tail', 'p:boneD', spike(1.2, [0, 1, -22], [0, 2, -28], 4));
      if (lv >= 2) boneWisp(A, 'tail', [[0, 1.6, -23], [0.5, 2.8, -26], [-0.4, 4.4, -28.5], [0.3, 6.2, -30.4]], 1.6);
      // 翅膀：臂骨（兩端粗）＋三根指骨，下緣撕裂的翼膜；中畫質以上關節是骨節、腕部一根骨爪
      for (const sx of [-1, 1]) {
        const b = sx < 0 ? 'wingL' : 'wingR';
        T.bone(b, 'body', [sx * 4.5, 2, 3]);
        const sh = [sx * 4.5, 2, 3], el = [sx * 15, 5, 6], wr = [sx * 26, 3, 2];
        const knob = (r0, r1) => s => lerp(r0, r1, s) * (1 + 0.45 * Math.pow(Math.abs(s * 2 - 1), 4));
        if (lv >= 1) {
          A(b, 'p:bone', strand([sh, vMix(sh, el, 0.5), el], knob(1.5, 1.1), knob(1.3, 1), { out: [0, 1, 0], along: 5, around: 4 }));
          A(b, 'p:bone', strand([el, vMix(el, wr, 0.5), wr], knob(1.1, 0.8), knob(1, 0.7), { out: [0, 1, 0], along: 5, around: 4 }));
        } else { A(b, 'p:bone', tube(1.1, 0.9, sh, el, 4)); A(b, 'p:bone', tube(0.8, 0.65, el, wr, 4)); }
        const tips = [[sx * 34, 1, -6], [sx * 28, 0, -12], [sx * 18, 0, -12]];
        for (const tp of tips) A(b, 'p:bone', tube(0.5, 0.22, wr, tp, 4));
        if (lv >= 2) for (const j of [el, wr]) A(b, 'p:boneD', GEO.sphere(1.2, 6, 4), { p: j });
        if (lv >= 1) A(b, 'p:boneD', spike(0.5, vAdd(wr, [0, 0.6, 0.6]), vAdd(wr, [sx * 1.2, 2.4, 3.4]), 4));
        // 翼膜：照原本的形狀，下緣在指尖之間撕出缺口
        const v = { sh, el, wr, t0: tips[0], t1: tips[1], t2: tips[2], bk: [sx * 6, 1, -7] };
        v.n01 = vMix(vMix(v.t0, v.t1, 0.5), wr, 0.32); v.n12 = vMix(vMix(v.t1, v.t2, 0.5), wr, 0.38); v.n2b = vMix(vMix(v.t2, v.bk, 0.5), el, 0.3);
        const tri = [['sh', 'el', 'bk'], ['el', 'wr', 'bk'], ['wr', 't2', 'n2b'], ['wr', 'n2b', 'bk'], ['wr', 't1', 'n12'], ['wr', 'n12', 't2'], ['wr', 't0', 'n01'], ['wr', 'n01', 't1']];
        const pos = [];
        for (const t of tri) for (const k of t) pos.push(...v[k]);
        const m = new THREE.BufferGeometry();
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
  /** 骨幹的粗細輪廓（給 strand 用的全寬）：兩端（關節）粗、中間細 */
  const shaft = w => s => w * (1.2 - 0.55 * Math.sin(Math.PI * s));
  const crv = pts => new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2])));
  /** 曲線上的點（t = 0～1，依弧長） */
  const onCurve = (pts, t) => { const v = crv(pts).getPointAt(t); return [v.x, v.y, v.z]; };
  /** 骨棒：a → b，半徑 r（兩端的骨節粗、中間細） */
  function bar(A, bone, a, b, r, mat, around) {
    A(bone, mat || 'p:bone', strand([a, vMix(a, b, 0.5), b], shaft(r * 2), shaft(r * 2), { out: [0, 1, 0], along: 4, around: around || 5 }));
  }
  /** 折線 pts 在 z 位置的高度（線性內插；超出範圍取最近的端點） */
  function yAt(pts, z) {
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      if ((z - a[2]) * (z - b[2]) <= 0) return lerp(a[1], b[1], (z - a[2]) / ((b[2] - a[2]) || 1));
    }
    return Math.abs(z - pts[0][2]) < Math.abs(z - pts[pts.length - 1][2]) ? pts[0][1] : pts[pts.length - 1][1];
  }
  /**
   * 肋骨籠：在 zs 各放一對肋骨，寬度依橢球（中心 c、半徑 rx / ry / rz）在該處的截面縮放；
   * 上端接在脊椎 spine（折線）下面，下端到橢球底部附近。低畫質少一半；極低畫質左右兩根接成一條（省三角形）
   */
  function ribCage(A, bone, spine, c, rx, ry, rz, zs, r, mat) {
    zs = lodPick(zs, GQ.level < 1 ? 0.5 : GQ.level < 2 ? 0.75 : 1);
    for (const z of zs) {
      const t = (z - c[2]) / rz, k = Math.sqrt(Math.max(0.2, 1 - t * t));
      const top = yAt(spine, z) - r * 0.4, bot = c[1] - ry * k * 0.9, h = (top - bot) / 1.67, cy = top - 0.95 * h, w = rx * k;
      if (GQ.level >= 1) { boneRibs(A, bone, [0, cy, z], w, h, [z], r, mat); continue; }
      const side = sx => [[sx * w * 0.66, cy - h * 0.72, z - 0.8], [sx * w, cy - h * 0.05, z - 0.6], [sx * w * 0.78, cy + h * 0.62, z - 0.3]];
      A(bone, mat || 'p:bone', strand([...side(-1), [0, cy + h * 0.95, z], ...side(1).reverse()], s => r * (1.1 - 0.5 * Math.abs(2 * s - 1)), s => r * 0.7, { center: [0, cy, z], along: 12, around: 4 }));
    }
  }
  /** 極低畫質用的細骨：不封口的三角柱（a 端半徑 r0、b 端 r1） */
  function stick(A, bone, a, b, r0, r1, mat) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    A(bone, mat || 'p:bone', between(new THREE.CylinderGeometry(r1, r0, len, 3, 1, true), a, b));
  }
  /** 斜吊的一對眼窩（外側往上翹，比較兇）：黑洞＋魂火瞳孔；極低畫質只畫魂火。p 是右邊那個的中心 */
  function slantSockets(A, bone, p, r, tilt) {
    for (const sx of [-1, 1]) {
      const q = [sx * p[0], p[1], p[2]];
      if (GQ.level < 1) { A(bone, 'p:soul', GEO.sphere(r * 0.6, 6, 4), { p: q }); continue; }
      A(bone, 'p:black', GEO.sphere(r, 10, 8), { s: [1.25, 0.75, 0.6], r: [0, 0, sx * (tilt || 0.35)], p: q });
      A(bone, 'p:soul', GEO.sphere(r * 0.36, 6, 4), { p: [q[0], q[1], q[2] + r * 0.42] });
    }
  }
  /** 眉骨：眼窩上方、往內側壓低的舊骨色骨脊（p 是右邊那條的中心；看起來兇一點） */
  function brows(A, bone, p, w, tilt) {
    for (const sx of [-1, 1]) A(bone, 'p:boneD', GEO.ellipsoid(w, w * 0.3, w * 0.55, 10, 6), { r: [0.25, 0, sx * (tilt || 0.4)], p: [sx * p[0], p[1], p[2]] });
  }
  /** 扇形的薄膜：pts[0] 是中心，其餘依序圍一圈（預設 'ghost'：幽魂的半透明鰭） */
  function fan(A, bone, pts, mat) {
    const pos = [];
    for (let i = 1; i < pts.length - 1; i++) pos.push(...pts[0], ...pts[i], ...pts[i + 1]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    A(bone, mat || 'ghost', g);
  }
  /**
   * 破爛的翼膜：前緣 lead 與後緣 trail（都從翼根到翼尖）之間的網格；每一欄伸到不同的長度 → 後緣參差不齊，
   * holes = 中畫質以上破洞的比例；mat 預設 'membrane'（也可以是殘留的甲殼皮 'p:shell'）
   */
  function tatter(A, bone, lead, trail, nU, nV, seed, holes, mat) {
    const rnd = mulberry32(seed || 5), cL = crv(lead), cT = crv(trail);
    nU = sg(nU, 3); nV = sg(nV, 2);
    const pos = [], idx = [], ends = [];
    for (let i = 0; i <= nU; i++) ends.push(i === 0 || i === nU ? 1 : 0.6 + 0.4 * rnd());
    const a = new THREE.Vector3(), b = new THREE.Vector3();
    for (let i = 0; i <= nU; i++) {
      cL.getPointAt(i / nU, a); cT.getPointAt(i / nU, b);
      for (let j = 0; j <= nV; j++) { const v = (j / nV) * ends[i]; pos.push(lerp(a.x, b.x, v), lerp(a.y, b.y, v), lerp(a.z, b.z, v)); }
    }
    for (let i = 0; i < nU; i++) for (let j = 0; j < nV; j++) {
      if (holes && GQ.level >= 2 && i > 0 && j > 0 && rnd() < holes) continue; // 破洞
      const p = i * (nV + 1) + j, q = p + nV + 1;
      idx.push(p, q, p + 1, q, q + 1, p + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx); g.computeVertexNormals();
    A(bone, mat || 'membrane', g);
  }
  /** 朝 dir（單位向量）方向的眼窩：壓扁、凹進去的黑洞＋魂火瞳孔（極低畫質只畫魂火） */
  function socket(A, bone, p, r, dir) {
    if (GQ.level < 1) { A(bone, 'p:soul', GEO.sphere(r * 0.6, 6, 4), { p }); return; }
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(dir[0], dir[1], dir[2])));
    A(bone, 'p:black', GEO.sphere(r, GQ.level < 2 ? 6 : 10, GQ.level < 2 ? 4 : 8), { s: [1, 0.8, 0.5], r: [e.x, e.y, e.z], p });
    A(bone, 'p:soul', GEO.sphere(r * 0.38, 6, 4), { p: vAdd(p, dir, r * 0.3) });
  }

  Object.assign(MONSTER_BUILD_BONE, {
    /* ===== 首領 ===== */
    scythelord(T, A) {
      T.unit = 30;
      T.bone('body', 'root', [0, 17, 0]); T.bone('head', 'body', [0, 24, 12]); T.bone('core', 'body', [0, 20, 11]);
      T.bone('headL', 'head', [-2.5, 21, 18]); T.bone('headR', 'head', [2.5, 21, 18]);
      // 脊椎：從脖子沿著背一路到腹部末端；背上幾根往後掃的長骨刺（原本背棘的輪廓）
      const sp = [[0, 27.4, 9], [0, 28.2, 2], [0, 27.2, -6], [0, 26.2, -13], [0, 24.4, -20], [0, 21, -26], [0, 16.5, -30]];
      boneSpine(A, 'body', sp, 12, 1.9);
      for (const t of lodPick([0.24, 0.36, 0.48, 0.6, 0.72], GQ.level < 1 ? 0.6 : 1)) {
        const p = onCurve(sp, t), L = 8.5 * (1 - t * 0.45);
        A('body', 'p:bone', spike(1.25, [p[0], p[1] + 0.6, p[2]], [p[0], p[1] + L, p[2] - L * 0.62], 5));
      }
      // 腹部：肋骨籠裡燒著一團魂火＋背上兩三塊破碎的甲殼；腹下一條骨板（腳接在兩側）
      ribCage(A, 'body', sp, [0, 17, -13], 10.8, 8.6, 17, [-2, -6.5, -11, -15.5, -20, -24.5], 1.35);
      boneSoul(A, 'body', [0, 16.6, -12.5], 6.6);
      boneShard(A, 'body', [0, 17, -13], 11.8, 9.8, 17.8, -1.4, 1.15, 0.2, 1.3, 4);
      boneShard(A, 'body', [0, 17, -13], 11.8, 9.8, 17.8, 1.85, 1.2, 0.25, 1.2, 9);
      if (GQ.level >= 2) boneShard(A, 'body', [0, 17, -13], 11.8, 9.8, 17.8, -2.6, 0.85, 0.15, 1.0, 13, 'p:dark');
      A('body', 'p:boneD', GEO.ellipsoid(3.6, 2, 13, 10, 6), { p: [0, 12.4, -7] });
      // 胸口：前面幾對肋骨圍著魂核（掛在 core 骨上，會跳動）；魂核外圈一道舊骨色的骨環
      ribCage(A, 'body', sp, [0, 19, 4], 8.2, 7, 10, [10, 6.5, 3], 1.2);
      boneSoul(A, 'core', [0, 19.6, 11.4], 7.4);
      A('body', 'p:boneD', GEO.torus(5.8, 0.9, 5, 18), { p: [0, 19.6, 12.4] });
      if (GQ.level >= 2) for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; A('body', 'p:bone', spike(0.65, [Math.cos(a) * 6, 19.6 + Math.sin(a) * 6, 12.4], [Math.cos(a) * 8, 19.6 + Math.sin(a) * 8, 13.2], 4)); }
      // 肩：破碎的肩甲＋往後的骨刺
      for (const sx of [-1, 1]) {
        boneShard(A, 'body', [sx * 8, 26.4, 8.6], 4.8, 3.6, 5.4, sx < 0 ? -1.4 : Math.PI - 1.4, 2.8, 0.05, 1.35, sx < 0 ? 21 : 22);
        A('body', 'p:boneD', spike(1.2, [sx * 9.4, 28.4, 7.6], [sx * 13.4, 33, 3.4], 5));
      }
      // 頭：頭骨＋四個眼窩（魂火瞳孔）＋上顎；頭頂一圈骨刺冠，尖端是魂火；骨顎
      A('head', 'p:bone', GEO.ellipsoid(6, 5.5, 7, 14, 10), { p: [0, 25.6, 16.2] });
      A('head', 'p:boneD', GEO.ellipsoid(4, 1.8, 3.4, 10, 6), { p: [0, 21.8, 20.2] });
      slantSockets(A, 'head', [2.9, 25.6, 21.6], 1.8);
      if (GQ.level >= 1) { brows(A, 'head', [2.8, 27.6, 21.6], 2.6); boneSockets(A, 'head', [[-1.2, 29.3, 20.7], [1.2, 29.3, 20.7]], 0.8); }
      for (let k = 0; k < 5; k++) {
        const a = lerp(-0.9, 0.9, k / 4), sa = Math.sin(a), tip = [sa * 12, 40, 4];
        A('head', 'p:bone', strand([[sa * 4, 28.5, 14], [sa * 9, 35, 10], tip], taper(2.5, 1), taper(2.1, 1), { out: [sa, 0, -1], along: 7, around: 5 }));
        A('head', 'p:soul', GQ.level < 1 ? GEO.octa(1.5) : GEO.sphere(1.35, 8, 6), { p: tip });
      }
      boneMandibles(A, 'head', 2.5, 21, 18, 7, 2.6);
      // 四把骨鐮：骨質的上臂、刀身中間一道魂火的紋路（鐮刃領主的招牌）；肘關節是一團魂火
      for (const sx of [-1, 1]) for (const [lvl, y, z] of [['u', 24, 9], ['d', 18, 9]]) {
        const ab = 'arm' + lvl + (sx < 0 ? 'L' : 'R');
        T.bone(ab, 'body', [sx * 7, y, z]);
        T.bone(ab + 'b', ab, [sx * 13, y + 5, z + 7]);
        bar(A, ab, [sx * 7, y, z], [sx * 13, y + 5, z + 7], 1.5);
        const bp = [[sx * 13, y + 5, z + 7], [sx * 16, y + 9, z + 16], [sx * 14, y + 1, z + 25], [sx * 9, y - 7, z + 22]];
        A(ab + 'b', 'p:bone', blade(bp, 6.6, 1.8));
        const arc = s => Math.sin(Math.PI * Math.min(1, 0.12 + s * 0.88));
        if (GQ.level >= 2) A(ab + 'b', 'p:boneD', strand(bp, s => 3.2 * arc(s) + 0.2, s => 1.8 * (1 - 0.7 * s) + 0.34, { out: [1, 0, 0], along: 10, around: 6 })); // 魂火紋路兩旁的深色裂縫
        A(ab + 'b', 'p:soul', strand(bp, s => 1.7 * arc(s) + 0.15, s => 1.8 * (1 - 0.7 * s) + 0.6, { out: [1, 0, 0], along: 10, around: 6 }));
        A(ab + 'b', 'p:soul', GEO.sphere(1.5, 8, 6), { p: [sx * 13, y + 5, z + 7] });
      }
      const legs = boneLegs(T, A, [[2, 0.5], [-7, 0], [-15, -0.6]], 15, 7.5, 12, 17, 2.1);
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

    wyrm(T, A) {   // 頭部（身體節段由 wyrmSeg 另外繪製）
      T.unit = 24;
      T.bone('head', 'root', [0, 11, 0]);
      T.bone('jawU', 'head', [0, 15, 10]); T.bone('jawL', 'head', [-5, 8, 10]); T.bone('jawR', 'head', [5, 8, 10]);
      // 巨大的頭骨：前面一圈骨環圍著圓形的口，一圈往內的骨齒，喉嚨深處是魂火
      A('head', 'p:bone', GEO.ellipsoid(10.8, 9.4, 12, 18, 12), { p: [0, 11.3, -0.8] });
      A('head', 'p:black', GEO.cyl(6.4, 4.8, 3.4, 14), { r: [Math.PI / 2, 0, 0], p: [0, 11, 10.2] });
      A('head', 'p:boneD', GEO.torus(6.7, 1.5, 6, 20), { p: [0, 11, 11.4] });
      A('head', 'p:soul', GEO.sphere(3, 10, 8), { p: [0, 11, 10.6] });
      A('head', 'ghost', GEO.sphere(5, 12, 10), { p: [0, 11, 12.2] });
      const nt = GQ.level >= 2 ? 12 : 8;
      for (let k = 0; k < nt; k++) { const a = (k / nt) * TAU + 0.26; A('head', 'p:bone', spike(0.95, [Math.cos(a) * 6.3, 11 + Math.sin(a) * 6.3, 12], [Math.cos(a) * 3.2, 11 + Math.sin(a) * 3.2, 14.4], 4)); }
      if (GQ.level >= 3) for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; A('head', 'p:boneD', spike(0.6, [Math.cos(a) * 4.6, 11 + Math.sin(a) * 4.6, 10.6], [Math.cos(a) * 2.4, 11 + Math.sin(a) * 2.4, 12.2], 4)); }
      // 眼窩（魂火瞳孔）、眉骨、兩頰的骨脊
      slantSockets(A, 'head', [5.4, 15.2, 7.6], 2.3, 0.3);
      if (GQ.level >= 1) { boneSockets(A, 'head', [[-8.1, 11.6, 6.4], [8.1, 11.6, 6.4]], 1.3); brows(A, 'head', [5.2, 17.9, 6.4], 3.6, 0.35); }
      if (GQ.level >= 2) for (const sx of [-1, 1]) A('head', 'p:boneD', GEO.ellipsoid(1.4, 2.6, 6, 8, 6), { r: [0.1, sx * 0.25, 0], p: [sx * 10, 8.6, 1.6] });
      // 頭頂一圈往後彎的骨刺冠；殘留的甲殼；後頸接身體的骨環
      const nc = GQ.level >= 2 ? 7 : 4;
      for (let k = 0; k < nc; k++) {
        const a = lerp(-1.25, 1.25, k / (nc - 1)), sa = Math.sin(a), ca = Math.cos(a);
        A('head', 'p:bone', strand([[sa * 8, 11 + ca * 8.2, -2], [sa * 10.5, 11 + ca * 11.3, -6], [sa * 11, 11 + ca * 12.8, -11]], taper(2, 1), taper(1.6, 1), { out: [sa, ca, 0], along: 5, around: 4 }));
      }
      boneShard(A, 'head', [0, 11.3, -0.8], 11.4, 10, 12.6, -1.2, 1.3, 0.1, 1.1, 5);
      if (GQ.level >= 1) boneShard(A, 'head', [0, 11.3, -0.8], 11.4, 10, 12.6, 1.9, 1.2, 0.2, 1.0, 8);
      if (GQ.level >= 2) boneShard(A, 'head', [0, 11.3, -0.8], 11.4, 10, 12.6, -2.9, 0.9, 0.25, 0.9, 17, 'p:dark');
      if (GQ.level >= 1) A('head', 'p:boneD', GEO.torus(6.4, 1.7, 5, 16), { p: [0, 11, -11.6] });
      // 三片骨顎（上、左下、右下），內側一排小骨齒
      const jaw = (b, root, dir) => {
        const pts = [root, [root[0] + dir[0] * 4, root[1] + dir[1] * 4, root[2] + 7], [root[0] + dir[0] * 2, root[1] + dir[1] * 2, root[2] + 14], [root[0] - dir[0] * 2, root[1] - dir[1] * 2, root[2] + 18]];
        A(b, 'p:bone', strand(pts, s => 4.4 * Math.pow(1 - s, 0.8) + 0.2, s => 2.4 * (1 - 0.6 * s), { out: [dir[0], dir[1], 0], along: 8, around: 6 }));
        if (GQ.level >= 2) for (const t of [0.4, 0.62, 0.82]) {
          const p = onCurve(pts, t);
          A(b, 'p:boneD', spike(0.7, p, [p[0] - dir[0] * 2.2, p[1] - dir[1] * 2.2, p[2] + 0.4], 4));
        }
      };
      jaw('jawU', [0, 15, 10], [0, 1]); jaw('jawL', [-5, 8, 10], [-0.87, -0.5]); jaw('jawR', [5, 8, 10], [0.87, -0.5]);
      T.anim = (P, s) => {
        const o = 0.25 + Math.sin(s.t * 3) * 0.22;
        P.r[T.boneIdx.jawU * 3] = -o; P.r[T.boneIdx.jawL * 3 + 1] = -o * 0.8; P.r[T.boneIdx.jawR * 3 + 1] = o * 0.8;
        P.r[T.boneIdx.jawL * 3] = o * 0.4; P.r[T.boneIdx.jawR * 3] = o * 0.4;
      };
    },
    wyrmSeg(T, A) {
      T.unit = 24;
      // 一節巨大的椎骨：頂上沿著身體方向的椎體（一節節接起來就是一條背脊）＋往後的棘突；
      // 兩側的肋骨圍成一圈、往下撐到地面，圈裡一團魂火；側上方一塊殘甲
      A('root', 'p:bone', GEO.ellipsoid(3.8, 3, 6.2, 10, 6), { p: [0, 16.8, 0] });
      A('root', 'p:bone', spike(1.6, [0, 18.6, 0.4], [0, 25, -4.5], 5));
      boneSoul(A, 'root', [0, 9.4, 0], 6.2);
      for (const z of GQ.level < 1 ? [0] : [2.4, -2.4]) for (const sx of [-1, 1]) {
        A('root', 'p:bone', strand([[sx * 1.6, 16.4, z], [sx * 8.2, 15, z], [sx * 10.8, 8.4, z + 0.3], [sx * 9.6, 0.4, z + 1]], s => 2.4 * (1 - 0.5 * s) + 0.2, s => 1.7 * (1 - 0.4 * s) + 0.2, { center: [0, 9, z], along: 6, around: 4 }));
      }
      boneShard(A, 'root', [0, 10, 0], 11, 10.2, 7, -0.6, 1.9, 0.38, 0.8, 3);
      if (GQ.level >= 1) boneShard(A, 'root', [0, 10, 0], 11, 10.2, 7, 2.2, 1.5, 0.42, 0.7, 7, 'p:dark');
      if (GQ.level >= 2) for (const sx of [-1, 1]) A('root', 'p:boneD', spike(0.8, [sx * 2.6, 17.6, -1], [sx * 4.6, 21.4, -3.6], 4)); // 兩側的小棘
    },

    leviathan(T, A) {
      T.unit = 30;
      T.bone('body', 'root', [0, 0, 0]);
      const mid = GQ.level >= 1, hi = GQ.level >= 2;
      // 鯨的頭骨：圓頂的腦殼（後面一道枕骨脊、頂上兩個噴氣孔）、尖長的上吻（中間一道骨脊）、往外拱的兩根下顎骨（微張）；
      // 眼窩在兩側，魂火的瞳孔拖著往後飄的火舌；高畫質上下顎之間垂著一片破碎的幽魂鯨鬚
      A('body', 'p:bone', GEO.ellipsoid(7.4, 5.2, 8.2, 16, 12), { p: [0, 2, 12.6] });
      if (mid) A('body', 'p:boneD', strand([[-5.4, 4.4, 7.4], [0, 6.7, 6.3], [5.4, 4.4, 7.4]], () => 1.7, () => 1.3, { out: [0, 0, -1], along: 8, around: 5 }));
      const rost = [[0, 2.6, 17.5], [0, 1.7, 23.5], [0, 0.6, 29.5], [0, -0.2, 33]];
      A('body', 'p:bone', strand(rost, s => 11.5 * Math.pow(1 - s, 0.85) + 0.8, s => 3.4 * (1 - 0.55 * s) + 0.4, { out: [0, 1, 0], along: 8, around: 6 }));
      if (mid) A('body', 'p:boneD', strand(rost.map(p => [0, p[1] + 1.35 - (p[2] - 17.5) * 0.02, p[2] - 0.6]), s => 1.5 * (1 - 0.6 * s) + 0.3, s => 1.1 * (1 - 0.5 * s) + 0.3, { out: [0, 1, 0], along: 7, around: 4 }));
      if (mid) for (const sx of [-1, 1]) A('body', 'p:black', GEO.ellipsoid(0.42, 0.4, 2, 8, 5), { r: [0, sx * 0.18, 0], p: [sx * 1.3, 4.15, 19.2] }); // 鼻孔：上吻根部兩道細長的縫（放在圓頂腦殼上、從上面看會像一張臉）
      for (const sx of [-1, 1]) {
        const jw = [[sx * 6.6, -2.2, 9.5], [sx * 8, -3.6, 17], [sx * 5.8, -4.1, 25], [sx * 1.6, -3.1, 32.2]];
        if (mid) A('body', 'p:bone', strand(jw, s => 2.5 * (1 - 0.5 * s) + 0.3, s => 2.9 * (1 - 0.5 * s) + 0.3, { out: [0, 1, 0], along: 9, around: 5 }));
        else stick(A, 'body', jw[0], jw[3], 1.3, 0.7);
        socket(A, 'body', [sx * 6.7, 2.8, 16.6], 1.75, [sx * 0.8, 0.25, 0.55]);
        if (hi) boneWisp(A, 'body', [[sx * 7.6, 3.1, 16.1], [sx * 9.4, 3.9, 12.6], [sx * 10.6, 4.9, 8.4]], 1.25);
        if (hi) tatter(A, 'body', [[sx * 5.6, 1.2, 18], [sx * 4.4, 0.7, 24], [sx * 2.4, 0.1, 30]], [[sx * 7.2, -3.3, 18], [sx * 5.6, -3.7, 24], [sx * 2.6, -3.3, 30]], 6, 2, sx < 0 ? 41 : 43, 0.2, 'ghost');
      }
      if (mid) brows(A, 'body', [6.1, 4.7, 16.8], 2.5, 0.35);
      // 脊椎＋背上一排刀片狀的棘突（肩膀最高、往尾巴變矮，尖端燒著魂火）；細一點、多一點的肋骨從脊椎往下包住身體，
      // 下面接一道胸骨；肋骨籠裡一團魂火，高畫質還有兩道往下漏出來的魂火
      const sp = [[0, 4.8, 8], [0, 6.2, 0], [0, 5.8, -8], [0, 4.4, -15.5], [0, 2.2, -22]];
      if (mid) boneSpine(A, 'body', sp, hi ? 11 : 8, 1.7);
      else A('body', 'p:bone', strand(sp, () => 2.6, () => 2.2, { out: [0, 1, 0], along: 6, around: 4 }));
      const nc = hi ? 7 : mid ? 5 : 3;
      for (let k = 0; k < nc; k++) {
        const t = lerp(0.08, 0.82, k / (nc - 1)), p = onCurve(sp, t), L = 12.5 * (1 - Math.abs(t - 0.3) * 1.05), tip = [p[0], p[1] + L, p[2] - L * 0.55];
        if (mid) A('body', 'p:boneD', strand([[p[0], p[1] + 0.6, p[2] + 0.4], vMix([p[0], p[1] + 0.6, p[2]], tip, 0.5), tip], s => 2.3 * (1 - 0.85 * s) + 0.25, () => 0.75, { out: [1, 0, 0], along: 5, around: 4 }));
        else A('body', 'p:boneD', spike(1.1, [p[0], p[1] + 0.5, p[2]], tip, 4));
        if (mid) A('body', 'p:soul', GEO.octa(0.95), { s: [0.8, 1.8, 0.8], r: [-0.5, 0, 0], p: tip });
        if (GQ.level >= 3 && k % 2 === 0) boneWisp(A, 'body', [tip, [tip[0], tip[1] + 2, tip[2] - 1.6], [tip[0], tip[1] + 3.6, tip[2] - 4]], 0.9); // 棘突尖端的火舌（高畫質以上）
      }
      ribCage(A, 'body', sp, [0, -0.5, -2], 12.2, 7.4, 21, hi ? [10.5, 7, 3.5, 0, -3.5, -7, -10.5, -14] : [9, 3.5, -2, -7.5, -13], 1.05);
      if (hi) A('body', 'p:boneD', strand([[0, -7, 9.5], [0, -7.7, 2], [0, -7.4, -5.5], [0, -6.4, -11]], s => 1.6 * (1 - 0.4 * s) + 0.3, () => 0.8, { out: [0, 1, 0], along: 7, around: 4 }));
      boneSoul(A, 'body', [0, -0.6, -1.5], 8.4);
      if (hi) for (const sx of [-1, 1]) boneWisp(A, 'body', [[sx * 3, -5.2, -2.5], [sx * 4.6, -8.6, -6.8], [sx * 5.4, -11.2, -12]], 1.15);
      // 背上殘留的甲殼（本關配色；比以前小，露出更多骨頭）
      boneShard(A, 'body', [0, -0.5, -2], 13.6, 8.6, 22.5, 0.2, 0.9, 0.32, 1.0, 4);
      boneShard(A, 'body', [0, -0.5, -2], 13.6, 8.6, 22.5, Math.PI + 0.3, 0.9, 0.32, 0.95, 9);
      if (hi) boneShard(A, 'body', [0, -0.5, -2], 13.6, 8.6, 22.5, -0.95, 0.7, 0.35, 0.85, 16, 'p:dark');
      // 鰭骨：上臂骨到肘、兩根並排的前臂骨到腕（腕上一顆骨節），再分出五根一節節的指骨（關節有骨節）張到原本翅膀的輪廓；
      // 指骨之間是幽魂的半透明鰭（後緣往內凹成扇貝狀），手臂後面掛著一小片破爛的皮，最長的指尖拖著魂火
      for (const sx of [-1, 1]) {
        const b = sx < 0 ? 'wingL' : 'wingR';
        T.bone(b, 'body', [sx * 10, 0, 6]);
        const sh = [sx * 9.5, 0.3, 13], el = [sx * 20, 0.7, 12.4], wr = [sx * 30, 1, 8.6];
        if (mid) bar(A, b, sh, el, 2.1); else stick(A, b, sh, wr, 1.8, 1.4);
        if (hi) { bar(A, b, [el[0], el[1] + 0.5, el[2] + 1.1], [wr[0], wr[1] + 0.4, wr[2] + 1.1], 1.05); bar(A, b, [el[0], el[1] - 0.4, el[2] - 1.2], [wr[0], wr[1] - 0.3, wr[2] - 1.1], 0.95); }
        else if (mid) bar(A, b, el, wr, 1.5);
        if (mid) A(b, 'p:bone', GEO.sphere(1.75, sg(10, 6), sg(8, 4)), { s: [1, 0.8, 1.15], p: wr });
        const tips = lodPick([[sx * 56, 0.5, -3.5], [sx * 47, 0.4, -7.5], [sx * 37.5, 0.3, -10], [sx * 26.5, 0.3, -9.6], [sx * 16, 0.2, -6]], GQ.level < 2 ? 0.6 : 1);
        const fp = tips.map(tp => { const m1 = vMix(wr, tp, 0.38), m2 = vMix(wr, tp, 0.7); return [wr, [m1[0], m1[1] + 0.5, m1[2] + 1.5], [m2[0], m2[1] + 0.3, m2[2] + 0.8], tp]; });
        fp.forEach((pts, i) => {
          if (mid) A(b, 'p:bone', strand(pts, s => (i ? 1.9 : 2.5) * (1 - 0.65 * s) * (1 + 0.22 * Math.cos(s * Math.PI * 6)) + 0.25, s => (i ? 1.5 : 1.9) * (1 - 0.6 * s) + 0.25, { out: [0, 1, 0], along: hi ? 9 : 6, around: 4 }));
          else stick(A, b, pts[0], pts[3], i ? 1 : 1.3, 0.3);
          if (hi) for (const j of [1, 2]) A(b, 'p:bone', GEO.sphere((i ? 1.15 : 1.45) * (1 - 0.25 * j), 6, 4), { p: pts[j] });
        });
        for (let i = 0; i < fp.length - 1; i++) {
          const a = onCurve(fp[i], 0.97), c = onCurve(fp[i + 1], 0.97), n = vMix(wr, vMix(a, c, 0.5), 0.74);
          fan(A, b, [wr, a, n, c]);
        }
        if (mid) tatter(A, b, [sh, vMix(sh, el, 0.5), el], [[sx * 10.5, 0.2, 6.5], [sx * 14.5, 0.3, 6.8], [sx * 19, 0.4, 8.6]], 5, 2, sx < 0 ? 31 : 37, 0.15, 'p:shell');
        if (hi) boneWisp(A, b, [fp[0][3], [fp[0][3][0] + sx * 0.6, 0.6, -7.5], [fp[0][3][0] + sx * 1.4, 0.8, -12.5]], 1);
      }
      // 尾巴：一節節變小的尾椎（棘突、橫突，高畫質下面還有人字骨），尾端三對骨條撐開新月形的幽魂尾鰭，中間拖著一道魂火
      let prev = 'body', z = -22;
      for (let i = 0; i < 4; i++) {
        const b = 'tl' + i, r = 2.9 - i * 0.45;
        T.bone(b, prev, [0, 0, z]);
        A(b, 'p:bone', mid ? GEO.ellipsoid(r * 1.15, r * 0.9, 2.6, 10, 6) : GEO.octa(1), mid ? { p: [0, 0.6, z - 3] } : { s: [r * 1.15, r * 0.9, 2.8], p: [0, 0.6, z - 3] });
        if (hi) {
          A(b, 'p:boneD', spike(r * 0.4, [0, 0.6 + r * 0.6, z - 3], [0, 0.6 + r * 2.2, z - 5], 4));
          for (const sx of [-1, 1]) A(b, 'p:boneD', spike(r * 0.3, [sx * r, 0.5, z - 3], [sx * (r + 2.6 - i * 0.3), 0.3, z - 4], 4));
          A(b, 'p:boneD', spike(r * 0.32, [0, 0.6 - r * 0.55, z - 2.6], [0, 0.6 - r * 1.9, z - 4.4], 4));
        }
        prev = b; z -= 6;
      }
      for (const sx of [-1, 1]) for (const [x2, z2] of (hi ? [[5.5, -48.4], [11, -51], [17, -51.6]] : [[8, -49.6], [16.5, -51.4]])) {
        if (mid) A(prev, 'p:bone', strand([[0, 0.5, -43.8], [sx * x2 * 0.45, 0.45, lerp(-43.8, z2, 0.5) + 0.5], [sx * x2, 0.3, z2]], taper(x2 > 15 ? 1.4 : 1.1, 0.8), taper(1, 0.8), { out: [0, 1, 0], along: 5, around: 4 }));
        else stick(A, prev, [0, 0.5, -44], [sx * x2, 0.3, z2], 1, 0.3);
      }
      fan(A, prev, [[0, 0.4, -44], [-6.8, 0.35, -44.8], [-12.5, 0.3, -47.6], [-17, 0.3, -51.6], [-11, 0.3, -51], [-5.5, 0.35, -48.4], [0, 0.4, -46.4], [5.5, 0.35, -48.4], [11, 0.3, -51], [17, 0.3, -51.6], [12.5, 0.3, -47.6], [6.8, 0.35, -44.8]]);
      if (hi) boneWisp(A, prev, [[0, 0.5, -46], [0, 0.8, -50.5], [0, 1.2, -56]], 1.5);
      const tails = [0, 1, 2, 3].map(i => T.boneIdx['tl' + i] * 3);
      T.anim = (P, s) => {
        const f = Math.sin(s.t * 1.6);
        P.r[T.boneIdx.wingL * 3 + 2] = -f * 0.32; P.r[T.boneIdx.wingR * 3 + 2] = f * 0.32;
        P.p[T.boneIdx.body * 3 + 1] = -f * 2;
        tails.forEach((i, k) => { P.r[i] = Math.sin(s.t * 1.6 - k * 0.7) * 0.15; P.r[i + 1] = Math.sin(s.t * 0.9 - k * 0.5) * 0.12; });
      };
    },

    scorpion(T, A) {
      T.unit = 30;
      T.bone('body', 'root', [0, 13, 0]);
      // 頭胸部：扁平的骨殼（前面一排眼窩、眉骨，中間一道骨脊），背上殘留破碎的甲殼；下面深色的胸骨
      A('body', 'p:bone', GEO.ellipsoid(9.4, 4.2, 10, 16, 10), { p: [0, 14.6, 6] });
      A('body', 'p:boneD', GEO.ellipsoid(8.4, 2.6, 9.5, 12, 6), { p: [0, 11, 4.5] });
      if (GQ.level >= 1) A('body', 'p:boneD', GEO.ellipsoid(1.1, 1.4, 8.6, 6, 6), { p: [0, 18.3, 5.4] });
      slantSockets(A, 'body', [2.6, 17, 13.4], 1.6, 0.3);
      if (GQ.level >= 1) { boneSockets(A, 'body', [[-5.4, 16.1, 12.4], [5.4, 16.1, 12.4]], 1); brows(A, 'body', [2.8, 18, 13], 2.4, 0.3); }
      boneShard(A, 'body', [0, 14.6, 6], 10.3, 5, 10.9, -1.4, 1.9, 0.05, 1.4, 2);
      boneShard(A, 'body', [0, 14.6, 6], 10.3, 5, 10.9, 1.75, 1.6, 0.1, 1.35, 6);
      // 腹部：脊椎＋肋骨籠，裡面一團魂火
      const sp = [[0, 18, -3], [0, 18.6, -8], [0, 18, -14], [0, 16.8, -21], [0, 15.4, -26.5]];
      boneSpine(A, 'body', sp, 9, 1.7);
      ribCage(A, 'body', sp, [0, 13.4, -14], 10.6, 6.2, 14, [-5, -9.5, -14, -18.5, -23], 1.25);
      boneSoul(A, 'body', [0, 13.4, -13.5], 6.8);
      if (GQ.level >= 2) boneShard(A, 'body', [0, 13.4, -14], 11.4, 7.2, 13.5, -2.2, 1.3, 0.2, 1.0, 12, 'p:dark');
      // 鉗子：骨質的手臂、鉗掌（外側一塊殘甲）、兩根鉗指（內側一排骨齒）
      for (const sx of [-1, 1]) {
        const a = sx < 0 ? 'clL' : 'clR';
        T.bone(a, 'body', [sx * 8, 13, 14]);
        T.bone(a + 'c', a, [sx * 13, 14, 24]);
        T.bone(a + 'f', a + 'c', [sx * 12, 14, 30]);
        bar(A, a, [sx * 8, 13, 14], [sx * 13, 14, 24], 1.6);
        A(a + 'c', 'p:boneD', GEO.sphere(2, 8, 6), { p: [sx * 13, 14, 24] });
        A(a + 'c', 'p:bone', GEO.ellipsoid(3.8, 3.1, 5.6, 12, 8), { p: [sx * 13, 14, 28] });
        if (GQ.level >= 1) boneShard(A, a + 'c', [sx * 13, 14, 28], 4.2, 3.5, 6.1, sx < 0 ? -1.2 : Math.PI - 1.2, 2.4, 0.05, 1.3, 30 + sx);
        A(a + 'c', 'p:bone', strand([[sx * 14, 14, 31.5], [sx * 15, 14, 37], [sx * 12, 14, 41.5]], taper(3, 1), taper(2.2, 1), { out: [0, 1, 0], along: 7, around: 5 }));
        A(a + 'f', 'p:bone', strand([[sx * 11, 14, 31.5], [sx * 9.5, 14, 37], [sx * 11.5, 14, 41.5]], taper(2.6, 1), taper(2, 1), { out: [0, 1, 0], along: 7, around: 5 }));
        if (GQ.level >= 2) for (let k = 0; k < 3; k++) A(a + 'c', 'p:boneD', spike(0.45, [sx * (13.2 - k * 0.2), 14, 33 + k * 2.4], [sx * (11.8 - k * 0.2), 14, 33.6 + k * 2.4], 4));
      }
      // 尾巴：一節節骨椎，關節之間透出魂火（取代原本的熔岩環），背上小骨棘
      let prev = 'body';
      const tp = [[0, 15, -27], [0, 22, -31], [0, 30, -29], [0, 36, -23], [0, 39, -15], [0, 38, -8]];
      for (let i = 0; i < tp.length - 1; i++) {
        const b = 'tail' + i, r = 2.7 - i * 0.28;
        T.bone(b, prev, tp[i]);
        A(b, 'p:bone', limb(r, vMix(tp[i], tp[i + 1], 0.2), vMix(tp[i], tp[i + 1], 0.8), 7));
        const dy = tp[i + 1][1] - tp[i][1], dz = tp[i + 1][2] - tp[i][2], L = Math.hypot(dy, dz) || 1;
        A(b, 'p:soul', GEO.torus(r + 0.15, 0.75, 4, 12), { r: [Math.atan2(-dy, dz), 0, 0], p: tp[i] });
        if (GQ.level >= 1) {
          A(b, 'p:soul', GEO.sphere(r * 0.85, 8, 6), { p: tp[i] });
          const m = vMix(tp[i], tp[i + 1], 0.5), n = [0, dz / L, -dy / L];
          A(b, 'p:boneD', spike(0.8, vAdd(m, n, r * 0.8), vAdd(vAdd(m, n, r * 0.8 + 3), [0, 0, -1]), 5));
        }
        prev = b;
      }
      // 毒囊是一團魂火（外面一圈光暈、骨籠包著），骨質的毒針
      T.bone('sting', prev, tp[tp.length - 1]);
      A('sting', 'p:soul', GEO.sphere(2.6, 10, 8), { p: [0, 37, -6] });
      A('sting', 'ghost', GEO.sphere(4.4, 12, 10), { p: [0, 37, -6] });
      {
        const p0 = [0, 39, -9.2], p1 = [0, 35.4, -3], u = [1, 0, 0], v = [0, 0.9, 0.45]; // u、v 跟毒囊的軸垂直
        for (const a of lodPick([0.8, 2.35, 3.9, 5.5], GQ.level < 1 ? 0.5 : 1)) {
          const o = vAdd(vAdd([0, 37, -6], u, Math.cos(a) * 3.1), v, Math.sin(a) * 3.1);
          A('sting', 'p:bone', strand([p0, o, p1], s => 0.9 * (1 - 0.3 * s), s => 0.8 * (1 - 0.3 * s), { out: [0, 1, 0], along: 5, around: 4 }));
        }
      }
      A('sting', 'p:bone', strand([[0, 36, -4], [0, 33, 1], [0, 27, 3]], taper(2.4, 1), taper(2.4, 1), { out: [0, 0, 1], along: 6, around: 6 }));
      const legs = boneLegs(T, A, [[8, 0.7], [3, 0.2], [-2, -0.3], [-7, -0.8]], 12, 9, 10, 14, 1.7);
      T.anim = (P, s) => {
        legAnim(P, legs, s.walk * 6 + s.t * 1.2, 0.3, 0.25);
        for (let i = 0; i < 5; i++) P.r[T.boneIdx['tail' + i] * 3] = Math.sin(s.t * 2 - i * 0.5) * 0.05;
        const o = Math.max(0, Math.sin(s.t * 2.6)) * 0.35;
        P.r[T.boneIdx.clLf * 3 + 1] = -o; P.r[T.boneIdx.clRf * 3 + 1] = o;
        P.r[T.boneIdx.clL * 3 + 1] = Math.sin(s.t * 1.3) * 0.1; P.r[T.boneIdx.clR * 3 + 1] = -Math.sin(s.t * 1.3) * 0.1;
      };
    },

    mech(T, A) {
      T.unit = 30;
      T.bone('body', 'root', [0, 22, 0]);
      // 生鏽、缺了一角的六角機身（右前方的裝甲整片掉了，頂板也缺一塊，露出裡面的魂火）
      A('body', 'p:rust', new THREE.CylinderGeometry(14, 15, 9, 5, 1, true, Math.PI / 2, Math.PI * 5 / 3), { p: [0, 22, 0] });
      A('body', 'p:metalD', new THREE.CylinderGeometry(11, 13.5, 4, 5, 1, false, Math.PI / 2, Math.PI * 5 / 3), { p: [0, 28.5, 0] });
      A('body', 'p:metalD', new THREE.CylinderGeometry(13, 10, 4, 6), { r: [0, Math.PI / 6, 0], p: [0, 15.5, 0] });
      boneSoul(A, 'body', [0, 22.5, 1.5], 10);
      // 一副骨架抱住整台機身：背上一條脊椎，三對肋骨沿著機身兩側往下扣住底板
      const sp = [[0, 31.4, 10], [0, 32.2, 2], [0, 32, -6], [0, 30.8, -12]];
      boneSpine(A, 'body', sp, 6, 1.7);
      for (const z of lodPick([6, 0, -6], GQ.level < 1 ? 0.67 : 1)) {
        const xw = 14.5 - 0.577 * Math.abs(z);
        for (const sx of [-1, 1]) A('body', 'p:bone', strand([[sx * 0.6, 31.8, z], [sx * xw * 0.75, 31.4, z - 0.3], [sx * (xw + 0.8), 27.6, z - 0.6], [sx * (xw + 1.4), 22, z - 0.8], [sx * (xw - 0.4), 15.6, z - 1]], s => 2.6 * (1.1 - 0.45 * s), s => 2 * (1 - 0.3 * s), { center: [0, 24, z], along: 7, around: 4 }));
      }
      // 殘留的甲殼（本關配色）
      boneShard(A, 'body', [0, 22, 0], 15.8, 9.2, 15.8, -1.1, 2.1, 0.45, 1.5, 14);
      boneShard(A, 'body', [0, 22, 0], 15.8, 9.2, 15.8, -3.1, 1.4, 0.45, 1.45, 18, 'p:dark');
      // 駕駛艙：深色的艙座＋框，裡面坐著一顆頭骨駕駛（眼窩裡是魂火、外面一圈幽魂的光）
      A('body', 'p:metalD', GEO.box(9, 5, 6), { p: [0, 24, 13] });
      A('body', 'p:metalD', GEO.torus(4.4, 0.6, 4, 18), { p: [0, 25.2, 16.6] });
      A('body', 'p:bone', GEO.ellipsoid(3.3, 3.1, 3.4, 12, 8), { p: [0, 25.6, 16.4] });
      A('body', 'p:boneD', GEO.ellipsoid(2.2, 1, 1.8, 8, 5), { p: [0, 22.8, 17.8] });
      slantSockets(A, 'body', [1.35, 25.9, 19], 1.05);
      if (GQ.level >= 1) {
        brows(A, 'body', [1.4, 27.2, 19.1], 1.4, 0.35);
        A('body', 'p:black', GEO.octa(0.55), { s: [1, 1.3, 0.6], p: [0, 24.4, 19.6] }); // 鼻孔
        A('body', 'p:black', GEO.box(3, 0.5, 0.6), { p: [0, 23.3, 19.1] }); // 咧開的嘴縫
      }
      A('body', 'ghost', GEO.sphere(6, 12, 10), { p: [0, 25.6, 16.8] });
      // 斷掉的砲管、生鏽的箱子、歪掉的天線（尖端一點魂火）
      A('body', 'p:metalD', GEO.box(4.4, 3, 6), { p: [11, 30.6, -4] });
      A('body', 'p:rust', GEO.cyl(2, 2.4, 11, 10), { r: [Math.PI / 2, 0, 0.2], p: [11.4, 31, 3.5] });
      A('body', 'p:rust', GEO.box(5, 3, 7), { p: [-8, 31, -4] });
      A('body', 'p:metalD', rod(0.5, 0.35, [-4, 30.5, -2], [-5.5, 40, -3.5], 5));
      A('body', 'p:soul', GEO.sphere(1, 8, 6), { p: [-5.6, 40.4, -3.6] });
      if (GQ.level >= 2) for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU + Math.PI / 6; if (k !== 0) A('body', 'p:metalD', GEO.sphere(0.6, 6, 4), { p: [Math.cos(a) * 14.4, 22, Math.sin(a) * 14.4] }); }
      // 四隻金屬腳：生鏽的大腿、鋼管小腿，外側綁著骨頭夾板
      const legs = [];
      [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([sx, sz], i) => {
        const n = 'leg' + i;
        const hip = [sx * 11, 20, sz * 8], knee = [sx * 22, 28, sz * 16], foot = [sx * 25, 0.5, sz * 20];
        T.bone(n, 'body', hip); T.bone(n + 'k', n, knee);
        A(n, 'p:metalD', GEO.sphere(3.2, 10, 8), { p: hip });
        A(n, 'p:rust', limb(2.3, hip, knee, 6));
        A(n + 'k', 'p:metalD', GEO.sphere(2.9, 10, 8), { p: knee });
        A(n + 'k', 'p:metal', rod(2.4, 1.6, knee, foot, 6));
        A(n + 'k', 'p:metalD', GEO.cyl(3.8, 4.3, 1.6, 8), { p: [foot[0], 0.8, foot[2]] });
        A(n + 'k', 'p:bone', strand([[knee[0] + sx * 1.6, knee[1] + 1.4, knee[2]], [lerp(knee[0], foot[0], 0.45) + sx * 2.7, 15, lerp(knee[2], foot[2], 0.45)], [foot[0] + sx * 1.8, 3, foot[2]]], shaft(2.4), shaft(2.1), { out: [sx, 0, 0], along: 6, around: 4 }));
        if (GQ.level >= 2) A(n, 'p:bone', strand([vAdd(hip, [0, 2.6, 0]), vAdd(vMix(hip, knee, 0.5), [0, 2.9, 0]), vAdd(knee, [0, 2.4, 0])], shaft(2), shaft(1.8), { out: [0, 1, 0], along: 5, around: 4 }));
        legs.push({ up: T.boneIdx[n], kn: T.boneIdx[n + 'k'], sx, phase: (i === 0 || i === 3) ? 0 : Math.PI });
      });
      T.anim = (P, s) => {
        const ph = s.walk * 4 + s.t * 0.6;
        legAnim(P, legs, ph, 0.22, 0.18);
        P.p[T.boneIdx.body * 3 + 1] = Math.abs(Math.sin(ph)) * 1.2;
        P.r[T.boneIdx.body * 3 + 1] = Math.sin(s.t * 0.8) * 0.06;
      };
    },

    matriarch(T, A) {
      T.unit = 32;
      T.bone('body', 'root', [0, 18, 0]); T.bone('head', 'body', [0, 27, 13]); T.bone('belly', 'body', [0, 19, -16]);
      T.bone('headL', 'head', [-3, 23, 21]); T.bone('headR', 'head', [3, 23, 21]);
      // 大肚子：脊椎＋一圈圈肋骨，裡面滿滿的魂卵（外面一團光暈）；背上殘留幾塊甲殼；尾端一根骨刺
      const sp = [[0, 30.4, -3], [0, 31.6, -10], [0, 31.4, -18], [0, 29.4, -27], [0, 25, -35], [0, 19.5, -39.5]];
      boneSpine(A, 'belly', sp, 12, 2);
      ribCage(A, 'belly', sp, [0, 19, -17], 15, 12, 22, [-5, -9.5, -14, -18.5, -23, -27.5, -32], 1.5);
      const ne = GQ.level >= 2 ? 6 : 3;
      for (let k = 0; k < ne * 2; k++) {
        const row = k >> 1, sx = k % 2 ? 1 : -1, z = lerp(-7, -29, row / (ne - 1)), t = (z + 17) / 22, w = Math.sqrt(1 - t * t);
        A('belly', 'p:soul', GEO.ellipsoid(2.8, 2.8, 3.5, 8, 6), { p: [sx * (5 * w + (row % 2) * 1.6), 16.5 + (row % 2) * 3.6, z] });
      }
      A('belly', 'ghost', GEO.ellipsoid(10.5, 8.5, 16, 14, 10), { p: [0, 17.5, -18] });
      boneShard(A, 'belly', [0, 19, -17], 16.4, 13.4, 23, -1.25, 1.1, 0.15, 1.15, 3);
      boneShard(A, 'belly', [0, 19, -17], 16.4, 13.4, 23, 2.0, 1.0, 0.2, 1.05, 10);
      if (GQ.level >= 2) boneShard(A, 'belly', [0, 19, -17], 16.4, 13.4, 23, -2.4, 0.8, 0.3, 0.9, 15, 'p:dark');
      A('belly', 'p:boneD', spike(2.2, [0, 18, -37], [0, 12, -46], 6));
      // 胸部：骨質的胸節（背上一大塊殘甲、前後兩道舊骨色的骨環）＋腹下深色的胸骨
      A('body', 'p:bone', GEO.ellipsoid(7.6, 7.6, 9, 14, 10), { r: [-0.3, 0, 0], p: [0, 22.4, 4] });
      boneShard(A, 'body', [0, 22.4, 4], 8.4, 8.4, 9.8, -0.5, 4.1, 0.02, 1.25, 27);
      if (GQ.level >= 1) for (const p of [[0, 24.4, 10.6], [0, 20.4, -2.6]]) A('body', 'p:boneD', GEO.torus(4.6, 1.1, 5, 16), { r: [-0.3, 0, 0], p });
      A('body', 'p:boneD', GEO.ellipsoid(6.5, 4, 13, 12, 6), { p: [0, 14, -3] });
      // 頭：頭骨＋眼窩（魂火瞳孔）、眉骨＋上顎；骨冠（尖端是魂火寶石）、冠環、額頭的魂火寶石；骨顎
      A('head', 'p:bone', GEO.ellipsoid(7.2, 6.6, 8.2, 14, 10), { p: [0, 27.2, 18] });
      A('head', 'p:boneD', GEO.ellipsoid(4.6, 2, 3.6, 10, 6), { p: [0, 23.6, 22.6] });
      slantSockets(A, 'head', [3.3, 28.2, 24.4], 2);
      if (GQ.level >= 1) { boneSockets(A, 'head', [[-5.6, 26, 22.5], [5.6, 26, 22.5]], 1.1); brows(A, 'head', [3.3, 30.4, 24], 2.8, 0.38); }
      const nh = GQ.level >= 1 ? 7 : 4;
      for (let k = 0; k < nh; k++) {
        const a = lerp(-1.1, 1.1, k / (nh - 1)), h = 1 - Math.abs(a) * 0.35, tip = [Math.sin(a) * 11, 50 * h + 1, 11.5];
        A('head', 'p:bone', strand([[Math.sin(a) * 5, 32, 16], [Math.sin(a) * 8.5, 40 * h + 3, 15], tip], taper(2.8, 1), taper(2.2, 1), { out: [Math.sin(a), 0, -1], along: 7, around: 5 }));
        A('head', 'p:soul', GEO.octa(1.7), { s: [1, 1.5, 1], p: tip });
      }
      A('head', 'p:boneD', GEO.torus(6.6, 0.95, 5, 22), { r: [Math.PI / 2 - 0.3, 0, 0], p: [0, 32.2, 16.2] });
      A('head', 'p:boneD', GEO.torus(1.9, 0.5, 4, 14), { r: [-0.5, 0, 0], p: [0, 33, 22.6] });
      A('head', 'p:soul', GEO.sphere(1.6, 10, 8), { p: [0, 33, 22.7] });
      boneMandibles(A, 'head', 3, 23, 21, 8, 2.8);
      // 翅膀：前緣一根長骨（中間一個骨節）＋一根往後張的指骨，撐著破爛的翼膜
      for (const sx of [-1, 1]) for (const [k, y, z, L] of [['f', 31, 4, 46], ['b', 29, -6, 38]]) {
        const b = 'wg' + k + (sx < 0 ? 'L' : 'R');
        T.bone(b, 'body', [sx * 6, y, z]);
        const root = [sx * 6, y, z], tip = [sx * (6 + L), y + 10, z - L * 0.55], mid = [sx * (6 + L * 0.55), y + 12, z - L * 0.1];
        const back = [sx * (6 + L * 0.5), y - 2, z - L * 0.75], inner = [sx * 8, y - 1, z - L * 0.4];
        A(b, 'p:bone', strand([root, mid, tip], s => 2.4 * (1 - s * 0.75) + 0.3, s => 2 * (1 - s * 0.7) + 0.3, { out: [0, 1, 0], along: 8, around: 5 }));
        A(b, 'p:bone', strand([mid, vMix(mid, back, 0.5), back], taper(1.6, 0.9), taper(1.3, 0.9), { out: [0, 1, 0], along: 5, around: 4 }));
        if (GQ.level >= 2) A(b, 'p:boneD', GEO.sphere(1.6, 8, 6), { p: mid });
        tatter(A, b, [root, mid, tip], [inner, back, tip], 7, 3, k === 'f' ? 11 + sx : 21 + sx, 0.12);
      }
      const legs = boneLegs(T, A, [[6, 0.6], [-2, 0], [-10, -0.6]], 15, 9, 13, 18, 2.3);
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
