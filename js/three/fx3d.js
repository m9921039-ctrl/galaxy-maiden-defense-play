'use strict';
/* =========================================================
 *  星娘防線 — three/fx3d.js
 *  特效：粒子、碎片、投射物、光束 / 閃電、衝擊波、血條、
 *  路徑箭頭、格線、射程圈、圓形陰影、浮動文字
 * ========================================================= */

/* ---------- 粒子（單一 draw call） ---------- */
class Particles {
  constructor(scene, max, additive) {
    this.max = max; this.n = 0;
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 3);
    this.size = new Float32Array(max); this.alpha = new Float32Array(max);
    this.vel = new Float32Array(max * 3); this.life = new Float32Array(max); this.maxLife = new Float32Array(max);
    this.grav = new Float32Array(max); this.drag = new Float32Array(max); this.s0 = new Float32Array(max); this.s1 = new Float32Array(max);
    const g = new THREE.BufferGeometry();
    this.aPos = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.aCol = new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage);
    this.aSize = new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage);
    this.aAlpha = new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.aPos); g.setAttribute('color', this.aCol);
    g.setAttribute('size', this.aSize); g.setAttribute('alpha', this.aAlpha);
    g.setDrawRange(0, 0);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { tex: { value: softTexture() }, scale: { value: 600 } },
      vertexShader: 'attribute float size; attribute float alpha; attribute vec3 color; varying vec3 vC; varying float vA; uniform float scale; void main(){ vC = color; vA = alpha; vec4 mv = modelViewMatrix*vec4(position,1.0); gl_PointSize = max(1.0, size * scale / -mv.z); gl_Position = projectionMatrix*mv; }',
      fragmentShader: additive
        ? 'uniform sampler2D tex; varying vec3 vC; varying float vA; void main(){ float a = texture2D(tex, gl_PointCoord).a * vA; gl_FragColor = vec4(vC*a, a); }'
        : 'uniform sampler2D tex; varying vec3 vC; varying float vA; void main(){ float a = texture2D(tex, gl_PointCoord).a * vA; if (a < 0.01) discard; gl_FragColor = vec4(vC, a); }',
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = additive ? 5 : 4;
    scene.add(this.points);
    this.cap = max;
  }
  spawn(x, y, z, vx, vy, vz, life, size, color, o) {
    if (this.n >= this.cap) return;
    const i = this.n++, i3 = i * 3;
    this.pos[i3] = x; this.pos[i3 + 1] = y; this.pos[i3 + 2] = z;
    this.vel[i3] = vx; this.vel[i3 + 1] = vy; this.vel[i3 + 2] = vz;
    this.col[i3] = color.r; this.col[i3 + 1] = color.g; this.col[i3 + 2] = color.b;
    this.life[i] = life; this.maxLife[i] = life;
    this.grav[i] = o && o.grav !== undefined ? o.grav : 0;
    this.drag[i] = o && o.drag !== undefined ? o.drag : 1.5;
    this.s0[i] = size; this.s1[i] = o && o.grow !== undefined ? size * o.grow : size * 0.3;
    this.size[i] = size; this.alpha[i] = 1;
  }
  update(dt) {
    let n = this.n;
    for (let i = 0; i < n; i++) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        n--;
        if (i !== n) this.copy(n, i);
        i--; continue;
      }
      const i3 = i * 3, d = Math.max(0, 1 - this.drag[i] * dt);
      this.vel[i3] *= d; this.vel[i3 + 1] = this.vel[i3 + 1] * d - this.grav[i] * dt; this.vel[i3 + 2] *= d;
      this.pos[i3] += this.vel[i3] * dt; this.pos[i3 + 1] += this.vel[i3 + 1] * dt; this.pos[i3 + 2] += this.vel[i3 + 2] * dt;
      if (this.pos[i3 + 1] < 0.02 && this.grav[i] > 0) { this.pos[i3 + 1] = 0.02; this.vel[i3 + 1] *= -0.3; }
      const k = 1 - this.life[i] / this.maxLife[i];
      this.size[i] = this.s0[i] + (this.s1[i] - this.s0[i]) * k;
      this.alpha[i] = k < 0.1 ? k * 10 : 1 - (k - 0.1) / 0.9;
    }
    this.n = n;
    this.points.geometry.setDrawRange(0, n);
    this.aPos.needsUpdate = true; this.aCol.needsUpdate = true; this.aSize.needsUpdate = true; this.aAlpha.needsUpdate = true;
  }
  copy(from, to) {
    const f3 = from * 3, t3 = to * 3;
    for (let k = 0; k < 3; k++) { this.pos[t3 + k] = this.pos[f3 + k]; this.vel[t3 + k] = this.vel[f3 + k]; this.col[t3 + k] = this.col[f3 + k]; }
    this.life[to] = this.life[from]; this.maxLife[to] = this.maxLife[from]; this.grav[to] = this.grav[from]; this.drag[to] = this.drag[from];
    this.s0[to] = this.s0[from]; this.s1[to] = this.s1[from]; this.size[to] = this.size[from]; this.alpha[to] = this.alpha[from];
  }
  clear() { this.n = 0; this.points.geometry.setDrawRange(0, 0); }
  dispose(scene) { scene.remove(this.points); this.points.geometry.dispose(); this.mat.dispose(); }
}

