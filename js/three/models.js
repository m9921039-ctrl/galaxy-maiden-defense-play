'use strict';
/* =========================================================
 *  星娘防線 — three/models.js
 *  程序化 3D 模型系統：
 *   - 調色盤貼圖（一個材質涵蓋整個模型的所有顏色 → 少量 draw call）
 *   - 骨架模板 Template：零件依「骨骼＋材質」合併
 *   - 實例批次 Batch：同種模型全部用 InstancedMesh 一次繪製
 *   - 畫質（GQ）控制網格細分與細節零件 → 降低畫質＝簡化網格，不降解析度
 * ========================================================= */

/** 目前畫質（由 quality.js 設定） */
const GQ = { level: 3, detail: 0.85, shadows: true, outlines: true, epoch: 0 };
function sg(n, min) { return Math.max(min || 3, Math.round(n * GQ.detail)); }

/* ---------------- 幾何工具 ---------------- */
const _Y = new THREE.Vector3(0, 1, 0);
const GEO = {
  sphere(r, ws, hs) { return new THREE.SphereGeometry(r, sg(ws || 16, 5), sg(hs || 12, 3)); },
  ellipsoid(rx, ry, rz, ws, hs) { const g = new THREE.SphereGeometry(1, sg(ws || 16, 5), sg(hs || 12, 3)); g.scale(rx, ry, rz); return g; },
  cyl(rt, rb, h, rs, open) { return new THREE.CylinderGeometry(rt, rb, h, sg(rs || 12, 4), 1, !!open); },
  cone(r, h, rs) { return new THREE.ConeGeometry(r, h, sg(rs || 10, 4)); },
  capsule(r, len, rs) { return new THREE.CapsuleGeometry(r, Math.max(0.001, len), Math.max(2, sg(4, 2)), sg(rs || 10, 4)); },
  torus(R, r, rs, ts, arc) { return new THREE.TorusGeometry(R, r, sg(rs || 8, 3), sg(ts || 24, 6), arc === undefined ? TAU : arc); },
  box(w, h, d) { return new THREE.BoxGeometry(w, h, d); },
  octa(r) { return new THREE.OctahedronGeometry(r, 0); },
  ico(r, det) { return new THREE.IcosahedronGeometry(r, det || 0); },
  dodeca(r) { return new THREE.DodecahedronGeometry(r, 0); },
  lathe(pts, segs) { return new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), sg(segs || 16, 5)); },
  shape(pts, depth, bevel) {
    const s = new THREE.Shape();
    pts.forEach((p, i) => (i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])));
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, {
      depth: depth || 1, bevelEnabled: !!bevel, bevelThickness: bevel || 0, bevelSize: bevel || 0,
      bevelSegments: 1, curveSegments: sg(8, 3),
    });
    g.translate(0, 0, -(depth || 1) / 2);
    return g;
  },
  star(r1, r2, n, depth) {
    const pts = [];
    for (let i = 0; i < n * 2; i++) {
      const r = i % 2 ? r2 : r1, a = Math.PI / 2 + (i * Math.PI) / n;
      pts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    return GEO.shape(pts, depth || 1, Math.min(r2 * 0.25, 0.6));
  },
};
/** 反轉三角形繞序（負縮放鏡像後使用，避免正反面顛倒造成陰影錯誤） */
function flipWinding(g) {
  if (g.index) {
    const a = g.index.array;
    for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; }
    g.index.needsUpdate = true;
  } else {
    for (const name in g.attributes) {
      const at = g.attributes[name], n = at.itemSize, arr = at.array;
      for (let i = 0; i + 2 < at.count; i += 3) {
        for (let k = 0; k < n; k++) { const i1 = (i + 1) * n + k, i2 = (i + 2) * n + k; const t = arr[i1]; arr[i1] = arr[i2]; arr[i2] = t; }
      }
      at.needsUpdate = true;
    }
  }
  return g;
}
function mirrorX(g) { g.scale(-1, 1, 1); return flipWinding(g); }
/** 將整個幾何的 UV 指定到單一貼圖座標（用於共用臉部貼圖的膚色區） */
function solidUV(g, u, v) {
  const n = g.attributes.position.count, arr = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { arr[i * 2] = u; arr[i * 2 + 1] = v; }
  g.setAttribute('uv', new THREE.BufferAttribute(arr, 2));
  return g;
}
/** 套用縮放 / 旋轉 / 平移 */
function tf(g, o) {
  if (!o) return g;
  if (o.s) {
    const s = typeof o.s === 'number' ? [o.s, o.s, o.s] : o.s;
    g.scale(s[0], s[1], s[2]);
    if (s[0] * s[1] * s[2] < 0) flipWinding(g);
  }
  if (o.r) {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(o.r[0] || 0, o.r[1] || 0, o.r[2] || 0, o.order || 'XYZ'));
    g.applyMatrix4(m);
  }
  if (o.p) g.translate(o.p[0], o.p[1], o.p[2]);
  return g;
}
/** 將沿 +Y、中心在原點的幾何（長度 len）擺到 a→b */
function between(g, a, b) {
  const A = new THREE.Vector3(a[0], a[1], a[2]), B = new THREE.Vector3(b[0], b[1], b[2]);
  const d = B.clone().sub(A), len = d.length();
  if (len < 1e-6) return g;
  const q = new THREE.Quaternion().setFromUnitVectors(_Y, d.normalize());
  g.applyQuaternion(q);
  const m = A.add(B).multiplyScalar(0.5);
  g.translate(m.x, m.y, m.z);
  return g;
}
function limb(r, a, b, rs) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  return between(GEO.capsule(r, Math.max(0.01, len), rs), a, b);
}
function rod(rt, rb, a, b, rs) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  return between(GEO.cyl(rt, rb, len, rs), a, b);
}
function spike(r, a, b, rs) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  return between(GEO.cone(r, len, rs || 7), a, b);
}

