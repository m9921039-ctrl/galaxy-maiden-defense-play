'use strict';
/* =========================================================
 *  星娘防線 — three/monsters3d.js
 *  噬星蟲群（原創設計）：生化甲殼、發光囊袋、多節足
 *  模型單位：標準體型半徑 ≈ 20，面向 +z；地面單位腳在 y=0，飛行單位以 y=0 為中心
 * ========================================================= */

const _monMats = {};
/** 怪物的邊緣光：表面越側向鏡頭越亮（用自己的顏色），甲殼的輪廓更立體、不像塑膠；所有怪物材質共用同一個著色器程式 */
const MON_RIM_U = { value: 0.42 };
function monRim(m) {
  m._obc = sh => {
    sh.uniforms.uMonRim = MON_RIM_U;
    sh.fragmentShader = 'uniform float uMonRim;\n' + sh.fragmentShader.replace('#include <aomap_fragment>', [
      '{ float rimF = 1.0 - clamp( dot( normal, geometry.viewDir ), 0.0, 1.0 );',
      '  reflectedLight.indirectDiffuse += diffuseColor.rgb * uMonRim * rimF * rimF * rimF; }',
      '#include <aomap_fragment>'].join('\n'));
  };
  m._key = 'monPal';
  return m;
}
function monsterMaterials(si) {
  if (_monMats[si]) return _monMats[si];
  const P = STAGES[si].mpal;
  const colors = {
    shell: P.shell, light: P.light, dark: P.dark, flesh: P.flesh, claw: P.claw, glow: P.glow, eye: P.eye,
    membrane: P.membrane, metal: '#7a8094', metalD: '#3a3e4a', black: '#140a12', gore: shade(P.flesh, -0.35),
    spot: shade(P.light, 0.25), teeth: '#f2ead6', rust: '#8a5a34', cockpit: P.glow,
    bone: '#ddd1b6', boneD: '#8a7d68', steel: '#c4cad8', soul: shade(P.glow, 0.35), brass: '#c89a4a',
  };
  const pal = makePaletteTextures(MON_SWATCH, colors, MON_EMISSIVE);
  const base = { map: pal.map, emissiveMap: pal.emap, emissive: 0xffffff, emissiveIntensity: 1.15, shininess: 70, specular: 0x5a5a5a, side: THREE.DoubleSide };
  const m = {
    pal: monRim(new THREE.MeshPhongMaterial(base)),
    membrane: new THREE.MeshPhongMaterial({ color: new THREE.Color(P.membrane), transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false, shininess: 40, specular: 0x444444 }),
    energy: energyMaterial(P.glow, 0.55),
    ghost: energyMaterial(colors.soul, 0.42), // 骸骨幽影的魂火光暈、尾焰（半透明、疊加發光）
  };
  m.cloak = {
    pal: monRim(new THREE.MeshPhongMaterial(Object.assign({}, base, { transparent: true, opacity: 0.2, depthWrite: false }))),
    membrane: m.membrane, energy: m.energy, ghost: energyMaterial(colors.soul, 0.1),
  };
  m.seen = {
    pal: monRim(new THREE.MeshPhongMaterial(Object.assign({}, base, { transparent: true, opacity: 0.78 }))),
    membrane: m.membrane, energy: m.energy, ghost: m.ghost,
  };
  _monMats[si] = m;
  return m;
}

/* ---------- 共用部件 ---------- */
/** 三維點運算（模型座標 [x, y, z]）：a + b×k、a 到 b 的內插 */
const vAdd = (a, b, k) => { k = k === undefined ? 1 : k; return [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]; };
const vMix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
/** 節肢腳：大腿是中段鼓起的紡錘形，膝蓋有淺色關節，小腿往外微彎、越往下越細，腳尖是爪（高畫質小腿多一根倒刺） */
function addLeg(T, A, name, sx, hip, a, L1, L2, r, mat, parent) {
  const dx = sx * Math.cos(a), dz = Math.sin(a);
  const knee = [hip[0] + dx * L1 * 0.8, hip[1] + L1 * 0.5, hip[2] + dz * L1 * 0.8];
  const foot = [knee[0] + dx * L2 * 0.45, 0.4, knee[2] + dz * L2 * 0.45];
  const up = T.bone(name, parent || 'body', hip);
  const kn = T.bone(name + 'k', name, knee);
  const mid = [lerp(hip[0], knee[0], 0.5), lerp(hip[1], knee[1], 0.5) + r * 0.35, lerp(hip[2], knee[2], 0.5)];
  A(name, mat || 'p:shell', strand([hip, mid, knee], s => r * 2 * (0.8 + 0.5 * Math.sin(Math.PI * s)), s => r * 2 * (0.75 + 0.4 * Math.sin(Math.PI * s)), { out: [0, 1, 0], along: 6, around: 6 }));
  const shin = [lerp(knee[0], foot[0], 0.42) + dx * r * 0.7, lerp(knee[1], foot[1], 0.42) + r * 0.3, lerp(knee[2], foot[2], 0.42) + dz * r * 0.7];
  A(name + 'k', mat || 'p:dark', strand([knee, shin, foot], s => r * 1.65 * (1 - 0.7 * s) + 0.15, s => r * 1.45 * (1 - 0.7 * s) + 0.15, { out: [dx, 0, dz], along: 6, around: 5 }));
  A(name + 'k', 'p:claw', spike(r * 0.38, [foot[0], foot[1] + 1.6, foot[2]], [foot[0] + dx * 1.4, 0, foot[2] + dz * 1.4], 5));
  if (GQ.level >= 2) A(name, 'p:light', GEO.sphere(r * 0.82, sg(8, 5), sg(6, 4)), { p: knee }); // 低畫質不畫（小腿的根部會蓋住大腿的接口）
  if (GQ.level >= 3) A(name + 'k', 'p:claw', spike(r * 0.32, shin, [shin[0] + dx * r * 0.3, shin[1] + r * 1.9, shin[2] + dz * r * 0.3 - r * 1.1], 4));
  return { up, kn, sx, phase: 0 };
}
/** 六足 / 八足 / 四足：rows = [[z, 前傾角], ...]；legFn 換成別種造型的腳（mechLeg / boneLeg，參數與骨骼跟 addLeg 一樣） */
function addLegs(T, A, rows, hipY, hipX, L1, L2, r, gait, legFn) {
  const legs = [];
  rows.forEach((row, i) => {
    for (const sx of [-1, 1]) {
      const L = (legFn || addLeg)(T, A, 'lg' + i + (sx < 0 ? 'l' : 'r'), sx, [sx * hipX, hipY, row[0]], row[1], L1, L2, r);
      L.phase = gait === 'quad' ? ((i + (sx > 0 ? 1 : 0)) % 2) * Math.PI : ((i + (sx > 0 ? 1 : 0)) % 2) * Math.PI;
      legs.push(L);
    }
  });
  return legs;
}
function legAnim(P, legs, ph, sw, lf) {
  for (const L of legs) {
    const p = ph + L.phase;
    const s = Math.sin(p) * sw, l = Math.max(0, Math.cos(p)) * lf;
    P.r[L.up * 3 + 1] = -L.sx * s;
    P.r[L.up * 3 + 2] = L.sx * l;
    P.r[L.kn * 3 + 2] = -L.sx * l * 0.5;
  }
}
/** 眼睛：黑亮的眼球＋發光的瞳孔（偏外、偏上、偏前），看起來有神；極低畫質只畫發光的球 */
function eyes(A, bone, pts, r) {
  for (const p of pts) {
    if (GQ.level < 1) { A(bone, 'p:eye', GEO.sphere(r, 8, 6), { p }); continue; }
    A(bone, 'p:black', GEO.sphere(r, sg(10, 6), sg(8, 5)), { p });
    A(bone, 'p:eye', GEO.sphere(r * 0.46, 6, 4), { p: [p[0] + Math.sign(p[0]) * r * 0.22, p[1] + r * 0.3, p[2] + r * 0.66] });
  }
}
/** 觸角：從頭頂往前上方彎的細鬚，高畫質尖端有發光小珠 */
function antennae(A, bone, x, y, z, len) {
  if (GQ.level < 1) return;
  for (const sx of [-1, 1]) {
    const tip = [sx * (x + len * 0.55), y + len * 0.62, z + len * 0.5];
    A(bone, 'p:claw', strand([[sx * x, y, z], [sx * (x + len * 0.25), y + len * 0.5, z + len * 0.2], tip], taper(Math.max(0.5, len * 0.09), 0.5), taper(Math.max(0.5, len * 0.09), 0.5), { out: [0, 1, 0], along: 5, around: 4 }));
    if (GQ.level >= 2) A(bone, 'p:glow', GEO.sphere(Math.max(0.45, len * 0.07), 6, 4), { p: tip });
  }
}
/** 腹部的環節：沿著橢球體（中心 c、半徑 rx / ry / rz）在幾個 z 位置畫一圈深色的細環（中畫質以上） */
function bands(A, bone, c, rx, ry, rz, zs, mat) {
  if (GQ.level < 2) return;
  for (const z of zs) {
    const t = (z - c[2]) / rz;
    if (Math.abs(t) >= 0.94) continue;
    const k = Math.sqrt(1 - t * t) * 1.015;
    A(bone, mat || 'p:dark', GEO.torus(1, 0.075, 3, sg(20, 10)), { s: [rx * k, ry * k, 1], p: [c[0], c[1], z] });
  }
}
function mandibles(A, bone, x, y, z, len, w) {
  for (const sx of [-1, 1]) {
    A(bone + (sx < 0 ? 'L' : 'R'), 'p:claw', strand([[sx * x, y, z], [sx * (x + len * 0.35), y - 0.3, z + len * 0.55], [sx * x * 0.3, y - 0.6, z + len]], taper(w, 0.9), taper(w * 0.6, 0.8), { out: [0, 1, 0], along: 6, around: 5 }));
  }
}
function blade(pts, w, th) { return strand(pts, s => w * Math.sin(Math.PI * Math.min(1, 0.12 + s * 0.88)) + 0.2, s => th * (1 - 0.7 * s) + 0.2, { out: [1, 0, 0], along: 10, around: 6 }); }
/** 背甲：一片片往後疊的甲片；中畫質以上每片下緣有一圈深色的邊，看得出層次 */
function plateRow(A, bone, n, z0, z1, y0, y1, w0, w1, mat) {
  for (let k = 0; k < n; k++) {
    const t = n > 1 ? k / (n - 1) : 0, w = lerp(w0, w1, t), y = lerp(y0, y1, t), z = lerp(z0, z1, t);
    A(bone, mat || 'p:light', GEO.ellipsoid(w, 2.2, 3.6, 12, 8), { r: [0.28, 0, 0], p: [0, y, z] });
    if (GQ.level >= 2) A(bone, 'p:dark', GEO.ellipsoid(w * 1.07, 1.5, 3.95, sg(12, 8), 4), { r: [0.28, 0, 0], p: [0, y - 0.85, z - 0.3] });
  }
}
function spineRow(A, bone, n, z0, z1, y0, y1, len, r) {
  if (GQ.level < 1) n = Math.ceil(n / 2);
  for (let k = 0; k < n; k++) {
    const t = n > 1 ? k / (n - 1) : 0, z = lerp(z0, z1, t), y = lerp(y0, y1, t);
    A(bone, 'p:claw', spike(r, [0, y - 1, z], [0, y + len * (1 - t * 0.4), z - len * 0.6], 6));
  }
}