/* ---------- 共用小貼圖 ---------- */
let _beamTex = null;
function beamTexture() {
  if (_beamTex) return _beamTex;
  const c = makeCanvas(4, 64), g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 64);
  gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.5)'); gr.addColorStop(0.5, 'rgba(255,255,255,1)');
  gr.addColorStop(0.65, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 4, 64);
  _beamTex = new THREE.CanvasTexture(c);
  return _beamTex;
}
let _blobTex = null;
function blobTexture() {
  if (_blobTex) return _blobTex;
  const c = makeCanvas(64, 64), g = c.getContext('2d');
  const rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  rg.addColorStop(0, 'rgba(0,0,0,0.55)'); rg.addColorStop(0.6, 'rgba(0,0,0,0.3)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
  _blobTex = new THREE.CanvasTexture(c);
  return _blobTex;
}

let _sigilTex = null;
/** 首領腳下的紋章（白色，顏色由實例色決定）：外圈粗環＋內圈細環、刻度、三個尖角符文、中圈，中間淡淡的光 */
function sigilTexture() {
  if (_sigilTex) return _sigilTex;
  const S = 256, c = makeCanvas(S, S), g = c.getContext('2d'), C = S / 2;
  const rg = g.createRadialGradient(C, C, 0, C, C, C);
  rg.addColorStop(0, 'rgba(255,255,255,0.2)'); rg.addColorStop(0.75, 'rgba(255,255,255,0.07)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = rg; g.fillRect(0, 0, S, S);
  g.strokeStyle = '#fff'; g.fillStyle = '#fff';
  g.lineWidth = S * 0.026; g.beginPath(); g.arc(C, C, C * 0.93, 0, TAU); g.stroke();
  g.lineWidth = S * 0.01; g.beginPath(); g.arc(C, C, C * 0.79, 0, TAU); g.stroke();
  g.lineWidth = S * 0.012;
  for (let k = 0; k < 36; k++) {
    const a = (k / 36) * TAU, r0 = C * 0.81, r1 = C * (k % 3 ? 0.86 : 0.9);
    g.beginPath(); g.moveTo(C + Math.cos(a) * r0, C + Math.sin(a) * r0); g.lineTo(C + Math.cos(a) * r1, C + Math.sin(a) * r1); g.stroke();
  }
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU - Math.PI / 2;
    g.beginPath(); g.moveTo(C + Math.cos(a) * C * 0.75, C + Math.sin(a) * C * 0.75);
    g.lineTo(C + Math.cos(a + 0.13) * C * 0.58, C + Math.sin(a + 0.13) * C * 0.58); g.lineTo(C + Math.cos(a - 0.13) * C * 0.58, C + Math.sin(a - 0.13) * C * 0.58);
    g.closePath(); g.fill();
  }
  g.lineWidth = S * 0.008; g.beginPath(); g.arc(C, C, C * 0.5, 0, TAU); g.stroke();
  _sigilTex = new THREE.CanvasTexture(c);
  return _sigilTex;
}

/* ---------- 特效總管 ---------- */
const FX_INSTANCED = ['beamMesh', 'ringMesh', 'debrisMesh', 'projStar', 'projIce', 'projShell', 'projMissile', 'hpBg', 'hpFg', 'blob', 'arrowMain', 'arrowGhost', 'blockMesh', 'wallBase', 'wallCap', 'wallLink', 'shieldMesh', 'auraMesh', 'lockMesh', 'groupRing', 'groupMark', 'eliteRing', 'bossSigil'];
class FX {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);
    // 以最高畫質的容量配置一次，畫質改變時只調整上限（不必重建）
    this.add = new Particles(this.group, Math.round(1400 * 1.25), true);
    this.norm = new Particles(this.group, Math.round(1400 * 1.25 * 0.6), false);
    this.beams = []; this.rings = []; this.debris = []; this.texts = [];
    this._c = new THREE.Color();
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._v = new THREE.Vector3(); this._s = new THREE.Vector3();
    this.buildInstanced();
    this.applyQuality();
  }
  buildInstanced() {
    const G = this.group;
    // 光束（以相機為朝向的四邊形）
    const bm = new THREE.MeshBasicMaterial({ map: beamTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    this.beamMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), bm, 400);
    this.beamMesh.frustumCulled = false; this.beamMesh.count = 0; this.beamMesh.renderOrder = 6;
    for (let i = 0; i < 400; i++) this.beamMesh.setColorAt(i, new THREE.Color(1, 1, 1));
    G.add(this.beamMesh);
    // 衝擊波圓環
    const rg = new THREE.RingGeometry(0.82, 1, 48); rg.rotateX(-Math.PI / 2);
    this.ringMesh = new THREE.InstancedMesh(rg, new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }), 120);
    this.ringMesh.frustumCulled = false; this.ringMesh.count = 0; this.ringMesh.renderOrder = 5;
    for (let i = 0; i < 120; i++) this.ringMesh.setColorAt(i, new THREE.Color(1, 1, 1));
    G.add(this.ringMesh);
    // 碎片
    this.debrisMesh = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1, 0), new THREE.MeshPhongMaterial({ shininess: 60, flatShading: true }), 260);
    this.debrisMesh.frustumCulled = false; this.debrisMesh.count = 0;
    for (let i = 0; i < 260; i++) this.debrisMesh.setColorAt(i, new THREE.Color(1, 1, 1));
    G.add(this.debrisMesh);
    // 投射物
    const mk = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.count = 0; m.renderOrder = 3; G.add(m); return m; };
    const starG = GEO.star(0.16, 0.07, 5, 0.06);
    this.projStar = mk(starG, new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd0ee').multiplyScalar(1.6), toneMapped: false }), 200);
    const iceG = new THREE.OctahedronGeometry(0.07, 0); iceG.scale(1, 1, 3.2);
    this.projIce = mk(iceG, new THREE.MeshBasicMaterial({ color: new THREE.Color('#bff8ff').multiplyScalar(1.5), toneMapped: false }), 150);
    this.projShell = mk(new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshPhongMaterial({ color: 0x3a3a44, emissive: 0xff6a1a, emissiveIntensity: 0.6, shininess: 80 }), 100);
    const misG = new THREE.CylinderGeometry(0.035, 0.035, 0.22, 8); misG.rotateX(Math.PI / 2);
    const misTip = new THREE.ConeGeometry(0.035, 0.08, 8); misTip.rotateX(Math.PI / 2); misTip.translate(0, 0, 0.15);
    this.projMissile = mk(THREE.BufferGeometryUtils.mergeBufferGeometries([misG.toNonIndexed(), misTip.toNonIndexed()]), new THREE.MeshPhongMaterial({ color: 0xf4fffb, emissive: 0x1fc79a, emissiveIntensity: 0.4 }), 150);
    // 血條
    const hb = new THREE.PlaneGeometry(1, 1);
    const hmat = c => new THREE.MeshBasicMaterial({ color: c, depthTest: false, depthWrite: false, transparent: true, toneMapped: false });
    this.hpBg = mk(hb, hmat(0xffffff), 300); this.hpBg.renderOrder = 20;
    this.hpFg = mk(hb, hmat(0xffffff), 300); this.hpFg.renderOrder = 21;
    for (let i = 0; i < 300; i++) { this.hpBg.setColorAt(i, new THREE.Color(0.05, 0.03, 0.08)); this.hpFg.setColorAt(i, new THREE.Color(1, 1, 1)); }
    // 圓形陰影
    const bg2 = new THREE.PlaneGeometry(1, 1); bg2.rotateX(-Math.PI / 2);
    this.blob = mk(bg2, new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false }), 300);
    this.blob.renderOrder = 1;
    // 路徑箭頭
    const chev = GEO.shape([[-0.12, -0.1], [0, 0.04], [0.12, -0.1], [0.12, 0.0], [0, 0.14], [-0.12, 0.0]], 0.01);
    chev.rotateX(-Math.PI / 2);
    this.arrowMain = mk(chev, new THREE.MeshBasicMaterial({ color: new THREE.Color('#7fe8ff'), transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), 500);
    this.arrowGhost = mk(chev, new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe066'), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), 500);
    this.arrowMain.renderOrder = 2; this.arrowGhost.renderOrder = 2;
    // 格線與游標
    this.gridMat = new THREE.LineBasicMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0.1, depthWrite: false });
    const gp = [];
    for (let c = 0; c <= COLS; c++) gp.push(wx(c), 0.012, wz(0), wx(c), 0.012, wz(ROWS));
    for (let r = 0; r <= ROWS; r++) gp.push(wx(0), 0.012, wz(r), wx(COLS), 0.012, wz(r));
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3));
    this.grid = new THREE.LineSegments(gg, this.gridMat);
    G.add(this.grid);
    this.blockMesh = mk((() => { const g = new THREE.PlaneGeometry(0.94, 0.94); g.rotateX(-Math.PI / 2); return g; })(), new THREE.MeshBasicMaterial({ color: 0xff3a5a, transparent: true, opacity: 0.18, depthWrite: false }), COLS * ROWS);
    this.blockMesh.renderOrder = 1;
    const cur = new THREE.EdgesGeometry(new THREE.BoxGeometry(0.98, 0.02, 0.98));
    this.cursor = new THREE.LineSegments(cur, new THREE.LineBasicMaterial({ color: 0x7fffa0, transparent: true, opacity: 0.95, depthTest: false }));
    this.cursor.renderOrder = 15; this.cursor.visible = false;
    G.add(this.cursor);
    const cf = new THREE.PlaneGeometry(0.96, 0.96); cf.rotateX(-Math.PI / 2);
    this.cursorFill = new THREE.Mesh(cf, new THREE.MeshBasicMaterial({ color: 0x7fffa0, transparent: true, opacity: 0.18, depthWrite: false }));
    this.cursorFill.visible = false; this.cursorFill.renderOrder = 14;
    G.add(this.cursorFill);
    // 射程圈
    const rr = new THREE.RingGeometry(0.975, 1, 96); rr.rotateX(-Math.PI / 2);
    this.range = new THREE.Mesh(rr, new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false }));
    const rd = new THREE.CircleGeometry(1, 72); rd.rotateX(-Math.PI / 2);
    this.rangeDisc = new THREE.Mesh(rd, new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.08, depthWrite: false }));
    this.range.visible = this.rangeDisc.visible = false;
    this.range.renderOrder = 13; this.rangeDisc.renderOrder = 12;
    G.add(this.range); G.add(this.rangeDisc);
    const sel = new THREE.RingGeometry(0.5, 0.56, 6); sel.rotateX(-Math.PI / 2);
    this.selRing = new THREE.Mesh(sel, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }));
    this.selRing.visible = false; this.selRing.renderOrder = 13;
    G.add(this.selRing);
    // 多選（點兩下）時其他塔的選取圈
    const grg = new THREE.RingGeometry(0.6, 0.72, 6); grg.rotateX(-Math.PI / 2); // 比底座大一圈、綠色，和少女底座的光環區分
    this.groupRing = mk(grg, new THREE.MeshBasicMaterial({ color: 0x7dffa8, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }), 256);
    this.groupRing.renderOrder = 13;
    // 多選標記：每座被選取的塔頭上一個面向鏡頭、上下浮動的綠色箭頭（永遠畫在最上層）
    const arrow = new THREE.Shape();
    arrow.moveTo(-0.17, 0.16); arrow.lineTo(0.17, 0.16); arrow.lineTo(0, -0.1); arrow.closePath();
    this.groupMark = mk(new THREE.ShapeGeometry(arrow), new THREE.MeshBasicMaterial({ color: 0x7dffa8, transparent: true, opacity: 0.95, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }), 256);
    this.groupMark.renderOrder = 20;
    // 精英怪物（困難模式）：金色光環，地面單位在腳下、飛行單位圍著身體
    const er = new THREE.RingGeometry(0.4, 0.5, 32); er.rotateX(-Math.PI / 2);
    this.eliteRing = mk(er, new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd25a').multiplyScalar(1.3), transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }), 128);
    this.eliteRing.renderOrder = 4;
    // 首領腳下的紋章：每種首領一種顏色、緩緩旋轉（霜淵巨鯨的紋章半徑就是寒氣的範圍）
    const sgG = new THREE.PlaneGeometry(2, 2); sgG.rotateX(-Math.PI / 2);
    this.bossSigil = mk(sgG, new THREE.MeshBasicMaterial({ map: sigilTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), 8);
    for (let i = 0; i < 8; i++) this.bossSigil.setColorAt(i, new THREE.Color(1, 1, 1));
    this.bossSigil.renderOrder = 4;
    // 鎖定準心（右鍵鎖定的目標）：面向鏡頭的圓圈 + 四個刻度，永遠畫在最上層
    const lockParts = [new THREE.RingGeometry(0.84, 1, 40)];
    for (let k = 0; k < 4; k++) {
      const tick = new THREE.PlaneGeometry(0.5, 0.1);
      tick.translate(0.98, 0, 0); tick.rotateZ(k * Math.PI / 2);
      lockParts.push(tick);
    }
    this.lockMesh = mk(THREE.BufferGeometryUtils.mergeBufferGeometries(lockParts),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthTest: false, depthWrite: false, toneMapped: false }), 64);
    for (let i = 0; i < 64; i++) this.lockMesh.setColorAt(i, new THREE.Color(1, 0.3, 0.3));
    this.lockMesh.renderOrder = 20;
    // 屏障（牆）：六角能量柱 + 能量牆
    const pyl = THREE.BufferGeometryUtils.mergeBufferGeometries([
      (() => { const g = new THREE.CylinderGeometry(0.2, 0.25, 0.5, 6); g.translate(0, 0.25, 0); return g.toNonIndexed(); })(),
      (() => { const g = new THREE.BoxGeometry(0.84, 0.06, 0.84); g.translate(0, 0.03, 0); return g.toNonIndexed(); })(),
    ]);
    this.wallBase = mk(pyl, new THREE.MeshPhongMaterial({ color: 0x5a6a8a, shininess: 90, specular: 0x99aacc }), 200);
    this.wallBase.renderOrder = 0;
    const cap = new THREE.CylinderGeometry(0.13, 0.13, 0.1, 6); cap.translate(0, 0.55, 0);
    this.wallCap = mk(cap, new THREE.MeshBasicMaterial({ color: new THREE.Color('#5fd6ff').multiplyScalar(1.5), toneMapped: false }), 200);
    const lk = new THREE.PlaneGeometry(1, 0.32); lk.translate(0, 0.3, 0);
    this.wallLink = mk(lk, new THREE.MeshBasicMaterial({ color: new THREE.Color('#5fd6ff'), transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }), 400);
    this.wallLink.renderOrder = 4;
    this.wallBase.castShadow = GQ.shadows;
    // 隱形 / 護盾泡泡
    this.shieldMesh = mk(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color('#7fd8ff'), transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), 8);
    this.auraMesh = mk((() => { const g = new THREE.RingGeometry(0.9, 1, 64); g.rotateX(-Math.PI / 2); return g; })(), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe7a0'), transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), 40);
    for (let i = 0; i < 40; i++) this.auraMesh.setColorAt(i, new THREE.Color(1, 1, 1));
  }

  /* ---------- 生成 ---------- */
  col(hex) { return this._c.set(hex); }
  burst(x, y, z, color, n, speed, life, size, o) {
    const c = new THREE.Color(color);
    n = Math.round(n * (GQ.particles || 1));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, u = Math.random() * 2 - 1, s = Math.sqrt(1 - u * u), sp = speed * (0.35 + Math.random() * 0.65);
      const P = o && o.normal ? this.norm : this.add;
      P.spawn(x, y, z, Math.cos(a) * s * sp, Math.abs(u) * sp * (o && o.up !== undefined ? o.up : 1), Math.sin(a) * s * sp, life * (0.6 + Math.random() * 0.4), size * (0.6 + Math.random() * 0.6), c, o);
    }
  }
  ring(x, y, z, color, r0, r1, life) {
    if (this.rings.length > 110) this.rings.shift();
    this.rings.push({ x, y, z, c: new THREE.Color(color), r0, r1, life, max: life });
  }
  beam(a, b, color, width, life, o) {
    if (this.beams.length > 300) this.beams.shift();
    this.beams.push({ a: a.clone(), b: b.clone(), c: new THREE.Color(color), w: width, life, max: life, jag: o && o.jag || 0, segs: o && o.segs || 1, seed: Math.random() * 100 });
  }
  shards(x, y, z, color, n, speed, size) {
    n = Math.round(n * Math.min(1, GQ.particles || 1));
    const c = new THREE.Color(color);
    for (let i = 0; i < n; i++) {
      if (this.debris.length >= 250) this.debris.shift();
      const a = Math.random() * TAU, sp = speed * (0.4 + Math.random() * 0.6);
      this.debris.push({ x, y, z, vx: Math.cos(a) * sp, vy: 1.5 + Math.random() * 2.5, vz: Math.sin(a) * sp, rx: Math.random() * 6, ry: Math.random() * 6, vr: (Math.random() - 0.5) * 14, s: size * (0.5 + Math.random() * 0.7), life: 1.4 + Math.random() * 0.8, c: c.clone().multiplyScalar(0.7 + Math.random() * 0.5) });
    }
  }
  text(x, y, z, str, cls) { this.texts.push({ x, y, z, str, cls, life: 1.1, el: null }); }

  /* ---------- 每幀更新 ---------- */
  update(dt, cam) {
    this.add.update(dt); this.norm.update(dt);
    const m = this._m, q = this._q, v = this._v, s = this._s;
    // 光束
    let n = 0;
    const camPos = cam.position;
    const dir = new THREE.Vector3(), mid = new THREE.Vector3(), toCam = new THREE.Vector3(), side = new THREE.Vector3(), nrm = new THREE.Vector3();
    const basis = new THREE.Matrix4();
    const drawSeg = (p0, p1, w, c, k) => {
      if (n >= 400) return;
      dir.subVectors(p1, p0); const L = dir.length(); if (L < 1e-4) return;
      dir.divideScalar(L);
      mid.addVectors(p0, p1).multiplyScalar(0.5);
      toCam.subVectors(camPos, mid).normalize();
      side.crossVectors(dir, toCam).normalize();
      nrm.crossVectors(dir, side);
      basis.makeBasis(dir, side, nrm);
      basis.scale(s.set(L, w, 1));
      basis.setPosition(mid);
      this.beamMesh.setMatrixAt(n, basis);
      this.beamMesh.setColorAt(n, this._c.copy(c).multiplyScalar(k));
      n++;
    };
    const pa = new THREE.Vector3(), pb = new THREE.Vector3();
    for (const b of this.beams) {
      b.life -= dt;
      if (b.life <= 0) continue;
      const k = b.life / b.max;
      if (b.jag > 0) {
        const rnd = mulberry32(((b.seed * 1000) | 0) + ((performance.now() / 45) | 0));
        let prev = b.a.clone();
        for (let i = 1; i <= b.segs; i++) {
          const t = i / b.segs;
          pb.lerpVectors(b.a, b.b, t);
          if (i < b.segs) pb.add(v.set((rnd() - 0.5) * b.jag, (rnd() - 0.5) * b.jag, (rnd() - 0.5) * b.jag));
          drawSeg(prev, pb, b.w * (0.6 + k * 0.4), b.c, 1.5 * k + 0.3);
          drawSeg(prev, pb, b.w * 0.35, this._c.setRGB(1, 1, 1), 1.2 * k);
          prev.copy(pb);
        }
      } else {
        drawSeg(b.a, b.b, b.w * (0.4 + k * 0.6), b.c, 1.6 * k);
        drawSeg(b.a, b.b, b.w * 0.3 * k, pa.set(1, 1, 1), 1.4 * k);
      }
    }
    this.beams = this.beams.filter(b => b.life > 0);
    this.beamMesh.count = n; this.beamMesh.instanceMatrix.needsUpdate = true; if (this.beamMesh.instanceColor) this.beamMesh.instanceColor.needsUpdate = true;
    // 衝擊波
    n = 0;
    for (const r of this.rings) {
      r.life -= dt; if (r.life <= 0) continue;
      const k = 1 - r.life / r.max, R = lerp(r.r0, r.r1, easeOutCubic(k));
      m.compose(v.set(r.x, r.y, r.z), q.identity(), s.set(R, 1, R));
      this.ringMesh.setMatrixAt(n, m);
      this.ringMesh.setColorAt(n, this._c.copy(r.c).multiplyScalar((1 - k) * 1.4));
      n++;
    }
    this.rings = this.rings.filter(r => r.life > 0);
    this.ringMesh.count = n; this.ringMesh.instanceMatrix.needsUpdate = true; if (this.ringMesh.instanceColor) this.ringMesh.instanceColor.needsUpdate = true;
    // 碎片
    n = 0;
    const e = new THREE.Euler();
    for (const d of this.debris) {
      d.life -= dt; if (d.life <= 0) continue;
      d.vy -= 9 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
      if (d.y < d.s * 0.5) { d.y = d.s * 0.5; d.vy *= -0.35; d.vx *= 0.6; d.vz *= 0.6; d.vr *= 0.6; }
      d.rx += d.vr * dt; d.ry += d.vr * 0.7 * dt;
      const sc = d.s * Math.min(1, d.life * 2);
      e.set(d.rx, d.ry, 0); q.setFromEuler(e);
      m.compose(v.set(d.x, d.y, d.z), q, s.set(sc, sc, sc));
      this.debrisMesh.setMatrixAt(n, m); this.debrisMesh.setColorAt(n, d.c);
      n++;
    }
    this.debris = this.debris.filter(d => d.life > 0);
    this.debrisMesh.count = n; this.debrisMesh.instanceMatrix.needsUpdate = true; if (this.debrisMesh.instanceColor) this.debrisMesh.instanceColor.needsUpdate = true;
  }
  /** 套用畫質（粒子上限、牆的陰影）而不重建 */
  applyQuality() {
    this.add.cap = Math.round(1400 * (GQ.particles || 1));
    this.norm.cap = Math.round(1400 * 0.6 * (GQ.particles || 1));
    this.wallBase.castShadow = GQ.shadows;
  }
  /** 沒有實例的網格設為不可見 → 不會產生空的 draw call */
  cull() {
    for (const k of FX_INSTANCED) { const m = this[k]; if (m) m.visible = m.count > 0; }
    this.add.points.visible = this.add.n > 0; this.norm.points.visible = this.norm.n > 0;
  }
  clearTransient() {
    this.add.clear(); this.norm.clear();
    this.beams = []; this.rings = []; this.debris = [];
    for (const t of this.texts) if (t.el) t.el.remove();
    this.texts = [];
    for (const k of ['beamMesh', 'ringMesh', 'debrisMesh', 'projStar', 'projIce', 'projShell', 'projMissile', 'hpBg', 'hpFg', 'blob', 'arrowMain', 'arrowGhost', 'wallBase', 'wallCap', 'wallLink', 'shieldMesh', 'auraMesh', 'lockMesh', 'groupRing', 'groupMark', 'eliteRing', 'bossSigil']) this[k].count = 0;
  }
  dispose() {
    this.clearTransient();
    this.add.dispose(this.group); this.norm.dispose(this.group);
    this.group.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    this.scene.remove(this.group);
  }
}