/**
 * 沿曲線的錐狀管（頭髮、觸手、角、鐮刃）
 * pts: 控制點 [[x,y,z],...]；wf/tf(s)：寬 / 厚度輪廓；out(P)：決定「扁平面」朝外的方向
 */
function strand(pts, wf, thf, opt) {
  opt = opt || {};
  const nA = sg(opt.along || 10, 3), nR = sg(opt.around || 8, 4);
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2])), false, 'catmullrom', 0.5);
  const pos = [], nor = [], uv = [], idx = [];
  const P = new THREE.Vector3(), Tg = new THREE.Vector3(), O = new THREE.Vector3(), B = new THREE.Vector3();
  const center = opt.center ? new THREE.Vector3(...opt.center) : null;
  const outDir = opt.out ? new THREE.Vector3(...opt.out).normalize() : null;
  let prevO = null;
  for (let i = 0; i <= nA; i++) {
    const s = i / nA;
    curve.getPointAt(s, P);
    curve.getTangentAt(s, Tg).normalize();
    if (center) O.copy(P).sub(center);
    else if (outDir) O.copy(outDir);
    else O.set(0, 1, 0);
    O.addScaledVector(Tg, -O.dot(Tg));
    if (O.lengthSq() < 1e-8) O.copy(prevO || new THREE.Vector3(1, 0, 0));
    O.normalize();
    if (prevO && O.dot(prevO) < 0) O.negate();
    prevO = O.clone();
    B.crossVectors(Tg, O).normalize();
    const w = Math.max(0.0001, wf(s)) / 2, th = Math.max(0.0001, thf(s)) / 2;
    for (let j = 0; j <= nR; j++) {
      const a = (j / nR) * TAU, ca = Math.cos(a), sa = Math.sin(a);
      pos.push(P.x + B.x * ca * w + O.x * sa * th, P.y + B.y * ca * w + O.y * sa * th, P.z + B.z * ca * w + O.z * sa * th);
      const nx = B.x * ca / w + O.x * sa / th, ny = B.y * ca / w + O.y * sa / th, nz = B.z * ca / w + O.z * sa / th;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nor.push(nx / nl, ny / nl, nz / nl);
      uv.push(j / nR, s);
    }
  }
  for (let i = 0; i < nA; i++) {
    for (let j = 0; j < nR; j++) {
      const a = i * (nR + 1) + j, b = a + nR + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  // 根部封口
  const c0 = pos.length / 3;
  curve.getPointAt(0, P);
  curve.getTangentAt(0, Tg).normalize();
  pos.push(P.x, P.y, P.z); nor.push(-Tg.x, -Tg.y, -Tg.z); uv.push(0.5, 0);
  for (let j = 0; j < nR; j++) idx.push(c0, j + 1, j);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
const taper = (w0, p) => s => w0 * Math.pow(1 - s, p || 1);
const bulge = (w0, b, p) => s => w0 * (1 + (b || 0.4) * Math.sin(Math.PI * Math.min(1, s * 1.6))) * Math.pow(1 - s, p || 0.8);

/* ---------------- 調色盤 / 貼圖集 ---------------- */
const GIRL_SWATCH = ['skin', 'skinS', 'hair', 'hairD', 'hairL', 'suit', 'suitD', 'acc', 'acc2', 'metal',
  'dark', 'white', 'gold', 'glow', 'glow2', 'eye', 'sock', 'leg', 'blush', 'pad', 'padL', 'line', 'boot', 'gem'];
const GIRL_EMISSIVE = { glow: 1, glow2: 1, gem: 1, padL: 1 };
const MON_SWATCH = ['shell', 'light', 'dark', 'flesh', 'claw', 'glow', 'eye', 'membrane', 'metal', 'metalD', 'black', 'gore', 'spot', 'teeth', 'rust', 'cockpit',
  'bone', 'boneD', 'steel', 'soul', 'brass']; // 第三排：骸骨幽影（骨、舊骨、幽魂光）與機械改造（亮鋼、黃銅）用
const MON_EMISSIVE = { glow: 1, eye: 1, cockpit: 1, soul: 1 };
/** 小型調色盤（怪物）：8 欄 × 3 排的 8×8 色塊、最近點取樣 */
const PAL_SMALL = { w: 64, h: 24, cell: 8, cols: 8, x0: 0, y0: 0 };
/** 少女貼圖集 1024²：上方為臉（睜眼 / 閉眼），下方為色塊 → 整個模型只需一個材質 */
const GIRL_ATLAS = {
  w: 1024, h: 1024, cell: 64, cols: 16, x0: 0, y0: 448,
  regions: { face: { u0: 0, u1: 0.5, v0: 0.625, v1: 1 }, lids: { u0: 0.5, u1: 1, v0: 0.625, v1: 1 } },
};
function swatchUV(list, key, L) {
  L = L || PAL_SMALL;
  const i = list.indexOf(key);
  if (i < 0) throw new Error('unknown swatch ' + key);
  const c = i % L.cols, r = (i / L.cols) | 0;
  return [(L.x0 + c * L.cell + L.cell / 2) / L.w, 1 - (L.y0 + r * L.cell + L.cell / 2) / L.h];
}
function makePaletteTextures(list, colors, emissiveKeys) {
  const L = PAL_SMALL;
  const cv = makeCanvas(L.w, L.h), ev = makeCanvas(L.w, L.h);
  const g = cv.getContext('2d'), e = ev.getContext('2d');
  e.fillStyle = '#000'; e.fillRect(0, 0, ev.width, ev.height);
  list.forEach((k, i) => {
    const c = i % L.cols, r = (i / L.cols) | 0;
    const col = colors[k] || '#ff00ff';
    g.fillStyle = col; g.fillRect(c * L.cell, r * L.cell, L.cell, L.cell);
    if (emissiveKeys[k]) { e.fillStyle = col; e.fillRect(c * L.cell, r * L.cell, L.cell, L.cell); }
  });
  const mk = canvas => {
    const t = new THREE.CanvasTexture(canvas);
    t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter;
    t.generateMipmaps = false; t.encoding = THREE.sRGBEncoding;
    return t;
  };
  return { map: mk(cv), emap: mk(ev) };
}
function makeGirlAtlas(list, colors, emissiveKeys, faceCanvas, lidsCanvas) {
  const L = GIRL_ATLAS;
  const cv = makeCanvas(L.w, L.h), ev = makeCanvas(L.w, L.h);
  const g = cv.getContext('2d'), e = ev.getContext('2d');
  g.fillStyle = colors.skin; g.fillRect(0, 0, L.w, L.h);
  e.fillStyle = '#000'; e.fillRect(0, 0, L.w, L.h);
  g.drawImage(faceCanvas, 0, 0, 512, 384);
  g.drawImage(lidsCanvas, 512, 0, 512, 384);
  list.forEach((k, i) => {
    const c = i % L.cols, r = (i / L.cols) | 0, x = L.x0 + c * L.cell, y = L.y0 + r * L.cell;
    const col = colors[k] || '#ff00ff';
    g.fillStyle = col; g.fillRect(x, y, L.cell, L.cell);
    if (emissiveKeys[k]) { e.fillStyle = col; e.fillRect(x, y, L.cell, L.cell); }
  });
  const mk = canvas => {
    const t = new THREE.CanvasTexture(canvas);
    t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
    return t;
  };
  return { map: mk(cv), emap: mk(ev) };
}

/* ---------------- GPU 實例化蒙皮 ----------------
 * 每個批次一張浮點貼圖（寬 = 骨骼數×4、高 = 實例數），存放每個實例每根骨骼的世界矩陣；
 * 頂點著色器以 gl_InstanceID 與頂點的骨骼索引 bi 讀取 → 一種模型不論有幾根骨骼都只要一次 draw call。 */
const SKIN_VS_PARS = [
  'uniform highp sampler2D boneTex;',
  'attribute float bi;',
  'mat4 getSkinBone() {',
  '  int bx = int( bi + 0.5 ) * 4;',
  '  int by = gl_InstanceID;',
  '  return mat4( texelFetch( boneTex, ivec2( bx, by ), 0 ), texelFetch( boneTex, ivec2( bx + 1, by ), 0 ), texelFetch( boneTex, ivec2( bx + 2, by ), 0 ), texelFetch( boneTex, ivec2( bx + 3, by ), 0 ) );',
  '}', ''].join('\n');
function skinVS(vs) {
  vs = SKIN_VS_PARS + vs;
  vs = vs.replace('void main() {', 'void main() {\n\tmat4 skinM = getSkinBone();');
  vs = vs.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = mat3( skinM ) * vec3( normal );\n#ifdef USE_TANGENT\n\tvec3 objectTangent = vec3( tangent.xyz );\n#endif');
  vs = vs.replace('#include <begin_vertex>', 'vec3 transformed = ( skinM * vec4( position, 1.0 ) ).xyz;');
  return vs;
}
/** 由基底材質複製出蒙皮版本（同類材質共用同一個著色器程式，不會重複編譯） */
function skinClone(base, boneU) {
  const m = base.clone();
  const obc = base._obc, key = base._key || base.type;
  m.onBeforeCompile = (sh, r) => {
    if (obc) obc(sh, r);
    sh.uniforms.boneTex = boneU;
    sh.vertexShader = skinVS(sh.vertexShader);
  };
  m.customProgramCacheKey = () => 'skin|' + key;
  return m;
}
function skinDepthMaterial(boneU) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = sh => { sh.uniforms.boneTex = boneU; sh.vertexShader = skinVS(sh.vertexShader); };
  m.customProgramCacheKey = () => 'skin|depth';
  return m;
}

/* ---------------- 共用材質 ---------------- */
let _toonGrad = null;
function toonGradient() {
  if (_toonGrad) return _toonGrad;
  const c = makeCanvas(4, 1), g = c.getContext('2d');
  ['#6a6a7a', '#a8a8b8', '#ffffff', '#ffffff'].forEach((col, i) => { g.fillStyle = col; g.fillRect(i, 0, 1, 1); });
  _toonGrad = new THREE.CanvasTexture(c);
  _toonGrad.magFilter = THREE.NearestFilter; _toonGrad.minFilter = THREE.NearestFilter; _toonGrad.generateMipmaps = false;
  return _toonGrad;
}
/** 少女的受光倍率（直接光 / 環境光）：卡通色階會把一半以上的受光面打滿，加上天光，淺色的皮膚、頭髮、衣服會過曝成白色，
 *  所以少女整體壓低一點（場景與怪物的燈光不變）。所有少女材質共用這組 uniform */
const GIRL_LIGHT_U = { direct: { value: 0.62 }, indirect: { value: 0.72 }, tint: { value: 1 }, cap: { value: 100 }, knee: { value: 0.72 } };
/**
 * 「極高」畫質有泛光（bloom，門檻是線性亮度 0.97）：白衣服、淺色頭髮被照亮後本來就會超過 1，整個人都會發光。
 * 所以主畫面用泛光渲染時，少女依最亮的色版等比例壓到這個值以下（保留色相）：受光的部分和自發光的配件都一樣，少女身上不泛光，
 * 泛光只留給戰場特效（雷射、爆炸、水晶、星核）
 */
const GIRL_BLOOM_CAP = 0.93;
/**
 * 受光倍率 [直接光, 環境光, 光色保留比例]：game = 戰場（由上往下看）；portrait = 頭像；showcase = 主選單、工程模式（正面看臉，臉剛好在主光側面，要亮一點）。
 * 光色保留比例：照在少女身上的光先去掉大部分色偏、只留明暗，各關卡的彩色天光／輪廓光（例如沼澤的綠光）就不會把少女染成背景色
 */
const GIRL_LIGHT = { game: [0.62, 0.72, 0.3], portrait: [0.62, 0.72, 1], showcase: [0.85, 0.95, 1] };
function setGirlLight(kind) {
  const v = GIRL_LIGHT[kind] || GIRL_LIGHT.game;
  GIRL_LIGHT_U.direct.value = v[0]; GIRL_LIGHT_U.indirect.value = v[1]; GIRL_LIGHT_U.tint.value = v[2];
}
/** 少女材質：卡通色階；貼圖集上方的臉部區域改用柔和光照，避免臉上出現硬陰影帶 */
function girlToonMaterial(maps) {
  const m = new THREE.MeshToonMaterial({ map: maps.map, emissiveMap: maps.emap, emissive: 0xffffff, emissiveIntensity: 1.25, gradientMap: toonGradient(), side: THREE.DoubleSide });
  m._obc = sh => {
    sh.uniforms.uGirlDirect = GIRL_LIGHT_U.direct;
    sh.uniforms.uGirlIndirect = GIRL_LIGHT_U.indirect;
    sh.uniforms.uGirlTint = GIRL_LIGHT_U.tint;
    sh.uniforms.uGirlCap = GIRL_LIGHT_U.cap;
    sh.uniforms.uGirlKnee = GIRL_LIGHT_U.knee;
    sh.fragmentShader = [
      'uniform float uGirlDirect;', 'uniform float uGirlIndirect;', 'uniform float uGirlTint;',
      // 光色往同亮度的白光靠攏（只留 uGirlTint 比例的色偏）
      'vec3 girlTint( vec3 c ) { return mix( vec3( dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ) ), c, uGirlTint ); }', 'uniform float uGirlCap;', 'uniform float uGirlKnee;', ''].join('\n') + sh.fragmentShader.replace('#include <aomap_fragment>', [
      'reflectedLight.directDiffuse *= uGirlDirect;',
      'reflectedLight.indirectDiffuse *= uGirlIndirect;',
      '{',
      '  vec3 lit = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;',
      // 亮部柔和壓縮：超過 knee 的部分用指數曲線平滑逼近 1（白衣服的亮面與陰影不會一起截成純白，細節看得出來）
      '  vec3 over = max( lit - uGirlKnee, 0.0 );',
      '  vec3 comp = min( lit, vec3( uGirlKnee ) ) + ( 1.0 - uGirlKnee ) * ( 1.0 - exp( -over / ( 1.0 - uGirlKnee ) ) );',
      '  vec3 rk = comp / max( lit, vec3( 1e-4 ) );',
      '  reflectedLight.directDiffuse *= rk; reflectedLight.indirectDiffuse *= rk; lit = comp;',
      '  float mx = max( max( lit.r, lit.g ), lit.b );',
      '  if ( mx > uGirlCap ) { float k = uGirlCap / mx; reflectedLight.directDiffuse *= k; reflectedLight.indirectDiffuse *= k; }',
      '}',
      '#include <aomap_fragment>'].join('\n'));
    const toon = THREE.ShaderChunk.lights_toon_pars_fragment
      .replace('* directLight.color;', '* girlTint( directLight.color );')
      .replace('reflectedLight.indirectDiffuse += irradiance *', 'reflectedLight.indirectDiffuse += girlTint( irradiance ) *');
    if (toon === THREE.ShaderChunk.lights_toon_pars_fragment) console.warn('girlTint: lights_toon_pars_fragment 格式不符，光色不會去色');
    sh.fragmentShader = sh.fragmentShader.replace('#include <lights_toon_pars_fragment>', toon);
    sh.fragmentShader = sh.fragmentShader.replace('#include <gradientmap_pars_fragment>', [
      '#ifdef USE_GRADIENTMAP',
      '  uniform sampler2D gradientMap;',
      '#endif',
      'vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {',
      '  float dotNL = dot( normal, lightDirection );',
      '  vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );',
      '  #ifdef USE_GRADIENTMAP',
      '    vec3 g = vec3( texture2D( gradientMap, coord ).r );',
      '  #else',
      '    vec3 g = vec3( coord.x < 0.7 ? 0.7 : 1.0 );',
      '  #endif',
      '  #ifdef USE_UV',
      // 臉：平滑過渡、不會有硬陰影帶，但背光（例如背後的輪廓光）不再把臉照亮
      '    if ( vUv.y > 0.6 ) g = vec3( 0.35 + 0.65 * smoothstep( -0.5, 0.6, dotNL ) );',
      '  #endif',
      '  return g;',
      '}'].join('\n'));
    // 泛光渲染時，連自發光的配件（光環、星星髮飾、法杖、腳下光圈）也一起壓到門檻以下（等比例、保留色相），少女身上完全不泛光；平常 uGirlCap = 100 不影響
    const out = sh.fragmentShader.replace('#include <output_fragment>', [
      '{ float mo = max( max( outgoingLight.r, outgoingLight.g ), outgoingLight.b ); if ( mo > uGirlCap ) outgoingLight *= uGirlCap / mo; }',
      '#include <output_fragment>'].join('\n'));
    if (out === sh.fragmentShader) console.warn('girlCap: 找不到 output_fragment，配件在泛光時仍會發光');
    sh.fragmentShader = out;
  };
  m._key = 'girlToon';
  return m;
}
const OUTLINE_U = { width: { value: 1.6 }, res: { value: new THREE.Vector2(1280, 720) } };
let _outlineMat = null;
/**
 * 描邊（反向外殼，於螢幕空間外推固定像素寬度）；實際使用時一律經 skinClone 複製。
 * 批次會把模型的調色盤貼圖給描邊用：描邊是「該處顏色的深色版」（粉紅頭髮是深玫瑰色、白衣服是灰色），
 * 再混一點原本的深紫墨色，不是一律深紫——輪廓比較柔和、貼近各自的配色
 */
const OUTLINE_SHADE = 0.32, OUTLINE_TINT = 0.75; // 該處顏色變暗的倍率、跟深紫墨色混合時該處顏色的比例
function outlineMaterial() {
  if (_outlineMat) return _outlineMat;
  const m = new THREE.MeshBasicMaterial({ color: 0x24142e, side: THREE.BackSide });
  m._obc = sh => {
    sh.uniforms.uOutline = OUTLINE_U.width;
    sh.uniforms.uRes = OUTLINE_U.res;
    sh.vertexShader = 'uniform float uOutline;\nuniform vec2 uRes;\nattribute vec3 onormal;\n' + sh.vertexShader.replace('#include <project_vertex>', [
      '#include <project_vertex>',
      'vec4 cN = projectionMatrix * vec4( normalize( normalMatrix * ( mat3( skinM ) * onormal ) ), 0.0 );',
      'vec2 oDir = cN.xy; float oL = length( oDir );',
      'oDir = oL > 1e-5 ? oDir / oL : vec2( 0.0 );',
      'gl_Position.xy += oDir * uOutline * gl_Position.w * 2.0 / uRes;',
    ].join('\n'));
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', [
      '#include <map_fragment>',
      '#ifdef USE_MAP',
      'diffuseColor.rgb = mix( vec3( 0.0176, 0.0070, 0.0273 ), diffuseColor.rgb * ' + OUTLINE_SHADE.toFixed(3) + ', ' + OUTLINE_TINT.toFixed(3) + ' );', // 深紫墨色 #24142e（線性值）
      '#endif',
    ].join('\n'));
  };
  m._key = 'outline';
  _outlineMat = m;
  return m;
}
function energyMaterial(color, opacity) {
  return new THREE.MeshBasicMaterial({
    color: new THREE.Color(color), transparent: true, opacity: opacity === undefined ? 0.7 : opacity,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  });
}

