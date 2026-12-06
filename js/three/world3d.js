'use strict';
/* =========================================================
 *  星娘防線 — three/world3d.js
 *  場景：懸浮於行星上空的戰鬥島嶼、星空、行星、星環、
 *  岩石 / 水晶 / 熔岩、蟲群裂隙、星核
 * ========================================================= */

const ISLAND = { RX: COLS / 2 + 2.3, RZ: ROWS / 2 + 2.1, depth: 9 };
/** 貼圖快取：畫質切換時不必重新生成（標記 _shared 不會被釋放） */
const _worldTex = new Map();
function worldTex(key, make) {
  let t = _worldTex.get(key);
  if (!t) { t = make(); if (t && t.isTexture) t._shared = true; else if (t) { if (t.map) t.map._shared = true; if (t.emap) t.emap._shared = true; } _worldTex.set(key, t); }
  return t;
}
/** 換掉地圖風格時，把舊風格的貼圖從快取拿掉並釋放（key 裡帶著 st.look 標記，例如「@hive:amber」） */
function dropWorldTex(tag) {
  if (!tag) return;
  for (const [k, t] of _worldTex) {
    if (!k.includes(tag)) continue;
    _worldTex.delete(k);
    for (const x of t && t.isTexture ? [t] : [t && t.map, t && t.emap]) if (x) x.dispose();
  }
}

