// 水墨試玩（組合版 D）：遊戲迴圈、預先繪製、輸入與介面。
// 只是為了看畫面在動態下的樣子：數值照 soul-survivor 的 cfg.gd 抄個大概，不是遊戲的規則與平衡。
(function () {
  'use strict';
  const U = window.SCENE_UTIL, K = window.INK, A = window.ART, TR = window.TR.D, SPL = window.SPLASH;
  const TAU = Math.PI * 2, W = 1152, H = 648;
  const INKC = K.INK;
  const PIGF = K.PIG.map((p) => K.rgb(p.fill));
  const GREEN = PIGF[3];
  const SOUL_GLOW = ['255,84,52', '66,150,255', '255,206,36', '84,226,96', '255,255,255'];
  const HERD_SPEED = [118, 150, 190, 150, 150];
  const HERD_HP_MUL = [1.9, 1.2, 0.6, 1.3, 1.0];
  const PLAYER_SPEED = 235;
  const { pol, dist, FALL } = A;
  const rnd = Math.random;
  const angTo = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
  const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
  const lerpAng = (a, b, t) => a + angDiff(b, a) * t;
  const dirIdx = (a, n) => ((Math.round(a / (TAU / n)) % n) + n) % n;
  const pick = (n) => (rnd() * n) | 0;
  const QS = new URLSearchParams(location.search);
  const AUTO = QS.get('auto') === '1';

  // ============================== 設定（只存在這台瀏覽器） ==============================
  const SET = { density: 200, boil: false, ink: 10 };
  try {
    const s = JSON.parse(localStorage.getItem('ss-ink-playtest') || '{}');
    if (s && typeof s === 'object') {
      if ([50, 100, 200].includes(s.density)) SET.density = s.density;
      if (typeof s.boil === 'boolean') SET.boil = s.boil;
      if ([4, 10, 0].includes(s.ink)) SET.ink = s.ink;
    }
  } catch (e) { /* 私密視窗等等：用預設值 */ }
  if (QS.has('density')) SET.density = +QS.get('density') || 200;
  if (QS.has('ink')) SET.ink = +QS.get('ink');
  if (QS.has('boil')) SET.boil = QS.get('boil') === '1';
  function saveSet() { try { localStorage.setItem('ss-ink-playtest', JSON.stringify(SET)); } catch (e) { /* 存不了就算了 */ } }

  // ============================== 畫布 ==============================
  const stage = document.getElementById('stage');
  const cv = document.getElementById('game');
  const ctx = cv.getContext('2d');
  let k = 0;
  let ready = false;
  function layout() {
    const bar = document.getElementById('bar'), head = document.getElementById('head');
    const side = getComputedStyle(document.getElementById('main')).flexDirection === 'row';
    const availW = document.documentElement.clientWidth - (side ? bar.offsetWidth + 20 : 24);
    const availH = window.innerHeight - (side ? 12 : bar.offsetHeight + head.offsetHeight + 28);
    const w = Math.max(240, Math.min(availW, (availH * W) / H));
    stage.style.width = `${w}px`;
    stage.style.height = `${(w * H) / W}px`;
    const dpr = window.devicePixelRatio || 1;
    const nk = clamp(Math.round(((w * dpr) / W) * 4) / 4, 1, 1.5);
    if (nk !== k) {
      k = nk;
      cv.width = Math.round(W * k);
      cv.height = Math.round(H * k);
      if (ready) { inkChunks.clear(); bakeAll(); render(); }
    }
  }

  // ============================== 預先繪製 ==============================
  // 筆刷很貴（一隻怪約 0.2 ms），所以會重複出現的東西都先畫成小圖，每畫格只貼圖
  let SPR = null, PAT = null;
  function sprite(w, h, ox, oy, fn) {
    const c = document.createElement('canvas');
    c.width = Math.ceil(w * k);
    c.height = Math.ceil(h * k);
    const g = c.getContext('2d');
    g.scale(k, k);
    g.translate(ox, oy);
    fn(g);
    return { c, w, h, ox, oy };
  }
  // 貼圖：alpha 給了就用、用完還原成 1
  function put(s, x, y, alpha, rot, sc) {
    if (alpha != null && alpha <= 0) return;
    const fade = alpha != null && alpha < 1;
    if (fade) ctx.globalAlpha = alpha;
    if (rot || (sc && sc !== 1)) {
      ctx.save();
      ctx.translate(x, y);
      if (rot) ctx.rotate(rot);
      if (sc && sc !== 1) ctx.scale(sc, sc);
      ctx.drawImage(s.c, -s.ox, -s.oy, s.w, s.h);
      ctx.restore();
    } else ctx.drawImage(s.c, x - s.ox, y - s.oy, s.w, s.h);
    if (fade) ctx.globalAlpha = 1;
  }
  const times = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  const TILE = 512;
  function paperTile() {
    const c = document.createElement('canvas');
    c.width = c.height = Math.round(TILE * k);
    const g = c.getContext('2d');
    g.scale(k, k);
    const r = U.rng(404);
    g.fillStyle = K.PAPER;
    g.fillRect(0, 0, TILE, TILE);
    // 接縫：靠邊的東西在對邊再畫一次，鋪起來才不會看到格子
    const wrap = (x, y, rad, fn) => {
      for (const dx of [-TILE, 0, TILE]) for (const dy of [-TILE, 0, TILE]) {
        const X = x + dx, Y = y + dy;
        if (X + rad < 0 || X - rad > TILE || Y + rad < 0 || Y - rad > TILE) continue;
        fn(X, Y);
      }
    };
    for (let i = 0; i < 13; i++) {
      const x = r() * TILE, y = r() * TILE, rad = 80 + r() * 220, dark = r() < 0.55;
      wrap(x, y, rad, (X, Y) => {
        const gr = g.createRadialGradient(X, Y, 0, X, Y, rad);
        gr.addColorStop(0, dark ? 'rgba(150,118,70,0.07)' : 'rgba(255,250,235,0.09)');
        gr.addColorStop(1, 'rgba(150,118,70,0)');
        g.fillStyle = gr;
        g.fillRect(X - rad, Y - rad, rad * 2, rad * 2);
      });
    }
    g.lineCap = 'round';
    for (let i = 0; i < 920; i++) {
      const x = r() * TILE, y = r() * TILE, a = r() * Math.PI, l = 3 + r() * 12;
      const col = r() < 0.6 ? `rgba(120,95,55,${0.05 + r() * 0.08})` : `rgba(255,252,240,${0.12 + r() * 0.15})`;
      const lw = 0.5 + r() * 0.6, j1 = (r() - 0.5) * 3, j2 = (r() - 0.5) * 3;
      wrap(x, y, 16, (X, Y) => {
        g.strokeStyle = col;
        g.lineWidth = lw;
        g.beginPath();
        g.moveTo(X, Y);
        g.quadraticCurveTo(X + Math.cos(a) * l * 0.5 + j1, Y + Math.sin(a) * l * 0.5 + j2, X + Math.cos(a) * l, Y + Math.sin(a) * l);
        g.stroke();
      });
    }
    for (let i = 0; i < 3200; i++) {
      g.fillStyle = `rgba(90,70,40,${0.04 + r() * 0.08})`;
      g.fillRect(r() * TILE, r() * TILE, 1, 1);
    }
    return c;
  }
  function splashSpr(R, seed) {
    const size = Math.ceil(2 * (R * 1.12 + 16)); // 墨滴最遠到 R×1.12，再加上拉長的滴與模糊

    return sprite(size, size, size / 2, size / 2, (g) => { g.translate(-size / 2, -size / 2); SPL.V[7].draw(g, size / 2, R, seed); });
  }
  function bakeAll() {
    const t0 = performance.now();
    const O = { x: 0, y: 0 };
    PAT = ctx.createPattern(paperTile(), 'repeat');
    PAT.setTransform(new DOMMatrix([1 / k, 0, 0, 1 / k, 0, 0]));
    const S = {};
    S.vignette = sprite(W, H, 0, 0, (g) => {
      const gr = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.62);
      gr.addColorStop(0, 'rgba(120,90,50,0)');
      gr.addColorStop(1, 'rgba(110,80,40,0.28)');
      g.fillStyle = gr;
      g.fillRect(0, 0, W, H);
    });
    // 地上的皴、草、石（照 groundMarks 的畫法，一個一個烘）
    S.dry = times(6, (i) => {
      const rs = U.rng(880 + i);
      const len = 160 + rs() * 200, wd = 30 + rs() * 40, al = 0.05 + rs() * 0.03;
      return sprite(len + 60, wd + 70, 30, (wd + 70) / 2, (g) => {
        const pts = [];
        for (let q = 0; q <= 8; q++) { const t = q / 8; pts.push([len * t, Math.sin(t * 3 + i) * 6]); }
        K.stroke(g, pts, { w: wd, a: al, ti: 0.1, to: 0.5, dry: 0.95, seed: 880 + i, bristles: 18, body: 0.1 });
      });
    });
    S.tuft = times(12, (i) => sprite(44, 34, 14, 26, (g) => {
      const r = U.rng(900 + i * 7);
      const n = 2 + Math.floor(r() * 3), al = 0.22 + r() * 0.12;
      for (let q = 0; q < n; q++) {
        const a = -Math.PI / 2 + (q - (n - 1) / 2) * 0.35 + (r() - 0.5) * 0.3, l = 8 + r() * 10;
        K.stroke(g, [[q * 2, 0], [q * 2 + Math.cos(a) * l * 0.5, Math.sin(a) * l * 0.6], [q * 2 + Math.cos(a) * l, Math.sin(a) * l]], { w: 2.4, a: al, ti: 0.05, to: 0.8, dry: 0.3, seed: 900 + i * 7 + q, bristles: 3 });
      }
    }));
    S.stone = times(6, (i) => sprite(56, 40, 28, 20, (g) => {
      const r = U.rng(950 + i);
      const rad = 7 + r() * 8;
      K.wash(g, 0, 0, rad, { col: INKC, a: 0.12, sx: 1.4, sy: 0.75, seed: 950 + i, rim: INKC, rimA: 0.18 });
      K.stroke(g, K.arcPts(0, 0, rad * 1.35, rad * 0.72, Math.PI * 1.05, Math.PI * 1.95, 10, 0.06, r), { w: 2.6, a: 0.4, dry: 0.5, seed: 960 + i, bristles: 4 });
    }));
    // 怪：底潮（墨）、受擊（白紙＋濺墨）、過境群（五色顏料＋角）、頭目；臉朝 8 個方向，每種 3 份筆觸
    const BOX = 64;
    const imp = (opt, seed, d, r) => sprite(BOX, BOX, BOX / 2, BOX / 2, (g) => K.imp(g, { x: 0, y: 0, r, face: (d * TAU) / 8 }, seed, opt));
    S.base = times(3, (v) => times(8, (d) => imp({ col: INKC, a: 0.2, lw: 3.4, la: 0.9 }, 1000 + v * 13, d, 11)));
    S.hit = times(3, (v) => times(8, (d) => imp({ hit: true }, 1000 + v * 13, d, 11)));
    S.herd = times(5, (c) => times(3, (v) => times(8, (d) => imp({ col: PIGF[c], a: 0.6, horns: true, lw: 2.4, la: 0.85 }, 3000 + v * 13, d, 12))));
    S.leader = times(5, (c) => times(8, (d) => sprite(116, 116, 58, 58, (g) => A.leader(g, { x: 0, y: 0, r: 21, face: (d * TAU) / 8 }, c))));
    const E11 = { x: 0, y: 0, r: 11 };
    const mark = (fn, kind, seed) => sprite(60, 60, 30, 30, (g) => TR[fn](g, E11, kind, seed));
    S.poisonU = times(3, (v) => mark('markUnder', 'poison', 12200 + v * 7));
    S.poisonO = times(3, (v) => mark('markOver', 'poison', 12300 + v * 7));
    S.burnU = times(3, (v) => mark('markUnder', 'burn', 2300 + v * 7));
    S.burnO = times(3, (v) => mark('markOver', 'burn', 2400 + v * 7));
    // 魂：D＝B2 的發光魂；拖尾用同色的光點
    S.soul = times(5, (c) => sprite(64, 64, 32, 32, (g) => TR.souls(g, { souls: [{ x: 0, y: 0, color: c, size: 5, flying: false }] })));
    S.glow = times(5, (c) => sprite(36, 36, 18, 18, (g) => {
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, 16);
      gr.addColorStop(0, `rgba(${SOUL_GLOW[c]},0.9)`);
      gr.addColorStop(0.45, `rgba(${SOUL_GLOW[c]},0.4)`);
      gr.addColorStop(1, `rgba(${SOUL_GLOW[c]},0)`);
      g.fillStyle = gr;
      g.beginPath(); g.arc(0, 0, 16, 0, TAU); g.fill();
    }));
    S.death = times(6, (v) => sprite(72, 72, 36, 36, (g) => {
      K.wash(g, 0, 0, 10, { col: INKC, a: 0.16, seed: 5000 + v, rough: 0.35 });
      K.splatter(g, 0, 0, 9, 18, 2, 0.75, 5100 + v);
    }));
    // 潑墨第 8 組「墨滴環」：砸擊 R80、星 R52、大流星 R120
    S.slam = times(4, (v) => splashSpr(80, 2701 + v * 31));
    S.starHit = times(4, (v) => splashSpr(52, 9500 + v * 31));
    S.big = times(2, (v) => splashSpr(120, 9800 + v * 31));
    S.fireG = times(3, (v) => sprite(260, 260, 130, 130, (g) => TR.area(g, O, 100, 'fire', 2101 + v * 17)));
    S.fireRing = times(3, (v) => sprite(150, 150, 75, 75, (g) => TR.ring(g, O, 50, 'fire', 2150 + v * 17)));
    S.warn60 = times(3, (v) => sprite(134, 134, 67, 67, (g) => TR.warn(g, O, 60, 9300 + v * 10, false)));
    S.warn120 = times(2, (v) => sprite(254, 254, 127, 127, (g) => TR.warn(g, O, 120, 9200 + v * 10, true)));
    S.star = times(3, (v) => sprite(96, 96, 20, 76, (g) => A.star(g, TR, O, 9600 + v * 10, 7.5)));
    S.bigMet = times(1, (v) => sprite(200, 210, 34, 184, (g) => A.bigMeteor(g, TR, O, 9800 + v)));
    S.spider = times(2, (v) => times(2, (h) => times(16, (d) => sprite(40, 40, 20, 20, (g) => A.spider(g, TR, 0, 0, (d * TAU) / 16, 12700 + v * 30, !!h)))));
    S.web = times(3, (v) => sprite(124, 124, 62, 62, (g) => A.web(g, O, 50, 13300 + v * 10)));
    S.seal = sprite(42, 42, 21, 21, (g) => A.seal1(g, 0, 0, 30, '斬', 2809));
    S.crit = times(3, (v) => sprite(86, 30, 40, 15, (g) => K.stroke(g, [[-30, 6], [-4, 2], [34, -6]], { w: 9, a: 0.85, col: PIGF[0], ti: 0.05, to: 0.6, dry: 0.6, seed: 1500 + v, bristles: 9 })));
    S.hud = sprite(W, 92, 0, 0, (g) => K.hud(g, { hud: { hp: 230, maxHp: 230, xp: 0.35, time: '', label: '', stock: ['', '', '', '', ''] } }));
    SPR = S;
    STATS.bake = performance.now() - t0;
  }

  // ============================== 狀態 ==============================
  const WEAPONS = [
    { id: 'executioner_axe', name: '處刑斧', tier: 'T3' },
    { id: 'fire_staff', name: '火法杖', tier: 'T3' },
    { id: 'charlotte_nest', name: '膝丸・蜘蛛切', tier: 'T4' },
    { id: 'meteor_skyfall', name: '流星錘・天墜', tier: 'T4' },
  ];
  let G = null;
  function newGame() {
    const weapon = G ? G.weapon : clamp(+(QS.get('w') || 0) | 0, 0, 3);
    G = {
      t: 0, p: { x: 0, y: 0, face: -0.4, moveFace: -0.4, step: 0, moving: false },
      enemies: [], herds: [], souls: [], decals: [], grounds: [], webs: [], fx: [], orbs: [], stars: [], spiders: [], nums: [],
      stock: [0, 0, 0, 0, 0], kills: 0, shake: 0, hitstop: 0, herdT: 9, tideColor: pick(4), tideT: 40, weapon, w: null, nextId: 1,
    };
    G.w = newWeaponState();
    inkChunks.clear();
    updateButtons();
  }
  function newWeaponState() { return { phase: 'idle', t: 0, cd: 0.3, aim: G ? G.p.face : 0, volley: 0, spin: 0 }; }
  function setWeapon(i) {
    if (!G || i === G.weapon) return;
    G.weapon = i;
    G.w = newWeaponState();
    G.orbs = []; G.stars = []; G.spiders = []; G.webs = []; G.grounds = [];
    updateButtons();
  }
  function mkE(kind, x, y, o) {
    return {
      id: G.nextId++, kind, x, y, r: o.r, hp: o.hp, maxHp: o.hp, speed: o.speed, color: o.color, herd: o.herd || null, elite: kind === 'leader',
      v: pick(3), ph: rnd(), wob: rnd() * TAU, face: 0, flash: 0, poison: 0, poisonT: 0, poisonTick: 0.5, burnT: 0, burnTick: 0.5, slowT: 0, stunT: 0, dead: false,
    };
  }
  // 畫面外圍一圈上的隨機點（相對主角）
  function perimeter() {
    const hw = W / 2 + 40, hh = H / 2 + 40, L1 = 2 * hw, L2 = 2 * hh;
    const s = rnd() * (2 * L1 + 2 * L2);
    if (s < L1) return { x: -hw + s, y: -hh };
    if (s < 2 * L1) return { x: -hw + s - L1, y: hh };
    if (s < 2 * L1 + L2) return { x: -hw, y: -hh + s - 2 * L1 };
    return { x: hw, y: -hh + s - 2 * L1 - L2 };
  }
  // 底潮的魂：這一段潮的顏色、白、其他各一些
  function tidePick() { const u = rnd(); return u < 0.5 ? G.tideColor : u < 0.8 ? 4 : pick(4); }
  function spawnBase() {
    const q = perimeter();
    const minute = 5 + G.t / 60;
    G.enemies.push(mkE('base', G.p.x + q.x, G.p.y + q.y, { r: 10, hp: 60 * (0.6 + rnd() * 0.8) * (1 + G.t / 300), speed: 72 + 3 * minute + (rnd() - 0.5) * 16, color: tidePick() }));
  }
  function spawnHerd() {
    const color = pick(5), dir = rnd() * TAU;
    const u = { x: Math.cos(dir), y: Math.sin(dir) }, n = { x: -u.y, y: u.x };
    const off = (rnd() - 0.5) * 240;
    const st = { x: G.p.x + n.x * off - u.x * 760, y: G.p.y + n.y * off - u.y * 760 };
    const herd = { u, speed: HERD_SPEED[color], color, travel: 0 };
    G.herds.push(herd);
    G.enemies.push(mkE('leader', st.x, st.y, { r: 21, hp: 700, speed: 0, color, herd }));
    for (let i = 0; i < 11; i++) {
      const back = 34 + Math.floor(i / 3) * 28, side = ((i % 3) - 1) * 28 + (rnd() - 0.5) * 12;
      G.enemies.push(mkE('herd', st.x - u.x * back + n.x * side, st.y - u.y * back + n.y * side, { r: 12, hp: 60 * HERD_HP_MUL[color] * 1.3, speed: 0, color, herd }));
    }
  }

  // ============================== 傷害、死亡、魂 ==============================
  function addNum(e, amt, crit) {
    G.nums.push({ x: e.x + (rnd() - 0.5) * 12, y: e.y - e.r - 6, text: String(Math.round(amt)), crit: !!crit, t: 0, v: pick(3) });
    if (G.nums.length > 48) G.nums.shift();
  }
  function hurt(e, amt, o) {
    if (e.dead) return false;
    o = o || {};
    e.hp -= amt;
    if (!o.dot) { e.flash = 0.12; addNum(e, amt, o.crit); }
    if (e.hp <= 0) { kill(e, o); return true; }
    return false;
  }
  function kill(e, o) {
    e.dead = true;
    G.kills++;
    const n = e.kind === 'leader' ? 8 : 1;
    for (let i = 0; i < n; i++) spawnSoul(e.x, e.y, e.color);
    if (!o.exec) G.fx.push({ kind: 'death', x: e.x, y: e.y, t: 0, life: 1.3, v: pick(6), rot: rnd() * TAU, sc: e.kind === 'leader' ? 1.9 : 1 });
    if (G.weapon === 2 && e.poison > 0) spawnSpider(e);
  }
  function addPoison(e, n) { e.poison = Math.min(8, e.poison + n); e.poisonT = 3; }
  function tickStatus(e, dt) {
    if (e.poison > 0) {
      e.poisonT -= dt;
      e.poisonTick -= dt;
      if (e.poisonTick <= 0) { e.poisonTick += 0.5; hurt(e, 2.5 * e.poison, { dot: true }); }
      if (e.poisonT <= 0) e.poison = 0;
    }
    if (e.burnT > 0) {
      e.burnT -= dt;
      e.burnTick -= dt;
      if (e.burnTick <= 0) { e.burnTick += 0.5; hurt(e, 6, { dot: true }); }
    }
    if (e.slowT > 0) e.slowT -= dt;
    if (e.stunT > 0) e.stunT -= dt;
    if (e.flash > 0) e.flash -= dt;
  }
  function spawnSoul(x, y, color) {
    if (G.souls.length > 260) return;
    const a = rnd() * TAU, sp = 60 + rnd() * 120;
    G.souls.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, color });
  }
  // 魂：先噴出去 0.3 秒，之後不管多遠都越飛越快地被吸回主角（照 sim.gd 的 _update_souls）
  function updateSouls(dt) {
    const p = G.p;
    for (let i = G.souls.length - 1; i >= 0; i--) {
      const s = G.souls[i];
      s.t += dt;
      if (s.t < 0.3) {
        s.x += s.vx * dt; s.y += s.vy * dt;
        const f = Math.max(0, 1 - 5 * dt);
        s.vx *= f; s.vy *= f;
        continue;
      }
      const dx = p.x - s.x, dy = p.y - s.y, l = Math.hypot(dx, dy);
      const sp = 320 + (s.t - 0.3) * 1500;
      if (l < 18 || l < sp * dt) {
        G.stock[s.color]++;
        if (G.fx.filter((f) => f.kind === 'pop').length < 6) G.fx.push({ kind: 'pop', color: s.color, t: 0, life: 0.25 });
        G.souls[i] = G.souls[G.souls.length - 1];
        G.souls.pop();
      } else { s.x += (dx / l) * sp * dt; s.y += (dy / l) * sp * dt; }
    }
  }
  // 地上的墨：留多久看設定（0＝不消失，最多 240 攤）
  function addDecal(set, x, y, o) {
    G.decals.push({ set, i: pick(SPR[set].length), x, y, rot: rnd() * TAU, t: 0, a0: o.a0 == null ? 1 : o.a0, a1: o.a1 == null ? (o.a0 == null ? 1 : o.a0) : o.a1, settle: o.settle || 0 });
    if (G.decals.length > 240) G.decals.shift();
  }
  // 「不消失」時，墨乾了（settle 結束）就印進地面的墨層，之後每張只畫看得到的那幾格，
  // 不必一攤一攤疊（沒有 GPU 的機器上，一兩百攤墨疊起來會掉到 20 fps）。最多 48 格，滿了丟最遠的
  const INK_CH = 512, inkChunks = new Map();
  function inkChunk(gx, gy, make) {
    const kk = `${gx},${gy}`;
    let c = inkChunks.get(kk);
    if (!c && make) {
      if (inkChunks.size >= 48) {
        let far = null, fd = -1;
        for (const [key, v] of inkChunks) {
          const d = Math.hypot((v.gx + 0.5) * INK_CH - G.p.x, (v.gy + 0.5) * INK_CH - G.p.y);
          if (d > fd) { fd = d; far = key; }
        }
        inkChunks.delete(far);
      }
      const cvs = document.createElement('canvas');
      cvs.width = cvs.height = Math.round(INK_CH * k);
      const g = cvs.getContext('2d');
      g.scale(k, k);
      c = { gx, gy, cv: cvs, g };
      inkChunks.set(kk, c);
    }
    return c;
  }
  function stamp(d) {
    const s = SPR[d.set][d.i], half = s.w / 2;
    for (let gx = Math.floor((d.x - half) / INK_CH); gx <= Math.floor((d.x + half) / INK_CH); gx++) {
      for (let gy = Math.floor((d.y - half) / INK_CH); gy <= Math.floor((d.y + half) / INK_CH); gy++) {
        const c = inkChunk(gx, gy, true);
        c.g.save();
        c.g.globalAlpha = d.a1;
        c.g.translate(d.x - gx * INK_CH, d.y - gy * INK_CH);
        c.g.rotate(d.rot);
        c.g.drawImage(s.c, -s.ox, -s.oy, s.w, s.h);
        c.g.restore();
      }
    }
  }
  function decalAlpha(d) {
    const base = d.settle && d.t < d.settle ? d.a0 + (d.a1 - d.a0) * ease(d.t / d.settle) : d.a1;
    if (!SET.ink) return base;
    return base * clamp((SET.ink - d.t) / 1.2, 0, 1);
  }
  function nearestEnemy(x, y, maxd, skip) {
    let best = null, bd = maxd;
    for (const e of G.enemies) {
      if (e.dead || e === skip) continue;
      const d = Math.hypot(e.x - x, e.y - y) - e.r;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  function countIn(c, R) {
    let n = 0;
    for (const e of G.enemies) if (!e.dead && Math.hypot(e.x - c.x, e.y - c.y) < R + e.r * 0.5) n++;
    return n;
  }

  // ============================== 1. 處刑斧（T3）：砸擊，落點留墨滴環；圈裡 25% 以下的被斬殺、斬殺了就免冷卻 ==============================
  const AXE = { DIST: 135, R: 80, RAISE: 0.24, DROP: 0.07, HOLD: 0.16, REC: 0.22, CD: 0.7, DMG: 49 };
  function axeRest(right) { return right ? -2.0 : -Math.PI + 2.0; }
  function axeUpdate(w, dt) {
    const p = G.p;
    if (w.phase === 'idle') {
      w.cd -= dt;
      if (w.cd <= 0 && nearestEnemy(p.x, p.y, AXE.DIST + AXE.R)) {
        let best = -1e9, ba = p.face;
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * TAU;
          const n = countIn(pol(p, a, AXE.DIST), AXE.R) - Math.abs(angDiff(a, p.face)) * 0.05;
          if (n > best) { best = n; ba = a; }
        }
        w.aim = ba; w.phase = 'raise'; w.t = 0; w.free = false;
        w.from = axeRest(Math.cos(p.face) >= 0);
      }
      return;
    }
    w.t += dt;
    if (w.phase === 'raise' && w.t >= AXE.RAISE) { w.phase = 'drop'; w.t = 0; }
    else if (w.phase === 'drop' && w.t >= AXE.DROP) { axeImpact(w); w.phase = 'hold'; w.t = 0; }
    else if (w.phase === 'hold' && w.t >= AXE.HOLD) { w.phase = 'rec'; w.t = 0; }
    else if (w.phase === 'rec' && w.t >= AXE.REC) { w.phase = 'idle'; w.cd = w.free ? 0 : AXE.CD; }
  }
  function axeImpact(w) {
    const c = pol(G.p, w.aim, AXE.DIST);
    addDecal('slam', c.x, c.y, { a0: 1 });
    let seals = 0;
    const inside = G.enemies.filter((e) => !e.dead && Math.hypot(e.x - c.x, e.y - c.y) < AXE.R + e.r * 0.5);
    for (const e of inside) {
      const crit = rnd() < 0.2;
      const lim = e.elite ? 0.1 : 0.25;
      if (!hurt(e, AXE.DMG * (crit ? 2 : 1), { crit }) && e.hp <= e.maxHp * lim) { execute(e, w.aim, seals < 3); seals++; }
    }
    w.free = seals > 0;
    G.shake = Math.max(G.shake, 5);
    G.hitstop = Math.max(G.hitstop, 0.05);
  }
  function execute(e, aim, seal) {
    G.fx.push({ kind: 'exec', x: e.x, y: e.y, r: e.r, ek: e.kind, v: e.v, d: dirIdx(e.face, 8), color: e.color, cut: aim + Math.PI / 2 + (rnd() - 0.5) * 1.0, seal, t: 0, life: 0.85, seed: pick(1000) });
    kill(e, { exec: true });
  }

  // ============================== 2. 火法杖（T3）：施法 0.6 秒放出三顆追蹤火球；命中炸一圈（半徑 50）並留下火地（半徑 100） ==============================
  const STAFF = { CAST: 0.6, CD: 0.75, SPEED: 540, TURN: 4, LIFE: 1.7, DMG: 48, R: 10 };
  function staffPose(p, w) {
    const right = Math.cos(p.face) >= 0;
    const charge = w.phase === 'cast' ? ease(w.t / STAFF.CAST) : 0;
    const hand = pol(p, right ? -0.5 - 0.5 * charge : Math.PI + 0.5 + 0.5 * charge, 14);
    const sa = right ? -1.2 - 0.3 * charge : -Math.PI + 1.2 + 0.3 * charge;
    return { hand, sa, charge, gem: pol(hand, sa, 58) };
  }
  function pickTarget(from, maxd, used) {
    let best = null, bd = maxd, alt = null, ad = maxd;
    for (const e of G.enemies) {
      if (e.dead) continue;
      const d = Math.hypot(e.x - from.x, e.y - from.y);
      if (used.includes(e)) { if (d < ad) { ad = d; alt = e; } continue; }
      if (d < bd) { bd = d; best = e; }
    }
    return best || alt;
  }
  function staffUpdate(w, dt) {
    const p = G.p;
    if (w.phase === 'idle') {
      w.cd -= dt;
      if (w.cd <= 0 && nearestEnemy(p.x, p.y, 600)) { w.phase = 'cast'; w.t = 0; }
      return;
    }
    w.t += dt;
    if (w.t >= STAFF.CAST) {
      const { gem } = staffPose(p, w);
      const used = [];
      for (let i = 0; i < 3; i++) {
        const tg = pickTarget(gem, 600, used);
        if (tg) used.push(tg);
        G.orbs.push({ x: gem.x, y: gem.y, a: rnd() * TAU, t: 0, tg, hist: [[gem.x, gem.y]], seed: pick(1000) });
      }
      w.phase = 'idle'; w.cd = STAFF.CD;
    }
  }
  function updateOrbs(dt) {
    for (const o of G.orbs) {
      o.t += dt;
      if (!o.tg || o.tg.dead) o.tg = pickTarget(o, 600, []);
      if (o.tg) o.a += clamp(angDiff(angTo(o, o.tg), o.a), -STAFF.TURN * dt, STAFF.TURN * dt);
      o.x += Math.cos(o.a) * STAFF.SPEED * dt;
      o.y += Math.sin(o.a) * STAFF.SPEED * dt;
      const last = o.hist[o.hist.length - 1];
      if (Math.hypot(o.x - last[0], o.y - last[1]) > 7) { o.hist.push([o.x, o.y]); if (o.hist.length > 14) o.hist.shift(); }
      for (const e of G.enemies) {
        if (!e.dead && Math.hypot(e.x - o.x, e.y - o.y) < STAFF.R + e.r) { orbHit(e); o.done = true; break; }
      }
      if (o.t > STAFF.LIFE) o.done = true;
    }
    G.orbs = G.orbs.filter((o) => !o.done);
  }
  function orbHit(e) {
    const crit = rnd() < 0.2;
    const at = { x: e.x, y: e.y };
    e.burnT = 2;
    hurt(e, STAFF.DMG * (crit ? 2 : 1), { crit });
    for (const f of G.enemies) if (!f.dead && f !== e && Math.hypot(f.x - at.x, f.y - at.y) < 50 + f.r * 0.5) hurt(f, STAFF.DMG * 0.5, {});
    G.fx.push({ kind: 'ring', x: at.x, y: at.y, t: 0, life: 0.4, v: pick(3), rot: rnd() * TAU });
    G.grounds.push({ x: at.x, y: at.y, t: 0, life: 2, tick: 0.4, v: pick(3) });
    if (G.grounds.length > 12) G.grounds.shift();
  }
  function updateGrounds(dt) {
    for (const g of G.grounds) {
      g.t += dt;
      g.tick -= dt;
      if (g.tick <= 0) {
        g.tick += 0.4;
        for (const e of G.enemies) if (!e.dead && Math.hypot(e.x - g.x, e.y - g.y) < 100 + e.r * 0.5) { e.burnT = Math.max(e.burnT, 1.5); hurt(e, 8, { dot: true }); }
      }
    }
    G.grounds = G.grounds.filter((g) => g.t < g.life);
  }

  // ============================== 3. 膝丸・蜘蛛切（T4）：短骨匕首帶毒；中毒的怪死掉生一隻蜘蛛（最多 20），到期留蛛網 ==============================
  const KNEE = { REACH: 70, HALF: 0.9, SWING: 0.12, CD: 0.42, DMG: 46, MAX: 20, LIFE: 9, SPEED: 420, RANGE: 260, BITE: 0.6, BITE_DMG: 14 };
  function kneeUpdate(w, dt) {
    const p = G.p;
    if (w.phase === 'idle') {
      w.cd -= dt;
      if (w.cd <= 0 && nearestEnemy(p.x, p.y, KNEE.REACH + 6)) {
        let best = -1, ba = p.face;
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * TAU;
          let n = 0;
          for (const e of G.enemies) {
            if (e.dead) continue;
            if (Math.hypot(e.x - p.x, e.y - p.y) < KNEE.REACH + e.r && Math.abs(angDiff(angTo(p, e), a)) < KNEE.HALF) n++;
          }
          if (n > best) { best = n; ba = a; }
        }
        w.aim = ba; w.phase = 'swing'; w.t = 0; w.hitDone = false;
      }
      return;
    }
    w.t += dt;
    if (!w.hitDone && w.t >= KNEE.SWING * 0.5) {
      w.hitDone = true;
      for (const e of G.enemies) {
        if (e.dead) continue;
        if (Math.hypot(e.x - p.x, e.y - p.y) < KNEE.REACH + e.r && Math.abs(angDiff(angTo(p, e), w.aim)) < KNEE.HALF) {
          addPoison(e, 2);
          const crit = rnd() < 0.2;
          hurt(e, KNEE.DMG * (crit ? 2 : 1), { crit });
        }
      }
    }
    if (w.t >= KNEE.SWING + 0.1) { w.phase = 'idle'; w.cd = KNEE.CD - KNEE.SWING - 0.1; }
  }
  function spawnSpider(e) {
    if (G.spiders.length >= KNEE.MAX) return;
    G.spiders.push({ slot: G.nextId++, x: e.x, y: e.y, life: KNEE.LIFE, st: 'idle', tg: null, last: null, face: rnd() * TAU, v: pick(2), bite: 0, hop: null, walk: 0, idleA: rnd() * TAU, idleD: 30 + rnd() * 34 });
  }
  // 首領級優先（量到身體邊緣），沒有才找範圍內近的；剛咬過的那隻放最後。
  // 跟遊戲不同的兩處（只為了畫面）：從最近的三隻裡隨機挑（不然一群蜘蛛會一起換到同一隻、疊成一點），
  // 只追主角身邊 LEASH 內的怪（遊戲裡只看蜘蛛自己的範圍，一路咬出去會跑出畫面）
  const LEASH = 380;
  function spiderTarget(s) {
    const p = G.p;
    let best = null, bd = KNEE.RANGE;
    for (const e of G.enemies) {
      if (e.dead || !e.elite || Math.hypot(e.x - p.x, e.y - p.y) > LEASH + e.r) continue;
      const d = Math.hypot(e.x - s.x, e.y - s.y) - (e.r - 12);
      if (d < bd) { bd = d; best = e; }
    }
    if (best) return best;
    const near = [];
    let alt = null;
    for (const e of G.enemies) {
      if (e.dead || Math.hypot(e.x - p.x, e.y - p.y) > LEASH) continue;
      const d = Math.hypot(e.x - s.x, e.y - s.y);
      if (d >= KNEE.RANGE) continue;
      if (e === s.last) { alt = e; continue; }
      near.push([d, e]);
    }
    if (!near.length) return alt;
    near.sort((a, b) => a[0] - b[0]);
    return near[pick(Math.min(3, near.length))][1];
  }
  const edgePoint = (e, from) => pol(e, angTo(e, from), e.r + 5);
  const arcMid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - dist(a, b) * 0.35 });
  const qbez = (a, m, b, t) => { const u = 1 - t; return { x: u * u * a.x + 2 * u * t * m.x + t * t * b.x, y: u * u * a.y + 2 * u * t * m.y + t * t * b.y }; };
  function startHop(s) {
    const end = edgePoint(s.tg, s);
    s.st = 'hop';
    s.hop = { from: { x: s.x, y: s.y }, q: 0, len: dist(s, end) };
  }
  function updateSpiders(dt) {
    for (const s of G.spiders) {
      s.life -= dt;
      if (s.life <= 0) {
        s.done = true;
        G.webs.push({ x: s.x, y: s.y, t: 0, life: 3, tick: 0.5, v: pick(3), rot: rnd() * TAU });
        if (G.webs.length > 14) G.webs.shift();
        continue;
      }
      if (s.tg && (s.tg.dead || Math.hypot(s.tg.x - G.p.x, s.tg.y - G.p.y) > LEASH + 60)) { s.tg = null; s.st = 'idle'; s.hop = null; }
      if (!s.tg) { s.tg = spiderTarget(s); if (s.tg) startHop(s); }
      if (s.st === 'hop') {
        const end = edgePoint(s.tg, s.hop.from);
        s.hop.q += (dt * KNEE.SPEED) / Math.max(30, s.hop.len);
        const t = Math.min(1, s.hop.q);
        const q = qbez(s.hop.from, arcMid(s.hop.from, end), end, t);
        s.x = q.x; s.y = q.y;
        s.face = angTo(s.hop.from, end);
        if (t >= 1) { s.st = 'bite'; s.ang = angTo(s.tg, s.hop.from) + ((s.slot % 7) - 3) * 0.5; s.bite = rnd() * 0.2; }
      } else if (s.st === 'bite') {
        const e = s.tg;
        const q = pol(e, s.ang, e.r + 5);
        s.x = q.x; s.y = q.y;
        s.face = s.ang + Math.PI;
        s.bite -= dt;
        if (s.bite <= 0) {
          s.bite = KNEE.BITE;
          addPoison(e, 2);
          G.fx.push({ kind: 'bite', x: e.x, y: e.y, r: e.r, t: 0, life: 0.25, seed: pick(999) });
          hurt(e, KNEE.BITE_DMG, {});
          if (!e.dead && !e.elite) {
            s.last = e;
            const nt = spiderTarget(s);
            if (nt && nt !== e) { s.tg = nt; startHop(s); }
          }
        }
      } else {
        const goal = pol(G.p, s.idleA + G.t * 0.4, s.idleD);
        const d = dist(s, goal);
        if (d > 3) {
          const sp = Math.min(d * 5, 320);
          s.x += ((goal.x - s.x) / d) * sp * dt;
          s.y += ((goal.y - s.y) / d) * sp * dt;
          s.face = angTo(s, goal);
          s.walk += dt * sp * 0.06;
        }
      }
    }
    G.spiders = G.spiders.filter((s) => !s.done);
    for (const w of G.webs) {
      w.t += dt;
      w.tick -= dt;
      const tick = w.tick <= 0;
      if (tick) w.tick += 0.5;
      for (const e of G.enemies) {
        if (e.dead || Math.hypot(e.x - w.x, e.y - w.y) > 50 + e.r * 0.5) continue;
        e.slowT = 0.3;
        if (tick) addPoison(e, 1);
      }
    }
    G.webs = G.webs.filter((w) => w.t < w.life);
  }

  // ============================== 4. 流星錘・天墜（T4）：每次出手在身邊 200 內落 12 顆星（預告 0.35–0.6 秒）；每 4 輪一顆大流星 ==============================
  const MET = { CD: 1.45, N: 12, SPREAD: 200, R: 60, WARN0: 0.35, WARN1: 0.6, DMG: 86, MAXHIT: 3, EVERY: 4, BIG_R: 120, BIG_WARN: 0.8, BIG_DMG: 183 };
  function meteorUpdate(w, dt) {
    const p = G.p;
    w.spin += dt * (w.cd < 0.3 ? 15 : 7);
    w.cd -= dt;
    if (w.cd > 0 || !nearestEnemy(p.x, p.y, 420)) return;
    w.cd = MET.CD;
    w.volley++;
    const vol = { hits: new Map() };
    const pts = [];
    for (let tries = 0; pts.length < MET.N && tries < 400; tries++) {
      const c = pol(p, rnd() * TAU, 30 + Math.sqrt(rnd()) * (MET.SPREAD - 30));
      if (!pts.some((q) => dist(q, c) < 46)) pts.push(c);
    }
    pts.forEach((c, i) => G.stars.push({ x: c.x, y: c.y, t: 0, warn: MET.WARN0 + (MET.WARN1 - MET.WARN0) * (i / (MET.N - 1)), v: pick(3), big: false, vol }));
    if (w.volley % MET.EVERY === 0) {
      let best = null, bn = -1;
      for (const e of G.enemies) {
        if (e.dead || dist(e, p) > 320) continue;
        const n = countIn(e, 110);
        if (n > bn) { bn = n; best = e; }
      }
      const c = best ? { x: best.x, y: best.y } : pol(p, rnd() * TAU, 175);
      G.stars.push({ x: c.x, y: c.y, t: 0, warn: MET.BIG_WARN, v: 0, big: true, vol });
    }
  }
  function updateStars(dt) {
    for (const s of G.stars) {
      s.t += dt;
      if (s.t < s.warn) continue;
      s.done = true;
      const R = s.big ? MET.BIG_R : MET.R;
      for (const e of G.enemies) {
        if (e.dead || Math.hypot(e.x - s.x, e.y - s.y) > R + e.r * 0.5) continue;
        const n = s.vol.hits.get(e.id) || 0;
        if (!s.big && n >= MET.MAXHIT) continue;
        s.vol.hits.set(e.id, n + 1);
        const crit = rnd() < 0.2;
        hurt(e, (s.big ? MET.BIG_DMG : MET.DMG) * (crit ? 2 : 1), { crit });
        if (s.big && !e.dead) e.stunT = 0.4;
      }
      if (s.big) { addDecal('big', s.x, s.y, { a0: 1 }); G.shake = Math.max(G.shake, 8); G.hitstop = Math.max(G.hitstop, 0.06); }
      else { addDecal('starHit', s.x, s.y, { a0: 1, a1: 0.35, settle: 0.5 }); G.shake = Math.max(G.shake, 1.5); }
    }
    G.stars = G.stars.filter((s) => !s.done);
  }

  // ============================== 更新 ==============================
  const keys = new Set();
  let touch = null;
  function moveVec() {
    if (AUTO) { const a = G.t * 0.55; return { x: Math.cos(a) * 0.8, y: Math.sin(a * 1.3) * 0.6 }; }
    let x = 0, y = 0;
    if (keys.has('d') || keys.has('arrowright')) x += 1;
    if (keys.has('a') || keys.has('arrowleft')) x -= 1;
    if (keys.has('s') || keys.has('arrowdown')) y += 1;
    if (keys.has('w') || keys.has('arrowup')) y -= 1;
    if (touch) { x = (touch.x - touch.x0) / 46; y = (touch.y - touch.y0) / 46; }
    const l = Math.hypot(x, y);
    return l > 1 ? { x: x / l, y: y / l } : l < 0.12 ? { x: 0, y: 0 } : { x, y };
  }
  function busy() {
    const w = G.w;
    return (G.weapon === 0 && w.phase !== 'idle') || (G.weapon === 2 && w.phase === 'swing');
  }
  const WEAPON_UPDATE = [axeUpdate, staffUpdate, kneeUpdate, meteorUpdate];
  function updateEnemies(dt) {
    const p = G.p;
    let nBase = 0;
    for (const e of G.enemies) if (e.kind === 'base') nBase++;
    const target = Math.min(SET.density, 40 + G.t * 4) - (G.enemies.length - nBase);
    for (let i = 0; i < 8 && nBase < target; i++, nBase++) spawnBase();
    G.herdT -= dt;
    if (G.herdT <= 0) { G.herdT = 26; spawnHerd(); }
    G.tideT -= dt;
    if (G.tideT <= 0) { G.tideT = 40; G.tideColor = (G.tideColor + 1 + pick(3)) % 4; }
    for (const h of G.herds) h.travel += h.speed * dt;
    for (const e of G.enemies) {
      tickStatus(e, dt);
      if (e.dead) continue;
      const mul = (e.slowT > 0 ? 0.7 : 1) * (e.stunT > 0 ? 0 : 1);
      if (e.herd) {
        e.x += e.herd.u.x * e.herd.speed * dt * mul;
        e.y += e.herd.u.y * e.herd.speed * dt * mul;
        e.face = Math.atan2(e.herd.u.y, e.herd.u.x);
        if (e.herd.travel > 1900) e.gone = true;
        continue;
      }
      const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
      e.face = Math.atan2(dy, dx);
      if (d > e.r + 15) { const v = e.speed * mul * dt; e.x += (dx / d) * v; e.y += (dy / d) * v; }
      if (d > 1100) { const q = perimeter(); e.x = p.x + q.x; e.y = p.y + q.y; e.poison = 0; e.burnT = 0; }
    }
    G.herds = G.herds.filter((h) => h.travel <= 1900);
    separate();
    G.enemies = G.enemies.filter((e) => !e.dead && !e.gone);
  }
  // 怪彼此推開：格子 28，只看鄰近的格
  function separate() {
    const CELL = 28, grid = new Map();
    const key = (cx, cy) => cx * 92821 + cy;
    for (const e of G.enemies) {
      if (e.dead) continue;
      const kk = key(Math.floor(e.x / CELL), Math.floor(e.y / CELL));
      let b = grid.get(kk);
      if (!b) grid.set(kk, (b = []));
      b.push(e);
    }
    const p = G.p;
    for (const e of G.enemies) {
      if (e.dead) continue;
      const cx = Math.floor(e.x / CELL), cy = Math.floor(e.y / CELL);
      for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
        const b = grid.get(key(cx + ox, cy + oy));
        if (!b) continue;
        for (const f of b) {
          if (f.id <= e.id) continue;
          const dx = f.x - e.x, dy = f.y - e.y, d = Math.hypot(dx, dy) || 0.01, m = e.r + f.r;
          if (d >= m) continue;
          const push = (m - d) * 0.25;
          e.x -= (dx / d) * push; e.y -= (dy / d) * push;
          f.x += (dx / d) * push; f.y += (dy / d) * push;
        }
      }
      const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 0.01, m = e.r + 13;
      if (d < m) { e.x = p.x + (dx / d) * m; e.y = p.y + (dy / d) * m; }
    }
  }
  function update(dt) {
    G.t += dt;
    const p = G.p, mv = moveVec();
    p.x += mv.x * PLAYER_SPEED * dt;
    p.y += mv.y * PLAYER_SPEED * dt;
    p.moving = Math.hypot(mv.x, mv.y) > 0.05;
    if (p.moving) { p.step += dt * 13; p.moveFace = Math.atan2(mv.y, mv.x); } else p.step = 0;
    WEAPON_UPDATE[G.weapon](G.w, dt);
    p.face = busy() ? G.w.aim : p.moveFace;
    updateEnemies(dt);
    updateOrbs(dt);
    updateStars(dt);
    updateSpiders(dt);
    updateGrounds(dt);
    updateSouls(dt);
    for (const f of G.fx) f.t += dt;
    G.fx = G.fx.filter((f) => f.t < f.life);
    for (const n of G.nums) n.t += dt;
    G.nums = G.nums.filter((n) => n.t < 0.75);
    for (const d of G.decals) d.t += dt;
    if (SET.ink) G.decals = G.decals.filter((d) => d.t < SET.ink);
    else G.decals = G.decals.filter((d) => { if (d.t < (d.settle || 0) + 0.05) return true; stamp(d); return false; });
    G.shake *= Math.exp(-dt * 16);
  }

  // ============================== 畫面 ==============================
  const CHUNK = 640, chunks = new Map();
  // 地上的裝飾：每 640 一格，用格子座標當種子，回來時一樣
  function chunk(gx, gy) {
    const kk = `${gx},${gy}`;
    let c = chunks.get(kk);
    if (c) return c;
    if (chunks.size > 300) chunks.clear();
    const r = U.rng(((gx * 73856093) ^ (gy * 19349663)) >>> 0);
    c = [];
    for (let i = 0; i < 2; i++) c.push({ set: 'dry', i: Math.floor(r() * 6), x: gx * CHUNK + r() * CHUNK, y: gy * CHUNK + r() * CHUNK, rot: (r() - 0.5) * 0.35 });
    if (r() < 0.8) c.push({ set: 'stone', i: Math.floor(r() * 6), x: gx * CHUNK + r() * CHUNK, y: gy * CHUNK + r() * CHUNK, rot: 0 });
    for (let i = 0; i < 18; i++) c.push({ set: 'tuft', i: Math.floor(r() * 12), x: gx * CHUNK + r() * CHUNK, y: gy * CHUNK + r() * CHUNK, rot: 0 });
    chunks.set(kk, c);
    return c;
  }
  let camX = 0, camY = 0;
  const inView = (x, y, m) => x > camX - m && x < camX + W + m && y > camY - m && y < camY + H + m;
  function enemySprite(kind, color, v, d) {
    if (kind === 'leader') return SPR.leader[color][d];
    if (kind === 'herd') return SPR.herd[color][v][d];
    return SPR.base[v][d];
  }
  function drawExec(f) {
    const q = f.t / f.life;
    const spr = enemySprite(f.ek, f.color, f.v, f.d);
    const u = { x: Math.cos(f.cut), y: Math.sin(f.cut) }, n = { x: -u.y, y: u.x };
    const off = 3 + 9 * ease(q);
    const al = q < 0.55 ? 1 : 1 - (q - 0.55) / 0.45;
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.beginPath();
      const big = 70;
      ctx.moveTo(f.x - u.x * big, f.y - u.y * big);
      ctx.lineTo(f.x + u.x * big, f.y + u.y * big);
      ctx.lineTo(f.x + u.x * big + n.x * s * big, f.y + u.y * big + n.y * s * big);
      ctx.lineTo(f.x - u.x * big + n.x * s * big, f.y - u.y * big + n.y * s * big);
      ctx.closePath();
      ctx.clip();
      put(spr, f.x + n.x * s * off + u.x * s * 1.5, f.y + n.y * s * off + u.y * s * 1.5, al);
      ctx.restore();
    }
    if (q < 0.7) {
      ctx.globalAlpha = q < 0.45 ? 1 : 1 - (q - 0.45) / 0.25;
      A.cut(ctx, f, f.cut, f.seed, 0.6 + 0.4 * ease(q / 0.15));
      ctx.globalAlpha = 1;
    }
    if (f.seal) put(SPR.seal, f.x + 16, f.y - 24, q < 0.7 ? 1 : 1 - (q - 0.7) / 0.3, 0, 1.5 - 0.5 * ease(q / 0.12));
  }
  function drawHero() {
    const p = G.p, w = G.w;
    const right = Math.cos(p.face) >= 0;
    let hand, fn;
    if (G.weapon === 0) {
      let a;
      if (w.phase === 'raise') a = lerpAng(w.from, w.aim - 1.75, ease(w.t / AXE.RAISE));
      else if (w.phase === 'drop') a = w.aim - 1.75 * (1 - w.t / AXE.DROP);
      else if (w.phase === 'hold') a = w.aim;
      else if (w.phase === 'rec') a = lerpAng(w.aim, axeRest(right), ease(w.t / AXE.REC));
      else a = axeRest(right);
      hand = pol(p, a, 14);
      fn = () => A.axe(ctx, hand, a, true, w.phase === 'hold' || w.phase === 'drop');
    } else if (G.weapon === 1) {
      const pose = staffPose(p, w);
      hand = pose.hand;
      fn = () => A.staff(ctx, pose.hand, pose.sa, pose.charge);
    } else if (G.weapon === 2) {
      let a = right ? 0.75 : Math.PI - 0.75;
      if (w.phase === 'swing') a = w.aim - KNEE.HALF + 2 * KNEE.HALF * ease(w.t / KNEE.SWING);
      hand = pol(p, a, 14);
      fn = () => A.dagger(ctx, hand, a);
    } else {
      hand = pol(p, right ? -1.3 : Math.PI + 1.3, 14);
      fn = () => A.meteorHammer(ctx, hand, p, w.spin);
    }
    A.hero(ctx, p, hand, fn, p.step, false);
  }
  function render() {
    if (!SPR || !G) return;
    const p = G.p;
    const sx = G.shake > 0.3 ? (rnd() - 0.5) * 2 * G.shake : 0, sy = G.shake > 0.3 ? (rnd() - 0.5) * 2 * G.shake : 0;
    camX = p.x - W / 2 + sx;
    camY = p.y - H / 2 + sy;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.translate(-camX, -camY);
    ctx.fillStyle = PAT;
    ctx.fillRect(camX - 2, camY - 2, W + 4, H + 4);
    for (let gx = Math.floor((camX - 200) / CHUNK); gx <= Math.floor((camX + W + 200) / CHUNK); gx++) {
      for (let gy = Math.floor((camY - 120) / CHUNK); gy <= Math.floor((camY + H + 120) / CHUNK); gy++) {
        for (const d of chunk(gx, gy)) if (inView(d.x, d.y, 420)) put(SPR[d.set][d.i], d.x, d.y, null, d.rot);
      }
    }
    ctx.restore();
    put(SPR.vignette, 0, 0);
    ctx.save();
    ctx.translate(-camX, -camY);
    // 地上的墨（砸擊、星、大流星）：先畫印進地面的，再畫還沒乾的
    if (inkChunks.size) {
      for (let gx = Math.floor(camX / INK_CH); gx <= Math.floor((camX + W) / INK_CH); gx++) {
        for (let gy = Math.floor(camY / INK_CH); gy <= Math.floor((camY + H) / INK_CH); gy++) {
          const c = inkChunk(gx, gy, false);
          if (c) ctx.drawImage(c.cv, gx * INK_CH, gy * INK_CH, INK_CH, INK_CH);
        }
      }
    }
    for (const d of G.decals) {
      const s = SPR[d.set][d.i];
      if (inView(d.x, d.y, s.w / 2)) put(s, d.x, d.y, decalAlpha(d), d.rot);
    }
    for (const g of G.grounds) {
      if (!inView(g.x, g.y, 130)) continue;
      put(SPR.fireG[g.v], g.x, g.y, Math.min(1, g.t / 0.12) * (g.t > g.life - 0.5 ? (g.life - g.t) / 0.5 : 1));
    }
    for (const w of G.webs) put(SPR.web[w.v], w.x, w.y, Math.min(1, w.t / 0.15) * (w.t > w.life - 0.6 ? (w.life - w.t) / 0.6 : 1), w.rot);
    for (const s of G.stars) put(SPR[s.big ? 'warn120' : 'warn60'][s.big ? s.v % 2 : s.v], s.x, s.y, Math.min(1, s.t / 0.08));
    for (const f of G.fx) {
      if (f.kind !== 'death' || !inView(f.x, f.y, 40)) continue;
      const q = f.t / f.life;
      put(SPR.death[f.v], f.x, f.y, q < 0.15 ? 1 : 1 - (q - 0.15) / 0.85, f.rot, f.sc * (0.7 + 0.3 * ease(f.t / 0.12)));
    }
    // 怪：底下的狀態暈 → 怪（由上往下） → 頭上的狀態
    const vis = [];
    for (const e of G.enemies) if (!e.dead && inView(e.x, e.y, 50)) vis.push(e);
    vis.sort((a, b) => a.y - b.y);
    const boilK = SET.boil ? G.t * 8 : 0;
    for (const e of vis) {
      const sc = e.r / 11;
      if (e.poison > 0) put(SPR.poisonU[e.v], e.x, e.y, null, 0, sc);
      if (e.burnT > 0) put(SPR.burnU[e.v], e.x, e.y, null, 0, sc);
    }
    for (const e of vis) {
      const y = e.y + Math.sin(G.t * 7 + e.wob) * 1.2;
      const d = dirIdx(e.face, 8);
      const v = SET.boil ? (e.v + Math.floor(boilK + e.ph * 8)) % 3 : e.v;
      if (e.kind === 'leader') {
        put(SPR.leader[e.color][d], e.x, y);
        if (e.flash > 0) {
          const g = ctx.createRadialGradient(e.x, y, 0, e.x, y, e.r * 1.4);
          g.addColorStop(0, 'rgba(255,253,245,0.9)'); g.addColorStop(1, 'rgba(255,253,245,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(e.x, y, e.r * 1.4, 0, TAU); ctx.fill();
        }
      } else if (e.flash > 0) put(SPR.hit[v][d], e.x, y);
      else put(enemySprite(e.kind, e.color, v, d), e.x, y);
    }
    for (const e of vis) {
      const sc = e.r / 11, y = e.y + Math.sin(G.t * 7 + e.wob) * 1.2;
      const v = SET.boil ? (e.v + Math.floor(boilK + e.ph * 8)) % 3 : e.v;
      if (e.poison > 0) put(SPR.poisonO[v], e.x, y, null, 0, sc);
      if (e.burnT > 0) put(SPR.burnO[v], e.x, y, null, 0, sc);
    }
    // 蜘蛛
    for (const s of G.spiders) {
      if (!inView(s.x, s.y, 30)) continue;
      const v = SET.boil ? (s.v + Math.floor(boilK)) % 2 : s.v;
      if (s.st === 'hop') {
        const end = edgePoint(s.tg, s.hop.from);
        A.hopArc(ctx, s.hop.from, end, Math.min(1, s.hop.q));
        put(SPR.spider[v][1][dirIdx(s.face, 16)], s.x, s.y);
      } else {
        const v2 = s.st === 'idle' ? (v + Math.floor(s.walk)) % 2 : v;
        put(SPR.spider[v2][0][dirIdx(s.face, 16)], s.x, s.y);
      }
    }
    // 魂：同色的光點拖尾 → 發光的魂
    for (const s of G.souls) {
      if (!inView(s.x, s.y, 30)) continue;
      if (s.t >= 0.3) {
        const dx = s.x - p.x, dy = s.y - p.y, l = Math.hypot(dx, dy) || 1;
        const sp = Math.min(1, (320 + (s.t - 0.3) * 1500) / 900);
        for (let j = 1; j <= 3; j++) put(SPR.glow[s.color], s.x + (dx / l) * j * (6 + 8 * sp), s.y + (dy / l) * j * (6 + 8 * sp), 0.55 - j * 0.14, 0, 1 - j * 0.18);
      }
      put(SPR.soul[s.color], s.x, s.y);
    }
    for (const f of G.fx) {
      const q = f.t / f.life;
      if (f.kind === 'ring') put(SPR.fireRing[f.v], f.x, f.y, 1 - q * q, f.rot, 0.8 + 0.2 * ease(f.t / 0.12));
      else if (f.kind === 'bite') K.splatter(ctx, f.x, f.y, 6, f.r * 1.6 * (0.6 + q * 0.6), 1.3, 0.8 * (1 - q), f.seed, GREEN);
      else if (f.kind === 'exec') drawExec(f);
    }
    // 投射物
    for (const o of G.orbs) {
      const pts = o.hist.concat([[o.x, o.y]]);
      if (pts.length >= 3) TR.trail(ctx, pts, 'fire', 14, o.seed);
      TR.orb(ctx, o, { x: Math.cos(o.a), y: Math.sin(o.a) }, 'fire', 12, o.seed + 20);
    }
    for (const s of G.stars) {
      if (s.big) {
        if (s.t > s.warn - 0.45) { const c = pol(s, FALL, -480 * ((s.warn - s.t) / 0.45)); put(SPR.bigMet[0], c.x, c.y); }
      } else if (s.t > s.warn - 0.28) {
        const c = pol(s, FALL, -320 * ((s.warn - s.t) / 0.28));
        put(SPR.star[s.v], c.x, c.y);
      }
    }
    if (G.weapon === 2 && G.w.phase === 'swing') {
      const w = G.w, q = Math.min(1, w.t / KNEE.SWING);
      ctx.globalAlpha = w.t > KNEE.SWING ? Math.max(0, 1 - (w.t - KNEE.SWING) / 0.1) : 1;
      TR.sweep(ctx, p, w.aim - KNEE.HALF, w.aim - KNEE.HALF + 2 * KNEE.HALF * Math.max(0.15, ease(q)), KNEE.REACH, 26, 12400 + A.seedOff);
      ctx.globalAlpha = 1;
    }
    drawHero();
    for (const f of G.fx) if (f.kind === 'pop') put(SPR.glow[f.color], p.x, p.y - 4, 1 - f.t / f.life, 0, 1 + (f.t / f.life) * 1.6);
    // 傷害數字
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.lineJoin = 'round';
    for (const n of G.nums) {
      const q = n.t / 0.75, y = n.y - 26 * ease(q), al = q < 0.7 ? 1 : 1 - (q - 0.7) / 0.3;
      if (n.crit) { put(SPR.crit[n.v], n.x, y - 7, al); ctx.font = `400 30px ${K.BRUSH_FONT}`; ctx.lineWidth = 6; }
      else { ctx.font = `400 20px ${K.BRUSH_FONT}`; ctx.lineWidth = 4; }
      ctx.globalAlpha = al;
      ctx.strokeStyle = 'rgba(240,232,212,0.85)';
      ctx.strokeText(n.text, n.x, y);
      ctx.fillStyle = `rgba(${INKC},0.95)`;
      ctx.fillText(n.text, n.x, y);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    drawHud();
  }
  function drawHud() {
    put(SPR.hud, 0, 0);
    const H0 = U.HUD;
    const sec = Math.floor(G.t);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.font = `400 38px ${K.BRUSH_FONT}`;
    ctx.shadowColor = `rgba(${INKC},0.45)`;
    ctx.shadowBlur = 3;
    ctx.fillStyle = `rgba(${INKC},0.93)`;
    ctx.fillText(`${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`, H0.time.x, H0.time.y + 12);
    ctx.shadowBlur = 0;
    ctx.font = `400 16px ${K.BRUSH_FONT}`;
    ctx.fillStyle = `rgba(${INKC},0.62)`;
    ctx.fillText(`場上 ${G.enemies.length} 隻`, H0.sub.x, H0.sub.y + 10);
    const st = H0.stock, colW = st.w / 5;
    ctx.font = `400 16px ${K.BRUSH_FONT}`;
    ctx.fillStyle = `rgba(${INKC},0.9)`;
    G.stock.forEach((n, i) => ctx.fillText(String(n), st.x + colW * (i + 0.5), st.y + 50));
    ctx.textAlign = 'left';
    const wpn = WEAPONS[G.weapon];
    ctx.font = `400 20px ${K.BRUSH_FONT}`;
    ctx.fillStyle = `rgba(${INKC},0.9)`;
    ctx.fillText(wpn.name, 18, 78);
    const nw = ctx.measureText(wpn.name).width;
    ctx.font = `400 14px ${K.BRUSH_FONT}`;
    ctx.fillStyle = `rgba(${INKC},0.6)`;
    ctx.fillText(wpn.tier, 18 + nw + 8, 78);
    ctx.restore();
    if (touch) {
      const r = stage.getBoundingClientRect();
      const ax = ((touch.x0 - r.left) / r.width) * W, ay = ((touch.y0 - r.top) / r.height) * H;
      const bx = ((touch.x - r.left) / r.width) * W, by = ((touch.y - r.top) / r.height) * H;
      ctx.save();
      ctx.strokeStyle = `rgba(${INKC},0.35)`;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(ax, ay, 46 * (W / r.width), 0, TAU); ctx.stroke();
      ctx.fillStyle = `rgba(${INKC},0.3)`;
      const m = Math.min(1, Math.hypot(bx - ax, by - ay) / (46 * (W / r.width)));
      const a = Math.atan2(by - ay, bx - ax);
      ctx.beginPath(); ctx.arc(ax + Math.cos(a) * m * 46 * (W / r.width), ay + Math.sin(a) * m * 46 * (W / r.width), 16 * (W / r.width), 0, TAU); ctx.fill();
      ctx.restore();
    }
  }

  // ============================== 迴圈 ==============================
  const STATS = { fps: 0, ms: 0, bake: 0, frames: 0, worst: 0 };
  let started = false, paused = false, last = 0, acc = 0, accMs = 0, accN = 0, worst = 0;
  const fpsEl = document.getElementById('fps');
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    if (!started || paused || !ready) return;
    const t0 = performance.now();
    if (G.hitstop > 0) G.hitstop -= dt;
    else update(dt);
    A.seedOff = SET.boil ? (Math.floor(G.t * 8) % 3) * 7919 : 0;
    render();
    const ms = performance.now() - t0;
    acc += dt; accMs += ms; accN++; worst = Math.max(worst, ms);
    STATS.frames++;
    if (acc >= 0.5) {
      STATS.fps = accN / acc; STATS.ms = accMs / accN; STATS.worst = worst;
      fpsEl.textContent = `${Math.round(STATS.fps)} fps · 每張 ${STATS.ms.toFixed(1)} ms`;
      acc = 0; accMs = 0; accN = 0; worst = 0;
    }
  }

  // ============================== 輸入與介面 ==============================
  const ov = document.getElementById('ov'), ovMsg = document.getElementById('ov-msg'), goBtn = document.getElementById('go');
  function start() {
    if (!ready) return;
    started = true; paused = false;
    ov.hidden = true;
    last = 0;
  }
  function pause() {
    if (!started || paused) return;
    paused = true;
    keys.clear(); touch = null;
    ovMsg.textContent = '暫停中';
    goBtn.textContent = '繼續';
    ov.hidden = false;
  }
  goBtn.addEventListener('click', (e) => { e.stopPropagation(); start(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  window.addEventListener('blur', () => { keys.clear(); touch = null; });
  window.addEventListener('keydown', (e) => {
    const kk = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(kk)) e.preventDefault();
    if (!started || paused) { if (ready && (kk === ' ' || kk === 'enter')) start(); return; }
    if (kk === 'escape' || kk === 'p') { pause(); return; }
    if (kk >= '1' && kk <= '4') setWeapon(+kk - 1);
    if (kk === 'r') newGame();
    keys.add(kk);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  // 觸控／滑鼠：按住拖動＝類比搖桿（按鈕列上不算）
  document.addEventListener('pointerdown', (e) => {
    if (e.target.closest('#bar') || e.target.closest('#ov')) return;
    if (!started || paused) return;
    touch = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY };
  });
  document.addEventListener('pointermove', (e) => { if (touch && e.pointerId === touch.id) { touch.x = e.clientX; touch.y = e.clientY; } });
  const endTouch = (e) => { if (touch && e.pointerId === touch.id) touch = null; };
  document.addEventListener('pointerup', endTouch);
  document.addEventListener('pointercancel', endTouch);

  const bar = document.getElementById('bar');
  function updateButtons() {
    bar.querySelectorAll('button[data-w]').forEach((b) => b.setAttribute('aria-pressed', String(G && +b.dataset.w === G.weapon)));
    bar.querySelectorAll('button[data-d]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.d === SET.density)));
    bar.querySelectorAll('button[data-b]').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.b === '1') === SET.boil)));
    bar.querySelectorAll('button[data-i]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.i === SET.ink)));
  }
  bar.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.w != null) setWeapon(+b.dataset.w);
    else if (b.dataset.d != null) SET.density = +b.dataset.d;
    else if (b.dataset.b != null) SET.boil = b.dataset.b === '1';
    else if (b.dataset.i != null) { SET.ink = +b.dataset.i; if (SET.ink) inkChunks.clear(); }
    else if (b.id === 'restart') newGame();
    saveSet();
    updateButtons();
    b.blur();
  });

  // ============================== 開始 ==============================
  window.addEventListener('resize', layout);
  async function boot() {
    newGame();
    layout();
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    try {
      await Promise.race([
        Promise.allSettled([
          document.fonts.load(`400 20px "Yuji Syuku"`, '0123456789:場上隻處刑斧火法杖膝丸蜘蛛切流星錘天墜T34十八級／'),
          document.fonts.load('700 20px "Noto Serif TC"', '斬'),
        ]),
        sleep(6000),
      ]);
    } catch (e) { /* 字型載不到就用替代字型 */ }
    await sleep(30);
    bakeAll();
    ready = true;
    render();
    ovMsg.textContent = '準備好了';
    goBtn.disabled = false;
    goBtn.textContent = '開始';
    if (AUTO) start();
    requestAnimationFrame(frame);
  }
  window.__PLAY = { get G() { return G; }, SET, STATS, setWeapon, start, pause, get k() { return k; } };
  boot();
})();