/* ---------------- 骨架模板 ---------------- */
class Template {
  constructor(name, opt) {
    opt = opt || {};
    this.name = name;
    this.list = opt.swatches || GIRL_SWATCH;   // 調色盤配置
    this.layout = opt.layout || PAL_SMALL;
    this.bones = []; this.boneIdx = {};
    this.pieces = []; this.parts = null;
    this.outline = !!opt.outline;
    this.shadow = opt.shadow !== false;
    this.anim = null;
    this.height = opt.height || 1;
    this.bone('root', null, [0, 0, 0]);
  }
  bone(name, parent, pivot) {
    const pi = parent === null || parent === undefined ? -1 : (typeof parent === 'number' ? parent : this.boneIdx[parent]);
    if (pi === undefined) throw new Error('bad parent bone ' + parent);
    const b = { name, parent: pi, pivot: new THREE.Vector3(pivot[0], pivot[1], pivot[2]) };
    b.local = pi < 0 ? b.pivot.clone() : b.pivot.clone().sub(this.bones[pi].pivot);
    this.bones.push(b);
    this.boneIdx[name] = this.bones.length - 1;
    return this.bones.length - 1;
  }
  /** geom 以「模型絕對座標」描述；mat 為 'p:色票'、貼圖集區域（face / lids）或特殊材質名稱 */
  add(bone, mat, geom, o) {
    const bi = typeof bone === 'number' ? bone : this.boneIdx[bone];
    if (bi === undefined) throw new Error('unknown bone ' + bone + ' in ' + this.name);
    if (o) tf(geom, o);
    const pv = this.bones[bi].pivot;
    geom.translate(-pv.x, -pv.y, -pv.z);
    this.pieces.push({ bone: bi, mat, geom });
    return geom;
  }
  /** 依材質合併成單一幾何（每個頂點帶骨骼索引 bi） */
  build() {
    const groups = new Map(), L = this.layout;
    for (const pc of this.pieces) {
      // 保留索引（頂點可重複使用 → 頂點著色器工作量約減少一半以上）；無索引者補上連續索引以便合併
      const g = pc.geom;
      if (!g.attributes.normal) g.computeVertexNormals();
      if (!g.index) {
        const n0 = g.attributes.position.count, idx = new (n0 > 65535 ? Uint32Array : Uint16Array)(n0);
        for (let i = 0; i < n0; i++) idx[i] = i;
        g.setIndex(new THREE.BufferAttribute(idx, 1));
      }
      for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal' && n !== 'uv') g.deleteAttribute(n);
      const cnt = g.attributes.position.count;
      g.setAttribute('onormal', outlineNormals(g));
      let mk = pc.mat;
      if (mk.startsWith('p:')) {
        const uv = swatchUV(this.list, mk.slice(2), L);
        const arr = new Float32Array(cnt * 2);
        for (let i = 0; i < cnt; i++) { arr[i * 2] = uv[0]; arr[i * 2 + 1] = uv[1]; }
        g.setAttribute('uv', new THREE.BufferAttribute(arr, 2));
        mk = 'pal';
      } else if (L.regions && L.regions[mk] && g.attributes.uv) {
        const R = L.regions[mk], uv = g.attributes.uv;
        for (let i = 0; i < cnt; i++) uv.setXY(i, R.u0 + uv.getX(i) * (R.u1 - R.u0), R.v0 + uv.getY(i) * (R.v1 - R.v0));
        mk = 'pal';
      } else if (!g.attributes.uv) {
        g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(cnt * 2), 2));
      }
      g.setAttribute('bi', new THREE.BufferAttribute(new Float32Array(cnt).fill(pc.bone), 1));
      if (!groups.has(mk)) groups.set(mk, []);
      groups.get(mk).push(g);
    }
    this.parts = [];
    for (const [mat, list] of groups) {
      const geom = list.length === 1 ? list[0] : THREE.BufferGeometryUtils.mergeBufferGeometries(list, false);
      if (list.length > 1) list.forEach(g => g.dispose());
      geom.computeBoundingSphere();
      this.parts.push({ mat, geom });
    }
    this.pieces = null;
    this.tris = this.parts.reduce((a, p) => a + (p.geom.index ? p.geom.index.count : p.geom.attributes.position.count) / 3, 0);
    this.verts = this.parts.reduce((a, p) => a + p.geom.attributes.position.count, 0);
    return this;
  }
  dispose() { if (this.parts) this.parts.forEach(p => p.geom.dispose()); this.parts = null; }
}