class World3D {
  /** bgScene：遠景（星空 / 行星）放在另一個場景，由 View3D 快取成貼圖；未提供時與主場景相同 */
  constructor(scene, bgScene) {
    this.scene = scene;
    this.bgScene = bgScene || scene;
    this.root = new THREE.Group();
    scene.add(this.root);
    this.bgRoot = new THREE.Group();
    this.bgScene.add(this.bgRoot);
    this.anim = []; this.bgAnim = [];
    this.disposables = [];
    this.portals = []; this.core = null;
  }
  track(o) { this.disposables.push(o); return o; }
  clear() {
    const free = root => root.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        ms.forEach(m => { for (const k of ['map', 'emissiveMap', 'alphaMap']) if (m[k] && !m[k]._shared) m[k].dispose(); m.dispose(); });
      }
    });
    free(this.root); free(this.bgRoot);
    this.scene.remove(this.root); this.bgScene.remove(this.bgRoot);
    this.root = new THREE.Group(); this.scene.add(this.root);
    this.bgRoot = new THREE.Group(); this.bgScene.add(this.bgRoot);
    this.anim = []; this.bgAnim = []; this.portals = []; this.core = null;
  }

  /** 建立整個關卡場景；game 可為 null（例如主選單只要背景） */
  build(si, game, opt) {
    opt = opt || {};
    this.clear();
    // opt.base：用關卡原本的樣子（主選單的星空固定用第 1 關原本的風格，不跟著地圖風格換）
    const st = opt.base ? Object.assign(Object.create(STAGES[si]), { theme: STAGES[si].theme0 || STAGES[si].theme, look: '' }) : STAGES[si], T = st.theme;
    this.si = si; this.stage = st;
    const q = GQ.level;
    this.buildLights(T);
    this.buildSky(st, si);
    if (opt.skyOnly) return;
    const terrain = game ? game.terrain : this.terrainFromMap(st);
    this.buildIsland(st, terrain);
    this.buildRocks(st, terrain);
    if (q >= 1) this.buildDecor(st, terrain);
    this.buildFloaters(st);
    if (game) {
      game.spawns.forEach(s => this.buildPortal(st, s));
      game.exits.forEach(e => this.buildCore(e));
    }
    this.buildAmbient(st);
  }
  terrainFromMap(st) {
    const t = new Uint8Array(COLS * ROWS);
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const ch = st.map[r][c];
      t[r * COLS + c] = ch === '#' ? T_ROCK : ch === '~' ? T_HAZARD : ch === 'L' ? T_CHASM : ch === 'S' ? T_SPAWN : ch === 'E' ? T_EXIT : T_GROUND;
    }
    return t;
  }

  /* ---------- 燈光 ---------- */
  buildLights(T) {
    const hemi = new THREE.HemisphereLight(new THREE.Color(T.hemiSky), new THREE.Color(T.hemiGround), 0.62);
    this.root.add(hemi);
    const sun = new THREE.DirectionalLight(new THREE.Color(T.sun), 0.86);
    sun.position.set(-9, 22, 11);
    sun.target.position.set(0, 0, 0);
    this.root.add(sun); this.root.add(sun.target);
    const c = sun.shadow.camera;
    c.left = -17; c.right = 17; c.top = 13; c.bottom = -13; c.near = 1; c.far = 60;
    sun.shadow.bias = -0.0008;
    sun.shadow.normalBias = 0.02;
    this.sun = sun;
    this.applyShadowQuality();
    const rim = new THREE.DirectionalLight(new THREE.Color(T.rim), 0.5);
    rim.position.set(6, 8, -16);
    this.root.add(rim);
    this.root.add(new THREE.AmbientLight(0xffffff, 0.05));
  }

  /* ---------- 星空與行星 ---------- */
  buildSky(st, si) {
    const T = st.theme;
    const look = st.look || ''; // 地圖風格的快取標記
    const skyTex = worldTex('sky' + si + look, () => makeSkyTexture(T, 31 + si * 17));
    const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 48, 24), new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false }));
    sky.renderOrder = -10;
    this.bgRoot.add(sky);
    this.sky = sky;
    this.bgAnim.push((t) => { sky.rotation.y = t * 0.004; });
    if (this.bgScene !== this.scene) {
      this.bgRoot.add(new THREE.HemisphereLight(new THREE.Color(T.hemiSky), new THREE.Color(T.hemiGround), 0.62));
      const sun = new THREE.DirectionalLight(new THREE.Color(T.sun), 0.86);
      sun.position.set(-9, 22, 11);
      this.bgRoot.add(sun);
      this.bgRoot.add(new THREE.AmbientLight(0xffffff, 0.05));
    }

    // 主行星（位於島嶼下方遠處）
    const P = T.planet;
    const tex = worldTex('planet' + si + look, () => makePlanetTextures(P, 100 + si));
    const pr = 150;
    const pmat = new THREE.MeshPhongMaterial({ map: tex.map, shininess: 6, specular: 0x111111, fog: false });
    if (tex.emap) { pmat.emissiveMap = tex.emap; pmat.emissive = new THREE.Color(0xffffff); pmat.emissiveIntensity = 0.9; }
    const planet = new THREE.Mesh(new THREE.SphereGeometry(pr, sg(72, 24), sg(48, 16)), pmat);
    const pg = new THREE.Group();
    pg.position.set(-70, -175, -250);
    pg.add(planet);
    planet.rotation.z = 0.35;
    this.bgAnim.push((t) => { planet.rotation.y = t * 0.012; });
    // 大氣光暈
    const atmo = new THREE.Mesh(new THREE.SphereGeometry(pr * 1.09, sg(48, 16), sg(32, 12)), new THREE.ShaderMaterial({
      uniforms: { c: { value: new THREE.Color(P.atmo) }, sunDir: { value: new THREE.Vector3(-0.4, 0.9, 0.5).normalize() } },
      vertexShader: 'varying vec3 vN; varying vec3 vV; varying vec3 vW; void main(){ vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.0); vV = normalize(-mv.xyz); vW = normalize((modelMatrix*vec4(normal,0.0)).xyz); gl_Position = projectionMatrix*mv; }',
      fragmentShader: 'uniform vec3 c; uniform vec3 sunDir; varying vec3 vN; varying vec3 vV; varying vec3 vW; void main(){ float f = 1.0 - abs(dot(vN, vV)); float lit = 0.35 + 0.65*max(0.0, dot(vW, sunDir)); float a = pow(f, 2.2) * 1.4 * lit; gl_FragColor = vec4(c * a, a); }',
      side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    }));
    pg.add(atmo);
    // 內側大氣邊緣
    const rimM = new THREE.Mesh(new THREE.SphereGeometry(pr * 1.005, sg(48, 16), sg(32, 12)), new THREE.ShaderMaterial({
      uniforms: { c: { value: new THREE.Color(P.atmo) } },
      vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
      fragmentShader: 'uniform vec3 c; varying vec3 vN; varying vec3 vV; void main(){ float f = 1.0 - max(0.0, dot(vN, vV)); float a = pow(f, 3.0) * 0.9; gl_FragColor = vec4(c * a, a); }',
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    }));
    pg.add(rimM);
    if (P.rings) {
      // 一般星環；黑洞（P.disk）是貼近表面、往外淡出的發光吸積盤（疊加混色）
      const r0 = P.disk ? 1.1 : 1.35, r1 = P.disk ? 2.0 : 2.25;
      const rt = worldTex('ring' + si + look, () => (P.disk ? makeDiskTexture(P.ring, 7 + si, P.diskHot, P.diskCool) : makeRingTexture(P.ring, 7 + si)));
      const rg = new THREE.RingGeometry(pr * r0, pr * r1, sg(128, 48), 1);
      const uv = rg.attributes.uv, pos = rg.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const r = Math.hypot(pos.getX(i), pos.getY(i));
        uv.setXY(i, (r - pr * r0) / (pr * (r1 - r0)), 0.5);
      }
      const ring = new THREE.Mesh(rg, new THREE.MeshBasicMaterial(Object.assign({ map: rt, transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false, opacity: 0.9 },
        P.disk ? { blending: THREE.AdditiveBlending, opacity: 0.8 } : {})));
      ring.rotation.x = -Math.PI / 2 + 0.32;
      ring.rotation.y = 0.25;
      pg.add(ring);
    }
    const moons = P.moons || (si % 2 ? 1 : 0);
    for (let k = 0; k < moons; k++) {
      const mt = worldTex('moon' + k, () => makePlanetTextures({ kind: 'desert', base: '#8a8a90', c2: '#b0b0b8', c3: '#5a5a66' }, 300 + k));
      const moon = new THREE.Mesh(new THREE.SphereGeometry(14 + k * 6, sg(32, 12), sg(24, 8)), new THREE.MeshPhongMaterial({ map: mt.map, shininess: 4, fog: false }));
      moon.position.set(140 + k * 90, -40 - k * 30, -330 + k * 40);
      this.bgRoot.add(moon);
    }
    // 遠方恆星光芒
    const flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTexture(), color: new THREE.Color(T.sun), blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true, opacity: 0.9 }));
    flare.position.set(-260, 160, -420); flare.scale.set(120, 120, 1);
    this.bgRoot.add(flare);
    this.bgRoot.add(pg);
    this.planetGroup = pg;

    // 閃爍星點
    if (GQ.level >= 2) {
      const n = 380, pos = new Float32Array(n * 3), ph = new Float32Array(n);
      const rnd = mulberry32(si + 5);
      for (let i = 0; i < n; i++) {
        const u = rnd() * 2 - 1, a = rnd() * TAU, r = 560, s = Math.sqrt(1 - u * u);
        pos[i * 3] = Math.cos(a) * s * r; pos[i * 3 + 1] = u * r; pos[i * 3 + 2] = Math.sin(a) * s * r;
        ph[i] = rnd() * 10;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('ph', new THREE.BufferAttribute(ph, 1));
      const m = new THREE.ShaderMaterial({
        uniforms: { t: { value: 0 }, tex: { value: softTexture() }, px: { value: 1 } },
        vertexShader: 'attribute float ph; uniform float t; uniform float px; varying float vA; void main(){ vA = 0.45 + 0.55*sin(t*1.7 + ph*6.0); vec4 mv = modelViewMatrix*vec4(position,1.0); gl_PointSize = (2.5 + 2.0*fract(ph*3.7)) * px; gl_Position = projectionMatrix*mv; }',
        fragmentShader: 'uniform sampler2D tex; varying float vA; void main(){ vec4 c = texture2D(tex, gl_PointCoord); gl_FragColor = vec4(vec3(0.9,0.95,1.0)*c.a*vA, c.a*vA); }',
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
      });
      const pts = new THREE.Points(g, m);
      pts.frustumCulled = false;
      this.bgRoot.add(pts);
      this.twinkle = m;
      this.bgAnim.push((t) => { m.uniforms.t.value = t; m.uniforms.px.value = window.devicePixelRatio || 1; });
    }
  }

  /* ---------- 懸浮島嶼 ---------- */
  islandOutline(seed) {
    const nz = makeNoise(seed, 0);
    const N = sg(96, 40), pts = [];
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU, ca = Math.cos(a), sa = Math.sin(a), n = 5.5;
      const x = Math.sign(ca) * Math.pow(Math.abs(ca), 2 / n) * ISLAND.RX;
      const z = Math.sign(sa) * Math.pow(Math.abs(sa), 2 / n) * ISLAND.RZ;
      const k = 1 + (nz(i * 0.35, 0.5, 3) - 0.5) * 0.09;
      pts.push([x * k, z * k]);
    }
    return pts;
  }
  buildIsland(st, terrain) {
    const T = st.theme, seed = hashStr(st.key) % 1000;
    const outline = this.islandOutline(seed);
    const bounds = { x0: -ISLAND.RX - 0.8, x1: ISLAND.RX + 0.8, z0: -ISLAND.RZ - 0.8, z1: ISLAND.RZ + 0.8 };
    const ppu = GQ.level >= 3 ? 60 : GQ.level >= 1 ? 48 : 40;
    const gtex = worldTex('ground' + st.key + (st.look || '') + ppu + (terrain.join ? terrain.join('') : ''), () => texFromCanvas(makeGroundTexture(st, terrain, bounds, ppu), { aniso: GQ.aniso || 8 }));
    gtex.anisotropy = GQ.aniso || 8; gtex.needsUpdate = true;
    const gc = gtex.image;
    // 頂面
    const shape = new THREE.Shape();
    outline.forEach((p, i) => (i ? shape.lineTo(p[0], -p[1]) : shape.moveTo(p[0], -p[1])));
    const top = new THREE.ShapeGeometry(shape, 1);
    top.rotateX(-Math.PI / 2);
    const pos = top.attributes.position, uv = top.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, (pos.getX(i) - bounds.x0) / (bounds.x1 - bounds.x0), 1 - (pos.getZ(i) - bounds.z0) / (bounds.z1 - bounds.z0));
    }
    const topMesh = new THREE.Mesh(top, new THREE.MeshLambertMaterial({ map: gtex, color: new THREE.Color(T.groundTint || '#e6e6e6') }));
    topMesh.userData.recv = true; topMesh.receiveShadow = GQ.shadows;
    topMesh.position.y = -0.002;
    this.root.add(topMesh);
    this.groundCanvas = gc;
    // 下方懸崖（倒錐形岩體）
    const nz = makeNoise(seed + 7, 0);
    const K = sg(7, 4), N = outline.length;
    const verts = [], cols = [];
    const cA = new THREE.Color(T.cliff), cB = new THREE.Color(T.cliffDark), cTop = new THREE.Color(T.ground3);
    const ringPts = [];
    for (let k = 0; k <= K; k++) {
      const f = k / K;
      const y = k === 0 ? 0 : -(0.6 + Math.pow(f, 1.25) * ISLAND.depth);
      const sc = k === 0 ? 1 : 1 - Math.pow(f, 1.7) * 0.86;
      const ring = [];
      for (let i = 0; i < N; i++) {
        const j = k === 0 ? 0 : (nz(i * 0.5, k * 0.9, 3) - 0.5) * 0.35;
        ring.push([outline[i][0] * (sc + j * 0.25), y + (k ? (nz(i * 0.7 + 9, k, 2) - 0.5) * 1.2 : 0), outline[i][1] * (sc + j * 0.25)]);
      }
      ringPts.push(ring);
    }
    const tip = [0, -ISLAND.depth - 4.5, 0];
    const col = (y) => { const f = clamp(-y / (ISLAND.depth + 3), 0, 1); const c = cA.clone().lerp(cB, f); if (y > -0.7) c.lerp(cTop, 0.6); return c; };
    const pushTri = (a, b, c) => { for (const p of [a, b, c]) { verts.push(p[0], p[1], p[2]); const cc = col(p[1]); cols.push(cc.r, cc.g, cc.b); } };
    for (let k = 0; k < K; k++) for (let i = 0; i < N; i++) {
      const a = ringPts[k][i], b = ringPts[k][(i + 1) % N], c = ringPts[k + 1][i], d = ringPts[k + 1][(i + 1) % N];
      pushTri(a, c, b); pushTri(b, c, d);
    }
    for (let i = 0; i < N; i++) pushTri(ringPts[K][i], tip, ringPts[K][(i + 1) % N]);
    const cg = new THREE.BufferGeometry();
    cg.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    cg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    cg.computeVertexNormals();
    const cliff = new THREE.Mesh(cg, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }));
    cliff.receiveShadow = false;
    this.root.add(cliff);
    // 邊緣發光線
    const edge = new THREE.BufferGeometry().setFromPoints(outline.map(p => new THREE.Vector3(p[0], 0.02, p[1])).concat([new THREE.Vector3(outline[0][0], 0.02, outline[0][1])]));
    this.root.add(new THREE.Line(edge, new THREE.LineBasicMaterial({ color: new THREE.Color(T.detail), transparent: true, opacity: 0.35 })));
    // 底部能量核心光
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTexture(), color: new THREE.Color(T.crystal), blending: THREE.AdditiveBlending, transparent: true, opacity: 0.55, depthWrite: false }));
    glow.position.set(0, -ISLAND.depth - 4, 0); glow.scale.set(9, 9, 1);
    this.root.add(glow);
    this.anim.push((t) => { glow.material.opacity = 0.45 + Math.sin(t * 1.3) * 0.12; });
  }

  /* ---------- 岩石 / 水晶 / 熔岩 ---------- */
  rockGeom(r, rnd, detail) {
    const g = new THREE.IcosahedronGeometry(r, detail);
    const p = g.attributes.position;
    const seen = new Map();
    for (let i = 0; i < p.count; i++) {
      const key = p.getX(i).toFixed(3) + p.getY(i).toFixed(3) + p.getZ(i).toFixed(3);
      let k = seen.get(key);
      if (k === undefined) { k = 0.75 + rnd() * 0.5; seen.set(key, k); }
      p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.8, p.getZ(i) * k);
    }
    g.computeVertexNormals();
    return g;
  }
  buildRocks(st, terrain) {
    const T = st.theme, rnd = mulberry32(hashStr(st.key + 'rocks'));
    const rocks = [], crystals = [], lava = [];
    const det = GQ.level >= 3 ? 1 : 0;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const t = terrain[r * COLS + c], x = wx(c + 0.5), z = wz(r + 0.5);
      if (t === T_ROCK) {
        const n = 1 + (rnd() < 0.6 ? 1 : 0) + (GQ.level >= 2 && rnd() < 0.4 ? 1 : 0);
        for (let k = 0; k < n; k++) {
          const rr = k === 0 ? 0.36 + rnd() * 0.1 : 0.16 + rnd() * 0.12;
          const g = this.rockGeom(rr, rnd, det);
          g.rotateY(rnd() * TAU);
          if (T.rockScale) g.scale(T.rockScale[0], T.rockScale[1], T.rockScale[2]); // 冰柱、菌巢、黑曜石各有形狀
          g.translate(x + (k ? (rnd() - 0.5) * 0.5 : 0), rr * 0.55, z + (k ? (rnd() - 0.5) * 0.5 : 0));
          rocks.push(g);
        }
        if (rnd() < 0.55) {
          const nc = 2 + ((rnd() * 3) | 0);
          for (let k = 0; k < nc; k++) {
            const g = new THREE.OctahedronGeometry(0.07 + rnd() * 0.06, 0);
            g.scale(1, 2.6 + rnd() * 2, 1);
            g.rotateZ((rnd() - 0.5) * 0.9); g.rotateX((rnd() - 0.5) * 0.9);
            g.translate(x + (rnd() - 0.5) * 0.6, 0.3 + rnd() * 0.25, z + (rnd() - 0.5) * 0.6);
            crystals.push(g);
          }
        }
      } else if (t === T_CHASM) {
        const g = new THREE.PlaneGeometry(1.02, 1.02); g.rotateX(-Math.PI / 2); g.translate(x, 0.015, z);
        lava.push(g);
      }
    }
    const merge = list => { const nn = list.map(g => (g.index ? g.toNonIndexed() : g)); const m = THREE.BufferGeometryUtils.mergeBufferGeometries(nn, false); list.forEach(g => g.dispose()); return m; };
    if (rocks.length) {
      const m = new THREE.Mesh(merge(rocks), new THREE.MeshLambertMaterial({ color: new THREE.Color(T.rock), flatShading: true }));
      m.userData.cast = m.userData.recv = true; m.castShadow = GQ.shadows; m.receiveShadow = GQ.shadows;
      this.root.add(m);
    }
    if (crystals.length) {
      const m = new THREE.Mesh(merge(crystals), new THREE.MeshBasicMaterial({ color: new THREE.Color(T.crystal).multiplyScalar(1.6), toneMapped: false }));
      this.root.add(m);
    }
    if (lava.length) {
      const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(T.chasmGlow || '#ff7a20'), transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
      const m = new THREE.Mesh(merge(lava), mat);
      this.root.add(m);
      this.anim.push((t) => { mat.opacity = 0.38 + Math.sin(t * 2.1) * 0.12 + Math.sin(t * 5.3) * 0.05; });
    }
  }
  /* ---------- 島嶼邊緣裝飾 ---------- */
  buildDecor(st, terrain) {
    const T = st.theme, rnd = mulberry32(hashStr(st.key + 'decor'));
    const n = Math.round(46 * (GQ.decor || 1));
    const rocks = [], glows = [];
    for (let k = 0; k < n; k++) {
      // 只放在戰場外圍的島嶼邊緣
      let x, z, tries = 0;
      do {
        const a = rnd() * TAU, f = 0.86 + rnd() * 0.12;
        x = Math.cos(a) * ISLAND.RX * f; z = Math.sin(a) * ISLAND.RZ * f;
        tries++;
      } while ((Math.abs(x) < COLS / 2 + 0.2 && Math.abs(z) < ROWS / 2 + 0.2) && tries < 20);
      if (Math.abs(x) < COLS / 2 + 0.2 && Math.abs(z) < ROWS / 2 + 0.2) continue;
      if (rnd() < 0.7) {
        const r = 0.15 + rnd() * 0.35, g = this.rockGeom(r, rnd, 0);
        g.translate(x, r * 0.4, z); rocks.push(g);
      } else {
        const g = new THREE.OctahedronGeometry(0.08 + rnd() * 0.1, 0); g.scale(1, 3 + rnd() * 2, 1);
        g.rotateZ((rnd() - 0.5) * 0.6); g.translate(x, 0.25, z); glows.push(g);
      }
    }
    const merge = list => THREE.BufferGeometryUtils.mergeBufferGeometries(list.map(g => (g.index ? g.toNonIndexed() : g)), false);
    if (rocks.length) { const m = new THREE.Mesh(merge(rocks), new THREE.MeshLambertMaterial({ color: new THREE.Color(T.rock), flatShading: true })); m.userData.cast = true; m.castShadow = GQ.shadows; this.root.add(m); }
    if (glows.length) this.root.add(new THREE.Mesh(merge(glows), new THREE.MeshBasicMaterial({ color: new THREE.Color(T.crystal).multiplyScalar(1.5), toneMapped: false })));
  }
  /* ---------- 環繞島嶼的漂浮碎石 ---------- */
  buildFloaters(st) {
    const T = st.theme, rnd = mulberry32(hashStr(st.key + 'float'));
    const n = Math.round(34 * (GQ.decor || 1));
    if (!n) return;
    const g = this.rockGeom(1, rnd, 0);
    const mesh = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ color: new THREE.Color(T.cliff), flatShading: true }), n);
    mesh.frustumCulled = false;
    const items = [];
    for (let i = 0; i < n; i++) {
      const a = rnd() * TAU, d = 1.05 + rnd() * 0.9;
      items.push({ a, d, y: -2 - rnd() * 14, s: 0.2 + rnd() * rnd() * 1.6, sp: (rnd() - 0.5) * 0.04, ph: rnd() * TAU, rx: rnd() * TAU, ry: rnd() * TAU });
    }
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3();
    this.anim.push((t) => {
      for (let i = 0; i < n; i++) {
        const it = items[i], a = it.a + t * it.sp;
        v.set(Math.cos(a) * ISLAND.RX * it.d * 1.25, it.y + Math.sin(t * 0.6 + it.ph) * 0.4, Math.sin(a) * ISLAND.RZ * it.d * 1.35);
        e.set(it.rx + t * 0.1, it.ry + t * 0.07, 0); q.setFromEuler(e); s.set(it.s, it.s, it.s);
        m.compose(v, q, s); mesh.setMatrixAt(i, m);
      }
      mesh.instanceMatrix.needsUpdate = true;
    });
    this.root.add(mesh);
  }

  /* ---------- 蟲群裂隙（出生點）：零件合併為 4 個網格 ---------- */
  buildPortal(st, s) {
    const P = st.mpal;
    const grp = new THREE.Group();
    grp.position.set(wx(s.cx + 0.5), 0, wz(s.cy + 0.5));
    const dirX = Math.cos(s.dir), dirZ = Math.sin(s.dir);
    grp.rotation.y = Math.atan2(dirX, dirZ);
    const merge = list => THREE.BufferGeometryUtils.mergeBufferGeometries(list.map(g => (g.index ? g.toNonIndexed() : g)), false);
    // 肉質外環＋基座＋骨刺（單一網格、頂點色）
    const parts = [], cols = [];
    const push = (g, hex) => { g = g.index ? g.toNonIndexed() : g; const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); if (g.attributes.uv) g.deleteAttribute('uv'); parts.push(g); };
    const ring = new THREE.TorusGeometry(0.62, 0.13, sg(10, 5), sg(30, 12)); ring.translate(0, 0.72, -0.15); push(ring, P.shell);
    const base = new THREE.CylinderGeometry(0.55, 0.75, 0.16, sg(16, 6)); base.translate(0, 0.06, -0.15); push(base, P.shell);
    const ns = sg(9, 5);
    for (let k = 0; k < ns; k++) {
      const a = (k / ns) * TAU;
      const g = new THREE.ConeGeometry(0.06, 0.32, 6);
      g.rotateZ(-Math.PI / 2); g.translate(0.16, 0, 0); g.rotateZ(a);
      g.translate(Math.cos(a) * 0.68, 0.72 + Math.sin(a) * 0.68, -0.15);
      push(g, P.claw);
    }
    const body = new THREE.Mesh(merge(parts), new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 60, specular: 0x444444 }));
    grp.add(body);
    const swirl = new THREE.Mesh(new THREE.CircleGeometry(0.56, sg(32, 12)), new THREE.MeshBasicMaterial({ map: makeSwirlTexture(P.glow), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    swirl.position.set(0, 0.72, -0.12);
    grp.add(swirl);
    const darkG = new THREE.CircleGeometry(0.5, sg(24, 10)); darkG.translate(0, 0.72, -0.2);
    const bulbs = [];
    for (let k = 0; k < 3; k++) { const g = new THREE.SphereGeometry(0.14, 8, 6); g.translate((k - 1) * 0.42, 0.12, -0.05 + (k % 2) * 0.2); bulbs.push(g); }
    grp.add(new THREE.Mesh(darkG, new THREE.MeshBasicMaterial({ color: new THREE.Color(P.dark) })));
    grp.add(new THREE.Mesh(merge(bulbs), new THREE.MeshBasicMaterial({ color: new THREE.Color(P.glow).multiplyScalar(1.3), toneMapped: false })));
    this.root.add(grp);
    this.portals.push(grp);
    const ph = Math.random() * 10;
    this.anim.push((t) => {
      swirl.rotation.z = -t * 1.8;
      const k = 1 + Math.sin(t * 2.6 + ph) * 0.04;
      body.scale.set(k, k, 1);
    });
  }

  /* ---------- 星核（基地） ---------- */
  buildCore(e) {
    const grp = new THREE.Group();
    grp.position.set(wx(e.cx + 0.5), 0, wz(e.cy + 0.5));
    const metal = new THREE.MeshPhongMaterial({ color: 0x4a5a7a, shininess: 90, specular: 0x8899aa });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 0.22, 6), metal);
    base.position.y = 0.11; base.userData.cast = true; base.castShadow = GQ.shadows; grp.add(base);
    const base2 = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.16, 6), metal);
    base2.position.y = 0.3; grp.add(base2);
    const glowC = new THREE.Color('#7fe8ff');
    const glowMat = new THREE.MeshBasicMaterial({ color: glowC.clone().multiplyScalar(1.4), toneMapped: false });
    const ringG = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.025, 4, 6), glowMat);
    ringG.rotation.x = Math.PI / 2; ringG.rotation.z = Math.PI / 6; ringG.position.y = 0.23; grp.add(ringG);
    const crystalMat = new THREE.MeshPhongMaterial({ color: 0x9ff4ff, emissive: 0x3ad8ff, emissiveIntensity: 1.2, shininess: 120, specular: 0xffffff, transparent: true, opacity: 0.92 });
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), crystalMat);
    crystal.scale.set(1, 1.9, 1);
    grp.add(crystal);
    const inner = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), glowMat);
    inner.scale.set(1, 1.9, 1); grp.add(inner);
    const rings = [];
    for (let k = 0; k < 2; k++) {
      const r = new THREE.Mesh(new THREE.TorusGeometry(0.46 + k * 0.12, 0.018, 4, sg(40, 16)), glowMat);
      grp.add(r); rings.push(r);
    }
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.16, 7, 12, 1, true), new THREE.MeshBasicMaterial({ color: glowC, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.y = 4; grp.add(beam);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTexture(), color: glowC, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.7, depthWrite: false }));
    halo.scale.set(2.2, 2.2, 1); halo.position.y = 1.0; grp.add(halo);
    this.root.add(grp);
    this.core = { grp, crystal, inner, rings, glowMat, crystalMat, halo, beam, hit: 0, frac: 1 };
    const C = this.core;
    const healthy = new THREE.Color('#7fe8ff'), hurt = new THREE.Color('#ff3a4a');
    this.anim.push((t, dt) => {
      C.hit = Math.max(0, C.hit - dt * 2.5);
      const y = 1.0 + Math.sin(t * 1.8) * 0.08;
      crystal.position.y = y; inner.position.y = y;
      crystal.rotation.y = t * 0.9; inner.rotation.y = -t * 1.4;
      rings[0].position.y = y; rings[1].position.y = y;
      rings[0].rotation.set(Math.PI / 2 + Math.sin(t) * 0.4, t * 1.2, 0);
      rings[1].rotation.set(Math.PI / 2 - 0.5, -t * 0.8, 0.6);
      const c = healthy.clone().lerp(hurt, clamp(1 - C.frac, 0, 1) * 0.85 + C.hit * 0.5);
      glowMat.color.copy(c).multiplyScalar(1.4 + C.hit);
      crystalMat.emissive.copy(c).multiplyScalar(0.6 + C.hit);
      halo.material.color.copy(c);
      halo.scale.setScalar(2.2 + C.hit * 1.5 + Math.sin(t * 3) * 0.1);
      beam.material.color.copy(c);
      grp.position.x = wx(e.cx + 0.5) + (C.hit > 0 ? (Math.random() - 0.5) * C.hit * 0.08 : 0);
    });
  }

  /* ---------- 環境粒子（孢子、沙塵、雪、餘燼…） ---------- */
  buildAmbient(st) {
    const T = st.theme;
    const n = Math.round(260 * (GQ.particles || 1));
    if (n <= 0) return;
    const pos = new Float32Array(n * 3), seed = new Float32Array(n);
    const rnd = mulberry32(hashStr(st.key + 'amb'));
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (rnd() - 0.5) * 34; pos[i * 3 + 1] = rnd() * 6; pos[i * 3 + 2] = (rnd() - 0.5) * 24;
      seed[i] = rnd();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    const kind = T.ambient;
    const fall = kind === 'snow' ? -0.45 : kind === 'embers' ? 0.55 : kind === 'dust' ? -0.05 : 0.12;
    const wind = kind === 'dust' ? 1.4 : kind === 'snow' ? 0.3 : 0.15;
    const m = new THREE.ShaderMaterial({
      uniforms: { t: { value: 0 }, tex: { value: softTexture() }, col: { value: new THREE.Color(T.ambientColor) }, px: { value: 1 }, fall: { value: fall }, wind: { value: wind } },
      vertexShader: [
        'attribute float seed; uniform float t; uniform float px; uniform float fall; uniform float wind; varying float vA;',
        'void main(){',
        '  vec3 p = position;',
        '  p.y = mod(p.y + t*fall*(0.6+seed) + 60.0, 6.0);',
        '  p.x = mod(p.x + t*wind*(0.5+seed) + sin(t*0.7+seed*20.0)*0.6 + 17.0 + 340.0, 34.0) - 17.0;',
        '  p.z += sin(t*0.5 + seed*31.0)*0.5;',
        '  vA = smoothstep(0.0, 0.8, p.y) * smoothstep(6.0, 4.5, p.y) * (0.5 + 0.5*sin(t*2.0 + seed*40.0));',
        '  vec4 mv = modelViewMatrix*vec4(p,1.0);',
        '  gl_PointSize = (14.0 + seed*16.0) * px / -mv.z;',
        '  gl_Position = projectionMatrix*mv;',
        '}'].join('\n'),
      fragmentShader: 'uniform sampler2D tex; uniform vec3 col; varying float vA; void main(){ vec4 c = texture2D(tex, gl_PointCoord); float a = c.a*vA*0.75; gl_FragColor = vec4(col*a, a); }',
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const pts = new THREE.Points(g, m);
    pts.frustumCulled = false;
    this.root.add(pts);
    this.anim.push((t) => { m.uniforms.t.value = t; m.uniforms.px.value = (window.devicePixelRatio || 1) * (innerHeight / 720); });
  }

  /** 只切換陰影相關設定（自動畫質用：不重建任何幾何，避免切換瞬間卡頓） */
  applyShadowQuality() {
    const sun = this.sun;
    if (sun) {
      sun.castShadow = true;   // 保持著色器變體不變；實際是否產生陰影由物件旗標與是否更新陰影貼圖決定
      const S = GQ.level >= 4 ? 2048 : 1024;
      if (sun.shadow.mapSize.x !== S) {
        sun.shadow.mapSize.set(S, S);
        if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
      }
    }
    this.root.traverse(o => {
      if (!o.isMesh) return;
      if (o.userData.cast) o.castShadow = GQ.shadows;
      if (o.userData.recv) o.receiveShadow = GQ.shadows;
    });
  }
  /** animateBg：遠景是否持續動畫（遊戲中遠景被快取成貼圖，保持靜止以免跳動） */
  update(t, dt, animateBg) {
    for (const f of this.anim) f(t, dt);
    if (animateBg !== false) for (const f of this.bgAnim) f(t, dt);
  }
  coreHit(frac) { if (this.core) { this.core.hit = 1; this.core.frac = frac; } }
  setCoreFrac(frac) { if (this.core) this.core.frac = frac; }
}
