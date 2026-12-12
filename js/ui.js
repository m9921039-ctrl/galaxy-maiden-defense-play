'use strict';
/* =========================================================
 *  星娘防線 — ui.js
 *  DOM 介面：主選單、選關、HUD、商店、塔資訊、波次預覽、對話框
 * ========================================================= */
const $ = id => document.getElementById(id);
const UI = {
  st: { buildType: null, selected: null, hover: null, hoverTower: null, preview: null, showPath: true, showGrid: false },
  app: null,
  _hud: {},
  init(app) {
    this.app = app;
    this.layout();
    window.addEventListener('resize', () => this.layout());
    window.addEventListener('pointermove', e => { this._px = e.clientX; this._py = e.clientY; }, { passive: true }); // 說明框檢查滑鼠還在不在按鈕上（checkTip）
    document.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => { SND.play('click'); app.action(b.dataset.act); }));
    dedupeEn(document.body); // 主選單按鈕（英文介面：Wardrobe / WARDROBE 只留一個）
    new MutationObserver(() => fitTight($('info'))).observe($('info'), { childList: true }); // 資訊欄換內容後，放不下（英文、日文）才縮緊
    $('btn-pause').onclick = () => { SND.play('click'); app.togglePause(); };
    $('btn-speed').onclick = () => { SND.play('click'); app.cycleSpeed(1); };
    $('btn-speed').oncontextmenu = e => { e.preventDefault(); SND.play('click'); app.cycleSpeed(-1); }; // 右鍵減速
    $('btn-menu').onclick = () => { SND.play('click'); app.openPause(); };
    $('btn-quality').onclick = () => { SND.play('click'); this.showSettings(); };
    document.querySelectorAll('.fs-btn').forEach(b => b.onclick = () => { SND.play('click'); app.toggleFullscreen(); });
    document.querySelectorAll('.snd-btn').forEach(b => b.onclick = () => app.toggleMute());
    this.setMuteLabel(SND.vol.muted);
    this.updateFullscreen();
    this.buildShop();
  },
  layout() {
    const W = window.innerWidth, H = window.innerHeight;
    const s = Math.min(W / UI_W, H / UI_H);
    this.scale = s;
    const el = $('ui');
    el.style.transform = `translate(${(W - UI_W * s) / 2}px, ${(H - UI_H * s) / 2}px) scale(${s})`;
  },
  toUI(clientX, clientY) {
    const W = window.innerWidth, H = window.innerHeight, s = this.scale;
    return { x: (clientX - (W - UI_W * s) / 2) / s, y: (clientY - (H - UI_H * s) / 2) / s };
  },
  showScreen(name) {
    $('scr-menu').classList.toggle('hidden', name !== 'menu');
    $('scr-stages').classList.toggle('hidden', name !== 'stages');
    $('hud').classList.toggle('hidden', name !== 'game');
    document.body.classList.toggle('menu-dim', name !== 'game'); // 主選單、選關畫面加暗角
    this.hideTip();
    this.hideEnding();
    if (name === 'stages') this.buildStages();
    if (name === 'game') this.fitShop();
  },
  /** 商店卡片的名稱一行放不下時縮小字級（英文、日文比較長；中文放得下就不動） */
  fitShop() { for (const el of document.querySelectorAll('#shop-grid .cn')) fitWidth(el, 12); },

  /* ---------- 選關 ---------- */
  buildStages() {
    const app = this.app, save = app.save;
    const diff = $('diff');
    diff.innerHTML = '<span class="lbl">' + L('難度') + '</span>' + DIFFICULTIES.map(d => `<button class="chip ${save.difficulty === d.id ? 'on' : ''}" data-d="${d.id}" title="${d.desc}">${d.name}</button>`).join('');
    diff.querySelectorAll('.chip').forEach(b => b.onclick = () => { SND.play('click'); save.difficulty = b.dataset.d; save.diffChosen = true; app.writeSave(); this.buildStages(); });
    const cur = DIFFICULTIES.find(d => d.id === save.difficulty) || DIFFICULTIES[0];
    $('diff-desc').textContent = L('【{name}】{desc}', { name: cur.name, desc: cur.desc });
    const grid = $('stage-grid');
    grid.innerHTML = '';
    STAGES.forEach((st, i) => {
      if (st.hidden) return; // 隱藏關卡另外畫成整列（見 exCard）
      const locked = i >= save.unlocked && !app.engUnlockAll;
      const best = save.stars[st.key] || 0;
      const card = document.createElement('div');
      card.className = 'scard' + (locked ? ' locked' : '');
      if (locked) card.dataset.lock = L('🔒 尚未解鎖');
      const cv = makeCanvas(300, 300);
      cv.className = 'planet';
      // 行星縮圖第一次要算 0.4 秒的雜訊貼圖：放到閒置時一顆一顆畫（畫面先出來），畫好的留著（切換難度、回選關不用重算）
      if (_planetThumb[i]) planetThumb(cv, i);
      else requestIdle(() => { if (cv.isConnected && app.screen === 'stages') planetThumb(cv, i); });
      const roster = stageRoster(i).filter(t => !ENEMIES[t].spawned).slice(0, 7);
      card.innerHTML = `<div class="sbody"><div class="sno">STAGE ${String(i + 1).padStart(2, '0')}${app.hardCleared(st.key) ? `<span class="hard-ok" title="${L('已在「困難」難度通關')}">${L('困難✓')}</span>` : ''}</div><div class="sname">${st.name}</div><div class="stitle">${st.title}</div>
        <div class="sdesc">${st.desc}</div><div class="mons"></div>
        <div class="smeta"><span class="stars">${'★'.repeat(best)}<span class="off">${'★'.repeat(3 - best)}</span></span><span>${L('波數 {n}', { n: st.waves.length })}</span><span>${L('難度 {d}', { d: '◆'.repeat(st.difficulty) })}</span></div></div>`;
      card.prepend(cv);
      const mons = card.querySelector('.mons');
      // 頭像在閒置時才畫；已經離開選關畫面（開始關卡了）就不畫，免得在戰鬥中一張張編譯著色器造成卡頓
      roster.forEach(t => { const im = new Image(); im.title = ENEMIES[t].name; mons.appendChild(im); requestIdle(() => { if (im.isConnected && app.screen === 'stages') im.src = Snapshot.monster(t, i, 96); }); });
      card.onclick = () => {
        if (locked) { SND.play('error'); this.toast(L('請先通過前一關'), 'warn'); return; }
        SND.play('click'); app.startStage(i);
      };
      grid.appendChild(card);
    });
    // 隱藏關卡：主線全破（任何難度）後出現「？？？」與解鎖條件，主線全部在困難通關後解鎖
    const open = app.exOpen(), tease = !open && app.exTeased();
    grid.classList.toggle('has-ex', open || tease);
    if (open || tease) grid.appendChild(this.exCard(open));
    grid.querySelectorAll('.smeta').forEach(el => fitWidth(el, 10)); // 星數、波數、難度一行放不下（日文的 ◆ 比較寬）時縮字，不會斷在字中間
    grid.querySelectorAll('.sbody').forEach(fitTight); // 說明比較長（英文、日文）放不下時才縮緊，不會切到下面的星數與波數
  },
  /** 隱藏關卡的卡片（佔整列）：解鎖前只看得到黑洞的剪影、「？？？」、解鎖條件與困難通關進度 */
  exCard(open) {
    const app = this.app, i = EX_SI, st = STAGES[i], n = app.hardClearCount();
    const card = document.createElement('div');
    card.className = 'scard ex' + (open ? '' : ' sealed');
    const cv = makeCanvas(300, 300);
    cv.className = 'planet';
    if (_planetThumb[i]) planetThumb(cv, i);
    else requestIdle(() => { if (cv.isConnected && app.screen === 'stages') planetThumb(cv, i); });
    const best = app.save.stars[st.key] || 0;
    const pips = STAGES.filter(s => !s.hidden).map(s => `<i class="${app.hardCleared(s.key) ? 'on' : ''}" title="${app.hardCleared(s.key) ? L('{name}：已在困難通關', { name: s.name }) : s.name}"></i>`).join('');
    card.innerHTML = open
      ? `<div class="sbody"><div class="ex-l"><div class="sno">STAGE EX ${L('・')} ${L('隱藏關卡')}${best > 0 ? `<span class="ex-crown">${L('👑 完全制霸')}</span>` : ''}</div><div class="sname">${st.name}</div><div class="stitle">${st.title}</div></div>
        <div class="ex-r"><div class="sdesc">${st.desc}</div><div class="mons"></div>
        <div class="smeta"><span class="stars">${'★'.repeat(best)}<span class="off">${'★'.repeat(3 - best)}</span></span><span>${L('波數 {n}', { n: st.waves.length })}</span><span class="ex-diff" title="${DIFF_EXTREME.desc}">${L('難度 {d}（超越困難，固定）', { d: DIFF_EXTREME.name })}</span></div></div></div>`
      : `<div class="sbody"><div class="ex-l"><div class="sno">STAGE EX ${L('・')} ${L('隱藏關卡')}</div><div class="sname">？？？</div><div class="stitle">${L('來自銀河盡頭的訊號')}</div></div>
        <div class="ex-r"><div class="sdesc">${L('星衛隊偵測到一道來自銀河盡頭的訊號……以「困難」難度通過全部 {n} 關，就能前往蟲群真正的源頭。', { n: MAIN_STAGES })}</div>
        <div class="smeta"><span>${L('困難通關 <b>{n}</b> / {total}', { n, total: MAIN_STAGES })}</span><span class="ex-pips">${pips}</span></div></div></div>`;
    card.prepend(cv);
    if (open) {
      // 歷代首領的頭像（這一關會全部重新登場）
      const mons = card.querySelector('.mons');
      stageRoster(i).filter(t => ENEMIES[t].boss).forEach(t => { const im = new Image(); im.title = ENEMIES[t].name; mons.appendChild(im); requestIdle(() => { if (im.isConnected && app.screen === 'stages') im.src = Snapshot.monster(t, i, 96); }); });
    }
    card.onclick = () => {
      if (!open) { SND.play('error'); this.toast(L('以「困難」難度通過全部 {total} 關後解鎖（目前 {n} / {total}）', { total: MAIN_STAGES, n }), 'warn'); return; }
      SND.play('click'); app.startStage(i);
    };
    return card;
  },

  /* ---------- 商店 ---------- */
  buildShop() {
    const grid = $('shop-grid');
    grid.innerHTML = '';
    this.cards = {};
    TOWER_ORDER.forEach(id => {
      const d = TOWERS[id];
      const c = document.createElement('div');
      c.className = 'card';
      c.style.setProperty('--cc', d.color);
      c.innerHTML = `<img alt=""><div><div class="cn">${d.name}</div><div class="cc">◆ ${d.levels[0].cost}</div></div><span class="hk">${d.hotkey}</span>`; // 只放名稱與價錢（稱號在滑鼠說明裡）
      const img = c.querySelector('img');
      if (d.wall) img.src = wallIcon();
      else requestIdle(() => { img.src = Snapshot.girl(id, 0, 128, 'bust'); });
      c.onclick = () => { SND.play('click'); this.app.selectBuild(id); };
      c.onmouseenter = ev => { SND.play('hover', 0.05); this.showTowerTip(id, c); };
      c.onmouseleave = () => this.hideTip();
      grid.appendChild(c);
      this.cards[id] = c;
    });
  },
  refreshShopPortraits() {
    TOWER_ORDER.forEach(id => { if (!TOWERS[id].wall) { const img = this.cards[id].querySelector('img'); requestIdle(() => { img.src = Snapshot.girl(id, 0, 128, 'bust'); }); } });
  },
  showTowerTip(id, anchor) {
    const d = TOWERS[id];
    const tip = $('tooltip');
    tip.innerHTML = `<h4 style="color:${d.color}">${d.name} <small>${d.title}</small></h4><div class="r">${d.role}</div><div style="margin-top:4px">${d.desc}</div>
      ${d.wall ? '' : `<div class="r" style="margin-top:6px">${statLine(id, 0)}</div>`}`;
    this.placeTip(anchor, 0);
  },
  /** 說明框放在 anchor 左邊（依實際寬高，不會超出畫面上下緣）；dy = 往上移多少 */
  placeTip(anchor, dy) {
    const tip = $('tooltip');
    this._tipAnchor = anchor;
    tip.classList.remove('hidden');
    const r = anchor.getBoundingClientRect(), p = this.toUI(r.left, r.top);
    tip.style.left = (p.x - tip.offsetWidth - 12) + 'px';
    tip.style.top = Math.max(8, Math.min(UI_H - tip.offsetHeight - 8, p.y - dy)) + 'px';
  },
  hideTip() { $('tooltip').classList.add('hidden'); this._tipAnchor = null; },
  /**
   * 每幀檢查說明框：按鈕被換掉時不會收到「滑鼠離開」（資訊欄重畫、升到 Lv3 後升級按鈕變成「已滿級」），說明框會殘留——
   * 所以錨點不在畫面上、滑鼠已經不在錨點範圍內、或開了對話框，就收起來；升級按鈕重畫成新的、滑鼠還在上面，就換成新按鈕的說明（下一級）
   */
  checkTip() {
    const a = this._tipAnchor;
    if (!a) return;
    if (this.modalOpen) { this.hideTip(); return; }
    const inside = el => { const r = el.getBoundingClientRect(); return r.width > 0 && this._px >= r.left && this._px <= r.right && this._py >= r.top && this._py <= r.bottom; };
    if (a.isConnected) { if (!inside(a)) this.hideTip(); return; }
    const up = a.id === 'btn-up' ? $('btn-up') : null;
    if (up && up.onmouseenter && inside(up)) up.onmouseenter(); else this.hideTip();
  },

  /* ---------- HUD ---------- */
  setText(id, v) { if (this._hud[id] !== v) { this._hud[id] = v; $(id).textContent = v; } },
  updateHUD(g) {
    if (!g) return;
    this.setText('hud-wave', `${g.waveIdx} / ${g.totalWaves}`);
    this.setText('hud-lives', String(g.lives));
    this.setText('hud-money', fmtNum(g.money));
    this.setText('hud-score', fmtNum(g.score));
    const lf = Math.round((g.lives / g.maxLives) * 100) + '%';
    if (this._hud.lf !== lf) { this._hud.lf = lf; $('hud-lives-bar').style.width = lf; }
    for (const id of TOWER_ORDER) {
      const poor = !g.debug.freeBuild && g.money < TOWERS[id].levels[0].cost;
      const c = this.cards[id];
      c.classList.toggle('poor', poor);
      c.classList.toggle('sel', this.st.buildType === id);
    }
    const boss = g.bossEnemy();
    const bb = $('bossbar');
    if (boss) {
      bb.classList.remove('hidden');
      this.setText('bb-name', '⚠ ' + boss.def.name + (boss.enraged ? L('（狂暴）') : boss.burrowed ? L('（潛地中）') : ''));
      $('bb-hp').style.width = Math.max(0, (boss.hp / boss.maxHp) * 100) + '%';
      $('bb-sh').style.width = boss.shieldMax ? Math.max(0, (boss.shield / boss.shieldMax) * 100) + '%' : '0';
    } else bb.classList.add('hidden');
    const q = QUALITY_LEVELS[Quality.level].name + (Quality.auto ? L('·自動') : '');
    this.setText('btn-quality', L('畫質 {q}', { q }));
  },
  setSpeedLabel(sp, paused) {
    $('btn-speed').textContent = sp + '×';
    $('btn-pause').textContent = paused ? '▶' : '❚❚';
    $('btn-pause').classList.toggle('on', paused);
  },
  /** 全螢幕按鈕的圖示與說明跟著狀態更新（進入 / 離開全螢幕時呼叫） */
  updateFullscreen() {
    const on = !!(document.fullscreenElement || document.webkitFullscreenElement);
    document.querySelectorAll('.fs-btn').forEach(b => {
      b.classList.toggle('on', on);
      b.title = on ? L('離開全螢幕 (Esc / Alt+Enter)') : L('全螢幕 (Alt+Enter)');
    });
    $('btn-fs-menu').textContent = on ? L('⛶ 離開全螢幕') : L('⛶ 全螢幕');
  },
  setMsg(text, cls) {
    const m = $('msg'), key = text + '\u0001' + (cls || '');
    if (this._msgKey === key) return; // 同一段訊息不重設（建造預覽時滑鼠每動一下都會呼叫）
    this._msgKey = key;
    m.textContent = text; m.className = cls || '';
    if (m.scrollWidth > m.clientWidth + 1) m.classList.add('wrap'); // 一行放不下（英文、日文比較長）：改成兩行，不切掉
  },
  setPathInfo(g, preview) {
    const cur = Math.max(...g.paths.map(p => p.len));
    let html = L('路徑 {len} 格 <span style="color:#93a7cc">（直線 {s}）</span>', { len: cur.toFixed(1), s: g.straightLength() });
    if (preview && preview.flowOk) {
      const d = preview.len - cur;
      html = L('路徑 {a} → <b>{b}</b> 格 <span class="d">{d}</span>', { a: cur.toFixed(1), b: preview.len.toFixed(1), d: (d >= 0 ? '+' : '') + d.toFixed(1) });
    }
    if (this._hud.path !== html) { this._hud.path = html; $('pathinfo').innerHTML = html; }
  },
  toast(text, cls, ms) {
    const el = document.createElement('div');
    el.className = 'toast ' + (cls || '');
    el.textContent = text;
    $('toast').appendChild(el);
    setTimeout(() => { el.style.transition = 'opacity .3s'; el.style.opacity = '0'; setTimeout(() => el.remove(), 320); }, ms || 1800);
    while ($('toast').children.length > 4) $('toast').firstChild.remove();
  },
  banner(text, sub) {
    const b = $('banner');
    b.innerHTML = text + (sub ? `<small>${sub}</small>` : '');
    b.classList.add('show');
    this._bannerAt = performance.now();
    clearTimeout(this._bannerT);
    this._bannerT = setTimeout(() => b.classList.remove('show'), 1700);
  },

  /** 目前選取的塔：多選時是整組（已經賣掉的會移除），否則是單一座 */
  selTowers(g) {
    const st = this.st;
    if (!g) return [];
    if (st.group) {
      st.group = st.group.filter(t => g.towers.includes(t));
      if (!st.group.includes(st.selected)) st.selected = st.group[0] || null;
      if (st.group.length < 2) st.group = null;
    }
    if (st.group) return st.group;
    return st.selected && g.towers.includes(st.selected) ? [st.selected] : [];
  },

  /* ---------- 塔資訊面板 ---------- */
  renderInfo(g) {
    const el = $('info'), t = this.st.selected;
    const se = this.st.selectedEnemy;
    if (!t && se) {
      if (!se.dead && g.enemies.includes(se)) { this.renderEnemyInfo(g, se); return; }
      this.st.selectedEnemy = null; // 選取的怪物死掉或抵達星核 → 回到提示
    }
    if (this.st.group) {
      const list = this.selTowers(g);
      if (list.length > 1) { this.renderGroupInfo(g, list); return; }
    }
    if (!t || !g.towers.includes(t)) {
      this.st.selected = null;
      const k = 'tips' + (this.st.buildType || '');
      if (this._infoKey === k) return;
      this._infoKey = k;
      if (this.st.buildType) {
        const d = TOWERS[this.st.buildType];
        el.innerHTML = `<div class="ptitle" style="padding:0 0 6px">${L('建造中：')}<span style="color:${d.color}">${d.name}</span></div>
          <div class="tips">${d.desc}<br><br>${d.wall ? L('左鍵點擊空地建造，<b>按住拖曳可連續放置</b>。') : L('左鍵點擊空地建造（按住 <span class="k">Shift</span> 可連續建造）。')}<br>${L('黃色箭頭會預覽建造後的新路線。')}<br>${L('右鍵或 <span class="k">Esc</span> 取消。')}</div>`;
      } else {
        el.innerHTML = `<div class="ptitle" style="padding:0 0 6px">${L('建築學小提示')}</div>
          <div class="tips">${L('・蟲群會走<b>最短路徑</b>前往星核。<br>・用<b>屏障</b>與塔排出迷宮拉長路線，讓怪物在火力網中多繞幾圈（不能完全封死）。<br>・<b>飛行</b>單位直線飛行，需要對空火力。<br>・<b>隱形</b>單位需諾娃或 Lv3 艾莉絲偵測。<br>・開波前建造可<b>全額退款</b>，放心試排！<br>點擊塔：<span class="k">U</span> 升級 <span class="k">X</span> 出售 <span class="k">T</span> 目標')}</div>`;
      }
      return;
    }
    const lv = t.lv, max = t.def.levels.length - 1;
    const upCost = g.upgradeCost(t), sell = towerSellValue(t);
    const lock = t.def.wall || t.def.support ? null : g.focusOf(t);
    const buffKey = t.buff ? [t.buff.dmg, t.buff.rate, t.buff.range].join(',') : 0;
    const key = [t.id, lv, g.money >= upCost, sell, t.targetMode, t.kills, Math.round(t.dmgDealt / 50), buffKey, t.acidT > 0 ? 1 : 0, t.frosted ? 1 : 0, lock ? lock.id : 0].join('|');
    if (this._infoKey === key) return;
    this._infoKey = key;
    const portrait = t.def.wall ? wallIcon() : Snapshot.girl(t.type, lv, 128, 'bust');
    const stars = '★'.repeat(lv + 1) + `<span class="off">${'★'.repeat(max - lv)}</span>`;
    let stats = '';
    if (t.def.wall) stats = `<dt>${L('功能')}</dt><dd>${L('阻擋地面路線')}</dd><dt>${L('售價')}</dt><dd>${sell}</dd>`;
    else stats = statRows(t.type, lv, g, t);
    el.innerHTML = `<div class="ih" style="--cc:${t.def.color}"><img src="${portrait}"><div><div class="in" style="color:${t.def.color}">${t.def.name}</div><div class="it">${t.def.title}${t.def.wall ? '' : ` <span class="lv">${stars}</span>`}</div></div>${t.def.wall ? '' : `<button class="ibtn" id="btn-closeup" title="${L('特寫正臉 (V)')}">📷</button>`}</div>
      <dl class="stats${t.def.support ? ' one' : ''}">${stats}</dl>
      ${t.def.wall || t.def.support ? '' : `<div class="tmodes">${TARGET_MODES.map(m => `<button class="${t.targetMode === m.id ? 'on' : ''}" data-m="${m.id}">${m.name}</button>`).join('')}</div>`}
      ${t.def.wall ? '' : `<div class="tips"><span class="kd">${L('擊殺 {k}　輸出 {d}', { k: t.kills, d: fmtNum(t.dmgDealt) })}</span>${t.buff ? `<span class="kb">　<span style="color:#ffd36a">${L('♪ 受諾娃增幅')}</span></span>` : ''}${lock ? `　<span style="color:#ff6b6b" title="${L('右鍵點地面解除鎖定')}">${L('🎯 鎖定 {name}', { name: lock.def.name })}</span>` : ''}</div>`}
      <div class="iactions">${upCost ? `<button class="btn gold" id="btn-up" ${g.money < upCost && !g.debug.freeBuild ? 'disabled' : ''}>${L('升級 Lv{lv} ◆{cost}', { lv: lv + 2, cost: upCost })}</button>` : (t.def.wall ? '' : `<button class="btn" disabled>${L('已滿級')}</button>`)}
      <button class="btn danger" id="btn-sell">${L('出售 +{n}', { n: sell })}${t.fullRefund ? `<small>${L('（全額）')}</small>` : ''}</button></div>`;
    el.querySelectorAll('.tmodes button').forEach(b => b.onclick = () => { SND.play('click'); t.targetMode = b.dataset.m; this._infoKey = null; });
    const up = $('btn-up');
    if (up) { up.onclick = () => this.app.upgradeSelected(); up.onmouseenter = () => this.showUpgradeTip(t, up); up.onmouseleave = () => this.hideTip(); }
    $('btn-sell').onclick = () => this.app.sellSelected();
    const cu = $('btn-closeup');
    if (cu) cu.onclick = () => { SND.play('click'); this.app.closeUpSelected(); };
  },
  /** 多選（點兩下）：同種類的塔一起升級、切換目標、出售 */
  renderGroupInfo(g, list) {
    const t = list.includes(this.st.selected) ? this.st.selected : list[0], d = t.def, max = d.levels.length - 1;
    // 升級順序：等級低的先升；算出目前晶礦夠升幾座
    const cand = list.filter(x => g.upgradeCost(x)).sort((a, b) => a.lv - b.lv || g.upgradeCost(a) - g.upgradeCost(b));
    const upCost = cand.reduce((s, x) => s + g.upgradeCost(x), 0);
    let money = g.debug.freeBuild ? Infinity : g.money, afford = 0;
    for (const x of cand) { const c = g.upgradeCost(x); if (money < c) break; money -= c; afford++; }
    const sell = list.reduce((s, x) => s + towerSellValue(x), 0);
    const lvs = d.levels.map((_, i) => list.filter(x => x.lv === i).length);
    const modes = [...new Set(list.map(x => x.targetMode))];
    const kills = list.reduce((s, x) => s + x.kills, 0), dmg = list.reduce((s, x) => s + x.dmgDealt, 0);
    const locks = list.filter(x => g.focusOf(x)).length;
    const arm = this.app._sellArm, armed = !!(arm && arm.key === list[0].id + '|' + list.length && performance.now() - arm.t < 2500);
    const key = ['group', d.id, list.length, lvs.join(','), upCost, afford, sell, modes.join(','), kills, Math.round(dmg / 50), locks, armed].join('|');
    if (this._infoKey === key) return;
    this._infoKey = key;
    const portrait = d.wall ? wallIcon() : Snapshot.girl(t.type, t.lv, 128, 'bust');
    const lvText = d.wall ? '' : lvs.map((n, i) => n ? `Lv${i + 1}×${n}` : '').filter(Boolean).join('　');
    const attack = !d.wall && !d.support;
    $('info').innerHTML = `<div class="ih" style="--cc:${d.color}"><img src="${portrait}"><div><div class="in" style="color:${d.color}">${d.name} ×${list.length}</div><div class="it">${L('已多選・點一下其他地方取消')}</div><div class="lv glv">${lvText}</div></div></div>
      <dl class="stats">${d.wall ? `<dt>${L('數量')}</dt><dd>${L('{n} 座', { n: list.length })}</dd><dt>${L('總售價')}</dt><dd>${sell}</dd>`
        : `<dt>${L('總擊殺')}</dt><dd>${kills}</dd><dt>${L('總輸出')}</dt><dd>${fmtNum(dmg)}</dd>${attack ? `<dt>${L('鎖定中')}</dt><dd>${L('{n} 座', { n: locks })}</dd>` : ''}<dt>${L('可升級')}</dt><dd>${L('{n} 座', { n: cand.length })}</dd>`}</dl>
      ${attack ? `<div class="tmodes">${TARGET_MODES.map(m => `<button class="${modes.length === 1 && modes[0] === m.id ? 'on' : ''}" data-m="${m.id}">${m.name}</button>`).join('')}</div>` : ''}
      ${cand.length && afford < cand.length ? `<div class="tips" style="color:#ffd59a">${L('晶礦夠升級 {a} / {n} 座（等級低的先升）', { a: afford, n: cand.length })}</div>` : ''}
      <div class="iactions">${d.wall ? '' : (cand.length ? `<button class="btn gold" id="btn-up" ${afford ? '' : 'disabled'}>${L('全部升級 ◆{cost}', { cost: upCost })}</button>` : `<button class="btn" disabled>${L('全部滿級')}</button>`)}
      <button class="btn danger" id="btn-sell">${armed ? L('再按一次確認出售') : L('全部出售 +{n}', { n: sell })}</button></div>`;
    $('info').querySelectorAll('.tmodes button').forEach(b => b.onclick = () => {
      SND.play('click');
      for (const x of list) x.targetMode = b.dataset.m;
      this._infoKey = null;
    });
    const up = $('btn-up');
    if (up) up.onclick = () => this.app.upgradeSelected();
    $('btn-sell').onclick = () => this.app.sellSelected();
  },
  /** 怪物資訊：只在換了一隻怪物時重畫，之後每次只更新血量、速度與狀態 */
  renderEnemyInfo(g, e) {
    const E = e.def, key = 'enemy|' + e.id;
    if (this._infoKey !== key) {
      this._infoKey = key;
      const tags = (e.elite ? `<span class="tag elite">${L('精英')}</span>` : '') + (E.boss ? `<span class="tag boss">${L('首領')}</span>` : '') + (E.flying ? `<span class="tag air">${L('飛行')}</span>` : `<span class="tag ground">${L('地面')}</span>`) + (E.cloak ? `<span class="tag cloak">${L('隱形')}</span>` : '');
      const traits = enemyTraits(E);
      if (e.elite) traits.unshift(L('精英：生命 ×{hp}、護甲 +{armor}、擊殺獎勵 ×{reward}', { hp: ELITE.hp, armor: ELITE.armor, reward: ELITE.reward }));
      $('info').innerHTML = `<div class="ih" style="--cc:#ff8a65"><img id="ei-img" alt=""><div class="eh">
          <div class="in" title="${E.desc}">${E.name}${tags}</div>
          <div class="ebar"><i id="ei-hpbar"></i></div>${e.shieldMax ? '<div class="ebar sh"><i id="ei-shbar"></i></div>' : ''}
          <div class="it" id="ei-hp"></div></div></div>
        <dl class="stats"><dt>${L('速度')}</dt><dd id="ei-spd"></dd><dt>${L('護甲')}</dt><dd>${e.armor}</dd><dt>${L('擊殺獎勵')}</dt><dd>${e.reward} ◆</dd><dt>${L('漏怪扣血')}</dt><dd>${e.lives}</dd></dl>
        <div class="tips estate" id="ei-state"></div>
        <div class="tips etraits">${traits.length ? traits.map(s => L('・{s}', { s })).join('<br>') : E.desc}</div>
        <div class="tips ehint">${L('選取塔後右鍵點怪物，可讓塔鎖定攻擊牠')}</div>`;
      const img = $('ei-img'), url = Snapshot.monsterIfReady(e.type, g.si);
      if (url) img.src = url; else requestIdle(() => { if (img.isConnected) img.src = Snapshot.monster(e.type, g.si, 72); });
    }
    const f = clamp(e.hp / e.maxHp, 0, 1), bar = $('ei-hpbar');
    bar.style.width = (f * 100).toFixed(1) + '%';
    bar.style.background = f > 0.5 ? '#66e08a' : f > 0.25 ? '#ffd04a' : '#ff5a5a';
    const sh = $('ei-shbar');
    if (sh) sh.style.width = (clamp(e.shield / e.shieldMax, 0, 1) * 100).toFixed(1) + '%';
    $('ei-hp').textContent = L('生命 {hp} / {max}', { hp: fmtNum(Math.max(0, Math.ceil(e.hp))), max: fmtNum(e.maxHp) }) + (e.shieldMax ? '　' + L('護盾 {n}', { n: fmtNum(Math.max(0, e.shield)) }) : '');
    const sp = e.baseSpeed * g.speedMul(e);
    const f2 = x => String(Math.round(x * 100) / 100);
    $('ei-spd').textContent = Math.abs(sp - e.baseSpeed) > 0.01 ? `${f2(e.baseSpeed)} → ${f2(sp)}` : L('{n} 格/秒', { n: f2(e.baseSpeed) });
    const st = [];
    if (e.burrowed) st.push(L('⛏ 潛地中（無法攻擊）'));
    if (e.cloak) st.push(e.detected ? L('👁 已被偵測') : L('👻 隱形中（需要偵測）'));
    if (e.stunT > 0) st.push(L('⚡ 暈眩'));
    if (e.slowT > 0) st.push(L('❄ 緩速 −{n}%', { n: Math.round(e.slowAmt * 100) }));
    if (e.dashing > 0) st.push(L('💨 衝刺中'));
    if (e.enraged) st.push(L('🔥 狂暴'));
    const locks = g.towers.filter(tw => tw.focus === e.id).length;
    if (locks) st.push(L('🎯 被 {n} 座塔鎖定', { n: locks }));
    $('ei-state').textContent = st.join('　');
  },
  showUpgradeTip(t, anchor) {
    const d = t.def, next = t.lv + 1;
    if (next >= d.levels.length) { this.hideTip(); return; } // 已滿級（例如連點兩下升級，舊的按鈕還沒換掉）
    const tip = $('tooltip');
    tip.innerHTML = `<h4 style="color:${d.color}">${L('升級到 Lv{lv}', { lv: next + 1 })}</h4><div class="r">${d.looks ? d.looks[next] : ''}</div><div style="margin-top:6px">${statLine(t.type, next)}</div>`;
    this.placeTip(anchor, 40);
  },

  /* ---------- 波次預覽 ---------- */
  renderWave(g) {
    const el = $('wavebox');
    const idx = g.waveIdx, total = g.totalWaves;
    const can = g.canStartWave();
    const spawning = g.state === 'wave' && g.spawnQueue.length > 0;
    const auto = g.state === 'build' && g.autoWave && g.autoTimer > 0 ? Math.ceil(g.autoTimer) : 0; // 自動開始的倒數秒數
    const key = [idx, g.state, can, spawning, g.autoWave, g.si, auto].join('|');
    if (this._waveKey === key) return;
    this._waveKey = key;
    if (idx >= total) {
      el.innerHTML = `<div class="wt">${L('最終波進行中')} <small>${total}/${total}</small></div><div class="tips" style="margin:8px 0">${L('消滅所有蟲群即可勝利！')}</div>`;
      return;
    }
    const w = g.stage.waves[idx];
    const counts = {};
    w.forEach(gr => { counts[gr.type] = (counts[gr.type] || 0) + g.groupCount(gr, idx); });
    const eliteP = Math.round(g.diffAt(idx).elite * 100);
    const chips = Object.keys(counts).map(t => {
      const E = ENEMIES[t];
      const tags = (E.boss ? `<span class="tag boss">${L('首領')}</span>` : '') + (E.flying ? `<span class="tag air">${L('飛行')}</span>` : '') + (E.cloak ? `<span class="tag cloak">${L('隱形')}</span>` : '');
      return `<div class="wchip" title="${L('{name}：{desc}', { name: E.name, desc: E.desc })}"><img data-t="${t}">×${counts[t]}${tags}</div>`;
    }).join('');
    let btn;
    if (g.state === 'build') btn = `<button class="btn primary" id="btn-wave">${L('▶ 開始第 {n} 波', { n: idx + 1 })} <small>(N)</small></button>`;
    else if (can) btn = `<button class="btn" id="btn-wave">${L('⏩ 提前召喚第 {n} 波', { n: idx + 1 })} <small>+${Math.round((5 + idx * 2) * g.stage.rewardMul)}◆</small></button>`;
    else btn = `<button class="btn" id="btn-wave" disabled>${L('第 {n} 波進行中…', { n: idx })}</button>`;
    el.innerHTML = `<div class="wt">${L('下一波：第 {n} 波', { n: idx + 1 })}${eliteP ? ` <span class="tag elite" title="${L('{diff}：這一波約有 {p}% 是金色精英', { diff: g.diff.name, p: eliteP })}">${L('精英 {p}%', { p: eliteP })}</span>` : ''} <small>${L('{a}/{b} 完成', { a: idx, b: total })}</small></div><div class="wlist">${chips}</div>${btn}
      <label class="autow"><input type="checkbox" id="chk-auto" ${g.autoWave ? 'checked' : ''}> ${L('自動開始下一波')}${auto ? `<b class="autow-t">${L('{n} 秒後開始', { n: auto })}</b>` : ''}</label>`;
    // 頭像已經畫好（預熱時就畫了）就直接用；倒數時每秒重畫面板也不會閃
    el.querySelectorAll('img[data-t]').forEach(im => { const t = im.dataset.t, url = Snapshot.monsterIfReady(t, g.si); if (url) im.src = url; else requestIdle(() => { if (im.isConnected) im.src = Snapshot.monster(t, g.si, 72); }); });
    const b = $('btn-wave');
    if (b && !b.disabled) b.onclick = () => this.app.startWave();
    $('chk-auto').onchange = e => {
      g.autoWave = e.target.checked;
      if (g.autoWave && g.state === 'build') g.autoTimer = 3;
      this.app.save.autoWave = g.autoWave; this.app.writeSave(); // 記住玩家的選擇
    };
  },

  /* ---------- 對話框 ---------- */
  modal(html, onBind) {
    $('modal-box').innerHTML = html;
    dedupeEn($('modal-box'));
    $('modal').classList.remove('hidden');
    if (onBind) onBind($('modal-box'));
  },
  closeModal() { $('modal').classList.add('hidden'); },
  get modalOpen() { return !$('modal').classList.contains('hidden') || !$('ending').classList.contains('hidden'); }, // 終章也算（擋住戰場操作）
  showPause() {
    const g = this.app.game;
    const item = (m, n, label, cls, key) => `<button class="mitem ${cls || ''}" data-m="${m}"><i>${n}</i><b>${label}</b>${key ? `<kbd>${key}</kbd>` : ''}</button>`;
    this.modal(`<h2 data-en="SYSTEM PAUSE">${L('暫停')}</h2><div class="mlist">
      ${item('resume', '01', L('繼續戰鬥'), 'primary', 'Esc')}${item('settings', '02', L('設定'))}${item('wardrobe', '03', L('換裝'))}${item('restart', '04', L('重新開始'))}${item('quit', '05', L('返回選關'), 'danger')}</div>
      <div class="mfoot"><span>STAGE ${stageNo(g.si)} ${L('・')} ${g.stage.name}</span><span>WAVE ${g.waveIdx}/${g.totalWaves} ${L('・')} ${L('星核 {a}/{b}', { a: g.lives, b: g.maxLives })}</span></div>`,
      box => box.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { SND.play('click'); this.app.pauseAction(b.dataset.m); }));
  },
  /** 戰鬥中從暫停選單「返回選關」：先確認（這一關的進度不會保留）。「繼續戰鬥」或 Esc 取消 */
  showQuitConfirm() {
    this.modal(`<h2 data-en="CONFIRM">${L('返回選關？')}</h2>
      <div class="confirm-text">${L('這一關的進度不會保留，已經蓋好的塔和目前的波次都會重來。')}</div>
      <div class="mbtns"><button class="btn primary" data-m="resume">${L('繼續戰鬥')}</button><button class="btn danger" data-m="quit">${L('返回選關')}</button></div>`,
      box => box.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { SND.play('click'); if (b.dataset.m === 'quit') this.app.quitToStages(); else this.closeModal(); }));
  },
  showResult(g, won, stars, unlockedNext, exNew) {
    const st = g.stage, ex = STAGES[EX_SI];
    this.modal(`<h2 data-en="${won ? 'MISSION COMPLETE' : 'MISSION FAILED'}">${won ? L('防衛成功！') : L('星核失守…')}</h2>
      ${won ? `<div class="result-stars">${'★'.repeat(stars)}<span class="off">${'★'.repeat(3 - stars)}</span></div>` : '<div style="text-align:center;font-size:48px">💔</div>'}
      <div style="text-align:center;color:#93a7cc;margin-top:4px">${L('{name}・{title}（{diff}）', { name: st.name, title: st.title, diff: g.diff.name })}</div>
      <div class="rgrid"><span>${L('到達波次')}</span><span>${g.waveIdx} / ${g.totalWaves}</span><span>${L('擊殺數')}</span><span>${g.kills}</span><span>${L('星核耐久')}</span><span>${g.lives} / ${g.maxLives}</span><span>${L('分數')}</span><span>${fmtNum(g.score)}</span></div>
      ${unlockedNext ? `<div style="text-align:center;color:#7dffa8;margin-top:10px;font-weight:800">${L('新的星球已解鎖！')}</div>` : ''}
      ${exNew ? `<div class="ex-news">${L('全部星球都在「困難」守住了——隱藏關卡「{name}」出現了！', { name: ex.name + L('・') + ex.title })}</div>` : ''}
      ${won && st.hidden ? `<div class="ex-news">${L('蟲群的源頭被擊退了！星衛隊守住了整個銀河。')}</div>` : ''}
      <div class="mbtns">${exNew ? `<button class="btn primary" data-m="ex">${L('前往隱藏關卡 ›')}</button>` : ''}${won && g.si < MAIN_STAGES - 1 ? `<button class="btn primary" data-m="next">${L('下一關 ›')}</button>` : ''}<button class="btn" data-m="restart">${L('再挑戰')}</button><button class="btn" data-m="quit">${L('選擇關卡')}</button></div>`,
      box => box.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { SND.play('click'); this.app.resultAction(b.dataset.m); }));
  },
  /**
   * 隱藏關卡的破關畫面（終章）：黎明的光從下方升起、星光與彩帶，標題「銀河的黎明」、三行尾聲，
   * 七位少女（目前的服裝、Lv3）一個個跳出來，最後是「完全制霸」勳章（第一次通關有 NEW!）與戰績。點一下畫面可以跳過登場動畫
   */
  showEnding(g, stars, first) {
    const el = $('ending'), R = mulberry32(((Date.now() / 1000) | 0) + 7);
    const sky = Array.from({ length: 46 }, () => `<i style="left:${(R() * 100).toFixed(1)}%;top:${(R() * 72).toFixed(1)}%;--d:${(R() * 2.6).toFixed(2)}s;--s:${(0.5 + R()).toFixed(2)}"></i>`).join('');
    const cols = ['#ff8ac8', '#ffd36a', '#7fe8ff', '#b8a8ff', '#9affc0'];
    const conf = Array.from({ length: 34 }, (_, k) => `<i style="left:${(R() * 100).toFixed(1)}%;background:${cols[k % cols.length]};--t:${(4 + R() * 4).toFixed(2)}s;--d:${(2 + R() * 6).toFixed(2)}s"></i>`).join('');
    const girls = GIRL_IDS.map((id, i) => { const d = 3.6 + i * 0.16; return `<div class="ed-girl" style="--d:${d.toFixed(2)}s;--f:${(d + 0.7 + i * 0.2).toFixed(2)}s"><img data-g="${id}" alt=""><b style="color:${TOWERS[id].color}">${TOWERS[id].name}</b></div>`; }).join('');
    const t = Math.round(g.time), time = Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
    el.innerHTML = `<div class="ed-dawn"></div><div class="ed-sky">${sky}</div><div class="ed-conf">${conf}</div>
      <div class="ed-cap">STAGE EX ${L('・')} ALL CLEAR</div><h1 class="ed-title">${L('銀河的黎明')}</h1>
      <div class="ed-story"><p style="animation-delay:1.4s">${L('噬星黑洞歸於寂靜，蟲群的意志消散在星海深處。')}</p><p style="animation-delay:2.2s">${L('七位星娘守住了每一顆星球、每一座星核——')}</p><p style="animation-delay:3s">${L('銀河，終於迎來了黎明。')}</p></div>
      <div class="ed-girls">${girls}</div>
      <div class="ed-foot" style="--d:5.2s"><div class="ed-medal"><span>👑</span><b>${L('完全制霸')}</b>${first ? '<i class="new">NEW!</i>' : ''}</div>
        <div class="ed-stats"><span>${L('難度')}<b>${g.diff.name}</b></span><span>${L('評價')}<b class="st">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</b></span><span>${L('剩餘星核')}<b>${g.lives} / ${g.maxLives}</b></span>
          <span>${L('擊殺數')}<b>${fmtNum(g.kills)}</b></span><span>${L('通關時間')}<b>${time}</b></span><span>${L('分數')}<b>${fmtNum(g.score)}</b></span></div>
        <div class="ed-btns"><button class="btn primary" data-e="quit">${L('返回選關')}</button><button class="btn" data-e="restart">${L('再挑戰一次')}</button></div></div>
      <div class="ed-skip-hint">${L('點一下畫面跳過動畫')}</div>`;
    el.classList.remove('hidden', 'ed-skip');
    el.onclick = e => { if (!e.target.closest('button')) el.classList.add('ed-skip'); };
    el.querySelectorAll('[data-e]').forEach(b => b.onclick = () => { SND.play('click'); this.hideEnding(); this.app.resultAction(b.dataset.e); });
    el.querySelectorAll('img[data-g]').forEach(im => {
      const id = im.dataset.g, url = Snapshot.girlIfReady(id, 2, 270, 'stand');
      if (url) im.src = url; else requestIdle(() => { if (im.isConnected) im.src = Snapshot.girl(id, 2, 270, 'stand'); });
    });
  },
  hideEnding() { const el = $('ending'); if (el.classList.contains('hidden')) return; el.classList.add('hidden'); el.classList.remove('ed-skip'); el.innerHTML = ''; },
  showHelp(back) {
    this.modal(`<h2 data-en="FIELD MANUAL">${L('玩法說明')}</h2><div class="help">
      <div><h3>${L('🎯 目標')}</h3>${L('噬星蟲群會從裂隙湧出，沿著<b>最短路徑</b>前往右側的<b>星核</b>。每隻抵達星核的怪物都會扣除星核耐久，耐久歸零即失敗。撐過所有波次就勝利！')}</div>
      <div><h3>${L('🧱 建築學（迷宮）')}</h3>${L('戰場上的空地都能建造。塔與<b>星障屏障</b>都會阻擋地面怪物，牠們會即時重新尋路。用建築把路線拉長，讓怪物繞進火力網！底部會顯示路徑長度，建造前也會用黃色箭頭預覽新路線。不能把路完全封死。')}</div>
      <div><h3>${L('👧 太空美少女')}</h3>${L('<b style="color:#ff6fb5">露娜</b> 快速連射　<b style="color:#5cc8ff">霜音</b> 冰晶減速　<b style="color:#a58bff">艾莉絲</b> 超遠程・無視護甲<br><b style="color:#ff7a3a">緋音</b> 範圍爆炸（僅地面）　<b style="color:#ffd21a">雷娜</b> 連鎖閃電<br><b style="color:#3fe0b0">天音</b> 防空飛彈（僅飛行）　<b style="color:#ffd36a">諾娃</b> 歌聲增幅＋偵測隱形<br>每位都能升級到 Lv3，外觀會跟著進化。主選單或暫停選單的<b>換裝</b>可以替每位少女挑服裝風格。')}</div>
      <div><h3>${L('👾 噬星蟲群')}</h3>${L('<b>護甲</b>會減少每次傷害，低傷高射速的塔對重甲較弱。<b>飛行</b>單位直線飛向星核。<b>隱形</b>單位需偵測。孵化母蟲死亡會生出幼體，再生蠕蟲會回血。每關最後都有首領！首領的麻痺結束後 1.2 秒內不會再被麻痺。')}</div>
      <div><h3>${L('🖱️ 操作')}</h3>${L('點選右側卡片或按 <span class="k">1</span>–<span class="k">8</span> 選擇建築，左鍵建造（屏障可拖曳連續放置，<span class="k">Shift</span> 連續建造），右鍵點一下或 <span class="k">Esc</span> 取消建造。點擊塔或怪物查看資訊，<b>點兩下塔</b>可選取所有同種類的塔一起升級；<span class="k">U</span> 升級、<span class="k">X</span> 出售、<span class="k">T</span> 切換目標；選取塔後<b>右鍵點怪物</b>可鎖定攻擊目標（射程內優先攻擊），右鍵點地面解除。')}</div>
      <div><h3>${L('🎥 視角與時間')}</h3>${L('右鍵（或中鍵）按住拖曳平移、滾輪以游標為中心縮放（拉近時鏡頭會壓低成平視）、選取少女後按 <span class="k">V</span> 特寫正臉（滾輪拉遠就回到原本的視角）、<span class="k">⛶</span> 或 <span class="k">Alt+Enter</span> 全螢幕。<span class="k">空白鍵</span> 暫停、<span class="k">F</span> 加速（1×～4×，<span class="k">Shift+F</span> 減速）、<span class="k">M</span> 音效開關、<span class="k">N</span> 下一波（預設清除一波後自動開始下一波，可在波次欄取消）、<span class="k">G</span> 格線、<span class="k">P</span> 路徑顯示。開波前建造的塔可全額退款。')}</div>
    </div><div class="mbtns"><button class="btn primary" data-m="close">${L('了解！')}</button></div>`,
      box => box.querySelector('[data-m]').onclick = () => { SND.play('click'); if (back) back(); else this.closeModal(); });
  },
  /**
   * 換裝：替每位少女挑服裝風格（只換衣服，髮型和臉不變）。左邊選人，右邊並排比較三套（3D 立繪，可切換 Lv1～Lv3），
   * 按「穿上」立即生效：戰場上的少女、主選單的展示台、建造欄的頭像一起換，設定存在存檔（跟工程模式的「上場風格」是同一個設定）
   */
  showWardrobe(back) {
    const app = this.app, st = this._wd || (this._wd = { id: GIRL_IDS[0], lv: 2 });
    const img = (el, make, ready) => { const url = ready(); if (url) el.src = url; else requestIdle(() => { if (el.isConnected) el.src = make(); }); };
    const render = () => {
      const id = st.id, d = TOWERS[id], cur = girlCostume(id);
      const list = GIRL_IDS.map(g => `<button class="wd-girl ${g === id ? 'on' : ''}" data-g="${g}"><img data-bust="${g}" alt=""><span><b style="color:${TOWERS[g].color}">${TOWERS[g].name}</b><small>${GIRL_COSTUME_NAMES[girlCostume(g)]}</small></span></button>`).join('');
      const cards = [1, 2, 3].map(c => {
        // 風格 2、3 的說明是「稱號：服裝內容」；風格 1 是少女原本的服裝（Lv1 的外觀說明）
        const [nick, look] = c === 1 ? [L('原本的服裝'), d.looks[0]] : GIRL_COSTUMES[c][id].look.split(/[：:]\s*/);
        return `<div class="wd-card c${c} ${c === cur ? 'on' : ''}"><img data-full="${c}" alt=""><b>${GIRL_COSTUME_NAMES[c]}</b><em>${nick}</em><small>${look}</small>
          <button class="btn ${c === cur ? '' : 'primary'}" data-wear="${c}" ${c === cur ? 'disabled' : ''}>${c === cur ? L('穿著中') : L('穿上')}</button></div>`;
      }).join('');
      this.modal(`<h2 data-en="WARDROBE">${L('換裝')}</h2>
        <div class="wardrobe"><div class="wd-list">${list}</div>
          <div class="wd-main"><div class="wd-head"><b style="color:${d.color}">${d.name}</b><span>${d.title}</span>
            <span class="wd-lv"><i>${L('預覽')}</i>${[0, 1, 2].map(l => `<button class="wd-chip ${l === st.lv ? 'on' : ''}" data-lv="${l}">Lv${l + 1}</button>`).join('')}</span></div>
            <div class="wd-cards">${cards}</div>
            <div class="wd-note">${L('只換衣服（服裝、配色、頭飾、翅膀），髮型和臉不變；選好的服裝會記住，戰場上的少女馬上換裝')}</div></div></div>
        <div class="mbtns wd-foot"><span class="wd-all">${L('全員換成')}${[1, 2, 3].map(c => `<button class="wd-chip" data-all="${c}">${GIRL_COSTUME_NAMES[c]}</button>`).join('')}</span><button class="btn primary" data-m="close">${L('完成')}</button></div>`, box => {
        box.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { SND.play('click'); st.id = b.dataset.g; render(); });
        box.querySelectorAll('[data-lv]').forEach(b => b.onclick = () => { SND.play('click'); st.lv = +b.dataset.lv; render(); });
        box.querySelectorAll('[data-wear]').forEach(b => b.onclick = () => { SND.play('upgrade'); app.setGirlCostume(id, +b.dataset.wear); render(); });
        box.querySelectorAll('[data-all]').forEach(b => b.onclick = () => { SND.play('click'); GIRL_IDS.forEach(g => app.setGirlCostume(g, +b.dataset.all)); render(); });
        box.querySelector('[data-m="close"]').onclick = () => { SND.play('click'); if (back) back(); else this.closeModal(); };
        // 頭像跟建造欄共用（Lv1 胸像 128px）；立繪是直式 270×338，畫過的直接顯示、沒畫過的閒置時一張張畫
        box.querySelectorAll('img[data-bust]').forEach(el => { const g = el.dataset.bust; img(el, () => Snapshot.girl(g, 0, 128, 'bust'), () => Snapshot.girlIfReady(g, 0, 128, 'bust')); });
        box.querySelectorAll('img[data-full]').forEach(el => { const c = +el.dataset.full; img(el, () => Snapshot.girl(id, st.lv, 270, 'stand', c), () => Snapshot.girlIfReady(id, st.lv, 270, 'stand', c)); });
      });
    };
    render();
  },
  /** 所有喇叭按鈕（主選單、選關、遊戲中）與設定裡的開關一起更新 */
  setMuteLabel(muted) {
    document.querySelectorAll('.snd-btn').forEach(b => { b.classList.toggle('muted', !!muted); b.title = muted ? L('聲音已關閉（點擊或按 M 開啟）') : L('音效開關（M）'); });
    const cb = $('s-snd');
    if (cb) cb.checked = !muted;
  },
  showSettings(back) {
    const v = SND.vol, app = this.app;
    // 語言：第一個是「跟隨系統」，其他每種語言都用自己的文字寫（看不懂目前的語言也找得到）；換語言會重新載入網頁，所以遊戲中不能換
    const inGame = app.screen === 'game', curLang = I18N.auto ? 'auto' : I18N.lang;
    const langs = [['auto', L('跟隨系統（{lang}）', { lang: I18N.LANGS[I18N.system] })]].concat(Object.entries(I18N.LANGS))
      .map(([k, n]) => `<button class="lang-btn ${k === curLang ? 'on' : ''}" data-lang="${k}"${inGame ? ' disabled' : ''}>${k === curLang ? '✓ ' : ''}${n}</button>`).join('');
    const qOpts = [`<option value="auto">${L('自動（依幀率調整）')}</option>`].concat(QUALITY_LEVELS.map((q, i) => `<option value="${i}">${q.name}</option>`).reverse()).join('');
    this.modal(`<h2 data-en="SETTINGS">${L('設定')}</h2>
      <div class="set-row set-lang"><label>${L('語言')}${I18N.lang === 'en' ? '' : '<small>Language</small>'}</label><div class="lang-list">${langs}</div></div>
      <div class="set-note">${inGame ? L('遊戲中不能換語言：回到主選單再切換（換語言會重新載入網頁）') : L('換語言會重新載入網頁；過關進度與設定都會保留')}</div>
      <div class="set-row"><label>${L('聲音')}</label><label class="set-chk"><input type="checkbox" id="s-snd" ${v.muted ? '' : 'checked'}> ${L('開啟（M 鍵快速切換）')}</label></div>
      <div class="set-row"><label>${L('主音量')}</label><input type="range" min="0" max="100" value="${Math.round(v.master * 100)}" id="s-master"></div>
      <div class="set-row"><label>${L('音效')}</label><input type="range" min="0" max="100" value="${Math.round(v.sfx * 100)}" id="s-sfx"></div>
      <div class="set-row"><label>${L('音樂')}</label><input type="range" min="0" max="100" value="${Math.round(v.music * 100)}" id="s-music"></div>
      <div class="set-row"><label>${L('畫質')}</label><select id="s-quality">${qOpts}</select></div>
      <div class="set-note">${L('自動畫質會依實際幀率調整：卡頓時優先<b>簡化 3D 網格</b>（降低模型細分與細節零件）、關閉陰影 / 描邊 / 泛光、減少粒子；渲染解析度維持原生，不讓畫面變模糊。')}<br>${L('目前：{q}（{fps} FPS）', { q: QUALITY_LEVELS[Quality.level].name, fps: Quality.fps.toFixed(0) })}</div>
      <div class="set-row"><label>${L('顯示路徑')}</label><input type="checkbox" id="s-path" ${this.st.showPath ? 'checked' : ''}></div>
      <div class="mbtns"><button class="btn primary" data-m="close">${L('完成')}</button></div>`, box => {
      const sel = $('s-quality');
      sel.value = Quality.auto ? 'auto' : String(Quality.level);
      const vol = (id, k) => $(id).oninput = e => { v[k] = e.target.value / 100; SND.applyVol(); app.writeSave(); };
      vol('s-master', 'master'); vol('s-sfx', 'sfx'); vol('s-music', 'music');
      sel.onchange = () => { app.setQualityMode(sel.value); };
      $('s-path').onchange = e => { this.st.showPath = e.target.checked; };
      $('s-snd').onchange = e => { if (e.target.checked === !!v.muted) app.toggleMute(); };
      box.querySelectorAll('[data-lang]').forEach(b => b.onclick = () => { SND.play('click'); I18N.set(b.dataset.lang); });
      box.querySelector('[data-m]').onclick = () => { SND.play('click'); if (back) back(); else this.closeModal(); };
    });
  },
};

