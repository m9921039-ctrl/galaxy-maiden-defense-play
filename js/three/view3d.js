'use strict';
/* =========================================================
 *  星娘防線 — three/view3d.js
 *  3D 視圖：渲染器 / 相機 / 泛光、遊戲狀態同步、事件特效、主選單場景
 * ========================================================= */

/** 鏡頭參數（參考 TowerAsteroid 的斜視角）：
 *  TowerAsteroid 的鏡頭離地圖約一個地圖寬，透視很明顯（遠端邊長約近端的 71%）。這裡右側有側欄、戰場在畫面上比較窄，
 *  所以用較廣的視野（45°）讓鏡頭靠近到相同比例，再把仰角壓低到 51.6°（原本 56°），畫面比例與 TowerAsteroid 相同。
 *  zoomMin / zoomMax：滾輪最近可拉到預設距離的 10%、最遠 140%。主選單維持原本的 36° 視野。
 *  拉近到 tiltFrom 以下時，鏡頭逐漸壓低成接近平視（最近時仰角 closePitch、看向離地 closeLookY 的高度），才看得到少女的正臉。 */
const CAM = { pitch: 0.9, fov: 45, menuFov: 36, zoomMin: 0.1, zoomMax: 1.4, tiltFrom: 0.45, closePitch: 0.32, closeLookY: 0.75, closeUpZoom: 0.11 };
/** 星核失守：鏡頭移到星核（fly 秒、拉近到 zoom），到位後停留 hold 秒才出現結算畫面 */
const CORE_BREACH = { fly: 0.9, zoom: 0.27, hold: 2.0 };

