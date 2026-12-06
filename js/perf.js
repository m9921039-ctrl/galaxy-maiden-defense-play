'use strict';
/* =========================================================
 *  星娘防線 — perf.js
 *  效能測試實驗室（工程模式「除錯・效能」可執行）
 *  每幀拆解：模擬 / CPU 渲染提交 / GPU 等待（以 readPixels 強制同步，不受垂直同步限制）
 * ========================================================= */
const PerfLab = {
  running: false,
  sleep(ms) { return new Promise(r => setTimeout(r, ms)); },
  gpuSync(view) {
    const gl = view.renderer.getContext();
    if (!this._px) this._px = new Uint8Array(4);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, this._px);
  },
  /** 建立測試場景 */
  setupScene(name) {
    const app = App;
    if (name === 'menu') {
      if (app.game) app.game.listeners = [];
      app.game = null;
      app.view.setMenu();
      app.screen = 'menu';
      UI.showScreen('menu');
      return null;
    }
    const si = name === 'heavy' ? 5 : 0;
    app.demo(si, name === 'heavy' ? 3 : 3);
    const g = app.game;
    g.autoWave = false; // 場景要固定：量測途中不自動開下一波
    if (name === 'heavy') {
      const types = stageRoster(si).filter(t => !ENEMIES[t].boss && !ENEMIES[t].spawned);
      for (let i = 0; i < 150; i++) {
        const e = g.spawnEnemy(types[i % types.length], i % g.spawns.length, 6);
        e.x = clamp(e.x + Math.random() * 7, 0.5, COLS - 0.5);
        e.y = clamp(e.y + (Math.random() - 0.5) * 9, 0.5, ROWS - 0.5);
      }
      g.spawnEnemy('matriarch', 0, 14);
      g.debug.invincible = true;
    }
    // 讓單位散開
    for (let i = 0; i < (name === 'heavy' ? 120 : 420); i++) g.update(1 / 60);
    return g;
  },
  stat(arr) {
    const s = arr.slice().sort((a, b) => a - b);
    const avg = s.reduce((a, b) => a + b, 0) / s.length;
    return { avg, p95: s[Math.min(s.length - 1, Math.floor(s.length * 0.95))], max: s[s.length - 1] };
  },
  async run(opt) {
    if (this.running) return null;
    this.running = true;
    opt = Object.assign({ levels: [4, 3, 2, 1, 0], scenes: ['menu', 'light', 'heavy'], frames: 80, warm: 20 }, opt || {});
    const app = App, view = app.view, info = view.renderer.info;
    const savedAuto = Quality.auto, savedLevel = Quality.level;
    app.halt = true;
    Quality.setAuto(false);
    const gl = view.renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const out = { gpu: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER), size: `${view.W}x${view.H}@${view.renderer.getPixelRatio()}`, rows: [] };
    try {
      for (const lv of opt.levels) {
        Quality.apply(lv, 'perf');
        await this.sleep(30);
        for (const scene of opt.scenes) {
          const tLoad = performance.now();
          const g = this.setupScene(scene);
          const loadMs = performance.now() - tLoad;
          info.autoReset = false;
          // 先畫一幀讓需要的網格排入背景建立，再一次執行完（量測的是該畫質真正的網格）
          view.render(1 / 60, 1 / 60, UI.st);
          while (_idleQ.length) { const f = _idleQ.shift(); try { f(); } catch (e) { console.warn(e); } }
          // 暖機（含模板建立與著色器編譯）
          let firstMs = 0, warmMax = 0;
          const prog0 = info.programs ? info.programs.length : 0;
          for (let i = 0; i < opt.warm; i++) {
            const t0 = performance.now();
            if (g) g.update(1 / 60);
            view.render(1 / 60, 1 / 60, UI.st);
            this.gpuSync(view);
            const ms = performance.now() - t0;
            if (i === 0) firstMs = ms; else warmMax = Math.max(warmMax, ms);
          }
          const sim = [], cpu = [], gpu = [], tot = [];
          let calls = 0, tris = 0;
          for (let i = 0; i < opt.frames; i++) {
            info.reset();
            const t0 = performance.now();
            if (g) g.update(1 / 60);
            const t1 = performance.now();
            view.render(1 / 60, 1 / 60, UI.st);
            const t2 = performance.now();
            this.gpuSync(view);
            const t3 = performance.now();
            sim.push(t1 - t0); cpu.push(t2 - t1); gpu.push(t3 - t2); tot.push(t3 - t0);
            calls += info.render.calls; tris += info.render.triangles;
          }
          info.autoReset = true;
          const T = this.stat(tot);
          out.rows.push({
            q: QUALITY_LEVELS[lv].name, lv, scene,
            enemies: g ? g.enemies.length : 0, towers: g ? g.towers.length : 0,
            sim: this.stat(sim).avg, cpu: this.stat(cpu).avg, gpu: this.stat(gpu).avg,
            total: T.avg, p95: T.p95, fps: 1000 / T.avg,
            fpsPipe: 1000 / Math.max(this.stat(sim).avg + this.stat(cpu).avg, this.stat(gpu).avg),
            calls: Math.round(calls / opt.frames), tris: Math.round(tris / opt.frames),
            programs: info.programs ? info.programs.length : 0, newPrograms: (info.programs ? info.programs.length : 0) - prog0,
            firstFrame: firstMs, warmMax, load: loadMs,
          });
          await this.sleep(10);
        }
      }
    } finally {
      Quality.setAuto(savedAuto);
      Quality.apply(savedLevel, '');
      app.halt = false;
      this.running = false;
    }
    return out;
  },
  /** 分層耗時：依序關閉場景的各個部分，量測 GPU 時間差（找出瓶頸） */
  async layers(opt) {
    opt = Object.assign({ level: 2, scene: 'light', frames: 60 }, opt || {});
    const app = App, view = app.view;
    const savedAuto = Quality.auto, savedLevel = Quality.level;
    app.halt = true; Quality.setAuto(false);
    Quality.apply(opt.level, 'perf');
    await this.sleep(30);
    const g = this.setupScene(opt.scene);
    const measure = () => {
      for (let i = 0; i < 15; i++) { view.render(0, 1 / 60, UI.st); this.gpuSync(view); }
      const t0 = performance.now();
      for (let i = 0; i < opt.frames; i++) { view.render(0, 1 / 60, UI.st); this.gpuSync(view); }
      return (performance.now() - t0) / opt.frames;
    };
    const W = view.world, find = test => { const r = []; W.root.traverse(o => { if (o !== W.root && o.isMesh && test(o)) r.push(o); }); return r; };
    const groups = {
      '遠景貼圖': { set: v => { view.bgQuad.visible = v; } },
      '島嶼地表': (() => { const m = find(o => o.material && o.material.map && o.geometry.type === 'ShapeGeometry'); return { set: v => m.forEach(o => (o.visible = v)) }; })(),
      '懸崖岩石裝飾': (() => { const m = find(o => o.geometry.type !== 'ShapeGeometry' && !(o.parent && W.portals.includes(o.parent))); return { set: v => m.forEach(o => (o.visible = v)) }; })(),
      '環境粒子': (() => { const m = []; W.root.traverse(o => { if (o.isPoints) m.push(o); }); return { set: v => m.forEach(o => (o.visible = v)) }; })(),
      '特效 / 路徑 / 牆': { set: v => { view.fx.group.visible = v; } },
      '少女與怪物': { set: v => { for (const b of view.lib.batches.values()) b.visible = v; } },
    };
    const res = [];
    const allOn = () => { for (const gp of Object.values(groups)) { if (gp.on) gp.on(); else gp.set(true); } };
    const allOff = () => { for (const gp of Object.values(groups)) { if (gp.off) gp.off(); else gp.set(false); } };
    allOn(); res.push(['全部開啟', measure()]);
    // 從全關基準逐層單獨開啟（每層前後各量一次基準，抵銷 GPU 時脈漂移）
    for (const [name, gp] of Object.entries(groups)) {
      allOff(); const b0 = measure();
      if (gp.on) gp.on(); else gp.set(true);
      const t = measure();
      allOff(); const b1 = measure();
      res.push([name, t, t - (b0 + b1) / 2]);
    }
    allOff(); res.push(['全部關閉（清除＋MSAA）', measure()]);
    allOn();
    Quality.setAuto(savedAuto); Quality.apply(savedLevel, '');
    app.halt = false;
    return `分層 GPU 耗時（畫質 ${QUALITY_LEVELS[opt.level].name}、${opt.scene}，每幀 ms）\n` + res.map(r => `${r[0].padEnd(12, '　')} ${r[1].toFixed(2)}${r[2] !== undefined ? '   （此層約 ' + r[2].toFixed(2) + '）' : ''}`).join('\n');
  },
  format(out) {
    const pad = (s, n) => String(s).padStart(n);
    let t = `GPU: ${out.gpu}\n畫面: ${out.size}\n`;
    t += '畫質 場景   敵/塔     模擬   CPU   GPU   總計  p95  序列FPS 管線FPS calls   三角形   首幀\n';
    for (const r of out.rows) {
      t += `${r.q.padEnd(2, '　')} ${r.scene.padEnd(6)} ${pad(r.enemies, 3)}/${pad(r.towers, 3)} ${pad(r.sim.toFixed(2), 6)} ${pad(r.cpu.toFixed(2), 5)} ${pad(r.gpu.toFixed(2), 5)} ${pad(r.total.toFixed(1), 5)} ${pad(r.p95.toFixed(1), 5)} ${pad(r.fps.toFixed(0), 6)} ${pad(r.fpsPipe.toFixed(0), 7)} ${pad(r.calls, 5)} ${pad((r.tris / 1000).toFixed(0) + 'k', 8)} ${pad(r.firstFrame.toFixed(0), 5)}\n`;
    }
    return t;
  },
};