/* ---------- 文字輔助 ---------- */
/** 放不下時才縮緊（英文、日文比中文長）：先加 tight（行距、間距），還放不下再加 tighter（字級），
 *  再不行加 tightest（怪物資訊欄收起操作提示）；中文放得下就完全不動 */
function fitTight(el) {
  el.classList.remove('tight', 'tighter', 'tightest');
  const over = () => el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1; // 高度或寬度放不下（例如英文的升級／出售按鈕太寬）
  if (!over()) return;
  el.classList.add('tight');
  if (!over()) return;
  el.classList.add('tighter');
  if (over()) el.classList.add('tightest');
}
/** 一行放不下的文字縮小字級（最小 min px）；放得下就不動 */
function fitWidth(el, min) {
  el.style.fontSize = '';
  let s = parseFloat(getComputedStyle(el).fontSize);
  while (el.scrollWidth > el.clientWidth + 0.5 && s > min) { s -= 0.5; el.style.fontSize = s + 'px'; }
}
/** 標題、按鈕上方的英文小字（data-en）跟文字一樣時（英文介面的「Settings / SETTINGS」）就不顯示，免得重複 */
function dedupeEn(root) {
  for (const el of root.querySelectorAll('[data-en]')) if (el.textContent.trim().toUpperCase() === el.dataset.en.toUpperCase()) el.removeAttribute('data-en');
}
/** 怪物特性說明（遊戲中的怪物資訊與工程模式共用） */
function enemyTraits(E) {
  const traits = [];
  if (E.flying) traits.push(L('飛行：直線飛向星核，無視迷宮'));
  if (E.cloak) traits.push(L('隱形：需偵測才能被攻擊'));
  if (E.armor >= 5) traits.push(L('重甲：每次傷害 −{n}', { n: E.armor }));
  if (E.regen) traits.push(L('再生：每秒 {n}% 生命', { n: (E.regen * 100).toFixed(1) }));
  if (E.dash) traits.push(L('衝刺：週期性 2 倍速'));
  if (E.acid) traits.push(L('酸液：死亡時腐蝕附近的塔'));
  if (E.spawnOnDeath) traits.push(L('孵化：死亡生出 {n} 隻{name}', { n: E.spawnOnDeath.count, name: ENEMIES[E.spawnOnDeath.type].name }));
  if (E.spawner) traits.push(L('產卵：每 {s} 秒生出 {n} 隻幼體', { s: E.spawner.every, n: E.spawner.count }));
  if (E.burrow) traits.push(L('潛地：每 {s} 秒潛地 {d} 秒（無敵）', { s: E.burrow.every, d: E.burrow.dur }));
  if (E.frostAura) traits.push(L('寒氣：周圍的塔攻速 −30%'));
  if (E.enrage) traits.push(L('狂暴：生命 < 40% 時加速'));
  if (E.shield) traits.push(L('護盾：{n}% 生命的再生護盾', { n: E.shield.frac * 100 }));
  if (E.spawned) traits.push(L('僅由其他蟲族孵化'));
  return traits;
}
function statLine(id, lv) {
  const d = TOWERS[id], V = d.levels[lv], items = [];
  if (d.support) {
    items.push(L('光環 {n} 格', { n: V.aura }), L('傷害 +{n}%', { n: Math.round(V.buffDmg * 100) }));
    if (V.buffRate) items.push(L('攻速 +{n}%', { n: Math.round(V.buffRate * 100) }));
    if (V.buffRange) items.push(L('射程 +{n}%', { n: Math.round(V.buffRange * 100) }));
    items.push(L('偵測 {n} 格', { n: V.detect }));
  } else {
    items.push(L('傷害 {n}', { n: V.dmg }), L('射程 {n}', { n: V.range }), L('攻速 {n}/秒', { n: V.rate }), d.hits.ground && d.hits.air ? L('地空') : d.hits.air ? L('僅空') : L('僅地'));
    if (V.slow) items.push(L('減速 {n}%', { n: Math.round(V.slow * 100) }));
    if (V.splash) items.push(L('範圍 {n}', { n: V.splash }));
    if (V.pierce > 1) items.push(V.pierce > 50 ? L('無限貫穿') : L('貫穿 {n}', { n: V.pierce }));
    if (V.chain) items.push(L('連鎖 {n}', { n: V.chain }));
    if (V.stun) items.push(L('麻痺'));
    if (V.missiles > 1) items.push(L('飛彈 {n}', { n: V.missiles }));
    if (V.multi) items.push(L('雙目標'));
    if (V.burn) items.push(L('燃燒'));
    if (V.detect) items.push(L('偵測隱形'));
  }
  return items.map(x => `<span class="nw">${x}</span>`).join(L('・')); // 換行只發生在項目之間（「連鎖 3」不會被拆開）
}
function statRows(id, lv, g, t) {
  const d = TOWERS[id], V = d.levels[lv], N = d.levels[lv + 1];
  const up = (a, b, fmt) => (N && b !== undefined && b !== a ? `<span class="up">→${fmt ? fmt(b) : b}</span>` : '');
  const cells = n => L('{n} 格', { n }), sep = L('・');
  if (d.support) {
    return `<dt>${L('光環半徑')}</dt><dd>${cells(V.aura)}${up(V.aura, N && N.aura)}</dd><dt>${L('傷害加成')}</dt><dd>+${Math.round(V.buffDmg * 100)}%${up(V.buffDmg, N && N.buffDmg, v => '+' + Math.round(v * 100) + '%')}</dd>
      <dt>${L('攻速加成')}</dt><dd>+${Math.round((V.buffRate || 0) * 100)}%${up(V.buffRate || 0, N && (N.buffRate || 0), v => '+' + Math.round(v * 100) + '%')}</dd><dt>${L('偵測隱形')}</dt><dd>${cells(V.detect)}</dd>`;
  }
  // 數值一律顯示基礎值；諾娃的增幅另外用金色「+多少」、酸液 / 寒氣的減益用紅色「−多少」標在後面，不直接合併進數字
  const s = t ? g.stats(t) : V, b = t && t.buff;
  const extraOf = (base, buff, cur, fmt) => {
    const plus = b ? base * buff : 0, minus = cur - base - plus;
    return (plus > 1e-6 && fmt(plus) !== fmt(0) ? `<span class="buf">+${fmt(plus)}</span>` : '') + (minus < -1e-6 && fmt(-minus) !== fmt(0) ? `<span class="nerf">−${fmt(-minus)}</span>` : '');
  };
  const dmgX = extraOf(V.dmg, b && b.dmg, s.dmg, v => String(Math.round(v)));
  const rateX = extraOf(V.rate, b && b.rate, s.rate, v => v.toFixed(2));
  const rangeX = extraOf(V.range, b && b.range, s.range, v => v.toFixed(1));
  // 數值＋增幅＋升級預覽太長（估計寬度超過半列）才佔整列；短的（例如「9+3→15」）跟旁邊的項目排同一列。
  // 寬度用字數估計：中日文字算 1 個字寬、箭頭 0.8、其他（數字、英文）0.56，超過 6.4 個字寬就佔整列
  const cell = html => {
    const em = [...html.replace(/<[^>]*>/g, '')].reduce((s, ch) => s + (/[　-鿿＀-￯]/.test(ch) ? 1 : ch === '→' ? 0.8 : 0.56), 0);
    return `<dd${em > 6.4 ? ' class="w"' : ''}>${html}</dd>`;
  };
  const tgt = d.hits.ground && d.hits.air ? L('地面＋空中') : d.hits.air ? L('僅空中') : L('僅地面');
  let extra = '';
  if (V.slow) extra += `<dt>${L('減速')}</dt><dd${N ? ' class="w"' : ''}>${Math.round(V.slow * 100)}%／${V.slowDur}s${up(V.slow, N && N.slow, v => Math.round(v * 100) + '%')}</dd>`;
  if (V.splash) extra += `<dt>${L('範圍')}</dt><dd>${cells(V.splash)}${up(V.splash, N && N.splash)}</dd>`;
  if (V.pierce) extra += `<dt>${L('貫穿')}</dt><dd class="w">${V.pierce > 50 ? L('無限') : V.pierce}${up(V.pierce, N && N.pierce, v => (v > 50 ? L('無限') : v))}${sep}${L('無視護甲')}</dd>`;
  if (V.chain) extra += `<dt>${L('連鎖')}</dt><dd class="w">${L('{n} 目標', { n: V.chain })}${up(V.chain, N && N.chain)}${V.stun ? sep + L('麻痺') : ''}</dd>`;
  if (V.missiles) extra += `<dt>${L('飛彈')}</dt><dd>${L('{n} 枚', { n: V.missiles })}${up(V.missiles, N && N.missiles)}</dd>`;
  return `<dt>${L('傷害')}</dt>${cell(`${Math.round(V.dmg)}${dmgX}${up(V.dmg, N && N.dmg)}`)}<dt>${L('射程')}</dt>${cell(`${cells(V.range.toFixed(1))}${rangeX}${up(V.range, N && N.range)}`)}
    <dt>${L('攻速')}</dt>${cell(`${V.rate.toFixed(2)}${L('/秒')}${rateX}${up(V.rate, N && N.rate)}`)}<dt>${L('目標')}</dt><dd>${tgt}</dd>${extra}`;
}

