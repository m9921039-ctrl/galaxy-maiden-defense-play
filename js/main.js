'use strict';
/* =========================================================
 *  星娘防線 — main.js
 *  啟動、主迴圈、輸入、遊戲流程、存檔、隱藏工程模式入口
 * ========================================================= */
const SAVE_KEY = 'starmaiden_td_3d_v1';
/** 主選單音樂：C 利底亞調（Cmaj7 D9 Bm7 Am7 / Cmaj7 D9 Gmaj7 Gmaj7），不加鼓組 */
const MENU_BGM = { song: 'menu', root: 60, tempo: 104, menu: true }; // 主選單主題：C 大調
const App = {
  view: null, game: null, screen: 'menu', speed: 1, paused: false, last: 0,
  save: null, engUnlockAll: false, resultShown: false,
  drag: null, uiTimer: 0, previewTimer: 0,

  boot() {
    THREE.ColorManagement.legacyMode = false;
    this.loadSave();
    I18N.translateData(); // 塔、怪物、關卡的名稱與說明換成目前語言（要在套用地圖風格之前：原本的副標與說明會記在 title0 / desc0）
    // 地圖風格（工程模式挑的）要在建任何場景之前套用
    Object.assign(MAP_STYLE, this.save.mapStyle || {});
    STAGES.forEach(st => applyMapStyle(st, MAP_STYLE[st.key]));
    const qm = this.save.quality;
    Quality.auto = qm === 'auto' || qm === undefined;
    Quality.apply(Quality.auto ? Quality.guessInitial() : +qm, '');
    try {
      this.view = new View3D($('c3d'));
    } catch (e) {
      $('ld-msg').textContent = L('無法啟動 WebGL：{err}（請使用支援 WebGL2 的瀏覽器，如 Chrome / Edge / Firefox）', { err: e.message });
      return;
    }
    Object.assign(SND.vol, this.save.vol || {});
    Object.assign(GIRL_COSTUME, this.save.girlCostume || this.save.girlGen || {}); // 每位少女上場的服裝風格（工程模式設定；舊存檔的「世代」1～3 直接對應風格 1～3）
    Object.assign(MON_STYLE, monStyleFromSave(this.save.monStyle)); // 每一關、每種怪物的造型（工程模式設定；舊存檔的「每種怪物一個設定」換成每一關各自的設定）
    UI.init(this);
    Quality.on((lvl, reason) => this.onQuality(lvl, reason));
    this.bindInput();
    this.view.setMenu();
    UI.showScreen('menu');
    this.screen = 'menu';
    $('version').textContent = GAME_VERSION;
    const ld = $('loading');
    $('ld-bar').style.width = '100%';
    setTimeout(() => ld.classList.add('done'), 250);
    setTimeout(() => ld.remove(), 1500); // 載入畫面慢慢淡出，眼睛有時間適應
    setTimeout(() => SND.prerender(this.menuBgm()), 1600); // 先在背景合成主選單音樂，第一次點擊時馬上就有音樂
    this.last = performance.now();
    requestAnimationFrame(t => this.frame(t));
    // 開發用網址片段（#dev-stage-7 等）跟工程模式一樣只在自己電腦上有效；公開的網頁版不能用網址跳關
    if (location.hash.startsWith('#dev-') && window.DEV_ALLOWED !== false) this.devHook(location.hash.slice(5));
  },

  /* ---------- 存檔 ---------- */
  loadSave() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (e) { s = null; }
    this.save = Object.assign({ unlocked: 1, stars: {}, difficulty: 'easy', vol: null, quality: 'auto', autoWave: true }, s || {});
    // 預設難度是「簡單」：沒有自己選過難度的存檔（包括舊存檔裡自動存下的「普通」）一律用預設
    if (!this.save.diffChosen) this.save.difficulty = 'easy';
  },
  /** 每一關（以及主選單）實際使用的音樂：存檔裡有工程模式指定的就用它，否則用 data.js / MENU_BGM 的預設 */
  bgmFor(si) {
    const st = STAGES[si], o = this.save.bgm && this.save.bgm[st.key];
    return o ? Object.assign({}, st.bgm, o) : st.bgm;
  },
  menuBgm() {
    const o = this.save.bgm && this.save.bgm.menu;
    return o ? Object.assign({}, MENU_BGM, o, { menu: true }) : MENU_BGM;
  },
  /* ---------- 隱藏關卡：主線每一關都在「困難」通關過才出現 ---------- */
  hardCleared(key) { return !!(this.save.hardClear && this.save.hardClear[key]); },
  hardClearCount() { return STAGES.filter(s => !s.hidden && this.hardCleared(s.key)).length; },
  /** 存檔達成解鎖條件（工程模式的「解鎖全部」不算） */
  exEarned() { return this.hardClearCount() >= MAIN_STAGES; },
  exOpen() { return this.engUnlockAll || this.exEarned(); },
  /** 主線全部通關過（任何難度）：選關畫面開始出現隱藏關卡的「？？？」與解鎖條件 */
  exTeased() { return STAGES.every(s => s.hidden || (this.save.stars[s.key] || 0) > 0); },
  /** 設定某一關的地圖風格（工程模式「星球・場景」）：存檔、選關的行星縮圖重畫；正在打這一關的話戰場馬上換；舊風格的貼圖釋放 */
  setMapStyle(key, id) {
    const si = STAGES.findIndex(s => s.key === key), st = STAGES[si];
    if (!st || !MAP_STYLES[key]) return;
    const old = st.look;
    applyMapStyle(st, id);
    if (old === st.look) return;
    this.save.mapStyle = Object.assign({}, MAP_STYLE);
    this.writeSave();
    _planetThumb[si] = null;
    if (this.game && this.game.si === si) { this.view.refreshWorld(); $('hud-stage').textContent = st.name + L('・') + st.title; } // 副標跟著風格
    dropWorldTex(old);
  },
  /** 設定某位少女上場的服裝風格（工程模式「上場風格」）：存檔，戰場上的塔下一幀換模型，建造欄頭像重畫 */
  setGirlCostume(id, cos) {
    GIRL_COSTUME[id] = clamp(cos | 0, 1, 3);
    this.save.girlCostume = Object.assign({}, GIRL_COSTUME);
    delete this.save.girlGen;
    this.writeSave();
    UI.refreshShopPortraits();
    UI._infoKey = null;
  },
  /** 設定第 si 關某種怪物的造型（工程模式「造型」）：只改這一關；存檔，戰場上的怪物下一幀換模型，波次預告、怪物資訊的頭像重畫 */
  setMonStyle(si, type, style) {
    const key = STAGES[si].key, m = MON_STYLE[key] || (MON_STYLE[key] = {});
    style = clamp(style | 0, 1, 3);
    if (style === monStyleDefault(type, si)) delete m[type]; else m[type] = style; // 跟正式版預設一樣的不記
    if (!Object.keys(m).length) delete MON_STYLE[key];
    this.save.monStyle = JSON.parse(JSON.stringify(MON_STYLE));
    this.writeSave();
    UI._infoKey = null; UI._waveKey = null;
  },
  /** 依目前的畫面放回該有的音樂（工程模式試聽完關閉時用） */
  restoreMusic() {
    const g = this.game;
    if (this.screen === 'game' && g) {
      SND.startMusic(this.bgmFor(g.si));
      SND.setIntensity(g.state === 'wave' ? (g.bossEnemy() ? 2 : 1) : 0);
    } else if (this._menuMusic || this.screen !== 'menu') SND.startMusic(this.menuBgm());
  },
  writeSave() {
    this.save.vol = { master: SND.vol.master, sfx: SND.vol.sfx, music: SND.vol.music, muted: !!SND.vol.muted };
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.save)); } catch (e) { /* 私密模式等 */ }
  },

  /* ---------- 主迴圈 ---------- */
  frame(now) {
    requestAnimationFrame(t => this.frame(t));
    if (this.halt) { this.last = now; return; }
    let rdt = (now - this.last) / 1000;
    this.last = now;
    if (!(rdt > 0)) rdt = 0.016;
    Quality.tick(rdt);
    rdt = Math.min(rdt, 0.1);
    if (ENG.isOpen) { ENG.frame(rdt); return; }
    const g = this.game;
    let dt = 0;
    if (g && this.screen === 'game' && !this.paused && !UI.modalOpen && g.state !== 'won' && g.state !== 'lost') {
      dt = rdt * this.speed;
      let rem = dt;
      while (rem > 1e-6) {
        const h = Math.min(1 / 60, rem);
        g.update(h);
        rem -= h;
        if (g.state === 'won' || g.state === 'lost') break;
      }
    }
    this.view.render(dt, rdt, UI.st);
    if (g && this.screen === 'game') {
      UI.updateHUD(g);
      this.uiTimer -= rdt;
      if (this.uiTimer <= 0) { this.uiTimer = 0.15; UI.renderInfo(g); UI.renderWave(g); if (!UI.st.buildType) UI.setPathInfo(g); }
      UI.checkTip(); // 在資訊欄重畫之後：按鈕換新的就馬上跟上（或收起說明框）
      if (UI.st.buildType) { this.previewTimer -= rdt; if (this.previewTimer <= 0) this.updatePreview(); }
      if ((g.state === 'won' || g.state === 'lost') && !this.resultShown) this.finishStage();
    }
  },

  /* ---------- 流程 ---------- */
  action(a) {
    SND.init(); SND.resume();
    if (a === 'play') {
      this.screen = 'stages'; UI.showScreen('stages'); SND.startMusic(this.menuBgm());
      SND.prerender(this.bgmFor(Math.min(this.save.unlocked, MAIN_STAGES) - 1), 0); // 最可能玩的那一關，先在背景合成戰鬥音樂
    }
    else if (a === 'help') UI.showHelp();
    else if (a === 'settings') UI.showSettings();
    else if (a === 'wardrobe') UI.showWardrobe();
    else if (a === 'back') { this.screen = 'menu'; UI.showScreen('menu'); }
  },
  startStage(si) {
    SND.init(); SND.resume();
    // 這一關的音樂馬上開始（在建場景之前：點下去就換音樂）。音檔還沒合成好就先即時合成，一開始先排好 8 秒，
    // 撐過接下來建場景、編譯著色器、預先建模型的卡頓，合成好的音檔在小節線接手。
    // 以前在建好場景後才叫音樂，而且要等音檔合成完才換（筆電上十幾秒），這段時間一直播著選關畫面的音樂
    SND.setIntensity(0);
    SND.startMusic(this.bgmFor(si), 8);
    SND.brace(8); // 同一首歌本來就在播（重新挑戰）而且還在即時合成的話：一樣先往前排，建場景時才不會斷
    if (this.game) this.game.listeners = [];
    const g = new Game(si, { difficulty: this.save.difficulty });
    g.autoWave = this.save.autoWave !== false; // 預設開啟自動下一波（第 1 波仍由玩家按開始）
    this.game = g;
    g.on((type, d) => this.onGameEvent(type, d));
    if (this.engUnlockAll && ENG.cheats) Object.assign(g.debug, ENG.cheats);
    this.view.setGame(g);
    UI.st = { buildType: null, selected: null, group: null, selectedEnemy: null, hover: null, hoverTower: null, preview: null, showPath: UI.st.showPath, showGrid: UI.st.showGrid };
    UI._infoKey = null; UI._waveKey = null; UI._hud = {};
    this.paused = false; this.resultShown = false; // 速度沿用上一關（重新載入網頁才回到 1×）
    UI.setSpeedLabel(this.speed, false);
    UI.closeModal();
    this.screen = 'game';
    UI.showScreen('game');
    $('hud-stage-no').textContent = `STAGE ${g.stage.hidden ? 'EX' : si + 1} ${L('・')} ${g.diff.name}`;
    $('hud-stage').textContent = g.stage.name + L('・') + g.stage.title;
    UI.setMsg(g.stage.hidden ? L('星核在中央，蟲群從四個裂隙同時進攻；虛空裂隙只有四座橋能通過。準備好後按「開始第 1 波」。')
      : L('在空地上建造塔與屏障，把蟲群引進迷宮！準備好後按「開始第 1 波」。'));
    UI.setPathInfo(g);
    UI.banner(stageLabel(si), g.stage.name + L('・') + g.stage.title);
    this.prewarm(si);
  },
  /** 空閒時預先建立本關會用到的 3D 模型批次並編譯著色器，避免第一次出現時卡頓 */
  prewarm(si) {
    const q = GQ.level, view = this.view, jobs = [];
    stageRoster(si).forEach(t => {
      jobs.push(() => view.monBatch(t, '', si));
      if (ENEMIES[t].cloak) { jobs.push(() => view.monBatch(t, 'c', si)); jobs.push(() => view.monBatch(t, 's', si)); }
      if (t === 'wyrm') jobs.push(() => view.wyrmSegBatch(si));
    });
    for (let lv = 0; lv < 3; lv++) GIRL_IDS.forEach(id => jobs.push(() => view.girlBatch(id, lv)));
    const ok = () => GQ.level === q && this.game && this.game.si === si;
    // 著色器一個物件一個物件編譯（以前一次編譯整個場景，第 6 關要卡 1.4 秒；分開後中間可以照常出畫面）
    jobs.push(() => view.uncompiled().forEach(o => requestIdle(() => { if (ok()) view.compileOne(o); })));
    // 波次預告、怪物資訊用的頭像先畫好（跟選關畫面共用；以前等到開波才畫，每張卡 50～400ms）
    stageRoster(si).forEach(t => jobs.push(() => Snapshot.monster(t, si, 96)));
    jobs.forEach(j => requestIdle(() => { if (ok()) j(); }));
  },
  finishStage() {
    const g = this.game;
    this.resultShown = true;
    const won = g.state === 'won';
    let stars = 0, unlockedNext = false, exNew = false, breach = false;
    const ending = won && g.stage.hidden, firstEnding = ending && !(this.save.stars[g.stage.key] > 0); // 隱藏關卡過關：終章（第一次有 NEW!）
    if (ending) GIRL_IDS.forEach(id => requestIdle(() => Snapshot.girl(id, 2, 270, 'stand'))); // 終章的少女立繪先在背景畫好
    if (won) {
      stars = g.stars();
      const k = g.stage.key;
      this.save.stars[k] = Math.max(this.save.stars[k] || 0, stars);
      if (g.si + 1 >= this.save.unlocked && g.si + 1 < MAIN_STAGES) { this.save.unlocked = g.si + 2; unlockedNext = true; }
      // 困難通關紀錄（每一關各記一次）：主線全部到齊的那一刻，隱藏關卡出現
      if (g.diff.id === 'hard' && !g.stage.hidden) {
        const before = this.exEarned();
        (this.save.hardClear = this.save.hardClear || {})[k] = true;
        exNew = !before && this.exEarned();
      }
      this.writeSave();
      SND.setIntensity(0);
      SND.play('win');
      UI.banner(L('防衛成功！'), `${'★'.repeat(stars)}`);
    }
    const show = () => {
      if (this.game !== g) return;
      if (ending) { UI.showEnding(g, stars, firstEnding); SND.play('secret'); SND.startMusic(this.menuBgm()); }
      else UI.showResult(g, won, stars, unlockedNext, exNew);
    };
    if (!won) {
      SND.setIntensity(0); // 失敗不播音效（只把音樂降回平靜段落）
      UI.banner(L('星核失守'), L('再接再厲！'));
      // 鏡頭移到星核，到位後停留一下才出現結算畫面（從到位那一刻開始算：電腦卡的時候鏡頭比較晚到，也一樣停滿）
      breach = this.view.coreBreach(() => setTimeout(show, CORE_BREACH.hold * 1000));
    }
    if (!breach) setTimeout(show, ending ? 2000 : 1500);
  },
  resultAction(a) {
    const g = this.game;
    if (a === 'next') this.startStage(Math.min(MAIN_STAGES - 1, g.si + 1));
    else if (a === 'ex') this.startStage(EX_SI);
    else if (a === 'restart') this.startStage(g.si);
    else if (a === 'quit') this.quitToStages();
  },
  quitToStages() {
    UI.closeModal();
    if (this.game) this.game.listeners = [];
    this.game = null;
    this.view.setMenu();
    this.screen = 'stages';
    UI.showScreen('stages');
    SND.startMusic(this.menuBgm());
  },
  openPause() { if (this.screen !== 'game') return; UI.showPause(); },
  /** 首領登場：吼聲＋大字幕（名字＋招牌能力）；同時出現好幾隻就合成一則；避開剛出現的波次字幕 */
  bossIntro(en) {
    SND.play('roar', 0.6);
    const q = this._bossQ || (this._bossQ = []);
    q.push(en.def);
    if (q.length > 1) return; // 已經排好要顯示了
    const g = this.game, wait = Math.max(0, 1400 - (performance.now() - (UI._bannerAt || 0)));
    setTimeout(() => {
      const list = this._bossQ; this._bossQ = [];
      if (this.game !== g || this.screen !== 'game') return;
      if (list.length === 1) UI.banner(L('首領　{name}', { name: list[0].name }), list[0].bossLine || '');
      else UI.banner(L('⚠ 首領同時出現'), list.map(d => d.name).join(L('・')));
    }, wait + 150);
  },
  pauseAction(a) {
    if (a === 'resume') UI.closeModal();
    else if (a === 'settings') UI.showSettings(() => UI.showPause());
    else if (a === 'wardrobe') UI.showWardrobe(() => UI.showPause());
    else if (a === 'restart') this.startStage(this.game.si);
    else if (a === 'quit') UI.showQuitConfirm(); // 這一關的進度會不見：先確認
  },
  togglePause() { if (this.screen !== 'game') return; this.paused = !this.paused; UI.setSpeedLabel(this.speed, this.paused); },
  /** 音效開關（全部聲音：音效＋音樂）：喇叭按鈕或 M 鍵，狀態會存檔 */
  toggleMute() {
    SND.vol.muted = !SND.vol.muted;
    SND.applyVol();
    this.writeSave();
    UI.setMuteLabel(SND.vol.muted);
    if (!SND.vol.muted) SND.play('click');
  },
  /** 切換遊戲速度：1×～4×；dir < 0 = 減速。工程模式可再解鎖 5×、8× */
  cycleSpeed(dir) {
    const list = ENG.fastSpeeds ? [1, 2, 3, 4, 5, 8] : [1, 2, 3, 4];
    const i = Math.max(0, list.indexOf(this.speed));
    this.speed = list[(i + (dir < 0 ? list.length - 1 : 1)) % list.length];
    UI.setSpeedLabel(this.speed, this.paused);
  },
  startWave() {
    const g = this.game;
    if (!g || !g.canStartWave()) return;
    g.startWave();
    SND.init();
  },
  setQualityMode(v) {
    if (v === 'auto') { Quality.setAuto(true); this.save.quality = 'auto'; }
    else { Quality.setAuto(false); Quality.apply(+v, '手動設定'); this.save.quality = +v; }
    this.writeSave();
  },
  onQuality(lvl, reason) {
    this.view.onQualityChange(Quality.auto || reason === 'perf');
    if (ENG.isOpen) ENG.onQualityChange();
    if (this.game && this.screen === 'game') this.prewarm(this.game.si);
    UI.refreshShopPortraits();
    UI._infoKey = null; UI._waveKey = null;
    if (reason && this.screen === 'game') UI.toast(L('畫質 → {q}（{why}）', { q: QUALITY_LEVELS[lvl].name, why: I18N.tr(reason) }), '', 2400);
  },

  /* ---------- 建造 / 選取 ---------- */
  selectBuild(type) {
    if (this.screen !== 'game') return;
    UI.st.buildType = UI.st.buildType === type ? null : type;
    UI.st.selected = null; UI.st.group = null; UI.st.selectedEnemy = null; UI._infoKey = null;
    this.updatePreview();
    if (UI.st.buildType) UI.setMsg(L(TOWERS[type].wall ? '建造「{name}」：左鍵放置（可拖曳連續放置），右鍵取消' : '建造「{name}」：左鍵放置，右鍵取消', { name: TOWERS[type].name }));
    else UI.setMsg('');
  },
  clearSelection() { UI.st.buildType = null; UI.st.selected = null; UI.st.group = null; UI.st.selectedEnemy = null; UI.st.preview = null; UI._infoKey = null; this._sellArm = null; UI.setMsg(''); },
  tryBuild(cx, cy, silent, keep) {
    const g = this.game, type = UI.st.buildType;
    if (!g || !type) return false;
    this._silent = silent;
    const t = g.build(type, cx, cy);
    this._silent = false;
    if (t) {
      SND.play(type === 'wall' ? 'wall' : 'build', 0.02);
      if (!TOWERS[type].wall && !keep) { UI.st.buildType = null; UI.st.selected = t; UI.setMsg(L('{name} 就位！', { name: t.def.name }), 'good'); }
      UI._infoKey = null;
      this.updatePreview();
      return true;
    }
    return false;
  },
  updatePreview() {
    const g = this.game, st = UI.st;
    this.previewTimer = 0.3;
    if (!g) return;
    if (!st.buildType || !st.hover) { st.preview = null; UI.setPathInfo(g); return; }
    const { cx, cy } = st.hover;
    if (!g.inBounds(cx, cy)) { st.preview = null; UI.setPathInfo(g); return; }
    const chk = g.canBuild(st.buildType, cx, cy);
    const cur = Math.max(...g.paths.map(p => p.len));
    if (chk.flow && (chk.ok || chk.money)) {
      const paths = g.computePaths(chk.flow, cy * COLS + cx);
      const len = Math.max(...paths.map(p => p.len));
      st.preview = { ok: chk.ok, flowOk: true, paths, len, reason: chk.reason, longer: len > cur + 0.01 };
      if (!chk.ok) UI.setMsg(I18N.tr(chk.reason), 'warn');
      else UI.setMsg(len > cur + 0.01 ? L('放置後路徑變長 +{n} 格 —— 好的建築學！', { n: (len - cur).toFixed(1) }) : L('左鍵放置 ・ 右鍵取消'), len > cur + 0.01 ? 'good' : '');
    } else {
      st.preview = { ok: false, flowOk: false, paths: [], reason: chk.reason };
      UI.setMsg(I18N.tr(chk.reason || ''), 'warn');
    }
    UI.setPathInfo(g, st.preview);
  },
  /** 特寫選取中的少女（V 或資訊欄的 📷）：鏡頭飛到她正前方 */
  closeUpSelected() {
    const t = UI.st.selected;
    if (!t || t.def.wall || !this.game || !this.game.towers.includes(t)) { UI.toast(L('先點選一位少女，再按 V 特寫'), 'warn', 1600); return; }
    this.view.closeUp(t);
    UI.setMsg(L('{name}特寫：滾輪拉遠就會回到原本的視角', { name: t.def.name }));
  },
  /** 點兩下塔：選取場上所有同種類的塔 */
  selectSameType(t) {
    const g = this.game, list = g.towers.filter(x => x.type === t.type);
    UI.st.selected = t; UI.st.group = list.length > 1 ? list : null; UI.st.selectedEnemy = null;
    UI._infoKey = null; this._sellArm = null;
    SND.play('click');
    if (list.length < 2) return;
    UI.setMsg(L(t.def.wall ? '已選取 {n} 座{name}：X 按兩次＝全部出售' : t.def.support ? '已選取 {n} 座{name}：U 全部升級、X 按兩次＝全部出售'
      : '已選取 {n} 座{name}：U 全部升級、T 全部切換目標、右鍵點怪物＝全部鎖定、X 按兩次＝全部出售', { n: list.length, name: t.def.name }));
  },
  upgradeSelected() {
    const g = this.game, list = UI.selTowers(g);
    if (!list.length) return;
    if (list.length === 1) {
      const t = list[0];
      if (g.upgrade(t)) { SND.play('upgrade'); UI._infoKey = null; UI.toast(L('{name} 升級到 Lv{lv}！', { name: t.def.name, lv: t.lv + 1 }), 'good'); }
      else SND.play('error');
      return;
    }
    // 多選：等級低的先升，晶礦不夠時升到買得起為止
    const cand = list.filter(t => g.upgradeCost(t)).sort((a, b) => a.lv - b.lv || g.upgradeCost(a) - g.upgradeCost(b));
    if (!cand.length) { SND.play('error'); UI.toast(L('已經全部滿級'), 'warn', 1400); return; }
    let n = 0;
    this._silent = true; // 不要每座都跳「晶礦不足」
    for (const t of cand) if (g.upgrade(t)) n++;
    this._silent = false;
    UI._infoKey = null;
    if (!n) { SND.play('error'); UI.toast(L('晶礦不足'), 'warn', 1400); return; }
    SND.play('upgrade');
    if (n === cand.length) UI.toast(L('{n} 座{name}一起升級！', { n, name: list[0].def.name }), 'good');
    else UI.toast(L('晶礦不足：升級了 {n} / {total} 座（等級低的先升）', { n, total: cand.length }), 'warn', 2200);
  },
  sellSelected() {
    const g = this.game, list = UI.selTowers(g);
    if (!list.length) return;
    if (list.length > 1) {
      // 多選出售要按兩次，避免誤賣整組
      const arm = list[0].id + '|' + list.length, now = performance.now();
      if (!this._sellArm || this._sellArm.key !== arm || now - this._sellArm.t > 2500) {
        this._sellArm = { key: arm, t: now };
        const sum = list.reduce((s, t) => s + towerSellValue(t), 0);
        UI.toast(L('再按一次出售全部 {n} 座（+{sum}◆）', { n: list.length, sum }), 'warn', 2500);
        UI._infoKey = null;
        return;
      }
      this._sellArm = null;
      let total = 0;
      for (const t of list) total += g.sell(t);
      SND.play('sell');
      UI.toast(L('出售 {n} 座，+{sum}◆', { n: list.length, sum: total }));
      UI.st.selected = null; UI.st.group = null; UI._infoKey = null;
      UI.setMsg('');
      this.updatePreview();
      return;
    }
    g.sell(list[0]);
    SND.play('sell');
    UI.st.selected = null; UI._infoKey = null;
    this.updatePreview();
  },
  cycleTarget() {
    const list = UI.selTowers(this.game).filter(t => !t.def.wall && !t.def.support);
    if (!list.length) return;
    const base = list.includes(UI.st.selected) ? UI.st.selected : list[0];
    const i = TARGET_MODES.findIndex(m => m.id === base.targetMode);
    const mode = TARGET_MODES[(i + 1) % TARGET_MODES.length];
    for (const t of list) t.targetMode = mode.id;
    UI._infoKey = null;
    UI.toast(L('目標：{mode}', { mode: mode.name }) + (list.length > 1 ? L('（{n} 座）', { n: list.length }) : ''));
  },

  /** 遊戲座標 → 音效的左右聲像（依目前鏡頭方向：畫面左邊 = 左聲道） */
  panOf(x, y) {
    if (!(x >= 0) || !this.view) return 0;
    const c = this.view.cam, dx = wx(x) - c.target.x, dz = wz(y) - c.target.z;
    return clamp((dx * Math.cos(c.yaw) - dz * Math.sin(c.yaw)) / 12, -0.85, 0.85);
  },

  /* ---------- 遊戲事件 ---------- */
  onGameEvent(type, d) {
    const g = this.game;
    this.view.onEvent(type, d, g);
    switch (type) {
      case 'fire': SND.play(d.tower.type, d.tower.type === 'luna' ? 0.06 : 0.05, this.panOf(d.tower.x, d.tower.y)); break;
      case 'kill':
        SND.play(d.enemy.boss ? 'bossKill' : 'kill', 0.03, this.panOf(d.enemy.x, d.enemy.y));
        if (d.enemy.boss) { UI.toast(L('擊敗首領「{name}」！', { name: d.enemy.def.name }), 'good', 2600); SND.setIntensity(g.bossEnemy() ? 2 : 1); }
        break;
      case 'leak': SND.play('leak', 0.2); UI.setMsg(L('{name} 衝進了星核！', { name: d.enemy.def.name }), 'warn'); break;
      case 'explode': SND.play(d.kind === 'shell' ? 'explode' : 'pop', 0.06, this.panOf(d.x, d.y)); break;
      case 'waveStart':
        SND.play('waveStart');
        SND.setIntensity(g.stage.waves[d.idx - 1].some(x => ENEMIES[x.type].boss) ? 2 : 1); // 首領波音樂更激烈
        UI.banner(L('第 {n} 波', { n: d.idx }), d.early ? L('提前召喚 +{n}◆', { n: d.bonus }) : g.stage.waves[d.idx - 1].map(x => ENEMIES[x.type].name).filter((v, i, a) => a.indexOf(v) === i).join(L('・')));
        UI._waveKey = null;
        UI.setMsg(L('第 {n} 波來襲！可以隨時繼續建造或升級。', { n: d.idx }));
        if (g.stage.waves[d.idx - 1].some(x => ENEMIES[x.type].boss)) setTimeout(() => UI.toast(L('⚠ 首領來襲！'), 'warn', 2600), 600); // 吼聲在首領真正出現時（bossIntro）
        break;
      case 'waveClear': SND.setIntensity(0); UI.toast(L('第 {n} 波清除！獎勵 +{b}◆', { n: d.idx, b: d.bonus }), 'good'); UI._waveKey = null; UI.setMsg(this.game && this.game.autoWave ? L('建造階段：下一波即將自動開始（可在右下取消「自動開始下一波」）。') : L('建造階段：調整迷宮、升級塔，準備好後開始下一波。'), 'good'); break;
      case 'buildFail': if (!this._silent) { SND.play('error', 0.15); UI.toast(I18N.tr(d.reason), 'warn', 1400); } break;
      case 'acid': SND.play('acid', 0.1, this.panOf(d.x, d.y)); break;
      case 'shieldBreak': SND.play('shield', 0.05, this.panOf(d.enemy.x, d.enemy.y)); UI.toast(L('護盾破裂！'), 'good'); break;
      case 'burrow': SND.play('burrow', 0.3, this.panOf(d.enemy.x, d.enemy.y)); break;
      case 'spawn': if (d.enemy.boss && !d.child) this.bossIntro(d.enemy); break;
      case 'enrage': SND.play('roar'); UI.toast(L('{name} 進入狂暴！', { name: d.enemy.def.name }), 'warn', 2400); break;
      case 'build': case 'upgrade': UI._infoKey = null; break;
      case 'sell': UI._infoKey = null; if (UI.st.group) UI.selTowers(g); break;
    }
  },

  /* ---------- 輸入 ---------- */
  bindInput() {
    const cv = $('c3d');
    const firstGesture = () => { SND.init(); SND.resume(); if (this.screen === 'menu' && !this._menuMusic) { this._menuMusic = true; SND.startMusic(this.menuBgm()); } };
    window.addEventListener('pointerdown', firstGesture);
    window.addEventListener('keydown', firstGesture);
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('pointerdown', e => {
      if (this.screen !== 'game' || UI.modalOpen) return;
      try { cv.setPointerCapture(e.pointerId); } catch (err) { /* 合成事件或觸控可能沒有可擷取的指標 */ }
      const g = this.game;
      // 右鍵 / 中鍵：按住拖曳平移鏡頭（右鍵放開時幾乎沒移動 = 右鍵點一下，見 rightClick）
      if (e.button === 2 || e.button === 1) { this.drag = { btn: e.button, x: e.clientX, y: e.clientY, moved: 0 }; return; }
      if (e.button !== 0) return;
      const p = this.view.pick(e.clientX, e.clientY);
      if (!p) return;
      if (UI.st.buildType) {
        this.drag = { btn: 0, build: true, last: p.cx + ',' + p.cy };
        this.tryBuild(p.cx, p.cy, false, e.shiftKey || TOWERS[UI.st.buildType].wall);
        return;
      }
      // 塔優先：游標在塔身上就選塔（旁邊有怪物經過、飛行怪剛好飛過也一樣）；沒點到塔才看怪物。
      // 屏障仍是怪物優先：點在怪物身上時地面射線會落在牠後方的格子，迷宮裡那幾乎都是屏障
      const tw = this.view.towerAt(e.clientX, e.clientY);
      const en = tw ? null : this.view.enemyAt(e.clientX, e.clientY);
      const t = tw || (!en && g.inBounds(p.cx, p.cy) ? g.grid[p.cy * COLS + p.cx] : null);
      UI.st.selected = t || null;
      UI.st.group = null;
      UI.st.selectedEnemy = en || null;
      UI._infoKey = null;
      this._sellArm = null;
      if (en) {
        SND.play('click');
        UI.setMsg(L('{name}：{desc}', { name: en.def.name, desc: en.def.desc }));
      } else if (t) {
        SND.play('click');
        if (!t.def.wall && !t.def.support) UI.setMsg(L('已選取{name}：右鍵點怪物＝鎖定攻擊目標、右鍵點地面＝解除鎖定（U 升級・X 出售・T 目標・V 特寫）', { name: t.def.name }));
        else if (t.def.support) UI.setMsg(L('已選取{name}（U 升級・X 出售・V 特寫）', { name: t.def.name }));
        else UI.setMsg('');
      } else UI.setMsg('');
      this.updateCursor(e.clientX, e.clientY);
    });
    cv.addEventListener('pointermove', e => {
      if (this.screen !== 'game') return;
      const d = this.drag;
      if (d && (d.btn === 2 || d.btn === 1)) {
        d.moved += Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y);
        // 同 TowerAsteroid：游標抓住的地面點一直跟著游標（右鍵、中鍵都是平移，不能旋轉視角）
        this.view.dragPan(d.x, d.y, e.clientX, e.clientY);
        d.x = e.clientX; d.y = e.clientY;
        this.setCursor(d.moved >= 5 ? 'grabbing' : '');
        return;
      }
      this.updateHover(e.clientX, e.clientY, e.buttons);
    });
    const up = e => {
      const d = this.drag;
      this.drag = null;
      if (d && (d.btn === 2 || d.btn === 1)) {
        this.setCursor('');
        if (d.btn === 2 && d.moved < 5 && e.type === 'pointerup' && this.screen === 'game' && !UI.modalOpen) this.rightClick(e.clientX, e.clientY);
        this.updateCursor(e.clientX, e.clientY);
      }
    };
    cv.addEventListener('pointerup', up);
    // 左鍵點兩下塔：選取場上所有同種類的塔（一起升級、切換目標、鎖定、出售）
    cv.addEventListener('dblclick', e => {
      if (this.screen !== 'game' || UI.modalOpen || UI.st.buildType || !this.game) return;
      const t = UI.st.selected;
      if (t && this.game.towers.includes(t)) this.selectSameType(t);
    });
    cv.addEventListener('pointercancel', up);
    cv.addEventListener('pointerleave', () => { UI.st.hover = null; UI.st.hoverTower = null; if (UI.st.preview) { UI.st.preview = null; } });
    // 滾輪：往上滾拉近、往下滾拉遠，以游標指的地面點為中心（同 TowerAsteroid）
    cv.addEventListener('wheel', e => {
      if (this.screen !== 'game') return;
      e.preventDefault();
      const dy = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 600 : 1); // 以「行 / 頁」為單位的滾輪換算成像素
      this.view.zoomAt(Math.exp(clamp(dy, -500, 500) * 0.001), e.clientX, e.clientY);
      UI.st.hover = null;
      this.updateHover(e.clientX, e.clientY, 0);
    }, { passive: false });
    document.addEventListener('fullscreenchange', () => UI.updateFullscreen());
    document.addEventListener('webkitfullscreenchange', () => UI.updateFullscreen());
    window.addEventListener('resize', () => { this.view.resize(); if (ENG.isOpen) ENG.resize(); });
    window.addEventListener('keydown', e => this.onKey(e));
  },
  /** 滑鼠移到哪一格（建造預覽、屏障拖曳連續放置），並更新游標樣式 */
  updateHover(x, y, buttons) {
    const g = this.game, d = this.drag;
    const p = this.view.pick(x, y);
    if (!p || !g) return;
    const h = UI.st.hover;
    // 沒在建造時，游標在塔身上 → 標示那座塔的格子（跟左鍵點下去會選到的一樣）
    const tw = UI.st.buildType ? null : this.view.towerAt(x, y);
    const cx = tw ? tw.cx : p.cx, cy = tw ? tw.cy : p.cy;
    if (!h || h.cx !== cx || h.cy !== cy) {
      UI.st.hover = { cx, cy };
      UI.st.hoverTower = tw || (g.inBounds(cx, cy) ? g.grid[cy * COLS + cx] : null);
      if (UI.st.buildType) this.updatePreview();
      if (d && d.build && (buttons & 1) && UI.st.buildType && TOWERS[UI.st.buildType].wall) {
        const k = p.cx + ',' + p.cy;
        if (k !== d.last) { d.last = k; this.tryBuild(p.cx, p.cy, true, true); }
      }
    }
    this.updateCursor(x, y);
  },
  /** 游標移到怪物上：選了會攻擊的塔時變成準心（右鍵可鎖定），否則變成手指（左鍵可選取查看） */
  updateCursor(x, y) {
    let c = '';
    if (this.screen === 'game' && !UI.st.buildType && this.view.enemyAt(x, y)) {
      const t = UI.st.selected;
      c = t && !t.def.wall && !t.def.support ? 'crosshair' : 'pointer';
    }
    this.setCursor(c);
  },
  setCursor(c) { if (this._cursor !== c) { this._cursor = c; $('c3d').style.cursor = c; } },
  /** 右鍵點一下（同 TowerAsteroid）：選了塔時點怪物＝鎖定攻擊牠；建造中＝取消建造；點地面＝解除鎖定。
   *  不會取消選取（取消選取用 Esc 或左鍵點空地） */
  rightClick(x, y) {
    const g = this.game;
    if (!g) return;
    const list = UI.selTowers(g), t = list.includes(UI.st.selected) ? UI.st.selected : list[0];
    const en = t && !UI.st.buildType ? this.view.enemyAt(x, y) : null;
    if (en) {
      if (t.def.wall || t.def.support) { UI.toast(L('{name}不會攻擊，無法鎖定目標', { name: t.def.name }), 'warn', 1400); return; }
      const locked = list.filter(tw => g.setFocus(tw, en)); // 多選時整組一起鎖定
      if (!locked.length) { SND.play('error', 0.15); UI.toast(L(en.flying ? '{name}打不到空中單位' : '{name}打不到地面單位', { name: t.def.name }), 'warn', 1400); return; }
      SND.play('click');
      UI._infoKey = null;
      UI.setMsg(L(locked.length > 1 ? '🎯 {n} 座{name}鎖定「{target}」：牠在射程內時會優先攻擊（右鍵點地面解除）' : '🎯 {name}鎖定「{target}」：牠在射程內時會優先攻擊（右鍵點地面解除）', { n: locked.length, name: t.def.name, target: en.def.name }), 'good');
    } else if (UI.st.buildType) {
      UI.st.buildType = null; UI.st.preview = null; UI._infoKey = null;
      UI.setMsg('');
      SND.play('click');
    } else if (list.some(tw => tw.focus != null)) {
      for (const tw of list) if (tw.focus != null) g.setFocus(tw, null);
      UI._infoKey = null;
      UI.setMsg(L('{name}解除鎖定', { name: t.def.name }));
      SND.play('click');
    }
  },
  /** 全螢幕切換（⛶ 按鈕或 Alt+Enter；Esc 也能離開） */
  toggleFullscreen() {
    const d = document, el = d.documentElement;
    const fail = () => UI.toast(L('這個瀏覽器無法切換全螢幕'), 'warn');
    try {
      if (d.fullscreenElement || d.webkitFullscreenElement) { (d.exitFullscreen || d.webkitExitFullscreen).call(d); return; }
      const req = el.requestFullscreen || el.webkitRequestFullscreen;
      if (!req) { fail(); return; }
      const p = req.call(el, { navigationUI: 'hide' });
      if (p && p.catch) p.catch(fail);
    } catch (err) { fail(); }
  },
  onKey(e) {
    // 工程模式（隱藏）：Ctrl + Shift + ` 開關，和 TowerAsteroid 一樣；只有在自己電腦上開得了（index.html 的 DEV_ALLOWED）
    if (e.ctrlKey && e.shiftKey && !e.altKey && e.code === 'Backquote') {
      e.preventDefault();
      if (ENG.isOpen) ENG.close(); else this.openEngineering();
      return;
    }
    if (e.key === 'Enter' && e.altKey) { e.preventDefault(); this.toggleFullscreen(); return; }
    if (ENG.isOpen) {
      if (e.key === 'Escape') ENG.close();
      else if (e.key === ' ' && !(e.target && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName))) { e.preventDefault(); ENG.toggleRotate(); } // 空白鍵：停止 / 繼續旋轉
      return;
    }
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
    if (e.key.toLowerCase() === 'm' && !e.ctrlKey && !e.altKey && !e.metaKey) { this.toggleMute(); return; } // 音效開關（任何畫面都可以）
    if (this.screen !== 'game') { if (e.key === 'Escape' && UI.modalOpen) UI.closeModal(); return; }
    const k = e.key.toLowerCase();
    if (e.key === 'Escape') {
      if (UI.modalOpen) { if (!this.resultShown) UI.closeModal(); }
      else if (UI.st.buildType || UI.st.selected || UI.st.selectedEnemy) this.clearSelection();
      else this.openPause();
      return;
    }
    if (UI.modalOpen) return;
    if (k >= '1' && k <= '8') { const id = TOWER_ORDER[+k - 1]; if (id) this.selectBuild(id); return; }
    if (k === ' ') { e.preventDefault(); this.togglePause(); return; }
    if (k === 'n') this.startWave();
    else if (k === 'f') this.cycleSpeed(e.shiftKey ? -1 : 1);
    else if (k === 'u') this.upgradeSelected();
    else if (k === 'x' || e.key === 'Delete') this.sellSelected();
    else if (k === 't') this.cycleTarget();
    else if (k === 'v') this.closeUpSelected();
    else if (k === 'g') UI.st.showGrid = !UI.st.showGrid;
    else if (k === 'p') UI.st.showPath = !UI.st.showPath;
    else if (k === 'h') UI.showHelp();
  },
  openEngineering() {
    if (window.DEV_ALLOWED === false) return; // 公開版不開工程模式
    SND.init();
    if (!ENG.isOpen) ENG.open(this);
  },
  /** 示範佈局（開發 / 截圖用）：自動排迷宮、蓋塔、開波 */
  demo(si, waves) {
    this.startStage(si);
    const g = this.game;
    g.debug.freeBuild = true;
    for (let k = 0, c = 3; c <= COLS - 4; c += 4, k++) {
      const rows = [];
      for (let r = 0; r < ROWS - 2; r++) rows.push(k % 2 ? ROWS - 1 - r : r);
      for (const r of rows) g.build('wall', c, r);
    }
    const types = GIRL_IDS;
    let n = 0;
    for (let c = 2; c < COLS - 2 && n < 18; c += 2) for (let r = 2; r < ROWS - 2 && n < 18; r += 4) {
      const t = g.build(types[n % types.length], c + (n % 2), r);
      if (t) { if (n % 3 === 0) { g.upgrade(t); g.upgrade(t); } else if (n % 3 === 1) g.upgrade(t); n++; }
    }
    g.debug.freeBuild = false;
    for (let w = 0; w < waves; w++) { g.spawnQueue = []; g.startWave(); }
    this.speed = 2; UI.setSpeedLabel(2, false);
  },
  /** CPU 效能量測：大量敵人＋塔，量測同步與模擬耗時 */
  bench(si, n) {
    this.demo(si, 3);
    const g = this.game, types = stageRoster(si).filter(t => !ENEMIES[t].boss);
    for (let i = 0; i < n; i++) { const e = g.spawnEnemy(types[i % types.length], i % g.spawns.length, 5); e.x += Math.random() * 6; e.y = clamp(e.y + (Math.random() - 0.5) * 8, 0.5, ROWS - 0.5); }
    for (let i = 0; i < 30; i++) g.update(1 / 60);
    for (let i = 0; i < 5; i++) { this.view.lib.beginFrame(); this.view.syncGame(g, i / 60, UI.st); this.view.lib.endFrame(); }
    let simT = 0, syncT = 0, fxT = 0;
    const N = 60;
    for (let i = 0; i < N; i++) {
      let t0 = performance.now(); g.update(1 / 60); simT += performance.now() - t0;
      t0 = performance.now(); this.view.lib.beginFrame(); this.view.syncGame(g, i / 60, UI.st); this.view.lib.endFrame(); syncT += performance.now() - t0;
      t0 = performance.now(); this.view.fx.update(1 / 60, this.view.camera); fxT += performance.now() - t0;
    }
    const st = this.view.lib.stats();
    const out = `BENCH stage${si + 1} enemies=${g.enemies.length} towers=${g.towers.length} sim=${(simT / N).toFixed(2)}ms sync=${(syncT / N).toFixed(2)}ms fx=${(fxT / N).toFixed(2)}ms instances=${st.inst} batches=${st.batches} tris=${Math.round(st.tris)}`;
    console.log(out);
    const d = document.createElement('div'); d.id = 'bench'; d.textContent = out;
    d.style.cssText = 'position:fixed;left:8px;bottom:60px;z-index:99;color:#7dffc8;font:14px monospace;background:#000c;padding:6px';
    document.body.appendChild(d);
  },
  devHook(cmd) {
    // 開發用：#dev-stage-1、#dev-eng-towers 等
    const [a, b, c, d] = cmd.split('-');
    if (a === 'stage') this.startStage(Math.max(0, (+b || 1) - 1));
    else if (a === 'demo') { this.demo(Math.max(0, (+b || 1) - 1), +c || 3); if (d === 'sel') { UI.st.selected = this.game.towers.find(t => t.type === 'iris') || this.game.towers.find(t => !t.def.wall); } else if (d === 'build') { UI.st.buildType = 'wall'; UI.st.hover = { cx: 13, cy: 9 }; this.updatePreview(); } }
    else if (a === 'eng') { this.openEngineering(); if (b) ENG.setTab(b, c, d); }
    else if (a === 'stages') this.action('play');
    else if (a === 'ending') { this.demo(EX_SI, 2); const g = this.game; g.spawnQueue = []; g.enemies = []; g.waveIdx = g.totalWaves; g.state = 'wave'; }
    else if (a === 'result') { this.demo(0, 10); const g = this.game; g.spawnQueue = []; g.enemies = []; g.waveIdx = g.totalWaves; g.state = 'wave'; if (b === 'lose') { g.lives = 0; g.state = 'lost'; } }
    else if (a === 'help') { this.startStage(0); UI.showHelp(); }
    else if (a === 'settings') { this.startStage(0); UI.showSettings(); }
    else if (a === 'wardrobe') { if (b === 'game') { this.startStage(0); this.pauseAction('wardrobe'); } else UI.showWardrobe(); }
    else if (a === 'bench') this.bench(Math.max(0, (+b || 6) - 1), +c || 150);
    else if (a === 'q') { this.setQualityMode(b === 'auto' ? 'auto' : String(+b)); this.demo(Math.max(0, (+c || 1) - 1), 3); if (d === 'zoom') { this.view.cam.zoom = 0.45; this.view.cam.target.set(-4, 0, -1); } }
  },
};
// 手機開網頁時只顯示「請用電腦遊玩」的提示頁（index.html 的 phone-note），遊戲不啟動；按了「仍要開啟」才啟動
window.addEventListener('DOMContentLoaded', () => { if (!document.documentElement.classList.contains('phone-note')) App.boot(); });
