'use strict';
/* =========================================================
 *  星娘防線 — three/snapshot.js
 *  離屏拍照：把 3D 模型渲染成介面用的頭像 / 立繪圖片
 * ========================================================= */
const Snapshot = (() => {
  let renderer = null, scene = null, cam = null, lib = null, light = null;
  const cache = new Map();
  function init() {
    if (renderer) return true;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    } catch (e) { return false; }
    renderer.setPixelRatio(1);
    renderer.outputEncoding = THREE.sRGBEncoding;
    scene = new THREE.Scene();
    // 頭像燈光與遊戲場景同強度（天光 0.62 + 主光 0.86 + 輪廓光 0.5）；少女不會過曝是靠材質的受光倍率（GIRL_LIGHT_U），
    // 所以頭像和場景中看到的亮度一致。天光用暖色，皮膚不會偏灰
    scene.add(new THREE.HemisphereLight(0xfff3ea, 0x2a3048, 0.62));
    light = new THREE.DirectionalLight(0xfff2e6, 0.86); light.position.set(3, 5, 7); scene.add(light);
    const rim = new THREE.DirectionalLight(0x9ab8ff, 0.5); rim.position.set(-5, 4, -8); scene.add(rim);
    cam = new THREE.PerspectiveCamera(30, 1, 0.01, 100);
    lib = new ModelLibrary(scene);
    return true;
  }
  /** 快取鍵：寬 × 高（正方形只寫寬）＋畫質世代 */
  const keyOf = (key, w, h) => key + '|' + w + (h !== w ? 'x' + h : '') + '|' + GQ.epoch;
  function shoot(key, size, setup, h) {
    h = h || size;
    const k = keyOf(key, size, h);
    if (cache.has(k)) return cache.get(k);
    if (!init()) return '';
    renderer.setSize(size, h, false);
    OUTLINE_U.res.value.set(size, h);
    cam.aspect = size / h;
    const pw = OUTLINE_U.width.value;
    // 模型與材質留著重複使用（以前每拍一張就整批釋放，下一張又要重新編譯著色器，每張卡 50～400ms）；畫質改變、模板換掉時才清
    if (lib.epoch !== GQ.epoch) { lib.clear(); lib.epoch = GQ.epoch; }
    lib.beginFrame();
    setup();
    lib.endFrame();
    const dl = GIRL_LIGHT_U.direct.value, il = GIRL_LIGHT_U.indirect.value, tl = GIRL_LIGHT_U.tint.value;
    setGirlLight('portrait'); // 頭像一律用戰場的亮度
    renderer.render(scene, cam);
    GIRL_LIGHT_U.direct.value = dl; GIRL_LIGHT_U.indirect.value = il; GIRL_LIGHT_U.tint.value = tl;
    const url = renderer.domElement.toDataURL('image/png');
    OUTLINE_U.width.value = pw;
    cache.set(k, url);
    return url;
  }
  /** 'stand' 是直式（寬 × 1.25 高） */
  const girlH = (size, mode) => mode === 'stand' ? Math.round(size * 1.25) : size;
  /** 少女：mode 'bust' 胸像 / 'full' 全身 / 'stand' 直式全身（換裝畫面：鏡頭拉近，人物佔滿畫面） */
  function girl(id, lv, size, mode, cos) {
    cos = cos || girlCostume(id); // 預設是目前上場的服裝風格
    return shoot('g' + id + lv + mode + 'c' + cos, size, () => {
      OUTLINE_U.width.value = mode === 'full' ? 1.1 : mode === 'stand' ? 1.25 : 1.5;
      const tk = 'girl_' + id + '_' + lv + '_c' + cos + '_q' + GQ.level;
      const b = lib.batch(tk, tk, () => buildGirlTemplate(id, lv, cos), girlMaterials(id, cos), { cap: 1, shadow: false });
      const gs = girlScale(id), k = gs / GIRL_SCALE; // 個人身高：鏡頭高度跟著調，頭像構圖一致
      const m = new THREE.Matrix4().compose(new THREE.Vector3(), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, mode === 'full' ? 0.35 : mode === 'stand' ? 0.3 : 0.18, 0)), new THREE.Vector3(gs, gs, gs));
      b.add(m, { t: 0.6 });
      if (mode === 'full') { cam.fov = 30; cam.position.set(0.3, 0.75 * k, 3.2); cam.lookAt(0, 0.62 * k, 0); }
      else if (mode === 'stand') { cam.fov = 30; cam.position.set(0.26 * k, 0.84 * k, 3.1 * k); cam.lookAt(0, 0.7 * k, 0); } // 直式：距離也跟著身高，每位少女都剛好佔滿畫面
      else { cam.fov = 30; cam.position.set(0.12, 0.88 * k, 1.28); cam.lookAt(0, 0.8 * k, 0); }
      cam.updateProjectionMatrix();
    }, girlH(size, mode));
  }
  /** 怪物（依關卡配色）。介面上最大顯示到 52px，一律畫 96px 共用一張（選關、波次預告、怪物資訊不用各畫一次） */
  function monster(type, si, size) {
    const st = monStyle(type, si), sk = monStyleKey(st); // 這一關的造型（換造型就是另一張圖）
    return shoot('m' + type + si + sk, Math.max(96, size || 0), () => {
      OUTLINE_U.width.value = 1;
      const tk = 'mon_' + type + sk + '_q' + GQ.level;
      const b = lib.batch(tk + '|' + si, tk, () => buildMonsterTemplate(type, st), monsterMaterials(si), { cap: 1, shadow: false });
      const sc = 1 / (b.t.unit || 20);
      const m = new THREE.Matrix4().compose(new THREE.Vector3(), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.75, 0)), new THREE.Vector3(sc, sc, sc));
      b.add(m, { t: 0.5, walk: 0.3 });
      const air = ENEMIES[type] && ENEMIES[type].flying;
      cam.fov = 30;
      cam.position.set(0, air ? 1.9 : 2.2, 3.9);
      cam.lookAt(0, air ? 0 : 0.55, 0);
      cam.updateProjectionMatrix();
    });
  }
  /** 已經畫好的怪物頭像（還沒畫就回傳空字串，不會現場畫） */
  const monsterIfReady = (type, si) => cache.get(keyOf('m' + type + si + monStyleKey(monStyle(type, si)), 96, 96)) || '';
  /** 已經畫好的少女頭像／立繪（同上；換裝畫面重畫時，畫過的馬上顯示、沒畫過的才排到閒置時畫） */
  const girlIfReady = (id, lv, size, mode, cos) => cache.get(keyOf('g' + id + lv + mode + 'c' + (cos || girlCostume(id)), size, girlH(size, mode))) || '';
  function clear() { cache.clear(); if (lib) lib.clear(); }
  return { girl, monster, monsterIfReady, girlIfReady, clear };
})();