/* ---------- 各怪物 ---------- */
const MONSTER_BUILD = {
  skitter(T, A) {
    T.unit = 20;
    T.bone('body', 'root', [0, 8, 0]); T.bone('head', 'body', [0, 8.5, 8]);
    T.bone('headL', 'head', [-2, 7, 13]); T.bone('headR', 'head', [2, 7, 13]);
    A('body', 'p:shell', GEO.ellipsoid(7, 5.4, 9.5), { p: [0, 8.5, -7] });
    plateRow(A, 'body', 3, -3.5, -11, 13, 11.6, 6.4, 4.6);
    A('body', 'p:glow', GEO.sphere(2.6, 10, 8), { p: [0, 8.5, -16] });
    A('body', 'p:shell', GEO.ellipsoid(5.6, 4.6, 5.8), { p: [0, 8.8, 2] });
    for (const sx of [-1, 1]) A('body', 'p:claw', spike(1.3, [sx * 2, 11.5, 2], [sx * 4.5, 17.5, -4]));
    A('head', 'p:shell', GEO.ellipsoid(4.6, 3.8, 4.8), { p: [0, 8.2, 9.5] });
    eyes(A, 'head', [[-2.3, 9.6, 13], [2.3, 9.6, 13]], 1.05);
    mandibles(A, 'head', 2, 7, 13, 6, 2.2);
    antennae(A, 'head', 1.6, 11, 12, 7);
    bands(A, 'body', [0, 8.5, -7], 7, 5.4, 9.5, [-3.5, -8, -12.5]);
    const legs = addLegs(T, A, [[4, 0.7], [1, 0], [-2, -0.7]], 8, 4, 6.5, 9, 1.1);
    T.anim = (P, s) => {
      const ph = s.walk * 9 + s.t * 2;
      legAnim(P, legs, ph, 0.38, 0.35);
      P.p[T.boneIdx.body * 3 + 1] = Math.abs(Math.sin(ph)) * 0.6;
      const m = Math.sin(s.t * 9) * 0.25;
      P.r[T.boneIdx.headL * 3 + 1] = m; P.r[T.boneIdx.headR * 3 + 1] = -m;
    };
  },
  broodling(T, A) {
    T.unit = 20;
    T.bone('body', 'root', [0, 7, 0]);
    A('body', 'p:flesh', GEO.ellipsoid(6.5, 5, 9), { p: [0, 7.5, -5] });
    A('body', 'p:shell', GEO.ellipsoid(5, 4.2, 5.5), { p: [0, 7.5, 3] });
    A('body', 'p:glow', GEO.sphere(2.2, 8, 6), { p: [0, 10.5, -6] });
    eyes(A, 'body', [[-2, 8.5, 7.8], [2, 8.5, 7.8]], 1);
    for (const sx of [-1, 1]) A('body', 'p:claw', spike(1, [sx * 1.6, 7, 7.5], [sx * 0.6, 6.5, 12]));
    antennae(A, 'body', 1.3, 10, 7, 5);
    bands(A, 'body', [0, 7.5, -5], 6.5, 5, 9, [-2, -6, -10]);
    const legs = addLegs(T, A, [[3, 0.6], [-1, -0.2], [-4, -0.8]], 7, 3.5, 5.5, 8, 0.9);
    T.anim = (P, s) => { legAnim(P, legs, s.walk * 11 + s.t * 2, 0.4, 0.4); };
  },
  warrior(T, A) {
    T.unit = 22;
    T.bone('body', 'root', [0, 13, 0]); T.bone('head', 'body', [0, 17, 10]);
    T.bone('headL', 'head', [-2, 15, 15]); T.bone('headR', 'head', [2, 15, 15]);
    A('body', 'p:shell', GEO.ellipsoid(9, 7, 12.5), { p: [0, 13, -10] });
    plateRow(A, 'body', 4, -4, -17, 19.5, 16.5, 8, 5.5);
    spineRow(A, 'body', 5, -2, -18, 20, 17.5, 6, 1.1);
    for (const sx of [-1, 1]) A('body', 'p:glow', GEO.ellipsoid(1.2, 2.2, 5, 8, 6), { p: [sx * 8.4, 13.5, -10] });
    A('body', 'p:shell', GEO.ellipsoid(6.6, 6, 7.5), { r: [-0.35, 0, 0], p: [0, 15, 3] });
    A('body', 'p:dark', GEO.ellipsoid(6, 4, 10), { p: [0, 9.5, -6] });
    A('head', 'p:shell', GEO.ellipsoid(5, 4.6, 6.2), { p: [0, 17.5, 13] });
    for (const sx of [-1, 0, 1]) A('head', 'p:claw', spike(1.4, [sx * 2.5, 20.5, 11], [sx * 4.5, 26, 5]));
    eyes(A, 'head', [[-2.6, 18.6, 17.4], [2.6, 18.6, 17.4], [-1.4, 20, 16.5], [1.4, 20, 16.5]], 0.95);
    mandibles(A, 'head', 2, 15, 17, 6, 2.2);
    bands(A, 'body', [0, 13, -10], 9, 7, 12.5, [-4.5, -10, -15.5]);
    // 肩甲：鐮刃臂根部的淺色甲殼＋一根往後的棘
    for (const sx of [-1, 1]) {
      A('body', 'p:light', GEO.ellipsoid(3.4, 2.3, 3.9, sg(12, 8), sg(8, 5)), { r: [0.3, 0, -sx * 0.5], p: [sx * 5.8, 19.3, 7.4] });
      if (GQ.level >= 2) A('body', 'p:claw', spike(0.9, [sx * 6.6, 20.6, 6.6], [sx * 9.4, 24.2, 3.8], 5));
    }
    for (const sx of [-1, 1]) {
      const ab = sx < 0 ? 'armL' : 'armR';
      T.bone(ab, 'body', [sx * 5, 17, 8]);
      T.bone(ab + 'b', ab, [sx * 9.5, 21, 14]);
      A(ab, 'p:shell', rod(1.9, 1.6, [sx * 5, 17, 8], [sx * 9.5, 21, 14], 7));
      A(ab + 'b', 'p:claw', blade([[sx * 9.5, 21, 14], [sx * 11.5, 24, 21], [sx * 10, 17, 28], [sx * 6.5, 10, 25]], 5.5, 1.6));
      A(ab + 'b', 'p:shell', GEO.sphere(2.1, 8, 6), { p: [sx * 9.5, 21, 14] });
    }
    const legs = addLegs(T, A, [[0, 0.3], [-7, -0.5]], 12, 5.5, 9, 14, 1.4, 'quad');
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
    A('body', 'p:shell', GEO.ellipsoid(6.8, 6, 15), { p: [0, 15, -1] });
    A('body', 'p:shell', GEO.ellipsoid(7.8, 7.2, 7.5), { p: [0, 15.8, 8] });
    A('body', 'p:dark', GEO.ellipsoid(5.5, 3.5, 13), { p: [0, 11, 0] });
    // 棘背：左右成對、沿著背的弧線排列，越往後越短、往後斜（以前是交錯亂插的一叢）
    const topY = z => Math.max(15 + 6 * Math.sqrt(Math.max(0, 1 - ((z + 1) / 15) ** 2)), 15.8 + 7.2 * Math.sqrt(Math.max(0, 1 - ((z - 8) / 7.5) ** 2)));
    const n = GQ.level >= 2 ? 7 : 4;
    for (let k = 0; k < n; k++) {
      const t = k / (n - 1), z = lerp(9, -11, t), y = topY(z) - 0.8, h = 1 - t * 0.5;
      for (const sx of [-1, 1]) A('body', 'p:claw', spike(0.8, [sx * 1.9, y, z], [sx * (3.2 + 1.6 * h), y + 6.2 * h, z - 5], 5));
    }
    if (GQ.level >= 1) A('body', 'p:light', strand([[0, topY(11) - 0.3, 11], [0, topY(2) + 0.2, 2], [0, topY(-7) + 0.1, -7], [0, topY(-14) - 0.6, -14]], s => 2.6 * (1 - 0.5 * s), s => 1.3, { out: [0, 1, 0], along: 8, around: 5 })); // 背脊
    A('head', 'p:shell', GEO.ellipsoid(5, 4.4, 7.5), { p: [0, 17, 20] });
    eyes(A, 'head', [[-2.8, 18.4, 24], [2.8, 18.4, 24], [-3.4, 18.8, 21], [3.4, 18.8, 21]], 0.85);
    A('head', 'p:claw', spike(1.2, [-2, 15.5, 25], [-1, 14, 29.5]));
    A('head', 'p:claw', spike(1.2, [2, 15.5, 25], [1, 14, 29.5]));
    A('jaw', 'p:dark', GEO.ellipsoid(4, 1.8, 6.5), { p: [0, 13.5, 22] });
    for (const sx of [-1, 1]) A('jaw', 'p:teeth', spike(0.6, [sx * 2.4, 14.2, 26], [sx * 2.2, 16, 26.5], 4));
    A('tail1', 'p:shell', rod(2.6, 1.8, [0, 15, -14], [0, 14, -22], 7));
    A('tail2', 'p:shell', rod(1.8, 0.8, [0, 14, -22], [0, 15, -30], 7));
    A('tail2', 'p:glow', spike(1.4, [0, 15, -29], [0, 18, -34], 6));
    const legs = addLegs(T, A, [[8, 0.35], [-9, -0.45]], 14, 5.5, 10, 15, 1.4, 'quad');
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
    A('body', 'p:shell', GEO.ellipsoid(11, 7.5, 12), { p: [0, 10, 0] });
    A('body', 'p:flesh', GEO.ellipsoid(9.5, 4, 10.5), { p: [0, 6.5, 0] });
    A('body', 'p:light', GEO.ellipsoid(8, 3, 5), { r: [0.3, 0, 0], p: [0, 14.5, 6] });
    A('sac', 'p:glow', GEO.sphere(8.6, 18, 14), { s: [1, 0.85, 1.1], p: [0, 18, -4] });
    if (GQ.level >= 1) for (let k = 0; k < 3; k++) A('sac', 'p:dark', GEO.torus(8.2 - k * 1.2, 0.5, 3, 20), { r: [Math.PI / 2 + 0.6 - k * 0.6, 0, 0], p: [0, 18, -4] });
    // 酸囊表面的血管：從頂端往下分岔的深色細管
    if (GQ.level >= 2) for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU + 0.5, ca = Math.cos(a), sa = Math.sin(a);
      A('sac', 'p:dark', strand([[ca * 1.5, 25.2, -4 + sa * 1.6], [ca * 5.6, 23.6, -4 + sa * 6.2], [ca * 8, 20.4, -4 + sa * 8.9], [ca * 8.3, 17, -4 + sa * 9.3]], taper(0.9, 0.4), taper(0.6, 0.4), { center: [0, 18, -4], along: 6, around: 3 }));
    }
    for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; A('body', 'p:claw', spike(1.1, [Math.cos(a) * 9, 13, Math.sin(a) * 9 - 2], [Math.cos(a) * 12.5, 17, Math.sin(a) * 12 - 2])); }
    A('body', 'p:flesh', rod(2.6, 2, [0, 11, 10], [0, 13, 17], 10));
    A('body', 'p:claw', GEO.torus(2.3, 0.6, 4, 12), { p: [0, 13, 17] });
    A('body', 'p:glow', GEO.cyl(1.6, 1.6, 0.4, 10), { r: [Math.PI / 2, 0, 0], p: [0, 13, 17.3] });
    eyes(A, 'body', [[-4, 13, 10.5], [4, 13, 10.5]], 1.1);
    const legs = addLegs(T, A, [[6, 0.6], [0, 0], [-6, -0.6]], 8, 8.5, 6, 8, 1.3);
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
    A('belly', 'p:flesh', GEO.ellipsoid(13.5, 11, 15.5, 20, 16), { p: [0, 14, -6] });
    const n = GQ.level >= 2 ? 14 : 8;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU * 1.6, h = 0.3 + (k % 3) * 0.25;
      const x = Math.cos(a) * 12.6 * (1 - h * 0.3), y = 14 + h * 9, z = -6 + Math.sin(a) * 14 * (1 - h * 0.4);
      A('belly', 'p:glow', GEO.sphere(2.4, 8, 6), { p: [x, y, z] });
    }
    plateRow(A, 'belly', 3, 2, -14, 24.5, 22, 9, 6, 'p:shell');
    A('body', 'p:shell', GEO.ellipsoid(6.5, 5.5, 6.5), { p: [0, 10.5, 9] });
    A('body', 'p:shell', GEO.ellipsoid(4.6, 4, 5), { p: [0, 10, 15] });
    eyes(A, 'body', [[-2.2, 11.4, 18.8], [2.2, 11.4, 18.8]], 1.1);
    mandibles(A, 'head', 2, 9, 17, 5.5, 2);
    antennae(A, 'body', 1.6, 13, 17, 6);
    bands(A, 'belly', [0, 14, -6], 13.5, 11, 15.5, [1, -6, -13]);
    const legs = addLegs(T, A, [[10, 0.8], [6, 0.3], [2, -0.2], [-2, -0.7]], 10, 5, 8, 12, 1.05);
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
    for (const sx of [-1, 1]) {
      const g = new THREE.SphereGeometry(1, sg(18, 6), sg(12, 4), sx < 0 ? Math.PI : 0, Math.PI, 0, Math.PI);
      g.scale(8.2, 10, 19); g.translate(sx * 0.6, 17, -3);
      A('body', 'p:shell', g);
    }
    // 兩片甲殼中間的接縫：沿著殼的弧線發光（以前是一根直直的發光棒浮在背上）＋殼上的橫溝
    A('body', 'p:glow', strand([[0, 24.1, 11], [0, 27, 2], [0, 27.2, -6], [0, 25.5, -14], [0, 22.3, -19.5]], s => 1.3, s => 0.9, { out: [0, 1, 0], along: 10, around: 4 }));
    bands(A, 'body', [0, 17, -3], 8.8, 10, 19, [-13, -4, 5]);
    A('body', 'p:dark', GEO.ellipsoid(13, 5, 18), { p: [0, 10, -2] });
    A('body', 'p:light', GEO.ellipsoid(11.5, 8, 8.5), { r: [-0.25, 0, 0], p: [0, 18, 12] });
    if (GQ.level >= 2) {
      for (let k = 0; k < 10; k++) { const sx = k % 2 ? 1 : -1, z = -16 + (k >> 1) * 7; A('body', 'p:spot', GEO.sphere(1.4, 8, 6), { p: [sx * 9.5, 21 - Math.abs(z + 3) * 0.25, z] }); }
    }
    A('head', 'p:shell', GEO.ellipsoid(6.5, 5.5, 6.5), { p: [0, 14, 21] });
    A('head', 'p:claw', strand([[0, 17, 22], [0, 22, 29], [0, 31, 33], [0, 39, 30]], taper(7.5, 1), taper(6, 1), { out: [0, 0, 1], along: 10, around: 8 }));
    for (const sx of [-1, 1]) A('head', 'p:claw', strand([[sx * 4, 12, 24], [sx * 8, 11, 29], [sx * 9, 13, 34]], taper(3.2, 1), taper(3, 1), { out: [0, 1, 0], along: 7 }));
    eyes(A, 'head', [[-4, 15.5, 25.5], [4, 15.5, 25.5]], 1.2);
    const legs = addLegs(T, A, [[9, 0.6], [0, 0], [-10, -0.6]], 12, 9.5, 9, 12, 2.6);
    T.anim = (P, s) => {
      const ph = s.walk * 5 + s.t * 0.8;
      legAnim(P, legs, ph, 0.25, 0.2);
      P.r[T.boneIdx.body * 3 + 2] = Math.sin(ph) * 0.03;
      P.r[T.boneIdx.head * 3] = Math.sin(s.t * 1.5) * 0.05;
    };
  },
  shade(T, A) {
    T.unit = 22;
    T.bone('body', 'root', [0, 13, 0]);
    A('body', 'p:shell', GEO.ellipsoid(4.6, 4, 8.5), { p: [0, 13, 2] });
    A('body', 'p:shell', GEO.ellipsoid(4, 3.5, 7), { p: [0, 12, -8] });
    A('body', 'p:shell', GEO.ellipsoid(3.4, 3.2, 4.4), { p: [0, 14, 11.5] });
    eyes(A, 'body', [[-1.6, 15, 15.2], [1.6, 15, 15.2]], 0.9);
    // 頭冠：兩根往後掠的細角
    if (GQ.level >= 1) for (const sx of [-1, 1]) A('body', 'p:claw', strand([[sx * 1.4, 16.4, 12.4], [sx * 2.4, 18.6, 9], [sx * 3.2, 19.6, 5]], taper(1.1, 0.8), taper(0.9, 0.8), { out: [0, 1, 0], along: 5, around: 4 }));
    bands(A, 'body', [0, 13, 2], 4.6, 4, 8.5, [-2, 3]);
    let prev = 'body', pz = -14, py = 13;
    const segs = [[0, 18, -19], [0, 25, -20], [0, 31, -15], [0, 33, -8], [0, 31, -2]];
    segs.forEach((p, i) => {
      const b = 'tail' + i;
      T.bone(b, prev, [0, py, pz]);
      A(b, 'p:shell', GEO.ellipsoid(2.8 - i * 0.3, 2.8 - i * 0.3, 3.6), { p });
      if (GQ.level >= 2) A(b, 'p:claw', spike(0.55, [0, p[1] + 2.2 - i * 0.2, p[2]], [0, p[1] + 4.4 - i * 0.3, p[2] - 1.6], 4)); // 尾節上的小棘
      prev = b; py = p[1]; pz = p[2];
    });
    T.bone('sting', prev, [0, py, pz]);
    A('sting', 'p:glow', GEO.sphere(2, 10, 8), { p: [0, 30, 1] });
    A('sting', 'p:claw', spike(1, [0, 29, 2], [0, 25, 7]));
    for (const sx of [-1, 1]) {
      const ab = sx < 0 ? 'armL' : 'armR';
      T.bone(ab, 'body', [sx * 3.5, 14, 9]);
      A(ab, 'p:claw', blade([[sx * 3.5, 14, 9], [sx * 7.5, 17, 15], [sx * 6, 13, 23], [sx * 3, 9, 25]], 3.5, 1));
    }
    const legs = addLegs(T, A, [[3, 0.4], [-5, -0.5]], 12, 3.5, 9, 13, 0.9, 'quad');
    T.anim = (P, s) => {
      legAnim(P, legs, s.walk * 7 + s.t * 1.4, 0.4, 0.35);
      for (let i = 0; i < 5; i++) P.r[T.boneIdx['tail' + i] * 3] = Math.sin(s.t * 2.5 - i * 0.6) * 0.06;
      P.r[T.boneIdx.armL * 3] = Math.sin(s.t * 2) * 0.1; P.r[T.boneIdx.armR * 3] = -Math.sin(s.t * 2) * 0.1;
    };
  },
  regen(T, A) {
    T.unit = 22;
    const R = [7.2, 6.8, 6.3, 5.7, 5, 4.2], segZ = [10, 3, -4, -10.5, -16.5, -21.5];
    let prev = 'root';
    R.forEach((r, i) => {
      const b = 'seg' + i;
      T.bone(b, prev, [0, 7.2, segZ[i] + (i ? r * 0.6 : 0)]);
      A(b, 'p:shell', GEO.sphere(r, 14, 10), { s: [1, 0.92, 1.05], p: [0, 7.2, segZ[i]] });
      A(b, 'p:glow', GEO.torus(r * 0.95, 0.55, 3, 16), { p: [0, 7.2, segZ[i] - r * 0.55] });
      if (GQ.level >= 1) A(b, 'p:light', GEO.ellipsoid(r * 0.82, r * 0.3, r * 0.62, sg(12, 8), 5), { p: [0, 7.2 + r * 0.8, segZ[i] + r * 0.05] }); // 每一節背上的甲片
      if (i > 0 && GQ.level >= 1) for (const sx of [-1, 1]) A(b, 'p:claw', spike(0.9, [sx * r * 0.5, 7.2 + r * 0.7, segZ[i]], [sx * r * 0.8, 7.2 + r * 1.5, segZ[i] - 2], 5));
      if (i < 5) for (const sx of [-1, 1]) A(b, 'p:dark', spike(0.6, [sx * r * 0.8, 4, segZ[i]], [sx * r * 1.3, 0.3, segZ[i] + 1], 4));
      prev = b;
    });
    A('seg0', 'p:flesh', GEO.torus(4.6, 1.6, 6, 18), { p: [0, 7.2, 16.5] });
    A('seg0', 'p:black', GEO.cyl(3.6, 3.6, 0.5, 14), { r: [Math.PI / 2, 0, 0], p: [0, 7.2, 16.4] });
    const nt = GQ.level >= 2 ? 10 : 6;
    for (let k = 0; k < nt; k++) { const a = (k / nt) * TAU; A('seg0', 'p:teeth', spike(0.7, [Math.cos(a) * 4.6, 7.2 + Math.sin(a) * 4.6, 16.8], [Math.cos(a) * 2, 7.2 + Math.sin(a) * 2, 18.5], 4)); }
    const idx = R.map((_, i) => T.boneIdx['seg' + i] * 3);
    T.anim = (P, s) => {
      const ph = s.walk * 5 + s.t * 2;
      for (let i = 0; i < idx.length; i++) { P.r[idx[i] + 1] = Math.sin(ph - i * 0.9) * 0.22; P.p[idx[i] + 1] = Math.max(0, Math.sin(ph - i * 0.9)) * 0.8; }
    };
  },
  stinger(T, A) {
    T.unit = 18;
    T.bone('body', 'root', [0, 0, 0]);
    A('body', 'p:shell', GEO.sphere(3.6, 12, 10), { p: [0, 0, 9] });
    eyes(A, 'body', [[-2.3, 1, 11], [2.3, 1, 11]], 1.6);
    A('body', 'p:shell', GEO.ellipsoid(4, 3.6, 5), { p: [0, 0, 3] });
    A('body', 'p:shell', GEO.ellipsoid(3.4, 3, 9), { p: [0, -1, -7.5] });
    for (const z of [-4, -8, -12]) A('body', 'p:light', GEO.torus(2.9 - (z + 4) * -0.06, 0.6, 3, 14), { p: [0, -1, z] });
    A('body', 'p:claw', spike(1.4, [0, -1.5, -15], [0, -3, -21]));
    A('body', 'p:glow', GEO.sphere(1.6, 8, 6), { p: [0, -1.5, -15.5] });
    for (const sx of [-1, 1]) for (const [z, L, k] of [[4.5, 15, 'f'], [1.5, 12, 'b']]) {
      const b = 'w' + k + (sx < 0 ? 'l' : 'r');
      T.bone(b, 'body', [sx * 2.5, 2.4, z]);
      const g = leaf(L, 5.5, 0.4); g.rotateY(k === 'f' ? -0.25 : 0.35); if (sx < 0) mirrorX(g); g.translate(sx * 2.5, 2.4, z);
      A(b, 'membrane', g);
      // 翅脈：沿著翅膀長邊的兩條深色細脈（跟翅膀一起擺動）
      if (GQ.level >= 2) for (const vy of [0.9, -0.6]) {
        const v = strand([[0.5, 0, 0.45], [L * 0.42, vy * 1.5, 0.45], [L * 0.86, vy * 0.5, 0.45]], taper(0.42, 0.6), taper(0.3, 0.6), { out: [0, 0, 1], along: 5, around: 3 });
        v.rotateY(k === 'f' ? -0.25 : 0.35); if (sx < 0) mirrorX(v); v.translate(sx * 2.5, 2.4, z);
        A(b, 'p:dark', v);
      }
    }
    antennae(A, 'body', 1.1, 3.2, 11.6, 5);
    for (const sx of [-1, 1]) A('body', 'p:dark', rod(0.5, 0.3, [sx * 2, -2.5, 3], [sx * 3.5, -7, 5], 4));
    const W = ['wfl', 'wfr', 'wbl', 'wbr'].map(n => T.boneIdx[n] * 3);
    T.anim = (P, s) => {
      const f = Math.sin(s.t * 38) * 0.55;
      P.r[W[0] + 2] = f; P.r[W[1] + 2] = -f; P.r[W[2] + 2] = -f * 0.8; P.r[W[3] + 2] = f * 0.8;
      P.p[T.boneIdx.body * 3 + 1] = Math.sin(s.t * 4) * 0.8;
    };
  },
  jelly(T, A) {
    T.unit = 22;
    T.bone('bell', 'root', [0, 2, 0]);
    A('bell', 'membrane', GEO.lathe([[0.01, 15], [7, 14], [12.5, 10], [15.5, 4], [16, 0], [14.6, -1.2]], 26), { p: [0, 0, 0] });
    A('bell', 'p:flesh', GEO.lathe([[0.01, 9], [6, 8.5], [9, 5], [9.5, 1], [0.01, 1]], 18));
    const n = GQ.level >= 2 ? 9 : 5;
    for (let k = 0; k < n; k++) { const a = (k / n) * TAU; A('bell', 'p:glow', GEO.sphere(1.9, 8, 6), { p: [Math.cos(a) * 6, 7 + (k % 2) * 2.5, Math.sin(a) * 6] }); }
    A('bell', 'p:glow', GEO.sphere(3, 10, 8), { p: [0, 10, 0] });
    // 傘面的輻射管：沿著傘的弧度從頂端往傘緣的 8 條細肋（以前是傘緣一段一段的短弧，隔著半透明的傘看起來像亂插的棒子）
    const ribN = GQ.level >= 1 ? 8 : 4;
    for (let k = 0; k < ribN; k++) {
      const a = (k / ribN) * TAU + 0.2, ca = Math.cos(a), sa = Math.sin(a);
      A('bell', 'p:light', strand([[3.5, 14.9], [7.1, 14.1], [12.6, 10.1], [15.6, 4.1], [16.1, 0.2]].map(([r, y]) => [ca * r, y, sa * r]), s => 1.1 - 0.4 * s, s => 0.45, { center: [0, 4, 0], along: 8, around: 3 }));
    }
    // 中央垂下的口腕：四條扭轉的薄帶
    if (GQ.level >= 1) for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU + 0.8, ca = Math.cos(a), sa = Math.sin(a);
      A('bell', 'p:light', strand([[ca * 1.5, 1, sa * 1.5], [ca * 3.2 - sa * 1.5, -5, sa * 3.2 + ca * 1.5], [ca * 2 + sa * 1.8, -11, sa * 2 - ca * 1.8], [ca * 3.5, -16, sa * 3.5]], s => 3.4 * (1 - 0.6 * s) + 0.3, s => 0.5, { out: [ca, 0, sa], along: 8, around: 4 }));
    }
    A('bell', 'p:light', GEO.torus(15.3, 0.9, 4, 30), { r: [Math.PI / 2, 0, 0], p: [0, -0.4, 0] });
    const tent = [];
    const nt = GQ.level >= 1 ? 6 : 4;
    for (let k = 0; k < nt; k++) {
      const a = (k / nt) * TAU + 0.3, x = Math.cos(a) * 9, z = Math.sin(a) * 9;
      let prev = 'bell', y = -1, zz = z;
      for (let j = 0; j < 3; j++) {
        const b = 't' + k + '_' + j;
        T.bone(b, prev, [x * (1 - j * 0.1), y, zz]);
        const y2 = y - 7, z2 = zz - 3.5;
        A(b, 'p:flesh', rod(1.1 - j * 0.3, 0.85 - j * 0.25, [x * (1 - j * 0.1), y, zz], [x * (1 - (j + 1) * 0.1), y2, z2], sg(8, 5)));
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
  raptor(T, A) {
    T.unit = 22;
    T.bone('body', 'root', [0, 0, 0]); T.bone('neck', 'body', [0, 1, 8]); T.bone('tail', 'body', [0, 0, -10]);
    A('body', 'p:shell', GEO.ellipsoid(6, 5, 11), { p: [0, 0, 0] });
    plateRow(A, 'body', 3, 6, -6, 4.6, 4, 5, 3.6);
    A('body', 'p:dark', GEO.ellipsoid(4.5, 3, 9), { p: [0, -3, 0] });
    A('neck', 'p:shell', rod(2.6, 2.2, [0, 1, 8], [0, 3, 15], 8));
    A('neck', 'p:shell', GEO.ellipsoid(3.6, 3.2, 6), { p: [0, 3.5, 18] });
    A('neck', 'p:claw', spike(1.4, [0, 3, 22], [0, 1.5, 27]));
    A('neck', 'p:claw', spike(1.2, [0, 5.5, 16], [0, 9, 11]));
    eyes(A, 'neck', [[-2.2, 4.6, 20], [2.2, 4.6, 20]], 0.9);
    // 頭冠：兩根往後掠的骨刺；身體的環節
    if (GQ.level >= 1) for (const sx of [-1, 1]) A('neck', 'p:claw', strand([[sx * 1.6, 5.6, 18.5], [sx * 3, 7.4, 15], [sx * 4.2, 8, 11.5]], taper(1.1, 0.8), taper(0.8, 0.8), { out: [0, 1, 0], along: 5, around: 4 }));
    bands(A, 'body', [0, 0, 0], 6, 5, 11, [-6.5, -2, 2.5]);
    A('tail', 'p:shell', rod(2.4, 0.8, [0, 0, -10], [0, 1, -24], 7));
    A('tail', 'p:claw', spike(1.6, [0, 1, -22], [0, 2, -28]));
    for (const sx of [-1, 1]) {
      const b = sx < 0 ? 'wingL' : 'wingR';
      T.bone(b, 'body', [sx * 4.5, 2, 3]);
      const sh = [sx * 4.5, 2, 3], el = [sx * 15, 5, 6], wr = [sx * 26, 3, 2];
      A(b, 'p:claw', rod(1.3, 1, sh, el, 6)); A(b, 'p:claw', rod(1, 0.7, el, wr, 6));
      const tips = [[sx * 34, 1, -6], [sx * 28, 0, -12], [sx * 18, 0, -12]];
      for (const tp of tips) A(b, 'p:claw', rod(0.6, 0.25, wr, tp, 4));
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

  /* ===== 首領 ===== */
  scythelord(T, A) {
    T.unit = 30;
    T.bone('body', 'root', [0, 17, 0]); T.bone('head', 'body', [0, 24, 12]); T.bone('core', 'body', [0, 20, 11]);
    T.bone('headL', 'head', [-2.5, 21, 18]); T.bone('headR', 'head', [2.5, 21, 18]);
    A('body', 'p:shell', GEO.ellipsoid(11, 9, 16), { p: [0, 17, -13] });
    plateRow(A, 'body', 5, -4, -24, 25.5, 21, 10, 6.5);
    spineRow(A, 'body', 7, -2, -25, 26, 22, 9, 1.6);
    for (const sx of [-1, 1]) for (const z of [-8, -16]) A('body', 'p:glow', GEO.ellipsoid(1.4, 2.6, 4.5, 8, 6), { p: [sx * 10.4, 18, z] });
    A('body', 'p:shell', GEO.ellipsoid(8.5, 8.5, 9), { r: [-0.4, 0, 0], p: [0, 20, 3] });
    A('body', 'p:dark', GEO.ellipsoid(8, 5, 14), { p: [0, 12, -8] });
    A('core', 'p:glow', GEO.sphere(4.6, 14, 10), { p: [0, 20, 11] });
    A('body', 'p:light', GEO.torus(5.4, 1.1, 4, 18), { p: [0, 20, 12] });
    A('head', 'p:shell', GEO.ellipsoid(6.5, 6, 7.5), { p: [0, 24.5, 16] });
    for (let k = 0; k < 5; k++) {
      const a = lerp(-0.9, 0.9, k / 4);
      A('head', 'p:claw', strand([[Math.sin(a) * 4, 28, 14], [Math.sin(a) * 9, 35, 10], [Math.sin(a) * 12, 40, 4]], taper(2.6, 1), taper(2.2, 1), { out: [Math.sin(a), 0, -1], along: 7 }));
      A('head', 'p:glow', GEO.sphere(1.3, 8, 6), { p: [Math.sin(a) * 12, 40, 4] }); // 頭冠尖端發光
    }
    eyes(A, 'head', [[-3, 25.6, 22], [3, 25.6, 22], [-1.7, 27.3, 21.3], [1.7, 27.3, 21.3]], 1.2);
    mandibles(A, 'head', 2.5, 21, 18, 7, 2.6);
    bands(A, 'body', [0, 17, -13], 11, 9, 16, [-6, -13, -20]);
    // 上臂的肩甲（帶一根往後的棘）與胸口核心外圈的小突起
    for (const sx of [-1, 1]) {
      A('body', 'p:light', GEO.ellipsoid(4.4, 3, 5, sg(14, 8), sg(10, 5)), { r: [0.3, 0, -sx * 0.55], p: [sx * 8, 27, 8.4] });
      A('body', 'p:claw', spike(1.3, [sx * 9.4, 28.6, 7.6], [sx * 13.6, 33.4, 3.4], 5));
    }
    if (GQ.level >= 2) for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; A('body', 'p:claw', spike(0.6, [Math.cos(a) * 4.6, 20 + Math.sin(a) * 4.6, 11.8], [Math.cos(a) * 6.4, 20 + Math.sin(a) * 6.4, 12.6], 4)); }
    for (const sx of [-1, 1]) for (const [lvl, y, z] of [['u', 24, 9], ['d', 18, 9]]) {
      const ab = 'arm' + lvl + (sx < 0 ? 'L' : 'R');
      T.bone(ab, 'body', [sx * 7, y, z]);
      T.bone(ab + 'b', ab, [sx * 13, y + 5, z + 7]);
      A(ab, 'p:shell', rod(2.4, 2, [sx * 7, y, z], [sx * 13, y + 5, z + 7], 7));
      const bp = [[sx * 13, y + 5, z + 7], [sx * 16, y + 9, z + 16], [sx * 14, y + 1, z + 25], [sx * 9, y - 7, z + 22]];
      A(ab + 'b', 'p:claw', blade(bp, 7, 2));
      // 鐮刃中間一道發光的紋路（比刀身厚一點，兩面都看得到）：鐮刃領主的招牌，跟一般的鐮刃戰蟲分得出來
      A(ab + 'b', 'p:glow', strand(bp, s => 1.7 * Math.sin(Math.PI * Math.min(1, 0.12 + s * 0.88)) + 0.15, s => 2 * (1 - 0.7 * s) + 0.6, { out: [1, 0, 0], along: 10, around: 6 }));
      A(ab + 'b', 'p:glow', GEO.sphere(1.6, 8, 6), { p: [sx * 13, y + 5, z + 7] });
    }
    const legs = addLegs(T, A, [[2, 0.5], [-7, 0], [-15, -0.6]], 15, 7.5, 12, 17, 2.1);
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
    A('head', 'p:shell', GEO.ellipsoid(11.5, 10, 13, 20, 14), { p: [0, 11, 0] });
    plateRow(A, 'head', 3, 6, -8, 20.5, 19.5, 9, 8);
    A('head', 'p:black', GEO.cyl(7, 5, 3, 16), { r: [Math.PI / 2, 0, 0], p: [0, 11, 11.5] });
    A('head', 'p:glow', GEO.sphere(3.2, 10, 8), { p: [0, 11, 11] });
    const nt = GQ.level >= 2 ? 12 : 7;
    for (let k = 0; k < nt; k++) { const a = (k / nt) * TAU; A('head', 'p:teeth', spike(0.8, [Math.cos(a) * 6.5, 11 + Math.sin(a) * 6.5, 12], [Math.cos(a) * 3.5, 11 + Math.sin(a) * 3.5, 14], 4)); }
    eyes(A, 'head', [[-6, 15, 9], [6, 15, 9], [-7.5, 12.5, 7], [7.5, 12.5, 7], [-4, 17.5, 8], [4, 17.5, 8]], 1.1);
    // 頭頂一圈往後彎的冠刺
    const nc = GQ.level >= 2 ? 7 : 4;
    for (let k = 0; k < nc; k++) {
      const a = lerp(-1.25, 1.25, k / (nc - 1)), sa = Math.sin(a), ca = Math.cos(a);
      A('head', 'p:claw', strand([[sa * 8, 11 + ca * 8.4, -2], [sa * 10.5, 11 + ca * 11.5, -6], [sa * 11, 11 + ca * 13, -11]], taper(2.2, 1), taper(1.8, 1), { out: [sa, ca, 0], along: 5, around: 4 }));
    }
    const jaw = (b, root, dir) => A(b, 'p:claw', strand([root, [root[0] + dir[0] * 4, root[1] + dir[1] * 4, root[2] + 7], [root[0] + dir[0] * 2, root[1] + dir[1] * 2, root[2] + 14], [root[0] - dir[0] * 2, root[1] - dir[1] * 2, root[2] + 18]], s => 5.5 * Math.pow(1 - s, 0.8) + 0.2, s => 3 * (1 - 0.6 * s), { out: [dir[0], dir[1], 0], along: 8 }));
    jaw('jawU', [0, 15, 10], [0, 1]); jaw('jawL', [-5, 8, 10], [-0.87, -0.5]); jaw('jawR', [5, 8, 10], [0.87, -0.5]);
    T.anim = (P, s) => {
      const o = 0.25 + Math.sin(s.t * 3) * 0.22;
      P.r[T.boneIdx.jawU * 3] = -o; P.r[T.boneIdx.jawL * 3 + 1] = -o * 0.8; P.r[T.boneIdx.jawR * 3 + 1] = o * 0.8;
      P.r[T.boneIdx.jawL * 3] = o * 0.4; P.r[T.boneIdx.jawR * 3] = o * 0.4;
    };
  },
  wyrmSeg(T, A) {
    T.unit = 24;
    A('root', 'p:shell', GEO.ellipsoid(10, 9, 7, 18, 12), { p: [0, 10, 0] });
    A('root', 'p:light', GEO.ellipsoid(8.5, 3, 6, 14, 8), { p: [0, 17.5, 0] });
    A('root', 'p:dark', GEO.ellipsoid(8.6, 5, 6.5), { p: [0, 5, 0] });
    for (const sx of [-1, 1]) {
      A('root', 'p:claw', spike(1.4, [sx * 3, 18.5, 0], [sx * 5, 25, -3]));
      A('root', 'p:glow', GEO.ellipsoid(1, 2.2, 3, 6, 6), { p: [sx * 9.8, 10.5, 0] });
      A('root', 'p:dark', spike(0.8, [sx * 8, 4, 0], [sx * 11, 0.2, 1], 4));
    }
  },
  /**
   * 霜淵巨鯨：在冰環中游弋的空中巨鯨。流線形的鯨身（圓鈍的頭、最粗在胸口、往尾巴收細，截面上下扁），背部甲殼色、腹部淺色＋喉腹褶；
   * 沿著頭側往眼睛彎上去的嘴線、四隻眼（兩大兩小）、頭頂的噴氣孔與一圈冰晶冠；背上一排往後掠、越往尾巴越小的六角冰晶（兩側白色的霜晶）；
   * 側腹的極光霜紋；座頭鯨式的長胸鰭（前緣厚、有瘤狀突起，後面是半透明的鰭膜、白色鰭條、扇貝狀的後緣掛著冰晶）；新月形的尾鰭（後緣發光）
   */
  leviathan(T, A) {
    T.unit = 30;
    T.bone('body', 'root', [0, 0, 0]);
    const mid = GQ.level >= 1, hi = GQ.level >= 2, FL = 0.68; // FL：截面的高寬比（上下扁一點）
    // 側面輪廓 [半徑, z]（尾→吻），平滑曲線取樣；lathe 繞 y 軸旋轉後轉成沿 z 軸、再壓扁 y（角度 0 在正下方）
    const prof = new THREE.SplineCurve([[4.6, -24], [6.7, -18], [9.9, -10], [12.6, -2], [13.6, 6], [12.9, 14], [11.2, 20], [8.3, 25], [4.8, 28.3], [0.01, 29.9]]
      .map(([r, z]) => new THREE.Vector2(r, z))).getPoints(sg(26, 12));
    const PR = prof.map(v => [v.y, v.x]).sort((a, b) => a[0] - b[0]);
    const rAt = z => { for (let i = 1; i < PR.length; i++) if (z <= PR[i][0]) return lerp(PR[i - 1][1], PR[i][1], (z - PR[i - 1][0]) / Math.max(1e-6, PR[i][0] - PR[i - 1][0])); return 0; };
    /** 身體表面上的點：deg = 從正上方量的角度（90 = 側面、180 = 正下方），sx = 左右，out = 往外浮一點（比例） */
    const surf = (sx, z, deg, out) => { const a = deg * Math.PI / 180, r = rAt(z) * (1 + (out || 0)); return [sx * r * Math.sin(a), r * FL * Math.cos(a), z]; };
    const lathe = (pts, n, a0, len) => { const g = new THREE.LatheGeometry(pts, sg(n, 6), a0 || 0, len === undefined ? TAU : len); g.rotateX(Math.PI / 2); g.scale(1, FL, 1); return g; };
    /** 六角冰晶：從 a 長到 b（柱身＋尖端） */
    const crystal = (bone, mat, r, a, b) => { const m = vMix(a, b, 0.68); A(bone, mat, rod(r * 0.88, r, a, m, 6)); A(bone, mat, spike(r * 0.88, m, b, 6)); };
    A('body', 'p:shell', lathe(prof, 26));
    // 淺色的腹部（下面 136°，從胸鰭後面到下巴）＋喉腹褶：從下巴往後的一道道細溝（中畫質以上）
    A('body', 'p:light', lathe(prof.filter(v => v.y > -15).map(v => new THREE.Vector2(v.x * 1.012, v.y)), 12, -1.19, 2.38));
    if (hi) for (const d of [-44, -28, -12, 12, 28, 44]) {
      const z1 = 4 - Math.abs(d) * 0.12;
      A('body', 'p:shell', strand([27.6, 23, 17, 11, z1].map(z => surf(1, z, 180 + d, 0.02)), () => 0.55, () => 0.32, { out: [0, -1, 0], along: 8, around: 4 }));
    }
    // 頭：沿著頭側往眼睛彎上去的嘴線、四隻眼、頭頂兩個噴氣孔
    for (const sx of [-1, 1]) A('body', 'p:black', strand([[29.4, 152], [27.8, 124], [23.5, 109], [18.5, 104], [14.6, 100]].map(([z, d]) => surf(sx, z, d, 0.025)), s => 0.95 - s * 0.35, () => 0.5, { out: [sx, 0, 0], along: 9, around: 4 }));
    eyes(A, 'body', [surf(-1, 15.2, 88, 0.03), surf(1, 15.2, 88, 0.03)], 1.75);
    if (mid) eyes(A, 'body', [surf(-1, 11.4, 71, 0.03), surf(1, 11.4, 71, 0.03)], 1.05);
    for (const sx of [-1, 1]) A('body', 'p:dark', GEO.ellipsoid(0.72, 0.4, 1.35, 8, 5), { r: [0, sx * 0.2, 0], p: vAdd(surf(sx, 17.2, 7, 0.0), [0, 0.12, 0]) });
    // 冰晶冠：額頭上往後上方張開的一圈冰晶（中間最高）
    for (const [x, len, tilt] of (mid ? [[0, 9.5, 0], [-2.6, 7.2, -0.35], [2.6, 7.2, 0.35], [-4.8, 4.8, -0.7], [4.8, 4.8, 0.7]] : [[0, 9, 0], [-3, 6, -0.4], [3, 6, 0.4]])) {
      const base = surf(Math.sign(x) || 1, 19.6, Math.abs(x) * 4.5, -0.02);
      crystal('body', 'p:glow', 1.15, base, [base[0] + Math.sin(tilt) * len * 0.75, base[1] + len * 0.78, base[2] - len * 0.62]);
    }
    // 背上的冰晶：沿著背脊一排往後掠、越往尾巴越小；較大的兩側配白色的霜晶
    const nd = hi ? 8 : mid ? 6 : 4;
    for (let k = 0; k < nd; k++) {
      const t = k / (nd - 1), z = lerp(12.5, -17, t), len = lerp(10.5, 3.6, t) * (k % 2 ? 0.82 : 1), base = surf(1, z, 0, -0.04);
      crystal('body', 'p:glow', lerp(1.35, 0.75, t), base, [0, base[1] + len * 0.82, z - len * 0.6]);
      if (mid && k % 2 === 0 && t < 0.8) for (const sx of [-1, 1]) {
        const b2 = surf(sx, z - 1.2, 26, -0.03), l2 = len * 0.48;
        crystal('body', 'p:claw', lerp(0.75, 0.5, t), b2, [b2[0] + sx * l2 * 0.45, b2[1] + l2 * 0.7, b2[2] - l2 * 0.55]);
      }
    }
    // 側腹的極光霜紋：兩道發光的波浪細紋＋一排光點
    if (mid) for (const sx of [-1, 1]) {
      A('body', 'p:glow', strand([[12, 66], [6, 61], [0, 66], [-6, 62], [-12, 67], [-17, 63]].map(([z, d]) => surf(sx, z, d, 0.022)), s => 0.75 * (1 - 0.55 * s) + 0.2, () => 0.32, { out: [sx, 0.4, 0], along: 12, around: 4 }));
      A('body', 'p:glow', strand([[4, 113], [-1, 109], [-6, 113], [-11, 110]].map(([z, d]) => surf(sx, z, d, 0.022)), s => 0.55 * (1 - 0.5 * s) + 0.15, () => 0.28, { out: [sx, -0.3, 0], along: 8, around: 4 }));
      if (hi) for (let k = 0; k < 5; k++) A('body', 'p:glow', GEO.sphere(0.48, 6, 4), { p: surf(sx, 9 - k * 5.2, 47 + (k % 2) * 6, 0.03) });
    }
    // 胸鰭：座頭鯨式的長鰭。前緣厚（甲殼色、前面一排瘤狀突起、上面一道發光細紋），後面是半透明的鰭膜＋白色鰭條，
    // 扇貝狀的後緣掛著冰晶；骨骼在鰭根（拍動）
    for (const sx of [-1, 1]) {
      const b = sx < 0 ? 'wingL' : 'wingR';
      T.bone(b, 'body', [sx * 11.5, -2, 8]);
      const le = [[12.2, -2, 12.4], [24, -2.6, 10.6], [38, -2.2, 4.2], [51.5, -1.2, -4.4], [60, -0.6, -9.4]].map(([x, y, z]) => [sx * x, y, z]);
      A(b, 'p:shell', strand(le, s => 4.6 * (1 - 0.78 * s) + 0.25, s => 2.6 * (1 - 0.7 * s) + 0.3, { out: [0, 1, 0], along: 14, around: 6 }));
      const edge = [[60, -9.6], [55.5, -11.4], [50, -9.4], [45.5, -12.2], [39.5, -9.6], [34, -12.4], [27.5, -9.4], [21.5, -11.2], [15.5, -6.4], [12.2, 0.5]];
      const mem = GEO.shape([[12.2, 12.4], [24, 10.6], [38, 4.2], [51.5, -4.4]].concat(edge), 0.5);
      mem.rotateX(Math.PI / 2); if (sx < 0) mirrorX(mem); mem.translate(0, -1.7, 0);
      A(b, 'membrane', mem);
      if (mid) for (const i of hi ? [1, 3, 5, 7] : [1, 5]) {
        const [x2, z2] = edge[i];
        A(b, 'p:claw', strand([[sx * 14, -1.5, 7], [sx * lerp(14, x2, 0.55), -1.45, lerp(7, z2, 0.55) + 1.2], [sx * x2, -1.6, z2]], taper(1.05, 0.8), taper(0.7, 0.8), { out: [0, 1, 0], along: 6, around: 4 }));
      }
      if (mid) A(b, 'p:glow', strand(le.slice(0, 4).map(p => [p[0], p[1] + 1.05, p[2] - 0.4]), s => 0.55 * (1 - 0.6 * s) + 0.12, () => 0.22, { out: [0, 1, 0], along: 10, around: 4 }));
      if (hi) for (let k = 0; k < 6; k++) { const p = vMix(le[1 + (k >> 1)], le[2 + (k >> 1)], (k % 2) * 0.5 + 0.25); A(b, 'p:light', GEO.sphere(0.95 - k * 0.08, 6, 4), { s: [1, 0.8, 1], p: [p[0], p[1] - 0.1, p[2] + 1.8 - k * 0.12] }); }
      for (const i of hi ? [0, 2, 4, 6] : mid ? [0, 4] : []) {
        const [x2, z2] = edge[i], l3 = 3.4 - i * 0.25;
        crystal(b, 'p:glow', 0.62, [sx * x2, -1.7, z2 + 0.4], [sx * (x2 + 0.8), -2.4, z2 - l3]);
      }
    }
    // 尾巴：一節節重疊、往後收細的尾柄（背上一道淺色的稜），尾端新月形的尾鰭（後緣一道發光的細紋、兩端掛著冰晶）
    let prev = 'body', z = -22;
    for (let i = 0; i < 4; i++) {
      const b = 'tl' + i;
      T.bone(b, prev, [0, 0, z]);
      A(b, 'p:shell', GEO.ellipsoid(4.7 - i * 0.82, (4.7 - i * 0.82) * FL, 4.6, 14, 9), { p: [0, 0, z - 3] });
      if (mid) A(b, 'p:light', strand([[0, (4.6 - i * 0.82) * FL - 0.2, z + 0.8], [0, (4.6 - i * 0.82) * FL + 0.55, z - 3], [0, (4.2 - i * 0.82) * FL - 0.2, z - 6.6]], () => 0.7, s => 1.1 * Math.sin(Math.PI * s) + 0.2, { out: [1, 0, 0], along: 5, around: 4 }));
      prev = b; z -= 6;
    }
    const half = [[2.6, -42.4], [7.2, -44.2], [13, -47.4], [18.4, -51], [14.6, -51.8], [9.2, -50], [4.2, -47.8]];
    const fl = [[0, -42]].concat(half, [[0, -45.6]], half.slice().reverse().map(([x, zz]) => [-x, zz]));
    const fluke = GEO.shape(fl.map(([x, zz]) => [x, zz]), 1.3); fluke.rotateX(Math.PI / 2);
    A(prev, 'p:shell', fluke);
    if (mid) for (const sx of [-1, 1]) {
      A(prev, 'p:glow', strand([[0, 0.2, -45.8], [sx * 4.2, 0.2, -48.1], [sx * 9.2, 0.2, -50.3], [sx * 14.6, 0.2, -52.1], [sx * 18.4, 0.2, -51.3]], () => 0.5, () => 0.5, { out: [0, 1, 0], along: 10, around: 4 }));
      if (hi) crystal(prev, 'p:glow', 0.55, [sx * 17.6, 0, -51], [sx * 20.6, -0.4, -54.2]);
    }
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
    A('body', 'p:shell', GEO.ellipsoid(12.5, 7.5, 13), { p: [0, 13, 4] });
    A('body', 'p:dark', GEO.ellipsoid(11, 4, 12), { p: [0, 8.5, 2] });
    for (let k = 0; k < 4; k++) A('body', 'p:shell', GEO.ellipsoid(11 - k * 1.5, 6.5 - k * 0.6, 4.5), { p: [0, 13.5 - k * 0.4, -9 - k * 5.5] });
    eyes(A, 'body', [[-2.5, 18.5, 14.5], [2.5, 18.5, 14.5], [-5, 17, 13], [5, 17, 13]], 1.1);
    plateRow(A, 'body', 3, 11, 0, 19.6, 19.9, 7.5, 9); // 頭胸甲上的甲片
    // 背上一道發光的熔岩縫（從頭胸甲一路到尾巴根部）：熔岩巨蠍的招牌
    A('body', 'p:glow', strand([[0, 21.2, 10], [0, 21.4, 3], [0, 20.6, -5], [0, 19.6, -11], [0, 18.6, -17], [0, 17.6, -23]], s => 1.4, s => 0.7, { out: [1, 0, 0], along: 10, around: 4 }));
    // 甲殼兩側發光的熔岩縫（貼著身體表面；以前是浮在背上的發光短棒）
    if (GQ.level >= 1) for (const sx of [-1, 1]) A('body', 'p:glow', strand([[sx * 9.4, 15, 12], [sx * 12, 15, 6], [sx * 11.5, 15, 0], [sx * 8.5, 15, -5]], s => 1.1, s => 0.5, { out: [sx, 0, 0], along: 8, around: 4 }));
    for (const sx of [-1, 1]) {
      const a = sx < 0 ? 'clL' : 'clR';
      T.bone(a, 'body', [sx * 8, 13, 14]);
      T.bone(a + 'c', a, [sx * 13, 14, 24]);
      T.bone(a + 'f', a + 'c', [sx * 12, 14, 30]);
      A(a, 'p:shell', rod(2.6, 2.2, [sx * 8, 13, 14], [sx * 13, 14, 24], 8));
      A(a + 'c', 'p:shell', GEO.ellipsoid(4.6, 3.8, 6.5), { p: [sx * 13, 14, 28] });
      A(a + 'c', 'p:claw', strand([[sx * 14, 14, 32], [sx * 15, 14, 37], [sx * 12, 14, 41]], taper(3.2, 1), taper(2.4, 1), { out: [0, 1, 0], along: 7 }));
      A(a + 'f', 'p:claw', strand([[sx * 11, 14, 32], [sx * 9.5, 14, 37], [sx * 11.5, 14, 41]], taper(2.8, 1), taper(2.2, 1), { out: [0, 1, 0], along: 7 }));
      // 鉗子內側的鋸齒
      if (GQ.level >= 2) for (let k = 0; k < 3; k++) A(a + 'c', 'p:teeth', spike(0.45, [sx * (13.2 - k * 0.2), 14, 33 + k * 2.4], [sx * (11.8 - k * 0.2), 14, 33.6 + k * 2.4], 4));
    }
    let prev = 'body';
    const tp = [[0, 15, -27], [0, 22, -31], [0, 30, -29], [0, 36, -23], [0, 39, -15], [0, 38, -8]];
    for (let i = 0; i < tp.length - 1; i++) {
      const b = 'tail' + i;
      T.bone(b, prev, tp[i]);
      A(b, 'p:shell', limb(3.4 - i * 0.35, tp[i], tp[i + 1], 9));
      { // 尾節之間發光的熔岩關節（一圈環，沿著尾巴的方向）
        const dy = tp[i + 1][1] - tp[i][1], dz = tp[i + 1][2] - tp[i][2];
        A(b, 'p:glow', GEO.torus(3.4 - i * 0.35 + 0.15, 0.55, 4, 14), { r: [Math.atan2(-dy, dz), 0, 0], p: tp[i] });
      }
      // 尾節背上的小棘
      if (GQ.level >= 1) {
        const m = [(tp[i][0] + tp[i + 1][0]) / 2, (tp[i][1] + tp[i + 1][1]) / 2, (tp[i][2] + tp[i + 1][2]) / 2];
        const dy = tp[i + 1][2] - tp[i][2], dz = -(tp[i + 1][1] - tp[i][1]), L = Math.hypot(dy, dz) || 1; // 尾巴走向的法線（往外）
        A(b, 'p:claw', spike(0.8, [m[0], m[1] + (dy / L) * 2.6, m[2] + (dz / L) * 2.6], [m[0], m[1] + (dy / L) * 5.6, m[2] + (dz / L) * 5.6 - 1], 5));
      }
      prev = b;
    }
    T.bone('sting', prev, tp[tp.length - 1]);
    A('sting', 'p:glow', GEO.sphere(3.4, 12, 10), { p: [0, 37, -6] });
    A('sting', 'p:claw', strand([[0, 36, -4], [0, 33, 1], [0, 27, 3]], taper(2.4, 1), taper(2.4, 1), { out: [0, 0, 1], along: 6 }));
    const legs = addLegs(T, A, [[8, 0.7], [3, 0.2], [-2, -0.3], [-7, -0.8]], 12, 9, 10, 14, 1.6);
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
    A('body', 'p:metal', GEO.cyl(14, 15, 9, 6), { r: [0, Math.PI / 6, 0], p: [0, 22, 0] });
    A('body', 'p:metalD', GEO.cyl(11, 13.5, 4, 6), { r: [0, Math.PI / 6, 0], p: [0, 28.5, 0] });
    A('body', 'p:metalD', GEO.cyl(13, 10, 4, 6), { r: [0, Math.PI / 6, 0], p: [0, 15.5, 0] });
    A('body', 'p:metalD', GEO.box(9, 5, 6), { p: [0, 24, 13] });
    A('body', 'p:cockpit', GEO.sphere(3.4, 14, 10), { p: [0, 24.5, 16] });
    A('body', 'p:metal', GEO.cyl(2, 2.4, 14, 10), { r: [Math.PI / 2, 0, 0.2], p: [10, 29, 6] });
    A('body', 'p:rust', GEO.box(5, 3, 7), { p: [-8, 31, -4] });
    // 駕駛艙的框、頂上的天線（尖端發光）、機身的鉚釘
    A('body', 'p:metalD', GEO.torus(3.6, 0.55, 4, sg(18, 10)), { p: [0, 24.5, 16.6] });
    A('body', 'p:metalD', rod(0.5, 0.35, [-4, 30.5, -2], [-5.5, 40, -3.5], 5));
    A('body', 'p:glow', GEO.sphere(1, 8, 6), { p: [-5.6, 40.4, -3.6] });
    if (GQ.level >= 2) for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU + Math.PI / 6; A('body', 'p:metalD', GEO.sphere(0.6, 6, 4), { p: [Math.cos(a) * 14.4, 22, Math.sin(a) * 14.4] }); }
    // 寄生組織
    const blobs = GQ.level >= 2 ? 9 : 5;
    const rnd = mulberry32(9);
    for (let k = 0; k < blobs; k++) {
      const a = rnd() * TAU, r = 8 + rnd() * 6;
      A('body', 'p:flesh', GEO.sphere(3 + rnd() * 3, 10, 8), { p: [Math.cos(a) * r, 29 + rnd() * 3, Math.sin(a) * r] });
      if (k % 2) A('body', 'p:glow', GEO.sphere(1.6 + rnd(), 8, 6), { p: [Math.cos(a) * (r + 2), 31 + rnd() * 2, Math.sin(a) * (r + 2)] });
    }
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU + 0.4;
      A('body', 'p:flesh', strand([[Math.cos(a) * 9, 31, Math.sin(a) * 9], [Math.cos(a) * 15, 26, Math.sin(a) * 15], [Math.cos(a) * 15.5, 16, Math.sin(a) * 15.5], [Math.cos(a) * 14, 10, Math.sin(a) * 14]], taper(2.6, 0.8), taper(2.6, 0.8), { out: [Math.cos(a), 0, Math.sin(a)], along: 8 }));
    }
    const legs = [];
    [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([sx, sz], i) => {
      const n = 'leg' + i;
      const hip = [sx * 11, 20, sz * 8], knee = [sx * 22, 28, sz * 16], foot = [sx * 25, 0.5, sz * 20];
      T.bone(n, 'body', hip); T.bone(n + 'k', n, knee);
      A(n, 'p:metalD', GEO.sphere(3.4, 10, 8), { p: hip });
      A(n, 'p:metal', limb(2.6, hip, knee, 6));
      A(n + 'k', 'p:metalD', GEO.sphere(3, 10, 8), { p: knee });
      A(n + 'k', 'p:metal', rod(2.6, 1.8, knee, foot, 6));
      A(n + 'k', 'p:metalD', GEO.cyl(4, 4.5, 1.6, 8), { p: [foot[0], 0.8, foot[2]] });
      A(n + 'k', 'p:flesh', strand([[knee[0], knee[1] + 1, knee[2]], [lerp(knee[0], foot[0], 0.4) + sx * 2, 16, lerp(knee[2], foot[2], 0.4)], [foot[0], 5, foot[2]]], taper(1.8, 0.8), taper(1.8, 0.8), { out: [sx, 0, 0], along: 6 }));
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
    A('belly', 'p:flesh', GEO.ellipsoid(15.5, 12.5, 22, 22, 16), { p: [0, 19, -17] });
    plateRow(A, 'belly', 5, -5, -30, 31, 27, 12, 6, 'p:shell');
    const ne = GQ.level >= 2 ? 12 : 6;
    for (let k = 0; k < ne; k++) { const sx = k % 2 ? 1 : -1, z = -8 - (k >> 1) * 4.2; A('belly', 'p:glow', GEO.sphere(2.6, 10, 8), { p: [sx * (14 - Math.abs(z + 17) * 0.15), 18 + (k % 3), z] }); }
    A('belly', 'p:claw', spike(2.4, [0, 17, -37], [0, 12, -46]));
    A('body', 'p:shell', GEO.ellipsoid(11, 10, 11.5), { r: [-0.3, 0, 0], p: [0, 22, 4] });
    A('body', 'p:dark', GEO.ellipsoid(10, 6, 16), { p: [0, 13, -4] });
    A('head', 'p:shell', GEO.ellipsoid(7.6, 7, 8.5), { p: [0, 27, 18] });
    const nh = GQ.level >= 1 ? 7 : 4;
    for (let k = 0; k < nh; k++) {
      const a = lerp(-1.1, 1.1, k / (nh - 1)), h = 1 - Math.abs(a) * 0.35;
      // 王冠：頭頂一圈往上翹的角（以前往後倒，從前面看不出是王冠），尖端發光
      const tip = [Math.sin(a) * 11, 50 * h + 1, 11.5];
      A('head', 'p:claw', strand([[Math.sin(a) * 5, 32, 16], [Math.sin(a) * 8.5, 40 * h + 3, 15], tip], taper(3, 1), taper(2.4, 1), { out: [Math.sin(a), 0, -1], along: 7 }));
      A('head', 'p:glow', GEO.sphere(1.4, 6, 5), { p: tip });
    }
    A('head', 'p:light', GEO.torus(6.6, 0.95, 5, sg(22, 10)), { r: [Math.PI / 2 - 0.3, 0, 0], p: [0, 32.2, 16.2] }); // 角根部的冠環
    eyes(A, 'head', [[-3.4, 28.5, 25], [3.4, 28.5, 25], [-5.4, 27, 23.5], [5.4, 27, 23.5], [-2, 31, 24], [2, 31, 24]], 1.2);
    mandibles(A, 'head', 3, 23, 21, 8, 2.8);
    bands(A, 'belly', [0, 19, -17], 15.5, 12.5, 22, [-8, -15, -22, -29]);
    // 額頭的寶石（外框＋發光核心）
    A('head', 'p:light', GEO.torus(1.9, 0.5, 4, sg(14, 8)), { r: [-0.5, 0, 0], p: [0, 33, 22.6] });
    A('head', 'p:glow', GEO.sphere(1.6, 10, 8), { p: [0, 33, 22.7] });
    for (const sx of [-1, 1]) for (const [k, y, z, L] of [['f', 31, 4, 46], ['b', 29, -6, 38]]) {
      const b = 'wg' + k + (sx < 0 ? 'L' : 'R');
      T.bone(b, 'body', [sx * 6, y, z]);
      const root = [sx * 6, y, z], tip = [sx * (6 + L), y + 10, z - L * 0.55], mid = [sx * (6 + L * 0.55), y + 12, z - L * 0.1];
      A(b, 'p:claw', strand([root, mid, tip], taper(2.6, 1), taper(2.2, 1), { out: [0, 1, 0], along: 8 }));
      const m = new THREE.BufferGeometry();
      const back = [sx * (6 + L * 0.5), y - 2, z - L * 0.75], inner = [sx * 8, y - 1, z - L * 0.4];
      const pts = [root, mid, tip, back, inner];
      const pos = [];
      for (const [a, b2, c] of [[0, 1, 4], [1, 3, 4], [1, 2, 3]]) pos.push(...pts[a], ...pts[b2], ...pts[c]);
      m.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      m.computeVertexNormals();
      A(b, 'membrane', m);
    }
    const legs = addLegs(T, A, [[6, 0.6], [-2, 0], [-10, -0.6]], 15, 9, 13, 18, 2.4);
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
};

/* ---------- 造型風格 ----------
 * 1 生化甲殼（本檔）／2 機械改造（monsters-mech.js）／3 骸骨幽影（monsters-bone.js）
 * 工程模式可以每一關、每種怪物各自切換（只改那一關；存檔，戰場上下一幀就換模型）。每種風格沿用原本的骨骼名稱與動畫節奏，
 * 體型、飛行高度、判定都不變，只換外觀 */
const MON_STYLE_NAMES = { 1: '生化甲殼', 2: '機械改造', 3: '骸骨幽影' };
/**
 * 正式版（網頁版）的預設：{ 關卡 key: { 怪物: 造型 } }，工程模式「複製目前設定」貼回來寫進這裡；沒寫的是原本的生化甲殼。
 * 隱藏關卡倪克斯：全部是骸骨幽影（蟲群真正的源頭，死去的蟲群化成幽影回來）
 */
const MON_STYLE_DEFAULT = {
  nyx: { skitter: 3, hound: 3, warrior: 3, stinger: 3, spitter: 3, brood: 3, broodling: 3, shade: 3, scythelord: 3, behemoth: 3, raptor: 3, regen: 3, jelly: 3, wyrm: 3, scorpion: 3, mech: 3, leviathan: 3, matriarch: 3 },
};
/** 在工程模式選過、跟預設不一樣的造型（同樣的格式；存在存檔裡，蓋過預設，可以是 1 = 改回原本的） */
const MON_STYLE = {};
/** 第 si 關的這種怪物現在的造型：選過的 → 預設 → 原本的（沙穴巨蠕的身體節段跟著頭） */
function monStyle(type, si) {
  const k = STAGES[si] && STAGES[si].key, t = type === 'wyrmSeg' ? 'wyrm' : type;
  const m = MON_STYLE[k], d = MON_STYLE_DEFAULT[k];
  return (m && m[t]) || (d && d[t]) || 1;
}
/** 第 si 關的這種怪物在正式版的預設造型 */
function monStyleDefault(type, si) { const d = STAGES[si] && MON_STYLE_DEFAULT[STAGES[si].key]; return (d && d[type]) || 1; }
/** 模板快取鍵的造型後綴：原本的造型不加（鍵值跟以前一樣） */
function monStyleKey(style) { return (style || 1) === 1 ? '' : '_s' + style; }
/**
 * 讀存檔：{ 關卡: { 怪物: 造型 } }，跟正式版預設一樣的不留。
 * 舊格式 { 怪物: 造型 }（每種怪物全部關卡一個設定）換成每一關各自的設定：有這種怪物的關卡都照舊
 */
function monStyleFromSave(saved) {
  const out = {};
  const put = (si, t, n) => { if (ENEMIES[t] && n >= 1 && n <= 3 && (n | 0) !== monStyleDefault(t, si)) (out[STAGES[si].key] || (out[STAGES[si].key] = {}))[t] = n | 0; };
  if (!saved || typeof saved !== 'object') return out;
  if (Object.values(saved).some(v => typeof v === 'number')) STAGES.forEach((st, si) => stageRoster(si).forEach(t => { if (saved[t] >= 2) put(si, t, saved[t]); }));
  else for (const [k, m] of Object.entries(saved)) { const si = STAGES.findIndex(s => s.key === k); if (si >= 0 && m && typeof m === 'object') for (const [t, n] of Object.entries(m)) put(si, t, n); }
  return out;
}
function monStyleBuilds(style) {
  if (style === 2 && typeof MONSTER_BUILD_MECH !== 'undefined') return MONSTER_BUILD_MECH;
  if (style === 3 && typeof MONSTER_BUILD_BONE !== 'undefined') return MONSTER_BUILD_BONE;
  return MONSTER_BUILD;
}

/** 這種怪物的這個造型做好了沒（還沒做的會先用原本的造型；工程模式標＊） */
function monStyleReady(type, style) { return style === 1 || !!monStyleBuilds(style)[type]; }

/** style 省略時是原本的造型；呼叫端在算快取鍵時就決定好 style 再傳進來（建立模板可能延到閒置時才做） */
function buildMonsterTemplate(type, style) {
  style = style || 1;
  const T = new Template('mon_' + type + monStyleKey(style), { swatches: MON_SWATCH, outline: true }); // 跟少女一樣有描邊（隱形的變體在 monBatch 關掉）
  const A = (b, m, g, o) => T.add(b, m, g, o);
  const fn = monStyleBuilds(style)[type] || MONSTER_BUILD[type]; // 新造型還沒做的怪物先用原本的
  if (!fn) throw new Error('no monster ' + type);
  // 以 'head' + 'L/R' 命名的大顎骨骼（未宣告時自動補上）
  const origAdd = T.add.bind(T);
  T.add = (bone, mat, g, o) => {
    if (typeof bone === 'string' && T.boneIdx[bone] === undefined && /^head[LR]$/.test(bone)) T.bone(bone, T.boneIdx.head !== undefined ? 'head' : 'body', [0, 0, 0]);
    return origAdd(bone, mat, g, o);
  };
  fn(T, A);
  T.add = origAdd;
  return T;
}
/** 模型半徑（單位）→ 世界縮放 */
function monsterScale(type, tpl) { return ENEMIES[type === 'wyrmSeg' ? 'wyrm' : type].size / (tpl.unit || 20); }
