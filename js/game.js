'use strict';
/* =========================================================
 *  星娘防線 — game.js
 *  核心遊戲邏輯（不依賴 DOM / 3D，可在 Node 中模擬）
 *  座標：x = 欄（向右）、y = 列（向下 / 3D 的 +z）
 * ========================================================= */

const T_GROUND = 0, T_ROCK = 1, T_HAZARD = 2, T_CHASM = 3, T_SPAWN = 4, T_EXIT = 5;
const DIRS8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const AIR_H = 1.35;          // 飛行單位高度
const MUZZLE_H = 0.85;       // 塔的射擊高度
const BOSS_STUN_GUARD = 1.2; // 首領的麻痺抗性：麻痺結束後這麼多秒內不會再被麻痺（雷娜再多，首領最多兩成的時間被麻痺，不會被釘在原地）

class MinHeap {
  constructor() { this.k = []; this.v = []; }
  get size() { return this.k.length; }
  push(key, val) {
    const k = this.k, v = this.v;
    let i = k.length; k.push(key); v.push(val);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (v[p] <= val) break;
      k[i] = k[p]; v[i] = v[p]; i = p;
    }
    k[i] = key; v[i] = val;
  }
  pop() {
    const k = this.k, v = this.v;
    const topK = k[0], topV = v[0];
    const lk = k.pop(), lv = v.pop();
    if (k.length) {
      let i = 0; const n = k.length;
      for (;;) {
        const l = i * 2 + 1, r = l + 1;
        let m = i, mv = lv;
        if (l < n && v[l] < mv) { m = l; mv = v[l]; }
        if (r < n && v[r] < mv) { m = r; mv = v[r]; }
        if (m === i) break;
        k[i] = k[m]; v[i] = v[m]; i = m;
      }
      k[i] = lk; v[i] = lv;
    }
    this._v = topV;
    return topK;
  }
}