/** 首領的招牌顏色（腳下紋章、登場衝擊波）與紋章旋轉速度；hot = 狂暴時的顏色 */
const BOSS_FX = {
  scythelord: { color: '#ff3a4a', spin: 0.35 },
  wyrm: { color: '#ffb04a', spin: -0.25 },
  leviathan: { color: '#8fe4ff', spin: 0.15 },
  scorpion: { color: '#ff6a1a', hot: '#ff2a10', spin: 0.3 },
  mech: { color: '#5ad8ff', spin: -0.4 },
  matriarch: { color: '#ff4ad8', spin: 0.25 },
  default: { color: '#ff5a5a', spin: 0.3 },
};
class View3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
    this.renderer.outputEncoding = THREE.sRGBEncoding;
    // 陰影系統在著色器層面永遠開啟：「關閉陰影」只改物件旗標（uniform）並停止更新陰影貼圖，
    // 切換畫質時就不會讓所有著色器重新編譯（ANGLE/D3D11 下重新編譯一次全部約 1.5 秒）
    this.renderer.shadowMap.type = GQ.shadowSoft ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.autoUpdate = false;
    this.scene = new THREE.Scene();
    this.bgScene = new THREE.Scene();      // 遠景（星空 / 行星）：只在相機改變時重畫到貼圖
    this.bgRT = null; this.bgKey = new Float64Array(32); this.bgDirty = true; this.bgRenders = 0;
    this.camera = new THREE.PerspectiveCamera(CAM.fov, 1, 0.1, 2400);
    this.lib = new ModelLibrary(this.scene);
    this.world = new World3D(this.scene, this.bgScene);
    // 遠景貼圖以「遠平面四邊形」在不透明物件之後繪製：被島嶼遮住的像素會被深度測試略過，不必著色
    this.bgQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: { map: { value: null } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4( position.xy, 1.0, 1.0 ); }',
      fragmentShader: 'uniform sampler2D map; varying vec2 vUv; void main(){ gl_FragColor = linearToOutputTexel( texture2D( map, vUv ) ); }',
      depthWrite: false, depthTest: true,
    }));
    this.bgQuad.frustumCulled = false; this.bgQuad.renderOrder = 100000; this.bgQuad.visible = false;
    this.scene.add(this.bgQuad);
    this.fx = new FX(this.scene);
    this.mode = 'none';
    this.finale = null; // 星核失守後鏡頭移到星核（coreBreach）；有值時鏡頭不給動、特效照真實時間播
    this.cam = { yaw: 0, pitch: CAM.pitch, zoom: 1, target: new THREE.Vector3(0, 0, 0.3), fitDist: 24, shake: 0, fitTZ: 0.3 };
    this.raycaster = new THREE.Raycaster();
    this.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.free = { x0: 0, y0: 0, x1: 1, y1: 1 };
    this.uiInsets = true;
    this.floatLayer = document.getElementById('floats');
    this.pathCache = { ref: null, ghostRef: null };
    this.time = 0;
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._v = new THREE.Vector3(); this._s = new THREE.Vector3(); this._e = new THREE.Euler(); this._c = new THREE.Color();
    this.si = 0;
    this.setupComposer();
    this.resize();
  }

  /* ---------- 渲染管線 ---------- */
  setupComposer() {
    if (GQ.bloom && this.composer) return;          // 已存在且仍需要：保留
    if (this.composer) { this.composer.renderTarget1.dispose(); this.composer.renderTarget2.dispose(); this.composer = null; this.bloom = null; }
    if (!GQ.bloom) return;
    const r = this.renderer, size = r.getDrawingBufferSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(Math.max(1, size.x), Math.max(1, size.y), {
      type: THREE.HalfFloatType, samples: r.capabilities.isWebGL2 ? 4 : 0,
    });
    const c = new THREE.EffectComposer(r, rt);
    c.addPass(new THREE.RenderPass(this.scene, this.camera));
    this.bloom = new THREE.UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.62, 0.4, 0.97);
    c.addPass(this.bloom);
    c.addPass(new THREE.ShaderPass(THREE.GammaCorrectionShader));
    this.composer = c;
    if (this.W) { const dpr = this.renderer.getPixelRatio(); c.setPixelRatio(dpr); c.setSize(this.W, this.H); this.bloom.setSize(this.W * dpr, this.H * dpr); }
  }
  resize() {
    const W = window.innerWidth, H = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, GQ.maxDpr || 2);
    this.W = W; this.H = H;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(W, H, false);
    this.canvas.style.width = W + 'px'; this.canvas.style.height = H + 'px';
    if (this.composer) { this.composer.setPixelRatio(dpr); this.composer.setSize(W, H); }
    if (this.bloom) this.bloom.setSize(W * dpr, H * dpr);
    this.camera.aspect = W / H;
    // 介面區域（UI 以 1280×720 等比縮放置中）
    const s = Math.min(W / UI_W, H / UI_H), ox = (W - UI_W * s) / 2, oy = (H - UI_H * s) / 2;
    this.uiScale = s;
    if (this.uiInsets) this.free = { x0: ox + 6 * s, x1: ox + (UI_W - UI_SIDE - 6) * s, y0: oy + UI_TOP * s, y1: oy + (UI_H - UI_BOTTOM) * s };
    else this.free = { x0: 0, x1: W, y0: 0, y1: H };
    this.fitCamera();
  }
  /** light = true：自動畫質切換，只更新材質與陰影旗標，不重建場景幾何 */
  onQualityChange(light) {
    const shadowChanged = this._qSoft !== undefined && this._qSoft !== GQ.shadowSoft;   // 只有濾波類型改變才需要重新編譯
    this._qSoft = GQ.shadowSoft;
    this.renderer.shadowMap.type = GQ.shadowSoft ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    this.bgDirty = true;
    this.lib.clear();
    Snapshot.clear();
    if (typeof ENG !== 'undefined' && ENG.lib) ENG.lib.clear();
    // 模板依畫質等級分別快取、不清除：自動畫質來回切換時不必重建網格（避免切換瞬間卡頓）
    if (light) this.fx.applyQuality();
    else { this.fx.dispose(); this.fx = new FX(this.scene); }
    this.setupComposer();
    // 只有像素比真的改變時才重設畫布大小（重設畫布會重新配置 MSAA 緩衝，代價很高）
    const dpr = Math.min(window.devicePixelRatio || 1, GQ.maxDpr || 2);
    if (!light || dpr !== this.renderer.getPixelRatio()) this.resize();
    if (light) this.world.applyShadowQuality();
    else if (this.mode === 'game' && this.game) this.world.build(this.game.si, this.game);
    else if (this.mode === 'menu') this.buildMenu();
    if (shadowChanged || !light) {
      this.scene.traverse(o => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => (m.needsUpdate = true)); });
      for (const id in _girlMats) for (const k of ['pal', 'energy']) if (_girlMats[id][k]) _girlMats[id][k].needsUpdate = true;
      for (const si in _monMats) { _monMats[si].pal.needsUpdate = true; _monMats[si].cloak.pal.needsUpdate = true; _monMats[si].seen.pal.needsUpdate = true; }
    }
    this.pathCache = { ref: null, ghostRef: null };
  }

  /* ---------- 相機 ---------- */
  /** 拉近時的平視程度：0 = 一般俯視，1 = 拉到最近時接近平視 */
  tiltK() {
    if (this.mode !== 'game') return 0;
    const x = clamp((CAM.tiltFrom - this.cam.zoom) / (CAM.tiltFrom - CAM.zoomMin), 0, 1);
    return x * x * (3 - 2 * x);
  }
  placeCamera(dist, noTilt) {
    const c = this.cam, t = c.target, k = noTilt ? 0 : this.tiltK();
    const pitch = c.pitch + (CAM.closePitch - c.pitch) * k, ly = CAM.closeLookY * k;
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    this.camera.position.set(t.x + Math.sin(c.yaw) * cp * dist, ly + sp * dist, t.z + Math.cos(c.yaw) * cp * dist);
    this.camera.lookAt(t.x, ly, t.z);
  }
  fitCamera() {
    const cam = this.camera, W = this.W, H = this.H, F = this.free;
    const cx = (F.x0 + F.x1) / 2, cy = (F.y0 + F.y1) / 2;
    cam.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H);
    if (this.mode !== 'game') { cam.updateProjectionMatrix(); return; }
    const pts = [];
    for (const x of [-COLS / 2 - 0.3, COLS / 2 + 0.3]) for (const z of [-ROWS / 2 - 0.3, ROWS / 2 + 0.3]) for (const y of [0, 1.1]) pts.push(new THREE.Vector3(x, y, z));
    let d = 24;
    const fw = F.x1 - F.x0 - 10, fh = F.y1 - F.y0 - 10;
    const savedYaw = this.cam.yaw, savedPitch = this.cam.pitch;
    this.cam.yaw = 0; this.cam.pitch = CAM.pitch;
    this.cam.target.set(0, 0, this.cam.fitTZ);
    for (let it = 0; it < 6; it++) {
      this.placeCamera(d, true);
      cam.updateMatrixWorld(); cam.updateProjectionMatrix();
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const p of pts) {
        const v = p.clone().project(cam);
        const sx = (v.x + 1) / 2 * W, sy = (1 - v.y) / 2 * H;
        x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
      }
      const k = Math.max((x1 - x0) / fw, (y1 - y0) / fh);
      d *= k;
      // 垂直置中
      const off = (y0 + y1) / 2 - cy;
      const ppu = (y1 - y0) / (ROWS + 2.5);
      this.cam.fitTZ += (off / Math.max(1, ppu)) * 0.6;
      this.cam.target.z = this.cam.fitTZ;
    }
    this.cam.fitDist = d;
    this.cam.yaw = savedYaw; this.cam.pitch = savedPitch;
  }
  resetCamera() { const c = this.cam; c.yaw = 0; c.fly = null; c.pitch = CAM.pitch; c.zoom = 1; c.target.set(0, 0, c.fitTZ); }
  /** 特寫：鏡頭飛到這座塔的正前方、拉到最近（依她目前面向的方向） */
  closeUp(tw) {
    if (this.finale) return; // 星核失守、鏡頭移到星核後不給動
    const c = this.cam;
    let yaw = Math.atan2(Math.cos(tw.aim), Math.sin(tw.aim));
    yaw = c.yaw + Math.atan2(Math.sin(yaw - c.yaw), Math.cos(yaw - c.yaw)); // 走最短的方向轉過去
    c.fly = { x: wx(tw.x), z: wz(tw.y), zoom: CAM.closeUpZoom, yaw };
  }
  /** 每幀推進特寫飛行；特寫後拉遠時鏡頭自動轉回正面（沒有手動旋轉視角的功能）。
   *  fly.dur：固定時間、慢進慢出的飛行（星核失守時鏡頭移到星核用）；到位時呼叫 fly.onArrive */
  animateCamera(rdt) {
    const c = this.cam, k = Math.min(1, rdt * 6);
    const f = c.fly;
    if (!f && c.yaw !== 0 && this.tiltK() < 0.5 && !this.finale) {
      const d = Math.atan2(Math.sin(c.yaw), Math.cos(c.yaw)); // 走最短的方向轉回來
      c.yaw = Math.abs(d) < 1e-3 ? 0 : d * (1 - Math.min(1, rdt * 3));
    }
    if (f && f.dur) {
      f.p = Math.min(1, f.p + rdt / f.dur);
      const e = f.p * f.p * f.p * (f.p * (f.p * 6 - 15) + 10); // smootherstep：起步、抵達都很柔
      c.target.x = lerp(f.x0, f.x, e); c.target.z = lerp(f.z0, f.z, e);
      c.zoom = Math.exp(lerp(Math.log(f.zoom0), Math.log(f.zoom), e));
      c.yaw = lerp(f.yaw0, f.yaw, e);
      if (f.p >= 1) { c.fly = null; if (f.onArrive) f.onArrive(); }
    } else if (f) {
      c.target.x += (f.x - c.target.x) * k; c.target.z += (f.z - c.target.z) * k;
      c.zoom = Math.exp(Math.log(c.zoom) + (Math.log(f.zoom) - Math.log(c.zoom)) * k);
      c.yaw += (f.yaw - c.yaw) * k;
      if (Math.abs(f.yaw - c.yaw) < 1e-3 && Math.abs(f.x - c.target.x) + Math.abs(f.z - c.target.z) < 1e-3 && Math.abs(f.zoom - c.zoom) < 1e-4) {
        c.yaw = f.yaw; c.target.x = f.x; c.target.z = f.z; c.zoom = f.zoom; c.fly = null;
      }
    }
  }
  /** 依目前參數（不含震動）擺放相機並更新矩陣，供滑鼠換算地面座標 */
  syncCamera() {
    if (this.mode !== 'game') return;
    this.placeCamera(this.cam.fitDist * this.cam.zoom);
    this.camera.updateMatrixWorld();
  }
  /** 平移鏡頭注視點（限制在戰場範圍內） */
  panBy(dx, dz) {
    const t = this.cam.target;
    const z0 = this.cam.fitTZ;
    t.x = clamp(t.x + dx, -COLS / 2, COLS / 2);
    t.z = clamp(t.z + dz, Math.min(-ROWS / 2, z0), Math.max(ROWS / 2, z0));
    this.syncCamera();
  }
  /** 拖曳平移（同 TowerAsteroid）：讓游標抓住的地面點一直停在游標下 */
  dragPan(x0, y0, x1, y1) {
    if (this.finale) return;
    this.cam.fly = null;
    this.syncCamera();
    const a = this.pick(x0, y0), b = this.pick(x1, y1);
    if (a && b) this.panBy(a.wx - b.wx, a.wz - b.wz);
  }
  /** 縮放：f < 1 拉近、> 1 拉遠；有給游標位置時以游標指的地面點為中心 */
  zoomAt(f, clientX, clientY) {
    if (this.finale) return;
    this.cam.fly = null;
    this.syncCamera();
    const a = clientX != null ? this.pick(clientX, clientY) : null;
    this.cam.zoom = clamp(this.cam.zoom * f, CAM.zoomMin, CAM.zoomMax);
    this.syncCamera();
    const b = a ? this.pick(clientX, clientY) : null;
    if (a && b) this.panBy(a.wx - b.wx, a.wz - b.wz);
  }
  zoomCamera(f) { this.zoomAt(f); }
  /** 螢幕座標 → 格子 */
  pick(clientX, clientY) {
    const ndc = new THREE.Vector2((clientX / this.W) * 2 - 1, -(clientY / this.H) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const p = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(this.plane, p)) return null;
    const x = p.x + COLS / 2, y = p.z + ROWS / 2;
    return { x, y, cx: Math.floor(x), cy: Math.floor(y), wx: p.x, wz: p.z };
  }
  /** 游標下的怪物：螢幕上離游標最近、而且在模型大小範圍內的那隻（鑽到地底的不算） */
  enemyAt(clientX, clientY) {
    const g = this.game;
    if (this.mode !== 'game' || !g) return null;
    this.syncCamera();
    const cam = this.camera, k = this.H / 2 / Math.tan(cam.fov * Math.PI / 360);
    let best = null, bd = Infinity;
    for (const en of g.enemies) {
      if (en.dead || en.burrowed || (en._sink || 0) > 0.5) continue;
      const X = wx(en.x), Y = (en.flying ? AIR_H : 0) + en.size * 1.2, Z = wz(en.y);
      const p = this.project(X, Y, Z);
      if (p.behind) continue;
      const r = Math.max(16, en.size * 1.7 * k / cam.position.distanceTo(this._v.set(X, Y, Z)));
      const d = Math.hypot(clientX - p.x, clientY - p.y);
      if (d < r && d < bd) { best = en; bd = d; }
    }
    return best;
  }
  /** 游標下的塔（少女與輔助塔，不含屏障）：塔身當成一根從地面到頭頂的圓柱，取螢幕上游標最靠近塔身中心線的那座。
   *  用塔身判斷而不是地面格子：斜視角下點在少女上半身時，地面射線會落在後面一格 */
  towerAt(clientX, clientY) {
    const g = this.game;
    if (this.mode !== 'game' || !g) return null;
    this.syncCamera();
    const cam = this.camera, k = this.H / 2 / Math.tan(cam.fov * Math.PI / 360);
    let best = null, bd = Infinity;
    for (const tw of g.towers) {
      if (tw.def.wall) continue;
      const X = wx(tw.x), Z = wz(tw.y), top = 1.5 * girlScale(tw.type) / GIRL_SCALE;
      const a = this.project(X, 0.05, Z), b = this.project(X, top, Z);
      if (a.behind || b.behind) continue;
      const r = Math.max(12, 0.45 * k / cam.position.distanceTo(this._v.set(X, top * 0.5, Z))); // 塔身半徑（像素）
      const dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy;
      const u = L2 > 0 ? clamp(((clientX - a.x) * dx + (clientY - a.y) * dy) / L2, 0, 1) : 0;
      const d = Math.hypot(clientX - (a.x + dx * u), clientY - (a.y + dy * u)) / r;
      if (d < 1 && d < bd) { best = tw; bd = d; }
    }
    return best;
  }
  project(x, y, z) {
    const v = this._v.set(x, y, z).project(this.camera);
    return { x: (v.x + 1) / 2 * this.W, y: (1 - v.y) / 2 * this.H, behind: v.z > 1 };
  }

  /* ---------- 模式 ---------- */
  setGame(game) {
    this.mode = 'game'; this.game = game; this.si = game.si; this.finale = null;
    this.fx.group.rotation.y = 0; // 主選單轉過的特效層（格線）歸零
    this.uiInsets = true;
    this.fx.clearTransient();
    this.world.build(game.si, game);
    this.cam.fitTZ = 0.3;
    this.camera.fov = CAM.fov;
    this.resetCamera();
    this.resize();
    this.resetCamera();
    this.pathCache = { ref: null, ghostRef: null };
    this.scene.fog = new THREE.Fog(new THREE.Color(game.stage.theme.fog), 70, 420);
  }
  /** 換了地圖風格：重建目前場景的地形與遠景（鏡頭、塔、怪物不動；工程模式用） */
  refreshWorld() {
    if (this.mode === 'game' && this.game) {
      const g = this.game;
      this.world.build(g.si, g);
      this.world.setCoreFrac(g.lives / g.maxLives);
      this.scene.fog = new THREE.Fog(new THREE.Color(g.stage.theme.fog), 70, 420);
    } else if (this.mode === 'menu') this.buildMenu();
    this.bgDirty = true;
  }
  buildMenu() {
    this.world.build(0, null, { skyOnly: true, base: true });
    const root = this.world.root;
    const st = this.world.stage; // 第 1 關原本的風格
    const plat = new THREE.Group();
    const metal = new THREE.MeshPhongMaterial({ color: 0x3a4466, shininess: 80, specular: 0x8899cc });
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.2, 0.6, sg(64, 24)), metal);
    disc.position.y = -0.3; disc.receiveShadow = GQ.shadows; plat.add(disc);
    const under = new THREE.Mesh(new THREE.ConeGeometry(6.0, 5, sg(48, 16), 3), new THREE.MeshLambertMaterial({ color: new THREE.Color(st.theme.cliff), flatShading: true }));
    under.rotation.x = Math.PI; under.position.y = -3.1; plat.add(under);
    const glowM = new THREE.MeshBasicMaterial({ color: new THREE.Color('#7fe8ff').multiplyScalar(1.4), toneMapped: false });
    for (const r of [5.2, 3.6]) { const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.04, 4, sg(96, 32)), glowM); t.rotation.x = Math.PI / 2; t.position.y = 0.02; plat.add(t); }
    root.add(plat);
    this.menuPlat = plat;
    // 主選單的正面暖色補光：天光是青藍色，正面的臉只吃得到天光會偏灰，補一盞從鏡頭方向來的暖白光
    const front = new THREE.DirectionalLight(0xfff0e2, 0.6);
    front.position.set(0, 3.5, 10);
    root.add(front);
    this.menuFront = front;
    this.world.planetGroup.position.set(60, -95, -240);
    this.scene.fog = null;
  }
  setMenu() {
    this.mode = 'menu'; this.game = null; this.finale = null;
    this.uiInsets = false;
    this.fx.clearTransient();
    this.buildMenu();
    this.camera.fov = CAM.menuFov;
    this.resize();
  }
  setNone() { this.mode = 'none'; this.game = null; this.finale = null; this.fx.clearTransient(); }

  /* ---------- 每幀 ---------- */
  render(dt, rdt, ui) {
    this.time += rdt;
    this._dt = dt; // 遊戲時間（暫停時 0）：首領的持續粒子照遊戲速度產生
    setGirlLight(this.mode === 'menu' ? 'showcase' : 'game');
    const t = this.time;
    this.lib.beginFrame();
    this.fx.blob.count = 0;
    if (this.mode === 'game' && this.game) this.syncGame(this.game, t, ui);
    else if (this.mode === 'menu') this.syncMenu(t);
    this.lib.endFrame();
    this.world.update(t, rdt, this.mode !== 'game');
    this.fx.update(this.finale ? rdt : dt, this.camera); // 失守後遊戲時間停了：星核被攻破的特效照真實時間播完（不會停在半空中）
    this.fx.cull();
    this.updateFloats(rdt);
    // 相機（先不含震動 → 用來判斷遠景是否需要重畫）
    let shx = 0, shy = 0;
    if (this.mode === 'game') {
      const c = this.cam;
      this.animateCamera(rdt);
      this.placeCamera(c.fitDist * c.zoom);
      if (c.shake > 0) {
        c.shake = Math.max(0, c.shake - rdt * 2.2);
        shx = (Math.random() - 0.5) * c.shake * 0.5; shy = (Math.random() - 0.5) * c.shake * 0.5;
      }
    } else if (this.mode === 'menu') {
      this.camera.position.set(0, 2.3, 8.4); // 鏡頭固定（展示台自己轉，見 syncMenu）
      this.camera.lookAt(0, 0.95, 0);
    }
    this.camera.updateMatrixWorld();
    this.updateBackground(rdt);
    if (shx || shy) { this.camera.position.x += shx; this.camera.position.y += shy; this.camera.updateMatrixWorld(); }
    const pr = this.renderer.getPixelRatio();
    OUTLINE_U.res.value.set(this.W * pr, this.H * pr);
    OUTLINE_U.width.value = 1.5 * pr; // 主選單和戰鬥一樣 1.5 像素（以前主選單是 2 像素，輪廓太搶眼）
    const ps = (this.H * pr) / (2 * Math.tan((this.camera.fov * Math.PI) / 360));
    this.fx.add.mat.uniforms.scale.value = ps; this.fx.norm.mat.uniforms.scale.value = ps;
    // 陰影貼圖：「高」每兩幀更新一次（移動緩慢的單位看不出差異），「極高」每幀更新
    if (GQ.shadows) {
      this._shadowFrame = (this._shadowFrame || 0) + 1;
      if (GQ.shadowSoft || (this._shadowFrame & 1) === 0) this.renderer.shadowMap.needsUpdate = true;
    }
    if (this.composer) {
      GIRL_LIGHT_U.cap.value = GIRL_BLOOM_CAP; // 只有泛光渲染時壓亮度（頭像、工程模式各自渲染時不受影響）
      this.composer.render(rdt);
      GIRL_LIGHT_U.cap.value = 100;
    } else this.renderer.render(this.scene, this.camera);
  }

  /** 遠景快取：星空、行星、星環只在相機移動（或每隔一段時間）時重畫，平時只貼一張全螢幕貼圖 */
  updateBackground(rdt) {
    const r = this.renderer;
    const size = r.getDrawingBufferSize(this._v2 || (this._v2 = new THREE.Vector2()));
    if (!this.bgRT || this.bgRT.width !== size.x || this.bgRT.height !== size.y) {
      if (this.bgRT) this.bgRT.dispose();
      this.bgRT = new THREE.WebGLRenderTarget(Math.max(1, size.x), Math.max(1, size.y), { type: THREE.HalfFloatType, samples: r.capabilities.isWebGL2 ? 4 : 0 });
      this.bgDirty = true;
    }
    const me = this.camera.matrixWorld.elements, pe = this.camera.projectionMatrix.elements, k = this.bgKey;
    let changed = false;
    for (let i = 0; i < 16; i++) {
      if (k[i] !== me[i]) { changed = true; k[i] = me[i]; }
      if (k[16 + i] !== pe[i]) { changed = true; k[16 + i] = pe[i]; }
    }
    // 只在相機動了、或場景重建 / 改大小 / 換畫質時重畫。主選單的鏡頭不動，遠景只畫一次；天空與行星的慢速自轉在相機不動時停住（跟戰鬥中一樣）
    if (this.bgDirty || changed) {
      this.bgDirty = false; this.bgRenders++;
      r.setRenderTarget(this.bgRT);
      r.render(this.bgScene, this.camera);
      r.setRenderTarget(null);
      this.bgQuad.material.uniforms.map.value = this.bgRT.texture;
      this.bgQuad.visible = true;
    }
  }
  /** 取得（或建立）少女 / 怪物批次：遊戲同步與預熱共用同一組鍵值 */
  /** 遠距 LOD：遊戲預設縮放下模型只有數十像素高，改用較簡化的網格；拉近鏡頭時自動換回完整網格 */
  // 星核失守、鏡頭拉近到星核時沿用失守那一刻的精細度：不在這時現場建立近距網格（第 1 關第一次要建 12 個，Intel 內顯上卡一幀 233ms，鏡頭移動會頓一下）
  get lodFar() { return this.mode === 'game' && (this.finale ? this.finale.far : this.cam.zoom > 0.72); }
  /**
   * 選擇模板：目標畫質的網格若尚未建立，先沿用已建立的相鄰畫質網格，並在空閒時背景建立新網格；
   * 這樣自動畫質切換的瞬間不會因為一次重建所有模型而卡住。
   */
  pickTemplate(prefix, suffix, builder) {
    const lv = GQ.level, want = prefix + '_q' + lv + suffix;
    if (TPL_CACHE.has(want)) return want;
    if (!this._tplPending) this._tplPending = new Set();
    let fallback = null;
    for (const d of [1, -1, 2, -2, 3, -3, 4, -4]) { const k = prefix + '_q' + (lv + d) + suffix; if (TPL_CACHE.has(k)) { fallback = k; break; } }
    if (!fallback) return want;                 // 完全沒有可用網格（第一次）：直接建立
    if (!this._tplPending.has(want)) {
      this._tplPending.add(want);
      requestIdle(() => { if (GQ.level === lv) getTemplate(want, builder); this._tplPending.delete(want); });
    }
    return fallback;
  }
  /** 預熱用：場景中材質還沒編譯過著色器的物件 */
  uncompiled() {
    const props = this.renderer.properties, list = [];
    this.scene.traverse(o => { const m = o.material; if (m && (Array.isArray(m) ? m : [m]).some(x => !props.get(x).programs)) list.push(o); });
    return list;
  }
  /** 只編譯一個物件的材質：暫時讓 scene.traverse 只走這個物件（燈光仍從整個場景收集，編出來的著色器跟正式繪製時一樣） */
  compileOne(o) {
    if (!o.parent) return; // 已經移除了
    const sc = this.scene;
    sc.traverse = cb => cb(o);
    try { this.renderer.compile(sc, this.camera); } finally { delete sc.traverse; }
  }
  girlBatch(type, lv) {
    const far = this.lodFar, f = far ? LOD_FAR.girl : 1, cos = girlCostume(type); // 上場的服裝風格（工程模式可切換，切換後下一幀就換模型）
    const builder = () => withDetail(f, () => buildGirlTemplate(type, lv, cos));
    const tk = this.pickTemplate('girl_' + type + '_' + lv + '_c' + cos, far ? '_far' : '', builder);
    return this.lib.batch(type + lv + 'c' + cos + '|' + tk, tk, builder, girlMaterials(type, cos), { cap: 8, color: true });
  }
  monBatch(type, variant, si) {
    const mats = monsterMaterials(si);
    const set = variant === 'c' ? mats.cloak : variant === 's' ? mats.seen : mats;
    const far = this.lodFar, f = far ? LOD_FAR.mon : 1, st = monStyle(type, si); // 這一關的造型（工程模式可切換，切換後下一幀就換模型）
    const builder = () => withDetail(f, () => buildMonsterTemplate(type, st));
    const tk = this.pickTemplate('mon_' + type + monStyleKey(st), far ? '_far' : '', builder);
    return this.lib.batch(type + variant + si + '|' + tk, tk, builder, set, { cap: 16, color: true, shadow: variant === '', outline: variant === '' }); // 隱形 / 被偵測的半透明變體不畫描邊（不然會露出輪廓）
  }
  syncMenu(t) {
    // 展示台（七位少女＋平台＋燈光）左右慢慢轉，鏡頭不動。以前是鏡頭繞著轉：遠景得跟著重畫，最多每 0.2 秒才重畫一次，
    // 遠景一頓一頓地跟著移動，重畫的那一幀又特別慢（整張遠景約 18ms），看起來卡卡的。平台與燈光都在 world.root 裡，跟著一起轉，打光跟以前一樣
    const spin = -Math.sin(t * 0.12) * 0.32, cs = Math.cos(spin), sn = Math.sin(spin);
    this.world.root.rotation.y = spin;
    this.fx.group.rotation.y = spin; // 地面的格線（在特效層）也跟著轉；進戰鬥時歸零
    GIRL_IDS.forEach((id, i) => {
      const cos = girlCostume(id);
      const b = this.lib.batch('menu' + id + 'c' + cos, 'girl_' + id + '_2_c' + cos + '_q' + GQ.level, () => buildGirlTemplate(id, 2, cos), girlMaterials(id, cos), { cap: 1 });
      const k = i - (GIRL_IDS.length - 1) / 2;
      const x0 = k * 1.45, z0 = -Math.abs(k) * 0.16 + 0.3; // 弧度小：前後透視差小，七人的身高差才看得出來
      const x = x0 * cs + z0 * sn, z = -x0 * sn + z0 * cs, yaw = -k * 0.13 + spin;
      this._q.setFromEuler(this._e.set(0, yaw, 0));
      const S = girlScale(id) * 1.15;
      this._m.compose(this._v.set(x, 0, z), this._q, this._s.set(S, S, S));
      b.add(this._m, { t: t + i * 0.9, blink: ((t + i * 1.3) % 4.1) < 0.12 });
    });
  }

  syncGame(g, t, ui) {
    const fx = this.fx, m = this._m, q = this._q, v = this._v, s = this._s, e = this._e;
    const si = g.si;
    // ---- 塔 ----
    let nw = 0, nl = 0, na = 0, nb = 0;
    for (const tw of g.towers) {
      const X = wx(tw.x), Z = wz(tw.y);
      if (tw.def.wall) {
        m.makeTranslation(X, 0, Z);
        fx.wallBase.setMatrixAt(nw, m); fx.wallCap.setMatrixAt(nw, m); nw++;
        for (const [dx, dy] of [[1, 0], [0, 1]]) {
          const o = g.grid[(tw.cy + dy) * COLS + tw.cx + dx];
          if (tw.cx + dx < COLS && tw.cy + dy < ROWS && o && o.def.wall && nl < 400) {
            q.setFromEuler(e.set(0, dx ? 0 : Math.PI / 2, 0));
            m.compose(v.set(X + dx * 0.5, 0, Z + dy * 0.5), q, s.set(1, 1 + Math.sin(t * 3 + tw.id) * 0.05, 1));
            fx.wallLink.setMatrixAt(nl++, m);
          }
        }
        continue;
      }
      const b = this.girlBatch(tw.type, tw.lv);
      const dx = Math.cos(tw.aim), dz = Math.sin(tw.aim);
      q.setFromEuler(e.set(0, Math.atan2(dx, dz), 0));
      const born = clamp((g.time - tw.born) * 4, 0, 1);
      const S = girlScale(tw.type) * (born < 1 ? easeOutBack(born) : 1);
      m.compose(v.set(X, 0, Z), q, s.set(S, S, S));
      let col = null;
      if (tw.acidT > 0) col = this._c.setRGB(0.75, 1.25, 0.65);
      else if (tw.frosted) col = this._c.setRGB(0.8, 0.95, 1.35);
      else if (ui && ui.selected === tw) col = this._c.setRGB(1.12, 1.12, 1.12);
      b.add(m, { t: t + tw.id * 1.7, fire: tw.fire, blink: ((t + tw.id * 0.77) % 3.9) < 0.12 }, col);
      if (tw.def.support && na < 40) {
        const L = tw.def.levels[tw.lv], R = L.aura * (1 + Math.sin(t * 2 + tw.id) * 0.02);
        m.compose(v.set(X, 0.03, Z), q.identity(), s.set(R, 1, R));
        fx.auraMesh.setMatrixAt(na, m);
        fx.auraMesh.setColorAt(na, this._c.setRGB(0.55 + Math.sin(t * 3) * 0.15, 0.5, 0.35));
        na++;
      }
      if (!GQ.shadows && nb < 300) { m.compose(v.set(X, 0.01, Z), q.identity(), s.set(0.9, 1, 0.9)); fx.blob.setMatrixAt(nb++, m); }
    }
    fx.wallBase.count = nw; fx.wallCap.count = nw; fx.wallLink.count = nl; fx.auraMesh.count = na;
    for (const k of ['wallBase', 'wallCap', 'wallLink', 'auraMesh']) { fx[k].instanceMatrix.needsUpdate = true; if (fx[k].instanceColor) fx[k].instanceColor.needsUpdate = true; }

    // ---- 怪物 ----
    const mats = monsterMaterials(si);
    let nh = 0, ns = 0, ne = 0, nsg = 0;
    for (const en of g.enemies) {
      const vis = this.enemyVisual(en, t);
      const type = en.type;
      const variant = en.cloak ? (en.detected ? 's' : 'c') : '';
      const b = this.monBatch(type, variant, si);
      const sc = monsterScale(type, b.t) * (en.elite ? ELITE.size : 1);
      const yaw = Math.atan2(Math.cos(en.heading), Math.sin(en.heading));
      const sink = en._sink || 0;
      const Y = (en.flying ? AIR_H : 0) - sink * en.size * 1.6;
      q.setFromEuler(e.set(0, yaw, 0));
      const spawnK = clamp((g.time - en.born) * 3, 0.2, 1);
      m.compose(v.set(wx(en.x), Y, wz(en.y)), q, s.set(sc * spawnK, sc * spawnK, sc * spawnK));
      let col = null;
      if (en.hitT > 0) col = this._c.setRGB(2.4, 2.4, 2.4);
      else if (en.stunT > 0) col = this._c.setRGB(1.5, 1.5, 0.7);
      else if (en.slowT > 0) col = this._c.setRGB(0.7, 0.95, 1.6);
      else if (en.enraged) col = this._c.setRGB(1.5, 0.75, 0.65);
      else if (en.elite) col = this._c.setRGB(1.45, 1.18, 0.55); // 精英：金色
      b.add(m, { t: en.animT, walk: en.walk || 0 }, col);
      if (type === 'wyrm') this.drawWyrmBody(en, si, sc, Y, col);
      // 圓形陰影（飛行單位一律顯示）
      if ((en.flying || !GQ.shadows) && nb < 300) {
        const r = en.size * (en.flying ? 2.4 : 2.2);
        m.compose(v.set(wx(en.x), 0.015, wz(en.y)), q.identity(), s.set(r, 1, r));
        fx.blob.setMatrixAt(nb++, m);
      }
      // 血條
      const showHp = en.hp < en.maxHp - 0.5 || (en.shieldMax && en.shield < en.shieldMax) || en.boss || (ui && en === ui.selectedEnemy);
      if (showHp && nh < 296 && !(en.cloak && !en.detected) && sink < 0.5) {
        const w = en.boss ? 1.4 : Math.max(0.5, en.size * 2.2);
        const hy = Y + (en.flying ? 0.5 : en.size * 2.6 + 0.35) + (en.boss ? 0.6 : 0);
        nh = this.hpBar(nh, wx(en.x), hy, wz(en.y), w, en.hp / en.maxHp, en.shieldMax ? en.shield / en.shieldMax : -1);
      }
      if (en.elite && ne < 128 && sink < 0.5) {
        const r = en.size * 2.6 * (1 + Math.sin(t * 6 + en.id) * 0.06);
        m.compose(v.set(wx(en.x), en.flying ? Y + en.size * 0.6 : 0.03, wz(en.y)), q.identity(), s.set(r, 1, r));
        fx.eliteRing.setMatrixAt(ne++, m);
      }
      if (en.shieldMax && en.shield > 1 && ns < 8) {
        const r = en.size * 2.6;
        m.compose(v.set(wx(en.x), Y + en.size * 1.4, wz(en.y)), q.identity(), s.set(r, r * 0.85, r));
        fx.shieldMesh.setMatrixAt(ns++, m);
      }
      if (en.boss && nsg < 8) nsg = this.bossFx(en, nsg, t, Y);
    }
    fx.hpBg.count = nh; fx.hpFg.count = nh; fx.shieldMesh.count = ns; fx.blob.count = nb; fx.eliteRing.count = ne; fx.bossSigil.count = nsg;
    for (const k of ['hpBg', 'hpFg', 'shieldMesh', 'blob', 'eliteRing', 'bossSigil']) { fx[k].instanceMatrix.needsUpdate = true; if (fx[k].instanceColor) fx[k].instanceColor.needsUpdate = true; }
    // ---- 投射物 ----
    this.syncProjectiles(g, t);
    // ---- 路徑 / 游標 / 射程 ----
    this.syncOverlays(g, t, ui);
  }
  /**
   * 首領的招牌特效：腳下各自顏色的紋章（緩緩旋轉；霜淵巨鯨的半徑就是寒氣範圍，看得出哪些塔會變慢），
   * 加上各自的持續粒子——鐮刃領主胸口的紅色火花、沙穴巨蠕潛地時的沙塵、霜淵巨鯨飄落的冰晶、熔岩巨蠍滴落的熔岩（狂暴時冒火）、
   * 寄生機甲護盾破掉時的電火花、噬星主母再生的光點。回傳下一個紋章的索引
   */
  bossFx(en, n, t, Y) {
    const fx = this.fx, m = this._m, q = this._q, v = this._v, s = this._s, c = this._c;
    const X = wx(en.x), Z = wz(en.y), B = BOSS_FX[en.type] || BOSS_FX.default, sz = en.size;
    const k = (GQ.particles || 1) * (this._dt || 0);
    const emit = (perSec, fn) => { let x = perSec * k; while (x >= 1) { fn(); x--; } if (Math.random() < x) fn(); };
    const R = Math.random;
    const down = en.burrowed || (en._sink || 0) > 0.5, shieldDown = en.shieldMax && en.shield <= 1;
    // 紋章
    let glow = 0.62 + Math.sin(t * 3 + en.id) * 0.16, spin = B.spin;
    if (en.enraged) { glow = 1.2 + Math.sin(t * 10) * 0.3; spin *= 3; }
    if (down) glow *= 0.7;
    if (shieldDown) glow *= 0.5 + R() * 0.35; // 護盾破了：紋章忽明忽暗
    const r = en.def.frostAura ? en.def.frostAura.radius : sz * 1.95;
    q.setFromAxisAngle(this._yAxis || (this._yAxis = new THREE.Vector3(0, 1, 0)), t * spin);
    m.compose(v.set(X, 0.03, Z), q, s.set(r, 1, r));
    fx.bossSigil.setMatrixAt(n, m);
    fx.bossSigil.setColorAt(n, c.set(en.enraged && B.hot ? B.hot : B.color).multiplyScalar(glow));
    // 持續粒子
    if (en.type === 'scythelord') {
      emit(10, () => fx.add.spawn(X + (R() - 0.5) * sz * 0.8, Y + sz * (1.1 + R() * 0.5), Z + (R() - 0.5) * sz * 0.8, (R() - 0.5) * 0.5, 0.7 + R() * 0.7, (R() - 0.5) * 0.5, 0.7, 0.11 + R() * 0.07, c.set(B.color)));
    } else if (en.type === 'wyrm') {
      if (down) emit(18, () => fx.norm.spawn(X + (R() - 0.5) * 0.7, 0.06, Z + (R() - 0.5) * 0.7, (R() - 0.5) * 0.9, 0.5 + R() * 0.7, (R() - 0.5) * 0.9, 0.8, 0.2, c.set(this.game.stage.theme.ground2), { grow: 2 }));
    } else if (en.type === 'leviathan') {
      emit(22, () => { const a = R() * TAU, rr = Math.sqrt(R()) * r * 0.95; fx.add.spawn(X + Math.cos(a) * rr, Y - 0.1 + R() * 0.5, Z + Math.sin(a) * rr, 0, -0.8 - R() * 0.5, 0, 1.6, 0.12 + R() * 0.08, c.set('#e4faff'), { grow: 0.6 }); });
    } else if (en.type === 'scorpion') {
      if (en.enraged) emit(48, () => fx.add.spawn(X + (R() - 0.5) * sz * 2, Y + sz * (0.5 + R() * 0.6), Z + (R() - 0.5) * sz * 2, (R() - 0.5) * 0.5, 1.5 + R() * 1.1, (R() - 0.5) * 0.5, 0.8, 0.34 + R() * 0.22, c.set(R() < 0.45 ? '#ffc23a' : R() < 0.8 ? '#ff6a1a' : '#ff2a10'), { grow: 0.55 })); // 狂暴：全身冒火
      else emit(6, () => fx.add.spawn(X + (R() - 0.5) * sz * 1.4, Y + sz * 0.7, Z + (R() - 0.5) * sz * 1.4, 0, -0.5, 0, 0.8, 0.11, c.set('#ff8a2a')));
    } else if (en.type === 'mech') {
      if (shieldDown) emit(14, () => fx.add.spawn(X + (R() - 0.5) * sz * 2, Y + sz * (0.9 + R() * 0.8), Z + (R() - 0.5) * sz * 2, (R() - 0.5) * 2.4, R() * 1.6, (R() - 0.5) * 2.4, 0.25, 0.1, c.set('#c8f6ff')));
    } else if (en.type === 'matriarch') {
      emit(8, () => fx.add.spawn(X + (R() - 0.5) * sz * 2.2, Y + sz * (0.6 + R()), Z + (R() - 0.5) * sz * 2.2, 0, 0.5 + R() * 0.4, 0, 1.0, 0.12, c.set('#9affc0')));
    }
    return n + 1;
  }
  enemyVisual(en, t) {
    const target = en.burrowed ? 1 : 0;
    en._sink = en._sink === undefined ? 0 : en._sink + (target - en._sink) * 0.12;
    return en;
  }
  hpBar(n, x, y, z, w, frac, sh) {
    const fx = this.fx, m = this._m, q = this.camera.quaternion, v = this._v, s = this._s;
    const h = 0.075;
    m.compose(v.set(x, y, z), q, s.set(w + 0.04, h + 0.04, 1));
    fx.hpBg.setMatrixAt(n, m); fx.hpBg.setColorAt(n, this._c.setRGB(0.04, 0.02, 0.07));
    const f = clamp(frac, 0, 1);
    const right = this._tmpR || (this._tmpR = new THREE.Vector3());
    right.set(1, 0, 0).applyQuaternion(q);
    v.set(x, y, z).addScaledVector(right, -(1 - f) * w / 2);
    m.compose(v, q, s.set(Math.max(0.001, w * f), h, 1));
    fx.hpFg.setMatrixAt(n, m);
    fx.hpFg.setColorAt(n, this._c.setRGB(f > 0.5 ? (1 - f) * 2 * 0.9 + 0.1 : 1, f > 0.5 ? 0.9 : f * 1.8, 0.15).multiplyScalar(1.15));
    n++;
    if (sh >= 0) {
      const up = this._tmpU || (this._tmpU = new THREE.Vector3());
      up.set(0, 1, 0).applyQuaternion(q);
      const sf = clamp(sh, 0, 1);
      v.set(x, y, z).addScaledVector(up, h + 0.03).addScaledVector(right, -(1 - sf) * w / 2);
      m.compose(v, q, s.set(w * sf + 0.001, h * 0.6, 1));
      fx.hpBg.setMatrixAt(n, m); fx.hpBg.setColorAt(n, this._c.setRGB(0, 0, 0));
      fx.hpFg.setMatrixAt(n, m); fx.hpFg.setColorAt(n, this._c.setRGB(0.4, 0.85, 1.4));
      n++;
    }
    return n;
  }
  /** 沙穴巨蠕的身體節段（造型跟著頭；預熱也用這個） */
  wyrmSegBatch(si) {
    const st = monStyle('wyrm', si), tk = 'mon_wyrmSeg' + monStyleKey(st) + '_q' + GQ.level;
    return this.lib.batch('wyrmSeg' + si + '|' + tk, tk, () => buildMonsterTemplate('wyrmSeg', st), monsterMaterials(si), { cap: 12, color: true });
  }
  drawWyrmBody(en, si, sc, Y, col) {
    const b = this.wyrmSegBatch(si);
    const segs = en.def.segments || 8, spacing = en.size * 0.85;
    const tr = en.trail || [];
    let px = en.x, py = en.y, idx = tr.length - 1, need = spacing, prevX = en.x, prevY = en.y;
    const m = this._m, q = this._q, v = this._v, s = this._s, e = this._e;
    for (let i = 0; i < segs; i++) {
      // 沿著軌跡往回走 spacing 距離
      while (idx >= 0) {
        const p = tr[idx], d = Math.hypot(p.x - px, p.y - py);
        if (d >= need) { px += (p.x - px) * (need / d); py += (p.y - py) * (need / d); need = spacing; break; }
        need -= d; px = p.x; py = p.y; idx--;
      }
      if (idx < 0) { px -= Math.cos(en.heading) * spacing * 0.3; py -= Math.sin(en.heading) * spacing * 0.3; }
      const dx = prevX - px, dy = prevY - py;
      const yaw = Math.atan2(dx, dy);
      const k = 1 - i / (segs + 3);
      q.setFromEuler(e.set(0, yaw, 0));
      m.compose(v.set(wx(px), Y, wz(py)), q, s.set(sc * k, sc * k, sc * k));
      b.add(m, { t: en.animT }, col);
      prevX = px; prevY = py;
    }
  }
  syncProjectiles(g, t) {
    const fx = this.fx, m = this._m, q = this._q, v = this._v, s = this._s, e = this._e;
    let a = 0, b = 0, c = 0, d = 0;
    for (const p of g.projectiles) {
      if (p.dead || p.delay > 0) continue;
      const X = wx(p.x), Z = wz(p.y), Y = p.z;
      if (p.kind === 'star') {
        q.setFromEuler(e.set(t * 6, t * 9 + p.side, 0));
        m.compose(v.set(X, Y, Z), q, s.set(1, 1, 1)); fx.projStar.setMatrixAt(a++, m);
        if (Math.random() < 0.7) fx.add.spawn(X, Y, Z, 0, 0, 0, 0.25, 0.14, this._c.set('#ff8ad0'), { drag: 0 });
      } else if (p.kind === 'ice') {
        const yaw = Math.atan2(p.tx - p.x, p.ty - p.y);
        q.setFromEuler(e.set(0, yaw, 0));
        m.compose(v.set(X, Y, Z), q, s.set(1, 1, 1)); fx.projIce.setMatrixAt(b++, m);
        if (Math.random() < 0.6) fx.add.spawn(X, Y, Z, 0, 0, 0, 0.3, 0.1, this._c.set('#9ff0ff'), { drag: 0 });
      } else if (p.kind === 'shell') {
        m.compose(v.set(X, Y, Z), q.identity(), s.set(1, 1, 1)); fx.projShell.setMatrixAt(c++, m);
        if (Math.random() < 0.8) fx.norm.spawn(X, Y, Z, 0, 0.2, 0, 0.6, 0.12, this._c.set('#8a8a96'), { grow: 2.5, drag: 1 });
      } else if (p.kind === 'missile') {
        const L = Math.hypot(p.vx, p.vy, p.vz) || 1;
        const yaw = Math.atan2(p.vx, p.vy), pitch = -Math.asin(clamp(p.vz / L, -1, 1));
        q.setFromEuler(e.set(pitch, yaw, 0, 'YXZ'));
        m.compose(v.set(X, Y, Z), q, s.set(1, 1, 1)); fx.projMissile.setMatrixAt(d++, m);
        e.order = 'XYZ';
        fx.add.spawn(X, Y, Z, 0, 0, 0, 0.18, 0.11, this._c.set('#ffb060'), { drag: 0 });
        if (Math.random() < 0.7) fx.norm.spawn(X, Y, Z, 0, 0.15, 0, 0.7, 0.08, this._c.set('#c8d0d8'), { grow: 3, drag: 1 });
      }
    }
    fx.projStar.count = a; fx.projIce.count = b; fx.projShell.count = c; fx.projMissile.count = d;
    for (const k of ['projStar', 'projIce', 'projShell', 'projMissile']) fx[k].instanceMatrix.needsUpdate = true;
  }
  syncOverlays(g, t, ui) {
    const fx = this.fx, m = this._m, q = this._q, v = this._v, s = this._s, e = this._e;
    const building = ui && ui.buildType;
    fx.gridMat.opacity = building ? 0.3 : (ui && ui.showGrid ? 0.16 : 0.07);
    // 不可建造格（建造模式時顯示）
    if (building) {
      let n = 0;
      for (let i = 0; i < COLS * ROWS; i++) {
        const tt = g.terrain[i];
        if (tt === T_GROUND) continue;
        m.makeTranslation(wx((i % COLS) + 0.5), 0.02, wz(((i / COLS) | 0) + 0.5));
        fx.blockMesh.setMatrixAt(n++, m);
      }
      fx.blockMesh.count = n; fx.blockMesh.instanceMatrix.needsUpdate = true;
    } else fx.blockMesh.count = 0;
    // 路徑箭頭
    const showPath = !ui || ui.showPath !== false;
    this.arrows(fx.arrowMain, showPath ? g.paths : [], t, 0.62);
    this.arrows(fx.arrowGhost, ui && ui.preview && ui.preview.flowOk ? ui.preview.paths : [], t, 0.5);
    fx.arrowGhost.material.color.set(ui && ui.preview && ui.preview.longer ? '#ffe066' : '#9fffb0');
    // 游標
    const h = ui && ui.hover;
    if (h && g.inBounds(h.cx, h.cy) && (building || ui.hoverTower)) {
      const X = wx(h.cx + 0.5), Z = wz(h.cy + 0.5);
      const ok = !building || (ui.preview && ui.preview.ok);
      const colr = ok ? 0x7fffa0 : 0xff4a5a;
      fx.cursor.visible = fx.cursorFill.visible = true;
      fx.cursor.position.set(X, 0.03, Z); fx.cursorFill.position.set(X, 0.025, Z);
      fx.cursor.material.color.setHex(colr); fx.cursorFill.material.color.setHex(colr);
      fx.cursorFill.material.opacity = 0.16 + Math.sin(t * 6) * 0.05;
    } else fx.cursor.visible = fx.cursorFill.visible = false;
    // 射程圈
    let rx = null, rr = 0, rc = 0x9fe8ff;
    if (building && h && g.inBounds(h.cx, h.cy)) {
      const L = TOWERS[ui.buildType].levels[0];
      rr = L.range || L.aura || 0; rx = [h.cx + 0.5, h.cy + 0.5];
      rc = new THREE.Color(TOWERS[ui.buildType].color).getHex();
    } else if (ui && ui.selected && !ui.selected.def.wall) {
      const tw = ui.selected, st = tw.def.support ? tw.def.levels[tw.lv] : g.stats(tw);
      rr = st.range || st.aura || 0; rx = [tw.x, tw.y];
      rc = new THREE.Color(tw.def.color).getHex();
    }
    if (rx && rr > 0) {
      fx.range.visible = fx.rangeDisc.visible = true;
      fx.range.position.set(wx(rx[0]), 0.035, wz(rx[1])); fx.range.scale.set(rr, 1, rr);
      fx.rangeDisc.position.set(wx(rx[0]), 0.03, wz(rx[1])); fx.rangeDisc.scale.set(rr, 1, rr);
      fx.range.material.color.setHex(rc); fx.rangeDisc.material.color.setHex(rc);
    } else fx.range.visible = fx.rangeDisc.visible = false;
    const se = ui && ui.selectedEnemy && !ui.selectedEnemy.dead ? ui.selectedEnemy : null;
    if (ui && ui.selected) {
      fx.selRing.visible = true;
      fx.selRing.position.set(wx(ui.selected.x), 0.05, wz(ui.selected.y));
      fx.selRing.rotation.y = t * 1.5;
      fx.selRing.scale.setScalar(1 + Math.sin(t * 5) * 0.05);
      fx.selRing.material.color.setHex(0xffffff);
    } else if (se) { // 選取的怪物：橘色選取圈跟著牠移動
      fx.selRing.visible = true;
      fx.selRing.position.set(wx(se.x), 0.05, wz(se.y));
      fx.selRing.rotation.y = t * 1.5;
      fx.selRing.scale.setScalar(Math.max(0.75, se.size * 2.8) * (1 + Math.sin(t * 5) * 0.05));
      fx.selRing.material.color.setHex(0xffa25a);
    } else fx.selRing.visible = false;
    // 多選：其他同種類的塔也畫選取圈
    let ng = 0;
    const grp = ui && ui.group;
    if (grp && grp.length > 1) {
      q.setFromEuler(e.set(0, t * 1.5, 0));
      const k = 1 + Math.sin(t * 5) * 0.05, bob = Math.sin(t * 4) * 0.06, camQ = this.camera.quaternion;
      for (const tw of grp) {
        if (g.grid[tw.cy * COLS + tw.cx] !== tw || ng >= 256) continue;
        m.compose(v.set(wx(tw.x), 0.05, wz(tw.y)), q, s.set(k, k, k));
        fx.groupRing.setMatrixAt(ng, m);
        m.compose(v.set(wx(tw.x), (tw.def.wall ? 0.95 : 1.62) + bob, wz(tw.y)), camQ, s.set(1.0, 1.0, 1.0)); // 頭頂的綠色箭頭（原本 1.7 倍，太大會擋住塔）
        fx.groupMark.setMatrixAt(ng, m);
        ng++;
      }
    }
    fx.groupRing.count = fx.groupMark.count = ng;
    fx.groupRing.instanceMatrix.needsUpdate = true;
    fx.groupMark.instanceMatrix.needsUpdate = true;
    this.syncLocks(g, t, ui);
  }
  /** 鎖定準心：每隻被鎖定的怪物畫一個；選取中的塔鎖定的是亮紅色，其他塔的是暗橘色 */
  syncLocks(g, t, ui) {
    const fx = this.fx, mesh = fx.lockMesh, m = this._m, v = this._v, s = this._s;
    const sel = ui && ui.selected, seen = this._lockSeen || (this._lockSeen = new Map());
    seen.clear();
    for (const tw of g.towers) {
      if (tw.focus == null) continue;
      const en = g.focusOf(tw);
      if (!en) continue;
      seen.set(en, (seen.get(en) || false) || tw === sel || !!(ui && ui.group && ui.group.includes(tw)));
    }
    let n = 0;
    const camQ = this.camera.quaternion;
    for (const [en, mine] of seen) {
      if (n >= 64 || (en._sink || 0) > 0.5) continue;
      const r = Math.max(0.3, en.size * 1.5) * (1 + Math.sin(t * 7) * 0.06) * (mine ? 1 : 0.85);
      const Y = (en.flying ? AIR_H : 0) + en.size * 1.2;
      m.compose(v.set(wx(en.x), Y, wz(en.y)), camQ, s.set(r, r, r));
      mesh.setMatrixAt(n, m);
      mesh.setColorAt(n, mine ? this._c.setRGB(1, 0.28, 0.28) : this._c.setRGB(0.85, 0.42, 0.3));
      n++;
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
  arrows(mesh, paths, t, spacing) {
    const m = this._m, q = this._q, v = this._v, e = this._e, s = this._s;
    let n = 0;
    const off = (t * 1.1) % spacing;
    for (const p of paths) {
      const pts = p.pts;
      let segStart = 0, next = off;
      for (let i = 1; i < pts.length && n < 500; i++) {
        const a = pts[i - 1], b = pts[i];
        const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy);
        if (L < 1e-6) continue;
        q.setFromEuler(e.set(0, Math.atan2(dx, dy) + Math.PI, 0));
        while (next <= segStart + L && n < 500) {
          const k = (next - segStart) / L;
          m.compose(v.set(wx(a.x + dx * k), 0.025, wz(a.y + dy * k)), q, s.set(1, 1, 1));
          mesh.setMatrixAt(n++, m);
          next += spacing;
        }
        segStart += L;
      }
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
  }

  /* ---------- 星核失守：鏡頭移到星核 ---------- */
  /** 鏡頭平順地移到星核前、拉近（從地圖外側斜斜地看進去，蟲群在星核後面），移動途中看得到星核被攻破的紅色衝擊波。
   *  移動中不給拖曳、縮放（不然會打斷）。onArrive：鏡頭到位時呼叫（結算畫面從這時開始算停留時間）。
   *  不在戰鬥中、沒有星核時回傳 false */
  coreBreach(onArrive) {
    const g = this.game;
    if (this.mode !== 'game' || !g || !g.exits.length || this.finale) return false;
    const ex = g.exits[0], X = wx(ex.cx + 0.5), Z = wz(ex.cy + 0.5);
    const c = this.cam;
    // 星核在東邊就從東南方看過去（蟲群從西邊來，會在星核後面）；在中央就稍微斜一點
    const want = X > 2 ? 0.55 : X < -2 ? -0.55 : 0.3;
    const yaw = c.yaw + Math.atan2(Math.sin(want - c.yaw), Math.cos(want - c.yaw)); // 走最短的方向轉過去
    const lead = 0.5; // 注視點往前推一點：星核在畫面中間偏下（上面是「星核失守」橫幅）
    c.fly = { dur: CORE_BREACH.fly, p: 0, x0: c.target.x, z0: c.target.z, zoom0: c.zoom, yaw0: c.yaw, x: X - Math.sin(yaw) * lead, z: Z - Math.cos(yaw) * lead, zoom: CORE_BREACH.zoom, yaw, onArrive };
    this.finale = { far: this.lodFar };
    return true;
  }

  /* ---------- 遊戲事件 → 特效 ---------- */
  onEvent(type, d, g) {
    const fx = this.fx, c = this._c;
    const T3 = (x, y) => [wx(x), wz(y)];
    const P = g.stage.mpal;
    switch (type) {
      case 'fire': {
        const tw = d.tower, [X, Z] = T3(tw.x, tw.y);
        const dx = Math.cos(tw.aim), dz = Math.sin(tw.aim);
        // 槍口火光：在武器的槍口（game.muzzle）；舊資料沒有槍口就在塔前方一點
        const [mx, mz] = d.at ? T3(d.at.x, d.at.y) : [X + dx * 0.28, Z + dz * 0.28], my = d.at ? d.at.z : 0.72;
        const col = tw.def.color;
        fx.burst(mx, my, mz, col, d.kind === 'shell' ? 10 : 5, 1.4, 0.22, 0.16);
        if (d.kind === 'shell') { for (let i = 0; i < 6; i++) fx.norm.spawn(mx, my + 0.1, mz, dx * 0.8 + (Math.random() - 0.5), 0.6, dz * 0.8 + (Math.random() - 0.5), 0.9, 0.22, c.set('#9a9aa6'), { grow: 2.4, drag: 2 }); }
        break;
      }
      case 'rail': {
        const tw = d.tower, [X, Z] = T3(tw.x, tw.y);
        const [X0, Z0] = d.z0 !== undefined ? T3(d.x0, d.y0) : [X + Math.cos(tw.aim) * 0.3, Z + Math.sin(tw.aim) * 0.3];
        const a = new THREE.Vector3(X0, d.z0 !== undefined ? d.z0 : 0.78, Z0); // 從軌道槍的槍口射出
        const [X1, Z1] = T3(d.x1, d.y1);
        const b = new THREE.Vector3(X1, d.z1 || 0.4, Z1);
        fx.beam(a, b, '#c8a8ff', 0.16 + tw.lv * 0.05, 0.3);
        fx.beam(a, b, '#ffffff', 0.05, 0.18);
        for (const h of d.hits) { const [hx, hz] = T3(h.x, h.y); fx.burst(hx, h.flying ? AIR_H : h.size, hz, '#d8c0ff', 8, 2.4, 0.35, 0.14); }
        fx.ring(a.x, a.y, a.z, '#c8a8ff', 0.05, 0.5, 0.25);
        break;
      }
      case 'chain': {
        const pts = d.pts.map(p => { const [X, Z] = T3(p.x, p.y); return new THREE.Vector3(X, p.z, Z); });
        for (let i = 1; i < pts.length; i++) {
          fx.beam(pts[i - 1], pts[i], '#fff07a', 0.12, 0.22, { jag: 0.25, segs: 5 });
          fx.burst(pts[i].x, pts[i].y, pts[i].z, '#fff6a0', 6, 2, 0.25, 0.12);
        }
        break;
      }
      case 'projHit': {
        const [X, Z] = T3(d.x, d.y);
        if (d.kind === 'star') fx.burst(X, d.z, Z, '#ff8ad0', 7, 1.8, 0.3, 0.12);
        else if (d.kind === 'ice') {
          fx.burst(X, d.z, Z, '#bff8ff', 8, 1.6, 0.4, 0.12);
          fx.shards(X, d.z, Z, '#c8f4ff', 3, 1.5, 0.05);
          if (d.splash) fx.ring(X, 0.05, Z, '#9ff0ff', 0.1, d.splash, 0.45);
        }
        break;
      }
      case 'explode': {
        const [X, Z] = T3(d.x, d.y), Y = d.z !== undefined ? d.z : 0.15;
        if (d.kind === 'shell') {
          fx.burst(X, Y + 0.1, Z, '#ffb060', 22, 3.2, 0.5, 0.3, { up: 1.2 });
          fx.burst(X, Y + 0.1, Z, '#ff5a2a', 12, 2, 0.4, 0.42);
          for (let i = 0; i < 8; i++) fx.norm.spawn(X + (Math.random() - 0.5) * 0.4, Y + 0.2, Z + (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 1.2, 0.8 + Math.random(), (Math.random() - 0.5) * 1.2, 1.3, 0.35, c.set('#5a5560'), { grow: 2.2, drag: 1.6 });
          fx.ring(X, 0.05, Z, '#ffb060', 0.1, d.r, 0.4);
          fx.shards(X, 0.2, Z, '#4a3a30', 5, 2.2, 0.06);
          if (d.burn) fx.burst(X, 0.2, Z, '#ff7a20', 10, 0.8, 1.2, 0.25, { up: 2 });
          this.cam.shake = Math.max(this.cam.shake, 0.06);
        } else {
          fx.burst(X, Y, Z, '#ffd080', 14, 2.6, 0.4, 0.24);
          fx.burst(X, Y, Z, '#8affd8', 6, 1.2, 0.3, 0.3);
        }
        break;
      }
      case 'kill': {
        const en = d.enemy, [X, Z] = T3(en.x, en.y), Y = (en.flying ? AIR_H : en.size * 0.8);
        const big = en.boss ? 4 : 1;
        fx.burst(X, Y, Z, P.flesh, 10 * big, 2.2 * Math.sqrt(big), 0.6, 0.18 * Math.sqrt(big), { normal: true, grav: 4, grow: 0.5 });
        fx.burst(X, Y, Z, P.glow, 8 * big, 2.6, 0.45, 0.22 * Math.sqrt(big));
        fx.shards(X, Y, Z, P.shell, Math.round(4 + en.size * 10) * Math.min(3, big), 2.4, 0.05 + en.size * 0.12);
        fx.ring(X, 0.04, Z, P.glow, 0.1, en.size * 3 * Math.sqrt(big), 0.4);
        this.text(X, Y + 0.4, Z, '+' + en.reward, 'gold');
        if (en.boss) {
          this.cam.shake = 0.6;
          fx.burst(X, Y, Z, '#ffffff', 40, 5, 0.9, 0.4);
          fx.ring(X, 0.05, Z, '#ffffff', 0.2, 6, 1.0);
        }
        break;
      }
      case 'leak': {
        const ex = g.exits[0];
        const [X, Z] = T3(ex.cx + 0.5, ex.cy + 0.5);
        this.world.coreHit(g.lives / g.maxLives);
        fx.burst(X, 1, Z, '#ff3a4a', 18, 3, 0.5, 0.25);
        fx.ring(X, 0.05, Z, '#ff3a4a', 0.2, 2.2, 0.6);
        this.cam.shake = Math.max(this.cam.shake, 0.25);
        this.text(X, 1.6, Z, '-' + d.enemy.lives, 'red');
        break;
      }
      case 'build': case 'upgrade': {
        const tw = d.tower, [X, Z] = T3(tw.x, tw.y);
        fx.ring(X, 0.04, Z, tw.def.color, 0.1, 0.8, 0.5);
        fx.burst(X, 0.2, Z, tw.def.color, type === 'upgrade' ? 24 : 10, 1.2, 0.8, 0.14, { up: 2.5 });
        if (type === 'upgrade') {
          for (let i = 0; i < 18; i++) fx.add.spawn(X + (Math.random() - 0.5) * 0.6, 0.1, Z + (Math.random() - 0.5) * 0.6, 0, 1.5 + Math.random() * 1.5, 0, 1, 0.12, c.set('#ffffff'), { drag: 0.5 });
          fx.ring(X, 0.05, Z, '#ffffff', 0.2, 1.2, 0.7);
        }
        break;
      }
      case 'sell': {
        const tw = d.tower, [X, Z] = T3(tw.x, tw.y);
        fx.burst(X, 0.4, Z, '#ffd36a', 14, 1.5, 0.7, 0.14, { up: 2 });
        this.text(X, 0.9, Z, '+' + d.refund, 'gold');
        break;
      }
      case 'acid': {
        const [X, Z] = T3(d.x, d.y);
        fx.burst(X, 0.3, Z, P.glow, 18, 2, 0.7, 0.2, { normal: true, grav: 5 });
        fx.ring(X, 0.05, Z, P.glow, 0.1, 1.3, 0.6);
        break;
      }
      case 'burrow': {
        const en = d.enemy, [X, Z] = T3(en.x, en.y);
        for (let i = 0; i < 14; i++) fx.norm.spawn(X + (Math.random() - 0.5) * 0.8, 0.1, Z + (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 1.5, 1 + Math.random(), (Math.random() - 0.5) * 1.5, 1.2, 0.3, c.set(g.stage.theme.ground2), { grow: 2, drag: 1.5, grav: 1 });
        break;
      }
      case 'shieldBreak': {
        const en = d.enemy, [X, Z] = T3(en.x, en.y);
        fx.burst(X, en.size * 1.4, Z, '#7fd8ff', 30, 3.5, 0.6, 0.16);
        fx.ring(X, en.size * 1.4, Z, '#7fd8ff', 0.5, 3, 0.5);
        break;
      }
      case 'enrage': {
        const en = d.enemy, [X, Z] = T3(en.x, en.y);
        fx.ring(X, 0.05, Z, '#ff3a2a', 0.5, 4, 0.8);
        fx.burst(X, 1, Z, '#ff5a2a', 30, 3, 0.8, 0.2);
        this.cam.shake = 0.3;
        break;
      }
      case 'brood': case 'spawn': {
        const en = d.enemy, [X, Z] = T3(en.x, en.y);
        if (type === 'brood' || !d.child) fx.burst(X, 0.5, Z, P.glow, type === 'brood' ? 12 : 5, 1.2, 0.5, 0.16);
        if (type === 'spawn' && en.boss && !d.child) { // 首領登場：自己顏色的衝擊波＋光點，鏡頭震一下
          const B = BOSS_FX[en.type] || BOSS_FX.default;
          fx.ring(X, 0.06, Z, B.color, 0.3, 3.6, 1.1); fx.ring(X, 0.06, Z, B.color, 0.2, 2.2, 0.8);
          fx.burst(X, 0.6, Z, B.color, 28, 3, 0.9, 0.2);
          this.cam.shake = Math.max(this.cam.shake, 0.25);
        }
        if (type === 'spawn' && d.child && d.parent && d.parent.boss) { // 噬星主母產卵：腳下一圈光
          const [PX, PZ] = T3(d.parent.x, d.parent.y), B = BOSS_FX[d.parent.type] || BOSS_FX.default;
          fx.ring(PX, 0.06, PZ, B.color, 0.4, 2.2, 0.6);
        }
        break;
      }
      case 'dash': {
        const en = d.enemy, [X, Z] = T3(en.x, en.y);
        for (let i = 0; i < 5; i++) fx.norm.spawn(X, 0.1, Z, (Math.random() - 0.5), 0.3, (Math.random() - 0.5), 0.6, 0.15, c.set(g.stage.theme.ground2), { grow: 2 });
        break;
      }
      case 'waveStart': {
        for (const p of this.world.portals) fx.ring(p.position.x, 0.06, p.position.z, P.glow, 0.2, 2.5, 0.9);
        break;
      }
    }
  }

  /* ---------- 浮動文字 ---------- */
  text(x, y, z, str, cls) {
    if (!this.floatLayer) return;
    if (this.fx.texts.length > 40) { const o = this.fx.texts.shift(); if (o.el) o.el.remove(); }
    const el = document.createElement('div');
    el.className = 'float ' + (cls || '');
    el.textContent = str;
    this.floatLayer.appendChild(el);
    this.fx.texts.push({ x, y, z, el, life: 1.1, max: 1.1 });
  }
  updateFloats(dt) {
    for (const t of this.fx.texts) {
      t.life -= dt;
      if (!t.el) continue;
      if (t.life <= 0) { t.el.remove(); t.el = null; continue; }
      const p = this.project(t.x, t.y + (1 - t.life / t.max) * 0.6, t.z);
      t.el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -50%)`;
      t.el.style.opacity = Math.min(1, t.life * 2.5).toFixed(2);
    }
    this.fx.texts = this.fx.texts.filter(t => t.life > 0);
  }
}