/* ---------- 小圖示 ---------- */
let _wallIcon = null;
function wallIcon() {
  if (_wallIcon) return _wallIcon;
  const c = makeCanvas(128, 128), g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 60, 4, 64, 64, 70);
  gr.addColorStop(0, 'rgba(95,214,255,.35)'); gr.addColorStop(1, 'rgba(95,214,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  g.fillStyle = 'rgba(95,214,255,.35)'; g.fillRect(14, 58, 100, 26);
  const hex = (x, y, r, fill, stroke) => { g.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + (i * Math.PI) / 3; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.55); } g.closePath(); g.fillStyle = fill; g.fill(); if (stroke) { g.strokeStyle = stroke; g.lineWidth = 2; g.stroke(); } };
  for (const x of [30, 98]) {
    g.fillStyle = '#4a5a7a'; g.fillRect(x - 13, 46, 26, 46);
    hex(x, 92, 14, '#3a4664'); hex(x, 46, 13, '#7fe8ff', '#dff8ff');
  }
  _wallIcon = c.toDataURL();
  return _wallIcon;
}
/** 選關畫面的行星縮圖：第一次畫好後留著 */
const _planetThumb = [];
function planetThumb(cv, si) {
  if (!_planetThumb[si]) { const c = makeCanvas(cv.width, cv.height); drawPlanetThumb(c, STAGES[si], si); _planetThumb[si] = c; }
  cv.getContext('2d').drawImage(_planetThumb[si], 0, 0);
}
function drawPlanetThumb(cv, st, si) {
  const g = cv.getContext('2d'), W = cv.width, R = W * 0.38, cx = W / 2, cy = W / 2;
  const P = st.theme.planet;
  const tex = worldTex('planet' + si + (st.look || ''), () => makePlanetTextures(P, 100 + si)); // 跟關卡背景的行星共用（進關卡時不用再算一次；換地圖風格時跟著換）
  const img = tex.map.image;
  g.clearRect(0, 0, W, W);
  const glow = g.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 1.35);
  glow.addColorStop(0, rgba(P.atmo, 0.55)); glow.addColorStop(1, rgba(P.atmo, 0));
  g.fillStyle = glow; g.fillRect(0, 0, W, W);
  // 黑洞的吸積盤：三層由粗到細的發光扁橢圓（疊加混色）；a0～a1 = 要畫的那一段（後半圈在黑洞後面、前半圈擋在前面）
  const disk = (a0, a1) => {
    g.save(); g.translate(cx, cy); g.rotate(-0.22); g.globalCompositeOperation = 'lighter';
    for (const [w, al] of [[R * 0.3, 0.14], [R * 0.13, 0.4], [R * 0.045, 0.95]]) { g.strokeStyle = rgba(P.ring, al); g.lineWidth = w; g.beginPath(); g.ellipse(0, 0, R * 1.62, R * 0.34, 0, a0, a1); g.stroke(); }
    g.restore();
  };
  if (P.disk) disk(0, TAU);
  else if (P.rings) { g.save(); g.translate(cx, cy); g.rotate(-0.35); g.strokeStyle = rgba(P.ring, 0.55); g.lineWidth = 10; ellipsePath(g, 0, 0, R * 1.55, R * 0.42); g.stroke(); g.restore(); }
  g.save(); g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.clip();
  g.drawImage(img, 0, 0, img.width / 2, img.height, cx - R * 1.05, cy - R, R * 2.1, R * 2);
  if (!P.disk) { // 黑洞不反光：不加左上的亮面
    const sh = g.createRadialGradient(cx - R * 0.45, cy - R * 0.45, R * 0.2, cx, cy, R * 1.05);
    sh.addColorStop(0, 'rgba(255,255,255,0.18)'); sh.addColorStop(0.55, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.78)');
    g.fillStyle = sh; g.fillRect(0, 0, W, W);
  }
  g.restore();
  if (P.disk) {
    g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = rgba(P.atmo, 0.85); g.lineWidth = R * 0.035; g.beginPath(); g.arc(cx, cy, R * 1.015, 0, TAU); g.stroke(); g.restore(); // 光子環
    disk(0.04, Math.PI - 0.04);
  } else if (P.rings) { g.save(); g.translate(cx, cy); g.rotate(-0.35); g.strokeStyle = rgba(P.ring, 0.8); g.lineWidth = 10; g.beginPath(); g.ellipse(0, 0, R * 1.55, R * 0.42, 0, 0.05, Math.PI - 0.05); g.stroke(); g.restore(); }
}
/** 空閒時執行（避免卡住主執行緒） */
const _idleQ = [];
function requestIdle(fn) {
  _idleQ.push(fn);
  if (_idleQ.length === 1) setTimeout(_runIdle, 0);
}
function _runIdle() {
  const t0 = performance.now();
  while (_idleQ.length && performance.now() - t0 < 12) { const f = _idleQ.shift(); try { f(); } catch (e) { console.warn(e); } }
  if (_idleQ.length) setTimeout(_runIdle, 16);
}