/**
 * 描邊用的平滑法線：同一個位置的頂點（方塊轉角、圓柱邊緣、接縫）把法線取平均。
 * 描邊外殼沿法線往外推，轉角處的法線若各自朝不同方向，外殼會裂開、描邊斷斷續續
 */
function outlineNormals(g) {
  const P = g.attributes.position, N = g.attributes.normal, cnt = P.count;
  const out = new Float32Array(cnt * 3), keys = new Array(cnt), sum = new Map();
  for (let i = 0; i < cnt; i++) {
    const k = Math.round(P.getX(i) * 200) + ',' + Math.round(P.getY(i) * 200) + ',' + Math.round(P.getZ(i) * 200);
    keys[i] = k;
    let a = sum.get(k);
    if (!a) sum.set(k, a = [0, 0, 0]);
    a[0] += N.getX(i); a[1] += N.getY(i); a[2] += N.getZ(i);
  }
  for (let i = 0; i < cnt; i++) {
    const a = sum.get(keys[i]), l = Math.hypot(a[0], a[1], a[2]);
    if (l > 1e-3) { out[i * 3] = a[0] / l; out[i * 3 + 1] = a[1] / l; out[i * 3 + 2] = a[2] / l; }
    else { out[i * 3] = N.getX(i); out[i * 3 + 1] = N.getY(i); out[i * 3 + 2] = N.getZ(i); } // 正反兩面互相抵消（薄片）：用原本的法線
  }
  return new THREE.BufferAttribute(out, 3);
}