class Game {
  constructor(stageIndex, opts) {
    const st = STAGES[stageIndex];
    this.si = stageIndex; this.stage = st;
    this.diff = difficultyFor(st, opts && opts.difficulty); // 隱藏關卡固定「極限」，其他關卡用玩家選的難度
    this.terrain = new Uint8Array(COLS * ROWS);
    this.spawns = []; this.exits = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const ch = st.map[r][c];
        let t = T_GROUND;
        if (ch === '#') t = T_ROCK;
        else if (ch === '~') t = T_HAZARD;
        else if (ch === 'L') t = T_CHASM;
        else if (ch === 'S') { t = T_SPAWN; this.spawns.push({ cx: c, cy: r }); }
        else if (ch === 'E') { t = T_EXIT; this.exits.push({ cx: c, cy: r }); }
        this.terrain[r * COLS + c] = t;
      }
    }
    // 出生點朝向（朝向場內）
    for (const s of this.spawns) {
      s.dir = s.cx === 0 ? 0 : s.cy === 0 ? Math.PI / 2 : s.cx === COLS - 1 ? Math.PI : -Math.PI / 2;
    }
    this.grid = new Array(COLS * ROWS).fill(null);
    this.towers = []; this.enemies = []; this.projectiles = []; this.zones = [];
    this.money = Math.round(st.money * this.diff.money); this.lives = st.lives; this.maxLives = st.lives;
    this.score = 0; this.kills = 0; this.leaked = 0;
    this.waveIdx = 0; this.totalWaves = st.waves.length;
    this.state = 'build';
    this.time = 0; this.spawnQueue = []; this.nextId = 1;
    this.autoWave = false; this.autoTimer = 0;
    this.debug = { invincible: false, freeBuild: false };
    this.listeners = [];
    this.flow = this.computeFlow(-1);
    this.paths = this.computePaths(this.flow);
  }

  /* ---------- 事件 ---------- */
  on(fn) { this.listeners.push(fn); }
  emit(type, data) { for (const fn of this.listeners) fn(type, data || {}); }

  /* ---------- 地形 / 尋路 ---------- */
  inBounds(cx, cy) { return cx >= 0 && cy >= 0 && cx < COLS && cy < ROWS; }
  walkable(i, block) {
    if (i === block) return false;
    const t = this.terrain[i];
    return t !== T_ROCK && t !== T_CHASM && !this.grid[i];
  }
  /** Dijkstra 由星核反向計算距離場（8 方向、禁止切角） */
  computeFlow(block) {
    const N = COLS * ROWS, d = new Float64Array(N).fill(Infinity);
    const heap = new MinHeap();
    for (const e of this.exits) { const i = e.cy * COLS + e.cx; d[i] = 0; heap.push(i, 0); }
    while (heap.size) {
      const i = heap.pop(), di = heap._v;
      if (di > d[i]) continue;
      const cx = i % COLS, cy = (i / COLS) | 0;
      for (let k = 0; k < 8; k++) {
        const dx = DIRS8[k][0], dy = DIRS8[k][1], nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
        const ni = ny * COLS + nx;
        if (!this.walkable(ni, block)) continue;
        if (dx && dy && (!this.walkable(cy * COLS + nx, block) || !this.walkable(ny * COLS + cx, block))) continue;
        const nd = di + (dx && dy ? Math.SQRT2 : 1);
        if (nd < d[ni]) { d[ni] = nd; heap.push(ni, nd); }
      }
    }
    return d;
  }
  /** 依距離場選擇下一格（同值時優先保持方向、其次直走） */
  nextCell(cx, cy, flow, pdx, pdy, block) {
    if (block === undefined) block = -1;
    let best = null, bestV = Infinity, bestScore = Infinity;
    for (let k = 0; k < 8; k++) {
      const dx = DIRS8[k][0], dy = DIRS8[k][1], nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      const ni = ny * COLS + nx;
      if (!isFinite(flow[ni]) || !this.walkable(ni, block)) continue;
      if (dx && dy && (!this.walkable(cy * COLS + nx, block) || !this.walkable(ny * COLS + cx, block))) continue;
      const v = flow[ni] + (dx && dy ? Math.SQRT2 : 1);
      const score = v + (dx === pdx && dy === pdy ? -1e-4 : 0) + (dx && dy ? 1e-5 : 0);
      if (score < bestScore - 1e-7) { bestScore = score; bestV = v; best = [nx, ny]; }
    }
    if (!best || bestV >= flow[cy * COLS + cx] + 1e-3) {
      // 已在星核或無路可走
      return best && this.terrain[cy * COLS + cx] !== T_EXIT ? best : null;
    }
    return best;
  }
  computePaths(flow, block) {
    const out = [];
    for (const s of this.spawns) {
      const pts = [{ x: s.cx + 0.5, y: s.cy + 0.5 }];
      let cx = s.cx, cy = s.cy, pdx = 0, pdy = 0, guard = COLS * ROWS;
      const len = flow[s.cy * COLS + s.cx];
      if (!isFinite(len)) { out.push({ pts, len: Infinity }); continue; }
      while (this.terrain[cy * COLS + cx] !== T_EXIT && guard-- > 0) {
        const n = this.nextCell(cx, cy, flow, pdx, pdy, block);
        if (!n) break;
        pdx = n[0] - cx; pdy = n[1] - cy; cx = n[0]; cy = n[1];
        pts.push({ x: cx + 0.5, y: cy + 0.5 });
      }
      out.push({ pts, len });
    }
    return out;
  }
  straightLength() {
    let best = 0;
    for (const s of this.spawns) {
      let m = Infinity;
      for (const e of this.exits) m = Math.min(m, Math.max(Math.abs(e.cx - s.cx), Math.abs(e.cy - s.cy)));
      best = Math.max(best, m);
    }
    return best;
  }

  /* ---------- 建造 ---------- */
  canBuild(type, cx, cy) {
    if (!this.inBounds(cx, cy)) return { ok: false, reason: '超出戰場範圍' };
    const i = cy * COLS + cx, t = this.terrain[i];
    if (t === T_SPAWN) return { ok: false, reason: '出生點無法建造' };
    if (t === T_EXIT) return { ok: false, reason: '星核無法建造' };
    if (t === T_ROCK) return { ok: false, reason: '岩石無法建造' };
    if (t === T_CHASM) return { ok: false, reason: (this.stage.theme.chasmName || '熔岩裂谷') + '無法建造' };
    if (t === T_HAZARD) return { ok: false, reason: '此地形無法建造' };
    if (this.grid[i]) return { ok: false, reason: '這裡已經有建築了' };
    for (const e of this.enemies) {
      if (e.dead || e.flying) continue;
      if ((Math.floor(e.x) === cx && Math.floor(e.y) === cy) || (e.tcx === cx && e.tcy === cy)) {
        return { ok: false, reason: '怪物正在此處' };
      }
    }
    const flow = this.computeFlow(i);
    for (const s of this.spawns) {
      if (!isFinite(flow[s.cy * COLS + s.cx])) return { ok: false, reason: '不可完全封鎖道路！', block: true, flow };
    }
    for (const e of this.enemies) {
      if (e.dead || e.flying) continue;
      if (!isFinite(flow[e.cy * COLS + e.cx]) || !isFinite(flow[e.tcy * COLS + e.tcx])) {
        return { ok: false, reason: '這樣會困住場上的怪物', block: true, flow };
      }
    }
    const cost = TOWERS[type].levels[0].cost;
    if (!this.debug.freeBuild && this.money < cost) return { ok: false, reason: '晶礦不足', money: true, flow, pathOk: true };
    return { ok: true, flow };
  }
  build(type, cx, cy) {
    const chk = this.canBuild(type, cx, cy);
    if (!chk.ok) { this.emit('buildFail', chk); return null; }
    const def = TOWERS[type], cost = def.levels[0].cost;
    if (!this.debug.freeBuild) this.money -= cost;
    const t = {
      id: this.nextId++, type, def, lv: 0, cx, cy, x: cx + 0.5, y: cy + 0.5,
      cool: 0.2, aim: Math.PI / 2, invested: cost, fullRefund: this.state === 'build',
      targetMode: 'first', kills: 0, dmgDealt: 0, fire: 0, acidT: 0, frosted: false,
      buff: null, born: this.time, st: {}, focus: null, // focus：玩家鎖定的敵人編號
    };
    this.towers.push(t);
    this.grid[cy * COLS + cx] = t;
    this.flow = chk.flow;
    this.paths = this.computePaths(this.flow);
    this.recomputeBuffs();
    this.emit('build', { tower: t });
    return t;
  }
  upgradeCost(t) { const L = t.def.levels; return t.lv + 1 < L.length ? L[t.lv + 1].cost : 0; }
  upgrade(t) {
    const cost = this.upgradeCost(t);
    if (!cost) return false;
    if (!this.debug.freeBuild && this.money < cost) { this.emit('buildFail', { reason: '晶礦不足', money: true }); return false; }
    if (!this.debug.freeBuild) this.money -= cost;
    t.lv++; t.invested += cost;
    this.recomputeBuffs();
    this.emit('upgrade', { tower: t });
    return true;
  }
  sell(t) {
    const refund = towerSellValue(t);
    this.money += refund;
    this.towers = this.towers.filter(x => x !== t);
    this.grid[t.cy * COLS + t.cx] = null;
    this.flow = this.computeFlow(-1);
    this.paths = this.computePaths(this.flow);
    this.recomputeBuffs();
    this.emit('sell', { tower: t, refund });
    return refund;
  }
  recomputeBuffs() {
    const novas = this.towers.filter(t => t.def.support);
    for (const t of this.towers) {
      t.buff = null;
      if (t.def.support || t.def.wall) continue;
      let b = null;
      for (const n of novas) {
        const L = n.def.levels[n.lv];
        if (dist2(t.x, t.y, n.x, n.y) <= L.aura * L.aura + 1e-6) {
          if (!b || L.buffDmg > b.dmg) b = { dmg: L.buffDmg, rate: L.buffRate || 0, range: L.buffRange || 0, src: n };
        }
      }
      t.buff = b;
    }
  }
  /** 目前（含增益 / 減益）的塔數值 */
  stats(t) {
    const base = t.def.levels[t.lv], s = t.st;
    for (const k in base) s[k] = base[k];
    if (t.buff) {
      s.dmg = base.dmg * (1 + t.buff.dmg);
      s.rate = base.rate * (1 + t.buff.rate);
      s.range = base.range * (1 + t.buff.range);
    }
    if (t.acidT > 0) s.rate *= 0.6;
    if (t.frosted) s.rate *= 0.7;
    return s;
  }

  /* ---------- 波次 ---------- */
  canStartWave() {
    return this.waveIdx < this.totalWaves &&
      (this.state === 'build' || (this.state === 'wave' && this.spawnQueue.length === 0));
  }
  startWave() {
    if (!this.canStartWave()) return false;
    const early = this.state === 'wave' && this.enemies.some(e => !e.dead);
    let bonus = 0;
    if (early) { bonus = Math.round((5 + this.waveIdx * 2) * this.stage.rewardMul); this.money += bonus; }
    const w = this.stage.waves[this.waveIdx];
    let rot = this.waveIdx, eliteAcc = 0.5;
    const eliteRate = this.diffAt(this.waveIdx).elite;
    for (const g of w) {
      const n = this.groupCount(g, this.waveIdx);
      // 數量變多時，整組出完的時間不變（更密集）
      const iv = n > 1 && g.count > 1 ? g.interval * (g.count - 1) / (n - 1) : g.interval;
      for (let k = 0; k < n; k++) {
        const sp = g.spawn >= 0 ? g.spawn % this.spawns.length : (rot++ % this.spawns.length);
        // 精英平均分布在整波裡（不用亂數，每次玩都一樣）
        let elite = false;
        if (eliteRate && !ENEMIES[g.type].boss) { eliteAcc += eliteRate; if (eliteAcc >= 1) { eliteAcc -= 1; elite = true; } }
        this.spawnQueue.push({ at: this.time + g.delay + k * iv, type: g.type, spawn: sp, wave: this.waveIdx, elite });
      }
    }
    this.spawnQueue.sort((a, b) => a.at - b.at);
    for (const t of this.towers) t.fullRefund = false;
    this.waveIdx++;
    this.state = 'wave';
    this.autoTimer = 0;
    this.emit('waveStart', { idx: this.waveIdx, early, bonus });
    return true;
  }

  /** 第 w 波（0 起算）在目前難度下的怪物生命倍率、數量倍率與精英比例（困難模式逐波進化） */
  diffAt(w) {
    const d = this.diff, ev = d.evolve;
    if (!ev) return { hp: d.hp, count: 1, elite: 0 };
    return { hp: d.hp * (1 + ev.hp * w), count: 1 + Math.min(ev.countMax, ev.count * w), elite: Math.min(ev.eliteMax, ev.elite * w) };
  }
  /** 這一組在第 w 波實際出幾隻（首領不變） */
  groupCount(g, w) {
    const m = this.diffAt(w).count;
    return m === 1 || ENEMIES[g.type].boss ? g.count : Math.max(1, Math.round(g.count * m));
  }
  /** 精英個體（困難以上）：生命、護盾、護甲、體型、擊殺獎勵依 ELITE 加成 */
  makeElite(e) {
    e.elite = true;
    e.hp = e.maxHp = Math.round(e.maxHp * ELITE.hp);
    if (e.shieldMax) { e.shieldMax *= ELITE.hp; e.shield = e.shieldMax; }
    e.armor += ELITE.armor;
    e.size *= ELITE.size;
    e.reward = Math.round(e.reward * ELITE.reward);
  }

  /* ---------- 怪物 ---------- */
  makeEnemy(type, x, y, waveIdx) {
    const def = ENEMIES[type], hp = enemyHp(this.stage, type, waveIdx, this.diffAt(waveIdx).hp);
    const e = {
      id: this.nextId++, type, def, x, y, cx: Math.floor(x), cy: Math.floor(y), tcx: Math.floor(x), tcy: Math.floor(y),
      pdx: 0, pdy: 0, hp, maxHp: hp, armor: def.armor, baseSpeed: def.speed * (this.diff.speed || 1), size: def.size,
      flying: !!def.flying, boss: !!def.boss, reward: enemyReward(this.stage, type), lives: def.lives,
      heading: 0, slowT: 0, slowAmt: 0, stunT: 0, stunGuard: 0, hitT: 0, regen: def.regen || 0,
      cloak: !!def.cloak, detected: false, animT: Math.random() * 10, dead: false, leaked: false,
      remain: 999, wave: waveIdx, moveSpd: 0, born: this.time,
    };
    if (def.shield) { e.shieldMax = hp * def.shield.frac; e.shield = e.shieldMax; e.shieldT = 0; }
    if (def.burrow) { e.burrowT = def.burrow.every; e.burrowed = false; }
    if (def.spawner) e.spawnT = def.spawner.every;
    if (def.segments) e.trail = [];
    if (def.dash) { e.dashT = 1.5 + Math.random() * 2; e.dashing = 0; }
    return e;
  }
  spawnEnemy(type, spawnIdx, waveIdx) {
    const sp = this.spawns[spawnIdx];
    const e = this.makeEnemy(type, sp.cx + 0.5, sp.cy + 0.5, waveIdx);
    e.heading = sp.dir;
    e.spawnIdx = spawnIdx;
    if (e.flying) {
      let best = null, bd = Infinity;
      for (const ex of this.exits) { const d = dist(e.x, e.y, ex.cx + 0.5, ex.cy + 0.5); if (d < bd) { bd = d; best = ex; } }
      e.ax0 = e.x; e.ay0 = e.y; e.ax1 = best.cx + 0.5; e.ay1 = best.cy + 0.5; e.alen = Math.max(0.1, bd); e.aprog = 0;
      e.wob = Math.random() * TAU;
      e.heading = Math.atan2(e.ay1 - e.ay0, e.ax1 - e.ax0);
    } else {
      this.advanceTarget(e);
    }
    this.enemies.push(e);
    this.emit('spawn', { enemy: e });
    return e;
  }
  spawnChild(type, parent) {
    const jx = (Math.random() - 0.5) * 0.4, jy = (Math.random() - 0.5) * 0.4;
    const e = this.makeEnemy(type, parent.x + jx, parent.y + jy, parent.wave);
    e.cx = parent.cx; e.cy = parent.cy; e.tcx = parent.tcx; e.tcy = parent.tcy;
    e.pdx = parent.pdx; e.pdy = parent.pdy; e.heading = parent.heading + (Math.random() - 0.5);
    e.reward = Math.max(1, Math.round(e.reward));
    this.enemies.push(e);
    this.emit('spawn', { enemy: e, child: true, parent });
    return e;
  }
  advanceTarget(e) {
    const n = this.nextCell(e.cx, e.cy, this.flow, e.pdx, e.pdy);
    if (n) { e.pdx = n[0] - e.cx; e.pdy = n[1] - e.cy; e.tcx = n[0]; e.tcy = n[1]; }
  }
  /** 麻痺 sec 秒（雷娜 Lv3 的連鎖閃電；新的一擊把時間重新算，不會疊加）。
   *  首領有抗性：麻痺結束後 BOSS_STUN_GUARD 秒內不會再被麻痺——以前每一擊都重新麻痺，雷娜一多首領幾乎被釘在原地
   *  （8 座 Lv3 雷娜時，範圍內 98% 的時間被麻痺；現在不管幾座，最多約兩成） */
  stun(e, sec) {
    if (e.boss) {
      if (e.stunGuard > 0) return;
      e.stunGuard = sec + BOSS_STUN_GUARD;
    }
    e.stunT = Math.max(e.stunT, sec);
  }
  speedMul(e) {
    if (e.stunT > 0) return 0;
    let m = 1;
    if (e.slowT > 0) m *= 1 - e.slowAmt;
    if (e.dashing > 0) m *= 2.0;
    if (e.enraged) m *= e.def.enrage.speed;
    return m;
  }
  updateEnemy(e, dt) {
    e.animT += dt;
    if (e.slowT > 0) e.slowT -= dt;
    if (e.stunT > 0) e.stunT -= dt;
    if (e.stunGuard > 0) e.stunGuard -= dt;
    if (e.hitT > 0) e.hitT -= dt;
    if (e.regen && e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * e.regen * dt);
    const def = e.def;
    if (def.dash) {
      if (e.dashing > 0) e.dashing -= dt;
      else if ((e.dashT -= dt) <= 0) { e.dashing = 0.5; e.dashT = 3 + Math.random() * 2; this.emit('dash', { enemy: e }); }
    }
    if (def.burrow) {
      e.burrowT -= dt;
      if (e.burrowT <= 0) {
        e.burrowed = !e.burrowed;
        e.burrowT = e.burrowed ? def.burrow.dur : def.burrow.every;
        this.emit('burrow', { enemy: e, on: e.burrowed });
      }
    }
    if (def.spawner) {
      e.spawnT -= dt;
      if (e.spawnT <= 0) {
        e.spawnT = def.spawner.every;
        for (let k = 0; k < def.spawner.count; k++) this.spawnChild(def.spawner.type, e);
        this.emit('brood', { enemy: e });
      }
    }
    if (e.shieldMax) {
      e.shieldT += dt;
      if (e.shieldT > def.shield.delay && e.shield < e.shieldMax) e.shield = Math.min(e.shieldMax, e.shield + e.shieldMax * def.shield.rate * dt);
    }
    if (def.enrage && !e.enraged && e.hp / e.maxHp < def.enrage.below) { e.enraged = true; this.emit('enrage', { enemy: e }); }

    const ox = e.x, oy = e.y;
    if (e.flying) this.updateAir(e, dt); else this.updateGround(e, dt);
    if (e.dead) return;
    const moved = Math.hypot(e.x - ox, e.y - oy);
    e.moveSpd = dt > 0 ? moved / dt : 0;
    e.walk = (e.walk || 0) + moved;
    if (e.trail) {
      const last = e.trail[e.trail.length - 1];
      if (!last || Math.hypot(last.x - e.x, last.y - e.y) > 0.08) {
        e.trail.push({ x: e.x, y: e.y });
        if (e.trail.length > 160) e.trail.shift();
      }
    }
  }
  updateGround(e, dt) {
    let step = e.baseSpeed * this.speedMul(e) * dt, guard = 4;
    while (step > 1e-6 && guard-- > 0) {
      const tx = e.tcx + 0.5, ty = e.tcy + 0.5;
      const dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy);
      if (d <= step) {
        e.x = tx; e.y = ty; step -= d; e.cx = e.tcx; e.cy = e.tcy;
        if (this.terrain[e.cy * COLS + e.cx] === T_EXIT) { this.leak(e); return; }
        this.advanceTarget(e);
        if (e.tcx === e.cx && e.tcy === e.cy) break;
      } else {
        e.x += (dx / d) * step; e.y += (dy / d) * step; step = 0;
        e.heading = angLerp(e.heading, Math.atan2(dy, dx), Math.min(1, dt * 10));
      }
    }
    e.remain = this.flow[e.tcy * COLS + e.tcx] + Math.hypot(e.tcx + 0.5 - e.x, e.tcy + 0.5 - e.y);
  }
  updateAir(e, dt) {
    e.aprog += (e.baseSpeed * this.speedMul(e) * dt) / e.alen;
    if (e.aprog >= 1) { this.leak(e); return; }
    const k = e.aprog;
    const bx = lerp(e.ax0, e.ax1, k), by = lerp(e.ay0, e.ay1, k);
    const nx = -(e.ay1 - e.ay0) / e.alen, ny = (e.ax1 - e.ax0) / e.alen;
    const w = Math.sin(k * Math.PI) * Math.sin(this.time * 1.1 + e.wob) * 0.55;
    const px = bx + nx * w, py = by + ny * w;
    const h = Math.atan2(py - e.y, px - e.x);
    if (Math.abs(px - e.x) + Math.abs(py - e.y) > 1e-5) e.heading = angLerp(e.heading, h, Math.min(1, dt * 6));
    e.x = px; e.y = py;
    e.remain = (1 - k) * e.alen;
  }
  damage(e, amount, opts) {
    if (e.dead || e.burrowed) return 0;
    let dmg = amount;
    if (!(opts && opts.armorPierce)) dmg = Math.max(amount - e.armor, amount * 0.25);
    if (e.shieldMax && e.shield > 0) {
      const a = Math.min(e.shield, dmg);
      e.shield -= a; dmg -= a; e.shieldT = 0;
      if (e.shield <= 0) this.emit('shieldBreak', { enemy: e });
    }
    e.hp -= dmg;
    e.hitT = 0.1;
    if (opts && opts.src) opts.src.dmgDealt += dmg;
    if (e.hp <= 0) this.kill(e, opts && opts.src);
    return dmg;
  }
  kill(e, src) {
    if (e.dead) return;
    e.dead = true;
    this.kills++;
    this.money += e.reward;
    this.score += e.reward * 10;
    if (src) src.kills++;
    this.emit('kill', { enemy: e });
    const so = e.def.spawnOnDeath;
    if (so) for (let k = 0; k < so.count; k++) this.spawnChild(so.type, e);
    if (e.def.acid) {
      for (const t of this.towers) if (!t.def.wall && dist2(t.x, t.y, e.x, e.y) <= 1.3 * 1.3) t.acidT = 2.5;
      this.emit('acid', { x: e.x, y: e.y });
    }
  }
  leak(e) {
    if (e.dead) return;
    e.dead = true; e.leaked = true;
    this.leaked++;
    if (!this.debug.invincible) this.lives -= e.lives;
    this.emit('leak', { enemy: e });
    if (this.lives <= 0) {
      this.lives = 0;
      this.state = 'lost';
      this.emit('lost', {});
    }
  }

  /* ---------- 塔的攻擊 ---------- */
  canTarget(t, e) {
    if (e.dead || e.burrowed) return false;
    if (e.flying ? !t.def.hits.air : !t.def.hits.ground) return false;
    if (e.cloak && !e.detected) return false;
    return true;
  }
  targetValue(t, e, d2) {
    switch (t.targetMode) {
      case 'last': return -e.remain;
      case 'strong': return -(e.hp + (e.shield || 0));
      case 'close': return d2;
      default: return e.remain;
    }
  }
  inRange(t, s, e) {
    const r = s.range + e.size * 0.5;
    return dist2(t.x, t.y, e.x, e.y) <= r * r;
  }
  /** 這座塔能不能攻擊這一類敵人（空中 / 地面），鎖定前檢查 */
  canHitKind(t, e) { return !t.def.wall && !t.def.support && !!(e.flying ? t.def.hits.air : t.def.hits.ground); }
  /** 玩家鎖定的敵人（還活著才算；死掉或抵達星核就自動解除） */
  focusOf(t) {
    if (t.focus == null) return null;
    const f = this.enemies.find(e => e.id === t.focus && !e.dead);
    if (!f) t.focus = null;
    return f || null;
  }
  /** 鎖定目標：射程內時一定先打它（鑽地、未被偵測時暫時改打別隻）。e = null 解除鎖定 */
  setFocus(t, e) {
    if (!t || (e && !this.canHitKind(t, e))) return false;
    t.focus = e ? e.id : null;
    this.emit('focus', { tower: t, enemy: e || null });
    return true;
  }
  /** 鎖定的敵人現在打得到嗎（打得到才回傳） */
  focusInRange(t, s) {
    const f = this.focusOf(t);
    return f && this.canTarget(t, f) && this.inRange(t, s, f) ? f : null;
  }
  findTargets(t, s, n) {
    const lock = this.focusInRange(t, s);
    const res = [];
    for (const e of this.enemies) {
      if (e === lock || !this.canTarget(t, e)) continue;
      const d2 = dist2(t.x, t.y, e.x, e.y), r = s.range + e.size * 0.5;
      if (d2 > r * r) continue;
      res.push({ e, v: this.targetValue(t, e, d2) });
    }
    res.sort((a, b) => a.v - b.v);
    const out = res.slice(0, lock ? n - 1 : n).map(o => o.e);
    if (lock) out.unshift(lock);
    return out;
  }
  findTarget(t, s) {
    const lock = this.focusInRange(t, s);
    if (lock) return lock;
    let best = null, bv = Infinity;
    for (const e of this.enemies) {
      if (!this.canTarget(t, e)) continue;
      const d2 = dist2(t.x, t.y, e.x, e.y), r = s.range + e.size * 0.5;
      if (d2 > r * r) continue;
      const v = this.targetValue(t, e, d2);
      if (v < bv) { bv = v; best = e; }
    }
    return best;
  }
  updateTowers(dt) {
    // 偵測隱形
    for (const e of this.enemies) {
      if (!e.cloak) continue;
      e.detected = false;
      for (const t of this.towers) {
        const L = t.def.levels[t.lv];
        if (L.detect && dist2(t.x, t.y, e.x, e.y) <= L.detect * L.detect) { e.detected = true; break; }
      }
    }
    // 寒氣光環
    const auras = this.enemies.filter(e => e.def.frostAura && !e.dead);
    for (const t of this.towers) {
      t.frosted = false;
      for (const a of auras) {
        const r = a.def.frostAura.radius;
        if (dist2(t.x, t.y, a.x, a.y) <= r * r) { t.frosted = true; break; }
      }
    }
    for (const t of this.towers) {
      if (t.def.wall) continue;
      if (t.fire > 0) t.fire = Math.max(0, t.fire - dt * 4);
      if (t.acidT > 0) t.acidT -= dt;
      if (t.def.support) continue;
      const s = this.stats(t);
      if (t.cool > 0) t.cool -= dt;
      const target = this.findTarget(t, s);
      if (target) {
        const a = Math.atan2(target.y - t.y, target.x - t.x);
        t.aim = angLerp(t.aim, a, Math.min(1, dt * 14));
        if (t.cool <= 0) {
          this.fire(t, target, s);
          t.cool += 1 / s.rate;
          if (t.cool < 0) t.cool = 1 / s.rate;
          t.fire = 1;
        }
      } else {
        t.aim = angLerp(t.aim, Math.PI / 2, Math.min(1, dt * 1.2));
        if (t.cool < 0) t.cool = 0;
      }
    }
  }
  /**
   * 槍口：子彈、雷射、閃電、飛彈從少女武器的位置發出。t.def.muzzle[等級] 是 3D 模型量出來的槍口
   * （[側向, 高度, 前方]，世界單位 = 格；girls3d.js 的 weaponMuzzles），依塔面向的方向（t.aim）轉；好幾個槍口的武器輪流用（k）。
   * 沒有資料（例如 Node 的平衡模擬器沒有載入 3D 模型）就從塔的正中央
   */
  muzzle(t, k) {
    const M = t.def.muzzle && t.def.muzzle[t.lv];
    if (!M || !M.length) return { x: t.x, y: t.y, z: MUZZLE_H };
    const m = M[(k || 0) % M.length], dx = Math.cos(t.aim), dy = Math.sin(t.aim);
    return { x: t.x + m[0] * dy + m[2] * dx, y: t.y - m[0] * dx + m[2] * dy, z: m[1] };
  }
  fire(t, target, s) {
    const kind = t.def.proj;
    const tz = e => (e.flying ? AIR_H : e.size * 0.8);
    const n0 = t.shots = (t.shots || 0) + 1; // 第幾發：有好幾個槍口的武器輪流用
    const at = this.muzzle(t, n0);
    if (kind === 'star' || kind === 'ice') {
      const list = s.multi ? this.findTargets(t, s, s.multi) : [target];
      if (s.multi && list.length < s.multi) while (list.length < s.multi) list.push(target);
      list.forEach((tg, k) => {
        const o = k ? this.muzzle(t, n0 + k) : at;
        this.projectiles.push({
          kind, x: o.x, y: o.y, z: o.z, tx: tg.x, ty: tg.y, tz: tz(tg), target: tg,
          speed: kind === 'star' ? 10 : 8, dmg: s.dmg, src: t, life: 3, side: k,
          slow: s.slow, slowDur: s.slowDur, splash: s.splash,
        });
      });
    } else if (kind === 'shell') {
      const dur = 0.8;
      let lx = target.x, ly = target.y;
      if (!target.flying) {
        const sp = target.baseSpeed * this.speedMul(target) * dur * 0.85;
        const dx = target.tcx + 0.5 - target.x, dy = target.tcy + 0.5 - target.y, d = Math.hypot(dx, dy);
        if (d > 1e-3) { const m = Math.min(sp, d + 0.4); lx += (dx / d) * m; ly += (dy / d) * m; }
      }
      this.projectiles.push({ kind, x: at.x, y: at.y, z: at.z, x0: at.x, y0: at.y, z0: at.z, x1: lx, y1: ly, t: 0, dur, dmg: s.dmg, splash: s.splash, burn: s.burn, src: t });
    } else if (kind === 'missile') {
      const list = this.findTargets(t, s, s.missiles);
      while (list.length < s.missiles) list.push(target);
      list.forEach((tg, k) => {
        const side = (k - (s.missiles - 1) / 2) * 1.2 + (Math.random() - 0.5) * 0.4;
        const a = t.aim + Math.PI / 2 * Math.sign(side || 1), o = k ? this.muzzle(t, n0 + k) : at;
        this.projectiles.push({
          kind, x: o.x, y: o.y, z: o.z, target: tg, tx: tg.x, ty: tg.y, tz: tz(tg),
          vx: Math.cos(a) * 1.4 * Math.abs(side || 0.5), vy: Math.sin(a) * 1.4 * Math.abs(side || 0.5), vz: 2.4,
          speed: 3, dmg: s.dmg, splash: s.splash, src: t, life: 4, delay: k * 0.07,
        });
      });
    } else if (kind === 'rail') {
      this.fireRail(t, target, s, at);
    } else if (kind === 'chain') {
      this.fireChain(t, target, s, at);
    }
    this.emit('fire', { tower: t, target, kind, at });
  }
  fireRail(t, target, s, at) {
    const dx = target.x - t.x, dy = target.y - t.y, d = Math.hypot(dx, dy) || 1;
    const ux = dx / d, uy = dy / d, L = s.range + 0.6;
    const hits = [];
    for (const e of this.enemies) {
      if (!this.canTarget(t, e)) continue;
      const rx = e.x - t.x, ry = e.y - t.y, along = rx * ux + ry * uy;
      if (along < 0 || along > L) continue;
      const perp = Math.abs(rx * uy - ry * ux);
      if (perp <= e.size * 0.6 + 0.12 || e === target) hits.push({ e, along });
    }
    hits.sort((a, b) => a.along - b.along);
    const n = Math.max(1, s.pierce || 1);
    let use = hits.slice(0, n);
    if (!use.some(h => h.e === target)) use = [{ e: target, along: d }].concat(use.slice(0, n - 1));
    let endAlong = n > 1 ? L : d;
    for (const h of use) this.damage(h.e, s.dmg, { armorPierce: true, src: t });
    if (n === 1) endAlong = use[0].along;
    this.emit('rail', {
      tower: t, x0: at ? at.x : t.x, y0: at ? at.y : t.y, z0: at ? at.z : MUZZLE_H, x1: t.x + ux * endAlong, y1: t.y + uy * endAlong,
      z1: target.flying ? AIR_H : target.size * 0.8, hits: use.map(h => h.e),
    });
  }
  fireChain(t, target, s, at) {
    const pts = [at ? { x: at.x, y: at.y, z: at.z } : { x: t.x, y: t.y, z: MUZZLE_H + 0.15 }];
    const hit = new Set();
    let cur = target, dmg = s.dmg;
    for (let i = 0; i < s.chain && cur; i++) {
      hit.add(cur);
      pts.push({ x: cur.x, y: cur.y, z: cur.flying ? AIR_H : cur.size * 0.8 });
      if (s.stun) this.stun(cur, s.stun);
      this.damage(cur, dmg, { src: t });
      dmg *= 0.8;
      let nb = null, nd = 1.8 * 1.8;
      for (const e of this.enemies) {
        if (hit.has(e) || !this.canTarget(t, e)) continue;
        const d2 = dist2(cur.x, cur.y, e.x, e.y);
        if (d2 < nd) { nd = d2; nb = e; }
      }
      cur = nb;
    }
    this.emit('chain', { tower: t, pts });
  }
  updateProjectiles(dt) {
    for (const p of this.projectiles) {
      if (p.dead) continue;
      if (p.kind === 'shell') {
        p.t += dt;
        const k = Math.min(1, p.t / p.dur);
        p.x = lerp(p.x0, p.x1, k); p.y = lerp(p.y0, p.y1, k);
        p.z = lerp(p.z0 === undefined ? MUZZLE_H : p.z0, 0.1, k) + Math.sin(k * Math.PI) * 2.0;
        if (k >= 1) {
          p.dead = true;
          for (const e of this.enemies) {
            if (e.dead || e.flying || e.burrowed) continue;
            const d = dist(p.x, p.y, e.x, e.y);
            if (d <= p.splash + e.size * 0.4) this.damage(e, p.dmg * (1 - 0.45 * Math.min(1, d / p.splash)), { src: p.src });
          }
          if (p.burn) this.zones.push({ kind: 'fire', x: p.x, y: p.y, r: p.splash * 0.75, dps: p.dmg * p.burn, t: 2.5, max: 2.5, src: p.src });
          this.emit('explode', { x: p.x, y: p.y, r: p.splash, kind: 'shell', burn: !!p.burn });
        }
        continue;
      }
      if (p.delay > 0) { p.delay -= dt; continue; }
      const tg = p.target;
      if (tg && !tg.dead) { p.tx = tg.x; p.ty = tg.y; p.tz = tg.flying ? AIR_H : tg.size * 0.8; }
      const dx = p.tx - p.x, dy = p.ty - p.y, dz = p.tz - p.z;
      const d = Math.hypot(dx, dy, dz) || 1e-6;
      if (p.kind === 'missile') {
        p.speed = Math.min(13, p.speed + dt * 16);
        const turn = Math.min(1, dt * 7);
        p.vx = lerp(p.vx, (dx / d) * p.speed, turn);
        p.vy = lerp(p.vy, (dy / d) * p.speed, turn);
        p.vz = lerp(p.vz, (dz / d) * p.speed, turn);
        const vm = Math.hypot(p.vx, p.vy, p.vz) || 1;
        const stepLen = vm * dt;
        if (d <= stepLen + 0.18) { this.projHit(p, tg); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      } else {
        const stepLen = p.speed * dt;
        if (d <= stepLen + 0.12) { this.projHit(p, tg); continue; }
        p.x += (dx / d) * stepLen; p.y += (dy / d) * stepLen; p.z += (dz / d) * stepLen;
      }
      p.life -= dt;
      if (p.life <= 0) p.dead = true;
    }
    if (this.projectiles.some(p => p.dead)) this.projectiles = this.projectiles.filter(p => !p.dead);
  }
  projHit(p, tg) {
    p.dead = true;
    p.x = p.tx; p.y = p.ty; p.z = p.tz;
    const alive = tg && !tg.dead;
    if (p.kind === 'star') {
      if (alive) this.damage(tg, p.dmg, { src: p.src });
      this.emit('projHit', { kind: 'star', x: p.x, y: p.y, z: p.z });
    } else if (p.kind === 'ice') {
      const slowE = e => {
        if (e.dead) return;
        if (p.slow >= e.slowAmt || e.slowT <= 0) e.slowAmt = p.slow;
        e.slowT = Math.max(e.slowT, p.slowDur);
      };
      if (alive) { slowE(tg); this.damage(tg, p.dmg, { src: p.src }); }
      if (p.splash) {
        for (const e of this.enemies) {
          if (e === tg || e.dead || !this.canTarget(p.src, e)) continue;
          if (dist2(e.x, e.y, p.x, p.y) <= p.splash * p.splash) { slowE(e); this.damage(e, p.dmg * 0.5, { src: p.src }); }
        }
      }
      this.emit('projHit', { kind: 'ice', x: p.x, y: p.y, z: p.z, splash: p.splash || 0 });
    } else if (p.kind === 'missile') {
      if (alive) this.damage(tg, p.dmg, { src: p.src });
      for (const e of this.enemies) {
        if (e === tg || e.dead || !e.flying) continue;
        if (dist2(e.x, e.y, p.x, p.y) <= p.splash * p.splash) this.damage(e, p.dmg * 0.5, { src: p.src });
      }
      this.emit('explode', { x: p.x, y: p.y, z: p.z, r: p.splash, kind: 'missile' });
    }
  }
  updateZones(dt) {
    for (const z of this.zones) {
      z.t -= dt;
      for (const e of this.enemies) {
        if (e.dead || e.flying || e.burrowed) continue;
        if (dist2(e.x, e.y, z.x, z.y) <= z.r * z.r) this.damage(e, z.dps * dt, { armorPierce: true, src: z.src });
      }
    }
    if (this.zones.some(z => z.t <= 0)) this.zones = this.zones.filter(z => z.t > 0);
  }

  /* ---------- 主更新 ---------- */
  update(dt) {
    if (this.state === 'won' || this.state === 'lost') return;
    this.time += dt;
    while (this.spawnQueue.length && this.spawnQueue[0].at <= this.time) {
      const s = this.spawnQueue.shift();
      const e = this.spawnEnemy(s.type, s.spawn, s.wave);
      if (s.elite) this.makeElite(e);
    }
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.dead) this.updateEnemy(e, dt);
      if (this.state === 'lost') return;
    }
    this.updateTowers(dt);
    this.updateProjectiles(dt);
    this.updateZones(dt);
    if (this.enemies.some(e => e.dead)) this.enemies = this.enemies.filter(e => !e.dead);

    if (this.state === 'wave' && this.spawnQueue.length === 0 && this.enemies.length === 0) {
      if (this.waveIdx >= this.totalWaves) {
        this.state = 'won';
        this.score += this.lives * 100;
        this.emit('won', {});
      } else {
        this.state = 'build';
        const bonus = waveClearBonus(this.stage, this.waveIdx - 1);
        this.money += bonus;
        this.emit('waveClear', { idx: this.waveIdx, bonus });
        if (this.autoWave) this.autoTimer = 4;
      }
    }
    if (this.state === 'build' && this.autoWave && this.autoTimer > 0) {
      this.autoTimer -= dt;
      if (this.autoTimer <= 0) this.startWave();
    }
  }
  stars() {
    if (this.state !== 'won') return 0;
    const f = this.lives / this.maxLives;
    return f >= 0.9 ? 3 : f >= 0.5 ? 2 : 1;
  }
  bossEnemy() { return this.enemies.find(e => e.boss && !e.dead) || null; }
}
