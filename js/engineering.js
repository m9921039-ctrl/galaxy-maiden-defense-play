'use strict';
/* =========================================================
 *  星娘防線 — engineering.js
 *  隱藏的工程模式：
 *   塔・造型｜關卡・怪物｜星球・場景｜音樂・音效｜除錯・效能
 *  開啟方式：主選單右下角版本號連點 7 次，或任何時候輸入 ↑↑↓↓←→←→BA（或鍵入 engineer）
 * ========================================================= */
const ENG = {
  isOpen: false, app: null, tab: 'towers', built: false,
  sel: { girl: 'luna', si: 0, mon: null, planet: 0 },
  opts: { rotate: false, attack: false, wire: false, lineup: false, pq: -1, walk: true, flash: false, cloak: false },
  cheats: { invincible: false, freeBuild: false }, fastSpeeds: false,
  t: 0, labels: [], triCache: {},

  open(app) {
    this.app = app;
    if (!this.built) this.build();
    this.isOpen = true;
    $('eng').classList.remove('hidden');
    this.mainInfo = Object.assign({}, app.view.renderer.info.render);
    this.mainStats = app.view.lib.stats();
    this.setTab(this.tab);
  },
  close() {
    this.isOpen = false;
    $('eng').classList.add('hidden');
    if (this.lib) this.lib.clear();
    if (this.world) this.world.clear();
    this.app.last = performance.now();
    this.app.restoreMusic(); // 試聽過別的曲子時，放回目前畫面該有的音樂
  },
  /**
   * 「複製目前設定」：每一關的地圖風格、改過的音樂（主選單與各關）、改過的服裝與怪物造型，整理成一段好讀的文字＋一行 JSON，
   * 複製到剪貼簿並顯示出來（剪貼簿不能用時可以手動全選複製）。這些設定只存在這台電腦的瀏覽器存檔裡，
   * 要讓網頁版（朋友）也一樣，就把這段文字貼給 Claude，寫進程式當正式版的預設
   */
  copySettings() {
    const app = this.app, KN = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
    const keyName = m => KN[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
    const songTitle = id => ((SND.songs().find(s => s.id === id) || {}).title) || id;
    const mapStyle = {}, bgm = {}, costume = {}, monSt = {};
    STAGES.forEach(st => { const s = mapStyleOf(st); if (s) mapStyle[st.key] = s.id; });
    for (const [k, v] of Object.entries(app.save.bgm || {})) if (v) bgm[k] = { song: v.song, root: v.root, tempo: v.tempo };
    GIRL_IDS.forEach(id => { if (girlCostume(id) !== 1) costume[id] = girlCostume(id); });
    // 怪物造型：每一關現在不是原本生化甲殼的（預設＋選過的；貼回來就是新的 MON_STYLE_DEFAULT）
    STAGES.forEach((st, si) => stageRoster(si).forEach(t => { const n = monStyle(t, si); if (n !== 1) (monSt[st.key] || (monSt[st.key] = {}))[t] = n; }));
    const stName = k => (k === 'menu' ? '主選單' : (STAGES.find(s => s.key === k) || {}).name || k);
    const lines = ['【星娘防線・目前的設定】',
      '地圖風格：' + STAGES.map(st => { const s = mapStyleOf(st); return `${st.name}＝${s ? s.name : '—'}`; }).join('、'),
      '改過的音樂：' + (Object.keys(bgm).length ? Object.entries(bgm).map(([k, v]) => `${stName(k)}＝${songTitle(v.song)} ${keyName(v.root)} ${v.tempo} BPM`).join('、') : '（沒有）'),
      '改過的服裝：' + (Object.keys(costume).length ? Object.entries(costume).map(([id, c]) => `${TOWERS[id].name}＝${GIRL_COSTUME_NAMES[c]}`).join('、') : '（沒有，全部是星光制服）') + '（網頁版的玩家可以自己在「換裝」選）',
      '怪物造型（不是原本生化甲殼的）：' + (Object.keys(monSt).length ? STAGES.filter(st => monSt[st.key]).map(st => `${st.name}（${Object.entries(monSt[st.key]).map(([t, n]) => `${ENEMIES[t].name}＝${MON_STYLE_NAMES[n]}`).join('、')}）`).join('、') : '（沒有，全部是生化甲殼）'),
      'SETTINGS ' + JSON.stringify({ mapStyle, bgm, girlCostume: costume, monStyle: monSt })];
    const text = lines.join('\n');
    let box = $('eng-export');
    if (!box) {
      box = document.createElement('div'); box.id = 'eng-export';
      $('eng').appendChild(box);
    }
    box.innerHTML = `<h4>📋 目前的設定</h4><textarea readonly spellcheck="false"></textarea>
      <div class="ee-msg">複製中…</div><div class="row"><button class="ebtn" data-ee="sel">全選</button><button class="ebtn" data-ee="close">關閉</button></div>`;
    const ta = box.querySelector('textarea'), msg = box.querySelector('.ee-msg');
    ta.value = text;
    box.querySelector('[data-ee="sel"]').onclick = () => { ta.focus(); ta.select(); };
    box.querySelector('[data-ee="close"]').onclick = () => { SND.play('click'); box.remove(); };
    const done = ok => { msg.textContent = ok ? '✔ 已複製到剪貼簿——貼給 Claude，就能寫進程式當正式版（網頁版）的預設。' : '剪貼簿不能用：請按「全選」再按 Ctrl+C 複製。'; };
    const legacy = () => { try { ta.focus(); ta.select(); return document.execCommand('copy'); } catch (e) { return false; } };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(() => done(true), () => done(legacy()));
    else done(legacy());
    return text;
  },
  build() {
    this.built = true;
    const el = $('eng');
    el.innerHTML = `<div class="eng-head"><div class="eng-brand"><span class="et">⚙ 工程模式 ENGINEERING MODE</span><span class="eb">build ${GAME_VERSION} ・ three r${THREE.REVISION}</span></div>
      <div class="eng-tabs">${[['towers', '塔・造型'], ['monsters', '關卡・怪物'], ['planets', '星球・場景'], ['audio', '音樂・音效'], ['debug', '除錯・效能']].map(([k, n]) => `<button data-tab="${k}">${n}</button>`).join('')}</div>
      <button class="ebtn eng-copy" title="把每一關的地圖風格、改過的音樂與服裝整理成一段文字複製起來（貼給 Claude 就能寫進程式當正式版預設）">📋 複製目前設定</button>
      <button class="ebtn eng-close">✕ 關閉 (Esc)</button></div><div class="eng-body" id="eng-body"></div>`;
    el.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { SND.play('click'); this.setTab(b.dataset.tab); });
    el.querySelector('.eng-close').onclick = () => { SND.play('click'); this.close(); };
    el.querySelector('.eng-copy').onclick = () => { SND.play('click'); this.copySettings(); };
    // 3D 檢視器
    this.canvas = document.createElement('canvas');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
    this.renderer.outputEncoding = THREE.sRGBEncoding;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(34, 1, 0.05, 3000);
    this.controls = new THREE.OrbitControls(this.cam, this.canvas);
    this.controls.enableDamping = true; this.controls.dampingFactor = 0.08;
    this.lib = new ModelLibrary(this.scene);
    this.stage = new THREE.Group(); this.scene.add(this.stage);
    this.world = new World3D(this.scene);
    this.raycaster = new THREE.Raycaster();
    this.canvas.addEventListener('pointerdown', e => { this._down = [e.clientX, e.clientY]; });
    this.canvas.addEventListener('pointerup', e => {
      if (!this._down || Math.hypot(e.clientX - this._down[0], e.clientY - this._down[1]) > 4) return;
      this.onClickView(e);
    });
  },
  setTab(tab, arg, arg2) {
    this.tab = tab;
    $('eng').querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
    this.lib.clear(); this.world.clear(); this.clearStage(); this._wallFx = null;
    this.labels = [];
    this.scene.background = null; this.scene.fog = null;
    const body = $('eng-body');
    if (tab === 'debug') { this.buildDebug(body); return; }
    if (tab === 'audio') { this.buildAudio(body); return; }
    body.innerHTML = `<div class="eng-list" id="eng-list"></div><div class="eng-view" id="eng-view"><div class="eng-labels" id="eng-labels"></div><div class="eng-ctrl" id="eng-ctrl"></div></div><div class="eng-side" id="eng-side"></div>`;
    $('eng-view').prepend(this.canvas);
    this.resize();
    if (tab === 'towers') { if (arg && TOWERS[arg]) this.sel.girl = arg; this.buildTowers(); }
    else if (tab === 'monsters') { if (arg) this.sel.si = clamp((+arg || 1) - 1, 0, STAGES.length - 1); if (arg2) this.sel.mon = arg2; this.buildMonsters(); }
    else if (tab === 'planets') { if (arg) this.sel.planet = clamp((+arg || 1) - 1, 0, STAGES.length - 1); this.buildPlanets(); }
  },
  resize() {
    if (!this.canvas || !this.canvas.parentElement) return;
    const box = this.canvas.parentElement;
    const w = box.clientWidth || 600, h = box.clientHeight || 400;
    const pr = Math.min(2.5, (window.devicePixelRatio || 1) * (UI.scale || 1));
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h, false);
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
    this.vw = w; this.vh = h;
  },
  onQualityChange() { if (this.isOpen && this.tab !== 'debug') this.setTab(this.tab); },
  clearStage() {
    this.stage.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && !o.material._keep) o.material.dispose(); });
    this.scene.remove(this.stage);
    this.stage = new THREE.Group(); this.scene.add(this.stage);
  },
  lights(intensity) {
    this.stage.add(new THREE.HemisphereLight(0xeaf2ff, 0x2a3048, 0.62 * (intensity || 1)));
    const d = new THREE.DirectionalLight(0xfff2e6, 0.85 * (intensity || 1));
    d.position.set(4, 9, 7); d.castShadow = true;
    d.shadow.mapSize.set(2048, 2048);
    const c = d.shadow.camera; c.left = -9; c.right = 9; c.top = 9; c.bottom = -9; c.near = 1; c.far = 40;
    d.shadow.bias = -0.0006;
    this.stage.add(d);
    const r = new THREE.DirectionalLight(0x9ab8ff, 0.5); r.position.set(-5, 4, -8); this.stage.add(r);
  },
  floor(radius, color) {
    const g = new THREE.CircleGeometry(radius, 64); g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, new THREE.MeshPhongMaterial({ color: color || 0x10202a, shininess: 30 }));
    m.receiveShadow = true; this.stage.add(m);
    const grid = new THREE.PolarGridHelper(radius, 16, 8, 64, 0x2a6a58, 0x1a3a32);
    grid.position.y = 0.002; this.stage.add(grid);
  },
  pedestal(x, z, r, col) {
    const g = new THREE.CylinderGeometry(r, r * 1.08, 0.12, 40);
    const m = new THREE.Mesh(g, new THREE.MeshPhongMaterial({ color: 0x1e2a3a, shininess: 80, specular: 0x557788 }));
    m.position.set(x, 0.06, z); m.receiveShadow = true; this.stage.add(m);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 1.02, 0.012, 4, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color(col || '#7dffc8').multiplyScalar(1.3), toneMapped: false }));
    ring.rotation.x = Math.PI / 2; ring.position.set(x, 0.125, z); this.stage.add(ring);
  },
  ctrl(items) {
    const c = $('eng-ctrl');
    // 旋轉開關的文字直接寫出狀態（旋轉中＝「停止旋轉」、停止時＝「自動旋轉」），也可以按空白鍵切換
    const label = (k, n) => (k === 'rotate' ? (this.opts.rotate ? '⏸ 停止' + n.replace('自動', '') : '⟳ ' + n) + '（空白鍵）' : n);
    c.innerHTML = items.map(([k, n]) => `<button class="ebtn ${this.opts[k] === true ? 'on' : ''}" data-o="${k}" data-n="${n}">${label(k, n)}</button>`).join('');
    c.querySelectorAll('[data-o]').forEach(b => b.onclick = () => {
      SND.play('click');
      const k = b.dataset.o;
      this.opts[k] = !this.opts[k];
      b.classList.toggle('on', this.opts[k]);
      b.textContent = label(k, b.dataset.n);
      if (k === 'lineup' || k === 'wire') this.setTab(this.tab);
    });
  },
  /** 空白鍵：切換場景自動旋轉（塔・造型、關卡・怪物、星球・場景） */
  toggleRotate() {
    const b = document.querySelector('#eng-ctrl [data-o="rotate"]');
    if (b) b.onclick(); else this.opts.rotate = !this.opts.rotate;
  },
  label(id, html, pos) {
    const el = document.createElement('div');
    el.className = 'eng-label'; el.innerHTML = html;
    $('eng-labels').appendChild(el);
    this.labels.push({ el, pos: pos.clone() });
  },
  swatches(colors) { return colors.map(([n, c]) => `<span title="${n} ${c}"><span class="sw" style="background:${c}"></span></span>`).join(''); },
  /** 以指定畫質等級建立模板（預覽網格簡化用） */
  withQuality(q, fn) {
    if (q < 0) return fn();
    const save = Object.assign({}, GQ);
    const L = QUALITY_LEVELS[q];
    GQ.level = q; GQ.detail = L.detail;
    try { return fn(); } finally { Object.assign(GQ, save); }
  },
  wireMat() { return this._wire || (this._wire = new THREE.MeshBasicMaterial({ color: 0x7dffc8, wireframe: true, transparent: true, opacity: 0.65 })); },

  /* ======================= 塔・造型 ======================= */
  buildTowers() {
    const list = $('eng-list');
    list.innerHTML = GIRL_IDS.concat(['wall']).map(id => `<div class="eng-item ${this.sel.girl === id ? 'on' : ''}" data-id="${id}"><img data-g="${id}"><div>${TOWERS[id].name}<small>${TOWERS[id].title}</small></div></div>`).join('');
    // 縮圖、預覽、說明都顯示每位少女目前的上場風格（只有一個設定，調了馬上看得到）
    list.querySelectorAll('img[data-g]').forEach(im => { const id = im.dataset.g; im.src = id === 'wall' ? wallIcon() : Snapshot.girl(id, 2, 96, 'bust'); });
    list.querySelectorAll('[data-id]').forEach(it => it.onclick = () => { SND.play('click'); this.sel.girl = it.dataset.id; this.setTab('towers'); });
    this.ctrl([['rotate', '自動旋轉'], ['attack', '攻擊動畫'], ['wire', '網格線框'], ['lineup', '全員並列']]);
    const qc = document.createElement('span');
    qc.innerHTML = ` <span style="color:#7dffc8;font:14px var(--mono)">網格預覽</span> ` + ['目前'].concat(QUALITY_LEVELS.map(q => q.name)).map((n, i) => `<button class="ebtn ${this.opts.pq === i - 1 ? 'on' : ''}" data-q="${i - 1}">${n}</button>`).join('');
    $('eng-ctrl').appendChild(qc);
    qc.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { SND.play('click'); this.opts.pq = +b.dataset.q; this.setTab('towers'); });
    // 目前選的少女要穿哪種服裝風格（星光制服 / 星際戰鬥服 / 銀河女神）：直接改她的上場風格，預覽與戰場一起換
    if (!TOWERS[this.sel.girl].wall) {
      const gid = this.sel.girl, gc = document.createElement('span');
      gc.innerHTML = ` <span style="color:#7dffc8;font:14px var(--mono)">${TOWERS[gid].name}的風格</span> ` + [1, 2, 3].map(n => `<button class="ebtn ${girlCostume(gid) === n ? 'on' : ''}" data-vc="${n}">${GIRL_COSTUME_NAMES[n]}</button>`).join('');
      $('eng-ctrl').appendChild(gc);
      gc.querySelectorAll('[data-vc]').forEach(b => b.onclick = () => { SND.play('click'); this.app.setGirlCostume(gid, +b.dataset.vc); this.setTab('towers'); });
    }
    this.lights();
    this.scene.background = new THREE.Color(0x06120f);
    this.floor(7, 0x0a1a18);
    const id = this.sel.girl;
    const items = [];
    if (id === 'wall') {
      this.pedestal(0, 0, 0.8, '#5fd6ff');
      const fx = new FX(this.stage);
      this._wallFx = fx;
      const m = new THREE.Matrix4();
      [[-0.5, 0], [0.5, 0], [0.5, 1]].forEach(([x, z], i) => { m.makeTranslation(x, 0.12, z - 0.5); fx.wallBase.setMatrixAt(i, m); fx.wallCap.setMatrixAt(i, m); });
      fx.wallBase.count = fx.wallCap.count = 3;
      m.makeTranslation(0, 0.12, -0.5); fx.wallLink.setMatrixAt(0, m);
      m.compose(new THREE.Vector3(0.5, 0.12, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, 0)), new THREE.Vector3(1, 1, 1)); fx.wallLink.setMatrixAt(1, m);
      fx.wallLink.count = 2;
      this.label('w', '星障屏障<small>相鄰自動連結能量牆</small>', new THREE.Vector3(0, 1.0, 0));
      this.cam.position.set(2.2, 1.8, 3.2); this.controls.target.set(0, 0.3, 0);
    } else if (this.opts.lineup) {
      GIRL_IDS.forEach((gid, i) => items.push({ id: gid, lv: 2, x: (i - 3) * 1.3, z: -Math.abs(i - 3) * 0.3 }));
      this.cam.position.set(0, 2.6, 10.5); this.controls.target.set(0, 0.95, 0);
    } else {
      [0, 1, 2].forEach(lv => items.push({ id, lv, x: (lv - 1) * 1.7, z: 0 }));
      this.cam.position.set(0, 2.3, 7.4); this.controls.target.set(0, 1.0, 0);
    }
    const pq = this.opts.pq;
    items.forEach(it => {
      this.pedestal(it.x, it.z, 0.62, TOWERS[it.id].color);
      it.cos = girlCostume(it.id); // 全員並列時每位少女各穿自己的風格
      it.tplKey = 'eng_girl_' + it.id + it.lv + '_c' + it.cos + '_q' + (pq < 0 ? GQ.level : pq);
      it.build = () => this.withQuality(pq, () => buildGirlTemplate(it.id, it.lv, it.cos));
      const tpl = this.lib.template(it.tplKey, it.build);
      const sub = this.opts.lineup ? TOWERS[it.id].title : `Lv${it.lv + 1}・${Math.round(tpl.tris).toLocaleString()} 面`;
      this.label(it.id + it.lv, `${this.opts.lineup ? TOWERS[it.id].name : 'Lv' + (it.lv + 1)}<small>${sub}</small>`, new THREE.Vector3(it.x, 2.25, it.z));
    });
    this.towerItems = items;
    this.controls.update();
    this.renderTowerSide();
  },
  renderTowerSide() {
    const id = this.sel.girl, d = TOWERS[id], side = $('eng-side');
    if (d.wall) {
      side.innerHTML = `<h3 style="color:${d.color}">${d.name}</h3><div>${d.title}・${d.role}</div><p>${d.desc}</p><h4>規格</h4><div class="eng-kv"><span>費用</span><b>${d.levels[0].cost}</b><span>阻擋</span><b>地面單位</b><span>攻擊</span><b>無</b></div>`;
      return;
    }
    const vc = girlCostume(id), S = girlSpec(id, vc), L = d.levels;
    const cum = L.map((_, i) => L.slice(0, i + 1).reduce((a, b) => a + b.cost, 0));
    const row = (name, f) => `<tr><th>${name}</th>${L.map((l, i) => `<td>${f(l, i)}</td>`).join('')}</tr>`;
    let rows = row('累計費用', (l, i) => cum[i]);
    if (d.support) {
      rows += row('光環', l => l.aura) + row('傷害+', l => Math.round(l.buffDmg * 100) + '%') + row('攻速+', l => Math.round((l.buffRate || 0) * 100) + '%') + row('偵測', l => l.detect);
    } else {
      rows += row('傷害', l => l.dmg) + row('射程', l => l.range) + row('攻速', l => l.rate) + row('DPS', l => (l.dmg * l.rate * (l.multi || l.missiles || 1)).toFixed(0));
      if (L[0].slow) rows += row('減速', l => Math.round(l.slow * 100) + '%');
      if (L[0].splash) rows += row('範圍', l => l.splash || '-');
      if (L[0].pierce) rows += row('貫穿', l => (l.pierce > 50 ? '∞' : l.pierce));
      if (L[0].chain) rows += row('連鎖', l => l.chain);
    }
    // 各畫質網格面數
    const tck = id + '|' + vc;
    if (!this.triCache[tck]) {
      this.triCache[tck] = QUALITY_LEVELS.map((q, qi) => [0, 1, 2].map(lv => {
        const T = this.withQuality(qi, () => buildGirlTemplate(id, lv, vc).build());
        const n = Math.round(T.tris), parts = T.parts.length;
        T.dispose();
        return { n, parts };
      }));
    }
    const tc = this.triCache[tck];
    const triRows = QUALITY_LEVELS.map((q, qi) => `<tr><th>${q.name}</th>${tc[qi].map(o => `<td>${o.n.toLocaleString()}<br><small>${o.parts} 批</small></td>`).join('')}</tr>`).reverse().join('');
    side.innerHTML = `<h3 style="color:${d.color}">${d.name}</h3><div>${d.title}・${d.role}</div>
      <div class="eng-cosname">目前風格・${GIRL_COSTUME_NAMES[vc]}</div>
      <h4>上場風格（每位少女各自選；點一下換下一種並顯示她，髮型和臉不變）</h4>
      <div class="eng-costumes">${GIRL_IDS.map(g => `<button class="ebtn eng-cosbtn c${girlCostume(g)}" data-gc="${g}">${TOWERS[g].name}<b>${GIRL_COSTUME_NAMES[girlCostume(g)]}</b></button>`).join('')}</div>
      <div class="row">${[1, 2, 3].map(n => `<button class="ebtn" data-allc="${n}">全部換成「${GIRL_COSTUME_NAMES[n]}」</button>`).join('')}</div>
      <p style="margin:6px 0">${d.desc}</p>
      ${vc === 1 ? `<h4>外觀進化</h4>${d.looks.map((t, i) => `<div><b>Lv${i + 1}</b> ${t}</div>`).join('')}` : `<h4>風格說明</h4><div>${S.look || ''}</div>`}
      <h4>數值</h4><table><tr><th></th><th>Lv1</th><th>Lv2</th><th>Lv3</th></tr>${rows}</table>
      <h4>設計資料</h4><div class="eng-kv"><span>髮型</span><b>${{ twintails: '雙馬尾', hime: '姬髮長髮', ponytail: '高馬尾', bob: '短鮑伯＋呆毛', sidetail: '側馬尾', buns: '雙丸子頭', wavy: '波浪長髮' }[S.style]}</b><span>服裝</span><b>${{ skirt: '百褶裙', dress: '洋裝', shorts: '短褲' }[S.outfit]}</b><span>Lv3 翅膀</span><b>${{ star: '星光能量翼', ice: '冰晶之翼', blade: '刃狀機械翼', jet: '噴射背包', volt: '雷電之翼', pod: '飛彈翼艙', angel: '天使羽翼' }[S.wing]}</b></div>
      <div class="eng-kv" style="margin-top:4px"><span>頭飾</span><b>${{ starclip: '星星髮夾', tiara: '冰晶皇冠', headset: '戰術耳機', goggles: '護目鏡', catears: '貓耳耳機', antenna: '天線耳飾', halo: '光環' }[S.accessory] || '—'}</b><span>胸前</span><b>${{ bow: '蝴蝶結', bodice: '綁帶馬甲', harness: '戰術背帶', suspenders: '吊帶', bell: '貓咪鈴鐺', tie: '領帶', sailor: '水手領' }[S.chestPiece] || '—'}</b></div>
      <div style="margin-top:6px">${this.swatches([['髮色', S.hair], ['瞳色', S.eye], ['服裝', S.suit], ['主色', S.acc], ['副色', S.acc2], ['發光', S.glow]])}</div>
      <h4>網格面數（三角形 / 繪製批次）</h4><table><tr><th>畫質</th><th>Lv1</th><th>Lv2</th><th>Lv3</th></tr>${triRows}</table>
      <div style="font-size:14px;color:#9fe8c8;margin-top:4px">降低畫質時自動改用較簡化的網格；渲染解析度不變。</div>`;
    // 換了誰的風格就切到誰，預覽重建（全員並列時維持並列），換完馬上看得到
    side.querySelectorAll('[data-gc]').forEach(bt => bt.onclick = () => { SND.play('click'); const g = bt.dataset.gc; this.app.setGirlCostume(g, girlCostume(g) % 3 + 1); this.sel.girl = g; this.setTab('towers'); });
    side.querySelectorAll('[data-allc]').forEach(bt => bt.onclick = () => { SND.play('click'); GIRL_IDS.forEach(g => this.app.setGirlCostume(g, +bt.dataset.allc)); this.setTab('towers'); });
  },

  /* ======================= 關卡・怪物 ======================= */
  buildMonsters() {
    const si = this.sel.si, st = STAGES[si];
    const roster = stageRoster(si);
    if (!this.sel.mon || !roster.includes(this.sel.mon)) this.sel.mon = roster[0];
    const list = $('eng-list');
    list.innerHTML = `<div class="eng-chips">${STAGES.map((s, i) => `<button class="ebtn ${i === si ? 'on' : ''}" data-si="${i}">${s.hidden ? 'EX' : i + 1}</button>`).join('')}</div>
      <div style="font:800 16px var(--font);padding:2px 4px">${st.name}・${st.title}</div>` +
      roster.map(t => `<div class="eng-item ${this.sel.mon === t ? 'on' : ''}" data-t="${t}"><img data-m="${t}"><div>${ENEMIES[t].name}<small>${ENEMIES[t].boss ? '首領' : ENEMIES[t].flying ? '飛行' : '地面'}</small></div></div>`).join('');
    list.querySelectorAll('[data-si]').forEach(b => b.onclick = () => { SND.play('click'); this.sel.si = +b.dataset.si; this.sel.mon = null; this.setTab('monsters'); });
    list.querySelectorAll('img[data-m]').forEach(im => { const t = im.dataset.m; requestIdle(() => { im.src = Snapshot.monster(t, si, 84); }); });
    list.querySelectorAll('[data-t]').forEach(it => it.onclick = () => { SND.play('click'); this.focusMonster(it.dataset.t); });
    this.ctrl([['rotate', '自動旋轉'], ['walk', '行走動畫'], ['flash', '受擊閃白'], ['cloak', '隱形效果'], ['wire', '網格線框']]);
    // 目前選的怪物用哪種造型（生化甲殼 / 機械改造 / 骸骨幽影）：直接改上場的造型（存檔），預覽與戰場一起換
    const mc = document.createElement('span');
    $('eng-ctrl').appendChild(mc);
    this.monStyleCtrl = mc;
    this.renderMonStyleCtrl();
    this.lights();
    const T = st.theme;
    this.scene.background = new THREE.Color(T.space1);
    this.floor(14, new THREE.Color(T.ground3).getHex());
    // 背景星空
    const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), new THREE.MeshBasicMaterial({ map: this.skyTex(si), side: THREE.BackSide, depthWrite: false }));
    this.stage.add(sky);
    const n = roster.length, cols = Math.min(5, n), spacing = 3.1;
    this.monItems = roster.map((type, i) => {
      const big = ENEMIES[type].boss;
      const r = (i % cols) - (cols - 1) / 2, row = Math.floor(i / cols);
      const it = { type, x: r * spacing, z: -row * 3.3, big };
      it.scale = big ? 1.5 : 1;
      this.pedestal(it.x, it.z, big ? 1.05 : 0.78, st.mpal.glow);
      const E = ENEMIES[type];
      this.label(type, `${E.name}<small>HP ${enemyHp(st, type, (stageAppearances(si, type)[0] || { wave: 1 }).wave - 1)}</small>`, new THREE.Vector3(it.x, (E.flying ? 2.4 : 1.9) * (big ? 1.3 : 1), it.z));
      return it;
    });
    this.focusMonster(this.sel.mon, true);
  },
  focusMonster(type, instant) {
    this.sel.mon = type;
    document.querySelectorAll('#eng-list [data-t]').forEach(el => el.classList.toggle('on', el.dataset.t === type));
    const it = (this.monItems || []).find(m => m.type === type);
    if (it) {
      const y = ENEMIES[type].flying ? 1.2 : 0.6;
      const k = it.big ? it.scale * 1.55 : it.scale;
      this._camGoal = { target: new THREE.Vector3(it.x, y * (it.big ? 1.4 : 1), it.z), pos: new THREE.Vector3(it.x + 2.2 * k, y + 1.8 * k, it.z + 3.7 * k) };
      if (instant) { this.controls.target.copy(this._camGoal.target); this.cam.position.copy(this._camGoal.pos); this._camGoal = null; }
    }
    this.renderMonStyleCtrl();
    this.renderMonsterSide();
  },
  /** 上方控制列：目前選的怪物的造型按鈕 */
  renderMonStyleCtrl() {
    const mc = this.monStyleCtrl, type = this.sel.mon, si = this.sel.si;
    if (!mc || !mc.isConnected || !ENEMIES[type]) return;
    mc.innerHTML = ` <span style="color:#7dffc8;font:14px var(--mono)">${ENEMIES[type].name}的造型（本關）</span> ` + [1, 2, 3].map(n => `<button class="ebtn ${monStyle(type, si) === n ? 'on' : ''}" data-msty="${n}">${MON_STYLE_NAMES[n]}${monStyleReady(type, n) ? '' : '＊'}</button>`).join('');
    mc.querySelectorAll('[data-msty]').forEach(b => b.onclick = () => { SND.play('click'); this.app.setMonStyle(si, type, +b.dataset.msty); this.refreshMonStyle(); });
  },
  /** 換了造型：按鈕、側欄、左邊清單的縮圖跟著換（3D 預覽下一幀就換模型） */
  refreshMonStyle() {
    this.renderMonStyleCtrl();
    this.renderMonsterSide();
    const si = this.sel.si;
    document.querySelectorAll('#eng-list img[data-m]').forEach(im => { const t = im.dataset.m; requestIdle(() => { if (im.isConnected) im.src = Snapshot.monster(t, si, 84); }); });
  },
  renderMonsterSide() {
    const si = this.sel.si, st = STAGES[si], type = this.sel.mon, E = ENEMIES[type];
    if (!E) return;
    const app = stageAppearances(si, type);
    const first = app.length ? app[0].wave - 1 : 0, last = app.length ? app[app.length - 1].wave - 1 : 0;
    const traits = enemyTraits(E);
    const P = st.mpal;
    $('eng-side').innerHTML = `<h3>${E.name}</h3><div>${E.boss ? '⚠ 首領' : E.flying ? '飛行單位' : '地面單位'}・${st.name}配色</div><p style="margin:6px 0">${E.desc}</p>
      <h4>本關數值（簡單難度・基本值）</h4><div class="eng-kv"><span>生命</span><b>${enemyHp(st, type, first).toLocaleString()}${last > first ? ' → ' + enemyHp(st, type, last).toLocaleString() : ''}</b>
      <span>速度</span><b>${E.speed} 格/秒</b><span>護甲</span><b>${E.armor}</b><span>擊殺獎勵</span><b>${enemyReward(st, type)} ◆</b><span>漏怪扣血</span><b>${E.lives}</b><span>體型</span><b>${E.size} 格</b></div>
      <h4>特性</h4>${traits.length ? traits.map(t => `<div>・${t}</div>`).join('') : '<div>—</div>'}
      <h4>出場波次</h4>${app.length ? `<table><tr><th>波</th><th>數量</th></tr>${app.map(a => `<tr><td>${a.wave}</td><td>${a.count}</td></tr>`).join('')}</table>` : '<div>（由其他怪物孵化）</div>'}
      <h4>${st.name} 蟲群配色</h4>${this.swatches([['甲殼', P.shell], ['亮甲', P.light], ['暗部', P.dark], ['肉質', P.flesh], ['發光', P.glow], ['眼睛', P.eye], ['爪角', P.claw]])}
      <h4>網格</h4><div class="eng-kv"><span>三角形</span><b id="eng-mtris">—</b><span>骨骼</span><b id="eng-mbones">—</b></div>
      <h4>${st.name}的造型・目前${MON_STYLE_NAMES[monStyle(type, si)]}${monStyleReady(type, monStyle(type, si)) ? '' : '＊'}</h4><div class="eng-costumes">${stageRoster(si).map(t => `<button class="ebtn eng-cosbtn c${monStyle(t, si)}" data-mst="${t}">${ENEMIES[t].name}<b>${MON_STYLE_NAMES[monStyle(t, si)]}${monStyleReady(t, monStyle(t, si)) ? '' : '＊'}</b></button>`).join('')}</div>
      <div class="row">${[1, 2, 3].map(n => `<button class="ebtn" data-mall="${n}">本關全部換成「${MON_STYLE_NAMES[n]}」</button>`).join('')}</div>
      <div style="opacity:.7;font-size:14px">點名字輪流換造型。每一關各自設定：這裡只改${st.name}，別的關卡的同一種怪物不變${[2, 3].some(n => stageRoster(si).some(t => !monStyleReady(t, n))) ? '<br>＊ 這種怪物的這個造型還沒做好，暫時顯示原本的樣子' : ''}</div>`;
    const side = $('eng-side');
    side.querySelectorAll('[data-mst]').forEach(bt => bt.onclick = () => { SND.play('click'); const t = bt.dataset.mst; this.app.setMonStyle(si, t, monStyle(t, si) % 3 + 1); this.focusMonster(t); this.refreshMonStyle(); });
    side.querySelectorAll('[data-mall]').forEach(bt => bt.onclick = () => { SND.play('click'); stageRoster(si).forEach(t => this.app.setMonStyle(si, t, +bt.dataset.mall)); this.refreshMonStyle(); });
  },

  /* ======================= 星球・場景 ======================= */
  skyTex(si) { this._sky = this._sky || {}; const k = si + (STAGES[si].look || ''); return this._sky[k] || (this._sky[k] = makeSkyTexture(STAGES[si].theme, 31 + si * 17)); },
  buildPlanets() {
    const si = this.sel.planet, st = STAGES[si];
    const list = $('eng-list');
    list.innerHTML = STAGES.map((s, i) => `<div class="eng-item ${i === si ? 'on' : ''}" data-p="${i}"><canvas width="84" height="84" data-pc="${i}" style="width:42px;height:42px"></canvas><div>${s.name}<small>${s.title}</small></div></div>`).join('');
    list.querySelectorAll('canvas[data-pc]').forEach(c => requestIdle(() => drawPlanetThumb(c, STAGES[+c.dataset.pc], +c.dataset.pc)));
    list.querySelectorAll('[data-p]').forEach(it => it.onclick = () => { SND.play('click'); this.sel.planet = +it.dataset.p; this.setTab('planets'); });
    this.ctrl([['rotate', '自動環繞']]);
    // 地圖風格：直接改這一關的風格（存檔、戰場一起換），預覽馬上重建
    const styles = MAP_STYLES[st.key], curStyle = mapStyleOf(st);
    const pickStyle = id => { SND.play('click'); this.app.setMapStyle(st.key, id); this.setTab('planets'); };
    if (styles) {
      const sc = document.createElement('span');
      sc.innerHTML = ` <span style="color:#7dffc8;font:14px var(--mono)">地圖風格</span> ` + styles.map(s => `<button class="ebtn ${s === curStyle ? 'on' : ''}" data-ms="${s.id}">${s.name}</button>`).join('');
      $('eng-ctrl').appendChild(sc);
      sc.querySelectorAll('[data-ms]').forEach(b => b.onclick = () => pickStyle(b.dataset.ms));
    }
    const g = new Game(si);
    this.world.build(si, g);
    this.scene.fog = new THREE.Fog(new THREE.Color(st.theme.fog), 90, 520);
    this.cam.position.set(0, 20, 30); this.controls.target.set(0, -1, 0);
    this.controls.update();
    const T = st.theme;
    const mm = makeCanvas(COLS * 10, ROWS * 10), mg = mm.getContext('2d');
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const ch = st.map[r][c];
      mg.fillStyle = { '#': T.rock, '~': T.hazard, L: T.chasmGlow || '#ff6a1a', S: st.mpal.glow, E: '#7fe8ff' }[ch] || T.ground;
      mg.fillRect(c * 10, r * 10, 10, 10);
      mg.strokeStyle = 'rgba(255,255,255,.08)'; mg.strokeRect(c * 10 + 0.5, r * 10 + 0.5, 9, 9);
    }
    $('eng-side').innerHTML = `<h3>${st.name}・${st.title}</h3><p style="margin:6px 0">${st.desc}</p>
      ${styles ? `<h4>地圖風格（只換外觀，地圖格子與波次不變；點一下套用並存檔）</h4><div class="eng-styles">${styles.map(s => `<button class="eng-style ${s === curStyle ? 'on' : ''}" data-ms="${s.id}"><b>${s.name}</b><small>${s.desc}</small></button>`).join('')}</div>` : ''}
      <h4>戰場網格 ${COLS}×${ROWS}</h4><img src="${mm.toDataURL()}" style="width:100%;border-radius:6px;image-rendering:pixelated">
      <div style="font-size:14px">■ 地面　<span style="color:${T.rock}">■</span> 岩石　<span style="color:${T.hazard}">■</span> 危險地　<span style="color:${T.chasmGlow || '#ff6a1a'}">■</span> ${T.chasmName || '熔岩裂谷'}　<span style="color:${st.mpal.glow}">■</span> 出生點　<span style="color:#7fe8ff">■</span> 星核</div>
      <h4>參數</h4><div class="eng-kv"><span>出生點</span><b>${g.spawns.length}</b><span>波數</span><b>${st.waves.length}</b><span>初始晶礦</span><b>${st.money}</b><span>生命倍率</span><b>×${st.hpMul}</b><span>每波成長</span><b>+${Math.round(st.growth * 100)}%</b></div>
      <h4>場景配色</h4>${this.swatches([['地面', T.ground], ['地面2', T.ground2], ['岩石', T.rock], ['水晶', T.crystal], ['懸崖', T.cliff], ['霧', T.fog], ['行星', T.planet.base], ['大氣', T.planet.atmo]])}
      <h4>行星</h4><div class="eng-kv"><span>類型</span><b>${{ terran: '類地行星', desert: '沙漠行星', ice: '冰封行星', lava: '熔岩行星', gas: '氣態巨行星', hive: '蟲巢星', void: '黑洞' }[T.planet.kind]}</b><span>星環</span><b>${T.planet.rings ? '有' : '無'}</b><span>環境粒子</span><b>${T.ambient}</b></div>`;
    $('eng-side').querySelectorAll('[data-ms]').forEach(b => b.onclick = () => pickStyle(b.dataset.ms));
  },

  /* ======================= 音樂・音效 ======================= */
  // 曲目試聽（三種強度）、指定每一關的音樂（曲目 / 主音 / 速度，存在存檔裡並立即生效）、音效逐一試聽
  buildAudio(body) {
    const app = this.app, songs = SND.songs(), fx = SND.fxList();
    const KN = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
    const keyName = m => KN[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
    const FXN = {
      luna: '露娜・星光連射', shion: '霜音・冰晶', iris: '艾莉絲・狙擊', akane: '緋音・重砲', raina: '雷娜・閃電', amane: '天音・飛彈', explode: '爆炸',
      pop: '小怪消失', kill: '擊殺', bossKill: '擊敗首領', build: '建造', wall: '屏障', upgrade: '升級', sell: '出售', error: '不能這樣做', leak: '漏怪',
      waveStart: '波次開始', waveClear: '清除波次', win: '勝利', click: '點擊', hover: '滑過', acid: '酸液', shield: '護盾', burrow: '潛地', roar: '首領咆哮', secret: '秘技',
    };
    const songTitle = id => (songs.find(s => s.id === id) || { title: id }).title;
    const rows = [{ key: 'menu', name: '主選單 / 選關', cur: app.menuBgm() }].concat(STAGES.map((s, i) => ({ key: s.key, name: `${stageLabel(i)} ${s.name}`, cur: app.bgmFor(i), si: i })));
    const custom = k => !!(app.save.bgm && app.save.bgm[k]);
    let keyOpts = cur => { let h = ''; for (let m = 50; m <= 64; m++) h += `<option value="${m}" ${m === cur ? 'selected' : ''}>${keyName(m)}</option>`; return h; };
    body.innerHTML = `<div class="eng-debug eng-audio">
      <div class="eng-box"><h4>▣ 曲目</h4>
        ${songs.map(s => `<div class="eng-song"><b>${s.title}</b><small>${s.id}・${s.bars} 小節・${s.minor ? '小調' : '大調'}・預設 ${keyName(s.root)} / ${s.tempo} BPM</small>
          <div class="row">${(s.menu ? [['-1', '試聽']] : [['0', '建造中'], ['1', '波次中'], ['2', '首領戰']]).map(([l, n]) => `<button class="ebtn" data-play="${s.id}" data-l="${l}">▶ ${n}</button>`).join('')}</div></div>`).join('')}
        <div class="row"><button class="ebtn" data-stop="1">■ 停止</button></div><div class="eng-now" id="eng-now"></div>
        <div class="eng-note">新增曲目：在 js/audio.js 的 SONGS 加一首（和弦、旋律、預設主音與速度），這裡和右邊的下拉選單就會自動出現，可以指定給任何關卡。</div></div>
      <div class="eng-box"><h4>▣ 各關卡的音樂（修改會存檔、立即生效）</h4>
        <table class="eng-bgm"><tr><th>畫面</th><th>曲目</th><th>主音</th><th>速度</th><th></th></tr>
        ${rows.map(r => `<tr data-k="${r.key}" class="${custom(r.key) ? 'on' : ''}"><td>${r.name}</td>
          <td><select data-f="song">${songs.map(s => `<option value="${s.id}" ${s.id === r.cur.song ? 'selected' : ''}>${s.title}</option>`).join('')}</select></td>
          <td><select data-f="root">${keyOpts(r.cur.root)}</select></td>
          <td><input data-f="tempo" type="number" min="70" max="180" step="2" value="${r.cur.tempo}"></td>
          <td><button class="ebtn" data-try="${r.key}" title="試聽">▶</button><button class="ebtn" data-def="${r.key}" ${custom(r.key) ? '' : 'disabled'} title="恢復預設">↺</button></td></tr>`).join('')}
        </table>
        <div class="eng-note">亮起的列＝已改過（存在存檔裡）。主選單固定用柔和的編曲；關卡試聽是「波次中」的強度。</div>
        <div class="row"><button class="ebtn" data-export="1">匯出設定（寫回程式當預設用）</button></div>
        <pre class="eng-log" id="eng-bgm-out" style="white-space:pre-wrap;display:none;max-height:180px"></pre></div>
      <div class="eng-box"><h4>▣ 音效（點一下播放）</h4>
        <div class="eng-sub">武器（攻擊聲與爆炸，另外放大約 4 dB）</div>
        <div class="row">${fx.filter(f => f.weapon).map(f => `<button class="ebtn" data-fx="${f.name}">${FXN[f.name] || f.name}</button>`).join('')}</div>
        <div class="eng-sub">其他</div>
        <div class="row">${fx.filter(f => !f.weapon).map(f => `<button class="ebtn" data-fx="${f.name}">${FXN[f.name] || f.name}</button>`).join('')}</div></div>
    </div>`;
    const showNow = () => {
      const n = SND.nowPlaying(), el = $('eng-now');
      if (el) el.textContent = n ? `${n.ready ? '播放中' : '合成中…'}：${songTitle(n.song)}・${keyName(n.root)}・${n.tempo} BPM・${n.menu ? '主選單編曲' : ['建造中', '波次中', '首領戰'][n.level]}` : '（沒有播放音樂）';
      if (n && !n.ready && el && el.isConnected) setTimeout(showNow, 300); // 合成好就改成「播放中」
    };
    const play = (cfg, L) => { SND.init(); SND.resume(); SND.startMusic(cfg, true); if (L >= 0) SND.setIntensity(L); setTimeout(showNow, 60); }; // 試聽：馬上換曲
    body.querySelectorAll('[data-play]').forEach(b => b.onclick = () => {
      const s = songs.find(x => x.id === b.dataset.play), L = +b.dataset.l;
      play(L < 0 ? { song: s.id, root: s.root, tempo: s.tempo, menu: true } : { song: s.id, root: s.root, tempo: s.tempo }, L);
    });
    body.querySelector('[data-stop]').onclick = () => { SND.stopMusic(); showNow(); };
    const rowCfg = tr => {
      const k = tr.dataset.k, v = f => tr.querySelector(`[data-f="${f}"]`).value;
      const cfg = { song: v('song'), root: +v('root'), tempo: clamp(Math.round(+v('tempo') || 120), 70, 180) };
      return k === 'menu' ? Object.assign(cfg, { menu: true }) : cfg;
    };
    body.querySelectorAll('.eng-bgm tr[data-k]').forEach(tr => {
      const k = tr.dataset.k;
      tr.querySelectorAll('[data-f]').forEach(inp => inp.onchange = () => {
        // 換曲目：速度先換成那首歌原本的速度（每首歌的速度差很多，例如事件視界 72、終局之戰 132），主音維持這一列的；之後還可以再調
        if (inp.dataset.f === 'song') { const s = songs.find(x => x.id === inp.value); if (s) tr.querySelector('[data-f="tempo"]').value = s.tempo; }
        const cfg = rowCfg(tr);
        app.save.bgm = app.save.bgm || {};
        app.save.bgm[k] = { song: cfg.song, root: cfg.root, tempo: cfg.tempo };
        app.writeSave();
        tr.classList.add('on'); tr.querySelector('[data-def]').disabled = false;
        play(cfg, k === 'menu' ? -1 : 1);
      });
      tr.querySelector('[data-try]').onclick = () => play(rowCfg(tr), k === 'menu' ? -1 : 1);
      tr.querySelector('[data-def]').onclick = () => {
        if (app.save.bgm) { delete app.save.bgm[k]; app.writeSave(); }
        this.buildAudio(body);
      };
    });
    body.querySelector('[data-export]').onclick = () => {
      const fmt = c => `{ song: '${c.song}', root: ${c.root}, tempo: ${c.tempo}${c.menu ? ', menu: true' : ''} }`;
      const lines = [`// js/main.js\nconst MENU_BGM = ${fmt(app.menuBgm())};`, '// js/data.js（各關卡的 bgm）'].concat(STAGES.map((s, i) => `${s.key}（${stageLabel(i)} ${s.name}）：bgm: ${fmt(app.bgmFor(i))},`));
      const out = $('eng-bgm-out'); out.style.display = 'block'; out.textContent = lines.join('\n');
    };
    body.querySelectorAll('[data-fx]').forEach(b => b.onclick = () => { SND.init(); SND.resume(); SND.play(b.dataset.fx, 0); });
    showNow();
  },

  /* ======================= 除錯・效能 ======================= */
  buildDebug(body) {
    const app = this.app, g = app.game;
    body.innerHTML = `<div class="eng-debug">
      <div class="eng-box"><h4>▣ 效能 / 自動畫質</h4><div class="eng-kv" id="eng-perf"></div>
        <div class="row" id="eng-qbtns"></div><h4 style="margin-top:8px">畫質變更紀錄</h4><div class="eng-log" id="eng-qlog"></div>
        <h4 style="margin-top:8px">效能測試（會中斷目前關卡）</h4>
        <div class="row"><button class="ebtn" data-perf="quick">快速（目前畫質）</button><button class="ebtn" data-perf="full">完整（五段畫質）</button></div>
        <pre class="eng-log" id="eng-perfout" style="white-space:pre;max-height:200px;margin:0">${this._perfText || '每幀拆解：模擬 / CPU 提交 / GPU；管線 FPS ≈ 實際遊玩幀率'}</pre></div>
      <div class="eng-box"><h4>▣ 遊戲作弊 ${g ? '（' + g.stage.name + '）' : '（目前沒有進行中的關卡）'}</h4>
        <div class="row"><button class="ebtn" data-c="money">+1000 晶礦</button><button class="ebtn" data-c="lives">+10 生命</button></div>
        <div class="row"><button class="ebtn ${this.cheats.invincible ? 'on' : ''}" data-c="inv">無敵星核</button><button class="ebtn ${this.cheats.freeBuild ? 'on' : ''}" data-c="free">免費建造</button><button class="ebtn ${this.fastSpeeds ? 'on' : ''}" data-c="fast">解鎖 5×/8× 速度</button></div>
        <div class="row"><button class="ebtn" data-c="kill">清除場上敵人</button><button class="ebtn" data-c="skip">跳過本波</button><button class="ebtn" data-c="win">立即勝利</button></div>
        <div class="row">跳至第 <input id="eng-wave" type="number" min="1" max="15" value="${g ? g.waveIdx + 1 : 1}" style="width:54px;background:#0a2a22;color:#fff;border:1px solid #2a6a58;border-radius:4px;padding:2px"> 波 <button class="ebtn" data-c="jump">執行</button></div>
        <h4 style="margin-top:10px">▣ 存檔</h4>
        <div class="row"><button class="ebtn" data-c="unlock">解鎖全部關卡</button><button class="ebtn" data-c="reset">重置存檔</button></div>
        <h4 style="margin-top:10px">▣ 直接進入關卡</h4><div class="row">${STAGES.map((s, i) => `<button class="ebtn" data-go="${i}">${s.hidden ? 'EX' : i + 1}.${s.name}</button>`).join('')}</div></div>
      <div class="eng-box"><h4>▣ 尋路流場（距離熱度圖）</h4><canvas id="eng-flow" width="${COLS * 14}" height="${ROWS * 14}"></canvas>
        <div style="font-size:14px;color:#9fe8c8;margin-top:4px">越亮代表離星核越遠；白線為目前路徑。建造時即時更新。</div><div class="eng-kv" id="eng-flowinfo" style="margin-top:6px"></div></div>
    </div>`;
    const qb = $('eng-qbtns');
    qb.innerHTML = `<button class="ebtn ${Quality.auto ? 'on' : ''}" data-q="auto">自動</button>` + QUALITY_LEVELS.map((q, i) => `<button class="ebtn ${!Quality.auto && Quality.level === i ? 'on' : ''}" data-q="${i}">${q.name}</button>`).join('');
    qb.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { SND.play('click'); app.setQualityMode(b.dataset.q); this.buildDebug(body); });
    body.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { SND.play('click'); this.cheat(b.dataset.c); this.buildDebug(body); });
    body.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { SND.play('click'); this.close(); app.startStage(+b.dataset.go); });
    body.querySelectorAll('[data-perf]').forEach(b => b.onclick = async () => {
      if (PerfLab.running) return;
      SND.play('click');
      const pre = $('eng-perfout');
      pre.textContent = '測試中…（畫面會暫停數十秒，請稍候）';
      await new Promise(r => setTimeout(r, 60));
      const full = b.dataset.perf === 'full';
      const out = await PerfLab.run({ frames: full ? 60 : 80, warm: 15, levels: full ? [4, 3, 2, 1, 0] : [Quality.level], scenes: ['menu', 'light', 'heavy'] });
      this._perfText = PerfLab.format(out);
      if (app.game) app.game.listeners = [];
      app.game = null; app.view.setMenu(); app.screen = 'menu'; UI.showScreen('menu');
      this.buildDebug(body);
    });
  },
  cheat(c) {
    const app = this.app, g = app.game;
    if (c === 'unlock') { app.save.unlocked = MAIN_STAGES; app.engUnlockAll = true; app.writeSave(); UI.toast('已解鎖全部關卡', 'secret'); return; }
    if (c === 'reset') { app.save = { unlocked: 1, stars: {}, difficulty: 'easy', vol: null, quality: 'auto' }; app.writeSave(); UI.toast('存檔已重置', 'secret'); return; }
    if (c === 'fast') { this.fastSpeeds = !this.fastSpeeds; return; }
    if (c === 'inv') { this.cheats.invincible = !this.cheats.invincible; app.engUnlockAll = app.engUnlockAll || false; if (g) g.debug.invincible = this.cheats.invincible; return; }
    if (c === 'free') { this.cheats.freeBuild = !this.cheats.freeBuild; if (g) g.debug.freeBuild = this.cheats.freeBuild; return; }
    if (!g) { UI.toast('請先進入關卡', 'warn'); return; }
    if (c === 'money') g.money += 1000;
    else if (c === 'lives') { g.lives += 10; g.maxLives = Math.max(g.maxLives, g.lives); }
    else if (c === 'kill') { for (const e of g.enemies) if (!e.dead) g.kill(e, null); }
    else if (c === 'skip') { g.spawnQueue = []; for (const e of g.enemies) { e.dead = true; } g.enemies = []; }
    else if (c === 'win') { g.spawnQueue = []; g.enemies = []; g.waveIdx = g.totalWaves; g.state = 'wave'; }
    else if (c === 'jump') {
      const n = clamp((+$('eng-wave').value || 1) - 1, 0, g.totalWaves - 1);
      g.spawnQueue = []; g.enemies = []; g.waveIdx = n; g.state = 'build';
      UI._waveKey = null;
    }
  },
  drawFlow() {
    const cv = $('eng-flow'), g = this.app.game;
    if (!cv) return;
    const c = cv.getContext('2d'), s = 14;
    c.fillStyle = '#000'; c.fillRect(0, 0, cv.width, cv.height);
    if (!g) { c.fillStyle = '#7dffc8'; c.font = '13px sans-serif'; c.fillText('沒有進行中的關卡', 12, 24); return; }
    let max = 1;
    for (let i = 0; i < g.flow.length; i++) if (isFinite(g.flow[i])) max = Math.max(max, g.flow[i]);
    for (let i = 0; i < COLS * ROWS; i++) {
      const x = (i % COLS) * s, y = ((i / COLS) | 0) * s, f = g.flow[i], t = g.terrain[i];
      if (t === T_ROCK || t === T_CHASM) c.fillStyle = '#3a3036';
      else if (g.grid[i]) c.fillStyle = g.grid[i].def.wall ? '#5fd6ff' : g.grid[i].def.color;
      else if (!isFinite(f)) c.fillStyle = '#200';
      else { const k = f / max; c.fillStyle = `hsl(${160 - k * 160},90%,${12 + k * 40}%)`; }
      c.fillRect(x, y, s - 1, s - 1);
    }
    c.strokeStyle = '#fff'; c.lineWidth = 2;
    for (const p of g.paths) { c.beginPath(); p.pts.forEach((q, i) => (i ? c.lineTo(q.x * s, q.y * s) : c.moveTo(q.x * s, q.y * s))); c.stroke(); }
    for (const e of g.enemies) { c.fillStyle = e.flying ? '#7fd8ff' : '#ff5a8a'; c.beginPath(); c.arc(e.x * s, e.y * s, 2.5, 0, TAU); c.fill(); }
    $('eng-flowinfo').innerHTML = `<span>最長路徑</span><b>${Math.max(...g.paths.map(p => p.len)).toFixed(2)} 格</b><span>直線距離</span><b>${g.straightLength()} 格</b><span>建築數</span><b>${g.towers.length}</b><span>場上敵人</span><b>${g.enemies.length}</b><span>投射物</span><b>${g.projectiles.length}</b>`;
  },
  updatePerf() {
    const el = $('eng-perf');
    if (!el) return;
    const i = this.mainInfo || {}, st = this.mainStats || {}, L = QUALITY_LEVELS[Quality.level];
    el.innerHTML = `<span>FPS</span><b>${Quality.fps.toFixed(1)}</b><span>幀時間</span><b>${Quality.frameMs.toFixed(1)} ms</b>
      <span>畫質</span><b>${L.name}${Quality.auto ? '（自動）' : ''}</b><span>網格細分</span><b>×${L.detail}</b>
      <span>陰影 / 描邊 / 泛光</span><b>${L.shadows ? '開' : '關'} / ${L.outlines ? '開' : '關'} / ${L.bloom ? '開' : '關'}</b>
      <span>像素比</span><b>${this.app.view.renderer.getPixelRatio().toFixed(2)}（原生 ${(window.devicePixelRatio || 1).toFixed(2)}）</b>
      <span>主畫面 Draw calls</span><b>${i.calls || 0}</b><span>主畫面三角形</span><b>${(i.triangles || 0).toLocaleString()}</b>
      <span>模型實例</span><b>${st.inst || 0}（${st.batches || 0} 批）</b>`;
    const lg = $('eng-qlog');
    if (lg) lg.innerHTML = Quality.log.slice().reverse().map(l => `<div>${new Date(performance.timeOrigin + l.t).toLocaleTimeString()} → ${QUALITY_LEVELS[l.level].name} ${l.reason}</div>`).join('') || '<div>（尚無變更）</div>';
  },

  /* ---------- 點選 / 每幀 ---------- */
  onClickView(e) {
    if (this.tab !== 'monsters' || !this.monItems) return;
    const r = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.cam);
    const p = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p)) return;
    let best = null, bd = 1.4;
    for (const it of this.monItems) { const d = Math.hypot(it.x - p.x, it.z - p.z); if (d < bd) { bd = d; best = it; } }
    if (best) { SND.play('click'); this.focusMonster(best.type); }
  },
  frame(dt) {
    setGirlLight('showcase');
    this.t += dt;
    const t = this.t;
    if (this.tab === 'debug') { this.dbgT = (this.dbgT || 0) - dt; if (this.dbgT <= 0) { this.dbgT = 0.25; this.updatePerf(); this.drawFlow(); } return; }
    if (!this.vw) this.resize();
    this.lib.beginFrame();
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), e = new THREE.Euler();
    const spin = this.opts.rotate ? t * 0.5 : 0.35;
    if (this.tab === 'towers' && this.towerItems) {
      for (const it of this.towerItems) {
        const mats = this.opts.wire ? { pal: this.wireMat(), face: this.wireMat(), lids: this.wireMat(), energy: this.wireMat() } : girlMaterials(it.id, it.cos);
        const b = this.lib.batch('t' + it.id + it.lv + (this.opts.wire ? 'w' : ''), it.tplKey, it.build, mats, { cap: 1, override: this.opts.wire ? this.wireMat() : null });
        q.setFromEuler(e.set(0, spin, 0));
        const S = girlScale(it.id) * 1.2;
        m.compose(v.set(it.x, 0.12, it.z), q, s.set(S, S, S));
        const fire = this.opts.attack ? Math.max(0, 1 - ((t * 1.6 + it.lv * 0.3) % 1) * 4) : 0;
        b.add(m, { t: t + it.lv, fire, blink: ((t + it.lv) % 3.6) < 0.12 });
      }
    } else if (this.tab === 'monsters' && this.monItems) {
      const si = this.sel.si, mats = monsterMaterials(si);
      for (const it of this.monItems) {
        const E = ENEMIES[it.type];
        let set = mats;
        if (E.cloak && this.opts.cloak) set = mats.cloak;
        const wire = this.opts.wire;
        const st = monStyle(it.type, si), sk = monStyleKey(st); // 這一關的造型（換了下一幀就換模型）
        const key = 'm' + it.type + sk + (set === mats.cloak ? 'c' : '') + (wire ? 'w' : '') + si;
        const tplKey = 'mon_' + it.type + sk + '_q' + GQ.level;
        const b = this.lib.batch(key, tplKey, () => buildMonsterTemplate(it.type, st), set, { cap: 1, color: true, override: wire ? this.wireMat() : null });
        const sc = (1 / (b.t.unit || 20)) * 0.95 * it.scale;
        const sel = it.type === this.sel.mon;
        q.setFromEuler(e.set(0, sel ? spin : 0.6, 0));
        const y = (E.flying ? 1.2 : 0.12) + (E.flying ? Math.sin(t * 1.5 + it.x) * 0.08 : 0);
        m.compose(v.set(it.x, y, it.z), q, s.set(sc, sc, sc));
        const flash = this.opts.flash && ((t * 2) % 1) < 0.12;
        b.add(m, { t, walk: this.opts.walk ? t * 0.9 : 0 }, flash ? new THREE.Color(2.4, 2.4, 2.4) : null);
        if (it.type === 'wyrm') {
          const sb = this.lib.batch('wseg' + sk + si + (wire ? 'w' : ''), 'mon_wyrmSeg' + sk + '_q' + GQ.level, () => buildMonsterTemplate('wyrmSeg', st), mats, { cap: 12, color: true, override: wire ? this.wireMat() : null });
          const yaw = sel ? spin : 0.6;
          for (let k = 1; k <= 8; k++) {
            const d = k * 0.5 * it.scale, wob = Math.sin(t * 2 - k * 0.7) * 0.25 * it.scale;
            const px = it.x - Math.sin(yaw) * d + Math.cos(yaw) * wob, pz = it.z - Math.cos(yaw) * d - Math.sin(yaw) * wob;
            const kk = 1 - k / 12;
            q.setFromEuler(e.set(0, yaw + Math.cos(t * 2 - k * 0.7) * 0.3, 0));
            m.compose(v.set(px, 0.12, pz), q, s.set(sc * kk, sc * kk, sc * kk));
            sb.add(m, { t }, flash ? new THREE.Color(2.4, 2.4, 2.4) : null);
          }
        }
        if (sel && $('eng-mtris')) { $('eng-mtris').textContent = Math.round(b.t.tris).toLocaleString(); $('eng-mbones').textContent = b.t.bones.length; }
      }
      if (this._camGoal) {
        this.controls.target.lerp(this._camGoal.target, 0.12);
        this.cam.position.lerp(this._camGoal.pos, 0.12);
        if (this.cam.position.distanceTo(this._camGoal.pos) < 0.02) this._camGoal = null;
      }
    } else if (this.tab === 'planets') {
      this.world.update(t, dt);
      if (this.opts.rotate) {
        const a = t * 0.08, r = Math.hypot(this.cam.position.x, this.cam.position.z) || 30;
        this.cam.position.x = Math.sin(a) * r; this.cam.position.z = Math.cos(a) * r;
      }
    }
    this.lib.endFrame();
    if (this._wallFx && this.tab === 'towers') { for (const k of ['wallBase', 'wallCap', 'wallLink']) this._wallFx[k].instanceMatrix.needsUpdate = true; }
    this.controls.update();
    const pr = this.renderer.getPixelRatio();
    OUTLINE_U.res.value.set(this.vw * pr, this.vh * pr);
    OUTLINE_U.width.value = 1.6 * pr;
    this.renderer.render(this.scene, this.cam);
    // 標籤
    for (const L of this.labels) {
      const p = L.pos.clone().project(this.cam);
      const x = (p.x + 1) / 2 * this.vw, y = (1 - p.y) / 2 * this.vh;
      L.el.style.left = x + 'px'; L.el.style.top = y + 'px';
      L.el.style.display = p.z > 1 ? 'none' : '';
    }
  },
};