/* ---------------- 實例批次（GPU 蒙皮） ---------------- */
const WHITE = new THREE.Color(1, 1, 1);
const _ident = new THREE.Matrix4();
class Batch {
  /** mats: { pal, energy, membrane, ... }；opt: {cap, outline, shadow, color, override, renderOrder} */
  constructor(tpl, mats, scene, opt) {
    opt = opt || {};
    this.t = tpl; this.mats = mats; this.scene = scene; this.opt = opt;
    this.cap = opt.cap || 8; this.n = 0; this.nb = tpl.bones.length;
    const nb = this.nb;
    this.pose = { r: new Float32Array(nb * 3), p: new Float32Array(nb * 3), s: new Float32Array(nb * 3) };
    this.boneU = { value: null };
    this.colors = opt.color ? new Float32Array(this.cap * 3).fill(1) : null;
    this.visible = true;
    this.meshes = []; this.outlines = []; this.ownMats = [];
    this._create();
  }
  _create() {
    const T = this.t, opt = this.opt, cap = this.cap, nb = this.nb;
    const old = this.boneData;
    this.boneData = new Float32Array(nb * 16 * cap);
    if (old) this.boneData.set(old.subarray(0, Math.min(old.length, this.boneData.length)));
    if (this.boneTex) this.boneTex.dispose();
    const tex = new THREE.DataTexture(this.boneData, nb * 4, cap, THREE.RGBAFormat, THREE.FloatType);
    tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
    this.boneTex = tex; this.boneU.value = tex;
    for (const part of T.parts) {
      const base = opt.override || this.mats[part.mat] || this.mats.pal;
      const mat = skinClone(base, this.boneU);
      this.ownMats.push(mat);
      const m = new THREE.InstancedMesh(part.geom, mat, cap);
      for (let i = 0; i < cap; i++) m.setMatrixAt(i, _ident);
      m.frustumCulled = false; m.count = 0; m.visible = false;
      const cast = !opt.override && opt.shadow !== false && T.shadow && GQ.shadows && part.mat === 'pal';
      m.castShadow = cast;
      if (cast) { const dm = skinDepthMaterial(this.boneU); m.customDepthMaterial = dm; this.ownMats.push(dm); }
      if (opt.renderOrder) m.renderOrder = opt.renderOrder;
      if (this.colors) m.instanceColor = new THREE.InstancedBufferAttribute(this.colors, 3);
      this.scene.add(m);
      this.meshes.push(m);
      let o = null;
      if (!opt.override && opt.outline !== false && T.outline && GQ.outlines && part.mat === 'pal') {
        const om = skinClone(outlineMaterial(), this.boneU);
        if (base.map) { om.map = base.map; om.color.set(0xffffff); } // 描邊跟著該處的配色（深色版）
        this.ownMats.push(om);
        o = new THREE.InstancedMesh(part.geom, om, cap);
        for (let i = 0; i < cap; i++) o.setMatrixAt(i, _ident);
        o.frustumCulled = false; o.count = 0; o.visible = false;
        this.scene.add(o);
      }
      this.outlines.push(o);
    }
  }
  grow() {
    this.cap *= 2;
    if (this.colors) { const c = new Float32Array(this.cap * 3).fill(1); c.set(this.colors); this.colors = c; }
    this.disposeMeshes();
    this._create();
  }
  begin() { this.n = 0; }
  /** root：實例世界矩陣；state 傳給模板動畫；color：每實例色調（受擊閃白等） */
  add(root, state, color) {
    if (this.n >= this.cap) this.grow();
    const T = this.t, P = this.pose, nb = this.nb, bones = T.bones;
    P.r.fill(0); P.p.fill(0); P.s.fill(1);
    if (T.anim && state) T.anim(P, state, T);
    const pr = P.r, pp = P.p, ps = P.s, D = this.boneData, base = this.n * nb * 16, re = root.elements;
    for (let b = 0; b < nb; b++) {
      const B = bones[b], o = base + b * 16;
      const pa = b === 0 ? re : D, po = b === 0 ? 0 : base + B.parent * 16;
      const i3 = b * 3;
      const rx = pr[i3], ry = pr[i3 + 1], rz = pr[i3 + 2];
      const px = B.local.x + pp[i3], py = B.local.y + pp[i3 + 1], pz = B.local.z + pp[i3 + 2];
      const sx = ps[i3], sy = ps[i3 + 1], sz = ps[i3 + 2];
      const p0 = pa[po], p1 = pa[po + 1], p2 = pa[po + 2], p4 = pa[po + 4], p5 = pa[po + 5], p6 = pa[po + 6], p8 = pa[po + 8], p9 = pa[po + 9], p10 = pa[po + 10];
      if (rx === 0 && ry === 0 && rz === 0 && sx === 1 && sy === 1 && sz === 1) {
        D[o] = p0; D[o + 1] = p1; D[o + 2] = p2; D[o + 3] = 0;
        D[o + 4] = p4; D[o + 5] = p5; D[o + 6] = p6; D[o + 7] = 0;
        D[o + 8] = p8; D[o + 9] = p9; D[o + 10] = p10; D[o + 11] = 0;
      } else {
        // 內聯：歐拉角(XYZ) → 旋轉×縮放，再與父矩陣做仿射相乘
        const cx = Math.cos(rx), sxr = Math.sin(rx), cy = Math.cos(ry), syr = Math.sin(ry), cz = Math.cos(rz), szr = Math.sin(rz);
        const ae = cx * cz, af = cx * szr, be = sxr * cz, bf = sxr * szr;
        const l0 = cy * cz * sx, l1 = (af + be * syr) * sx, l2 = (bf - ae * syr) * sx;
        const l4 = -cy * szr * sy, l5 = (ae - bf * syr) * sy, l6 = (be + af * syr) * sy;
        const l8 = syr * sz, l9 = -sxr * cy * sz, l10 = cx * cy * sz;
        D[o] = p0 * l0 + p4 * l1 + p8 * l2; D[o + 1] = p1 * l0 + p5 * l1 + p9 * l2; D[o + 2] = p2 * l0 + p6 * l1 + p10 * l2; D[o + 3] = 0;
        D[o + 4] = p0 * l4 + p4 * l5 + p8 * l6; D[o + 5] = p1 * l4 + p5 * l5 + p9 * l6; D[o + 6] = p2 * l4 + p6 * l5 + p10 * l6; D[o + 7] = 0;
        D[o + 8] = p0 * l8 + p4 * l9 + p8 * l10; D[o + 9] = p1 * l8 + p5 * l9 + p9 * l10; D[o + 10] = p2 * l8 + p6 * l9 + p10 * l10; D[o + 11] = 0;
      }
      D[o + 12] = p0 * px + p4 * py + p8 * pz + pa[po + 12];
      D[o + 13] = p1 * px + p5 * py + p9 * pz + pa[po + 13];
      D[o + 14] = p2 * px + p6 * py + p10 * pz + pa[po + 14];
      D[o + 15] = 1;
    }
    if (this.colors) { const c = color || WHITE, k = this.n * 3; this.colors[k] = c.r; this.colors[k + 1] = c.g; this.colors[k + 2] = c.b; }
    this.n++;
  }
  end() {
    const n = this.visible ? this.n : 0;
    for (const m of this.meshes) {
      m.count = n; m.visible = n > 0;
      if (n && m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    for (const o of this.outlines) if (o) { o.count = n; o.visible = n > 0; }
    if (n) this.boneTex.needsUpdate = true;
  }
  disposeMeshes() {
    for (const m of this.meshes) { this.scene.remove(m); m.dispose(); }
    for (const o of this.outlines) if (o) { this.scene.remove(o); o.dispose(); }
    for (const mt of this.ownMats) mt.dispose();
    this.meshes = []; this.outlines = []; this.ownMats = [];
  }
  dispose() { this.disposeMeshes(); if (this.boneTex) this.boneTex.dispose(); this.boneTex = null; }
}

/** 全域模板快取（遊戲畫面、頭像拍照、工程模式共用；畫質改變時清除） */
const TPL_CACHE = new Map();
function getTemplate(key, builder) {
  let t = TPL_CACHE.get(key);
  if (!t) { t = builder().build(); TPL_CACHE.set(key, t); }
  return t;
}
function clearTemplateCache() { for (const t of TPL_CACHE.values()) t.dispose(); TPL_CACHE.clear(); }
/** 以較低（或較高）網格細分建立模板：用於遠距 LOD */
function withDetail(f, fn) {
  if (f === 1) return fn();
  const d = GQ.detail;
  GQ.detail = d * f;
  try { return fn(); } finally { GQ.detail = d; }
}
const LOD_FAR = { girl: 0.72, mon: 0.8 };
/** 以 Batch 為單位的實例管理 */
class ModelLibrary {
  constructor(scene) { this.scene = scene; this.batches = new Map(); this.epoch = GQ.epoch; }
  template(key, builder) { return getTemplate(key, builder); }
  batch(key, tplKey, builder, mats, opt) {
    let b = this.batches.get(key);
    if (!b) {
      b = new Batch(this.template(tplKey, builder), mats, this.scene, opt);
      this.batches.set(key, b);
    }
    b.used = true;
    return b;
  }
  beginFrame() { for (const b of this.batches.values()) { b.used = false; b.begin(); } }
  endFrame() { for (const b of this.batches.values()) b.end(); }
  clear() {
    for (const b of this.batches.values()) b.dispose();
    this.batches.clear();
  }
  stats() {
    let tris = 0, inst = 0;
    for (const b of this.batches.values()) { tris += b.t.tris * b.n; inst += b.n; }
    return { tris, inst, batches: this.batches.size };
  }
}

/** 由 x(欄)、y(列) 轉世界座標 */
function wx(x) { return x - COLS / 2; }
function wz(y) { return y - ROWS / 2; }
