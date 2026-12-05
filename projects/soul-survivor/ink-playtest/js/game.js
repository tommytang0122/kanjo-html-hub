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
  // 主角的血與受傷（cfg.gd：PLAYER_HP 120、HURT_INVULN 0.5、REGEN_PER_SEC 0.008、base_touch = 3.5 + 0.5 × 分鐘）
  const PLAYER_HP = 120, PLAYER_R = 13, HURT_INVULN = 0.5, REGEN = 0.008;
  const DODGE = { DIST: 180, TIME: 0.15, CD: 2 };
  // 總編號＝陣列索引；頁內的順序＝陣列裡同一頁的先後。新武器照 spec §2 的順序插進來
  const PAGES = ['近戰', '遠程'];
  const WEAPONS = [
    { key: 'axe', id: 'executioner_verdict', name: '處刑・斷罪', short: '斷罪', tier: 'T4', page: 0 },
    { key: 'fubuki', id: 'fubuki_blade_wind', name: '破碎刀・冰閃', short: '破碎刀', tier: 'T4', page: 0 },
    { key: 'knee', id: 'charlotte_nest', name: '膝丸・蜘蛛切', short: '膝丸', tier: 'T4', page: 0 },
    { key: 'reaper', id: 'netherworld_reaper', name: '死神之鐮', short: '死神', tier: 'T4', page: 0 },
    { key: 'spear', id: 'tonbokiri_musou', name: '蜻蛉切・無雙', short: '蜻蛉切', tier: 'T4', page: 0 },
    { key: 'drum', id: 'drum_thunder', name: '鼓神・雷鳴', short: '鼓神', tier: 'T4', page: 0 },
    { key: 'volcano', id: 'fire_volcano_hammer', name: '火山巨人錘', short: '火山', tier: 'T4', page: 0 },
    { key: 'staff', id: 'sage_staff', name: '賢者法杖・火', short: '賢者', tier: 'T4', page: 1 },
    { key: 'meteor', id: 'meteor_skyfall', name: '流星・天墜', short: '流星', tier: 'T4', page: 1 },
    { key: 'mjolnir', id: 'thunder_god_mace', name: '妙爾尼爾', short: '雷錘', tier: 'T4', page: 1 },
    { key: 'needle', id: 'venom_detonator', name: '梨花針・毒雨', short: '梨花針', tier: 'T4', page: 1 },
    { key: 'fujin', id: 'fujin_tornado', name: '風神・龍捲', short: '風神', tier: 'T4', page: 1 },
    { key: 'bow', id: 'swallow_flock', name: '歸燕・群翔', short: '歸燕', tier: 'T4', page: 1 },
    { key: 'lantern', id: 'ghost_lantern_parade', name: '鬼燈・百鬼夜行', short: '鬼燈', tier: 'T4', page: 1 },
    { key: 'hana', id: 'hanafuda_hanami', name: '花札・花見酒', short: '花札', tier: 'T4', page: 1 },
  ];
  const WI = {};
  WEAPONS.forEach((w, i) => { WI[w.key] = i; });
  const curKey = () => WEAPONS[G.weapon].key;
  // 數字鍵目前對哪一頁（不存在 G 裡：重來不換頁）
  let uiPage = 0;
  function weaponAt(page, slot) {
    const list = [];
    WEAPONS.forEach((w, i) => { if (w.page === page) list.push(i); });
    return slot < list.length ? list[slot] : -1;
  }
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
  const GOD = QS.get('god') === '1'; // 測試用：不扣血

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
    // 斷罪：整圈的墨弧，內圈一層淡朱
    S.whirl = sprite(2 * 215 + 60, 2 * 215 + 60, 245, 245, (g) => {
      // 內圈用柔邊的圓（K.wash 只有 18 個頂點，半徑一大就看得出稜角）
      const gr = g.createRadialGradient(0, 0, 10, 0, 0, 112);
      gr.addColorStop(0, `rgba(${PIGF[0]},0.05)`);
      gr.addColorStop(0.8, `rgba(${PIGF[0]},0.15)`);
      gr.addColorStop(1, `rgba(${PIGF[0]},0)`);
      g.fillStyle = gr;
      g.beginPath(); g.arc(0, 0, 112, 0, TAU); g.fill();
      TR.sweep(g, O, 0, TAU * 0.98, 215, 46, 15301);
    });
    S.bleedU = times(3, (v) => sprite(60, 60, 30, 30, (g) => A.bleedMark(g, E11, true, 15100 + v * 7)));
    S.bleedO = times(3, (v) => sprite(60, 60, 30, 30, (g) => A.bleedMark(g, E11, false, 15200 + v * 7)));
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
    // 介面：血條那一塊挖掉，改成每畫格依血量貼（底一筆淡墨＋30 段長短不同的朱）
    S.hud = sprite(W, 92, 0, 0, (g) => {
      K.hud(g, { hud: { hp: PLAYER_HP, maxHp: PLAYER_HP, xp: 0.35, time: '', label: '', stock: ['', '', '', '', ''] } });
      g.clearRect(0, 0, 262, 39);
    });
    const HP = U.HUD.hp, hy = HP.y + HP.h / 2;
    S.hpBg = sprite(280, 42, 0, 0, (g) => K.stroke(g, [[HP.x, hy], [HP.x + HP.w, hy - 1]], { w: 22, a: 0.22, ti: 0.02, to: 0.08, dry: 0.5, seed: 1701, bristles: 16, body: 0.5 }));
    S.hpFill = times(31, (i) => (i ? sprite(280, 42, 0, 0, (g) => K.stroke(g, [[HP.x + 2, hy], [HP.x + Math.max(6, HP.w * (i / 30)), hy - 1]], { w: 17, a: 0.9, col: '198,50,34', ti: 0.03, to: 0.12, dry: 0.5, seed: 1702, bristles: 14, body: 0.6 })) : null));
    // 受傷：畫面四周一圈朱；主角的血是朱墨點
    S.hurtVig = sprite(W, H, 0, 0, (g) => {
      const gr = g.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.62);
      gr.addColorStop(0, 'rgba(198,50,34,0)');
      gr.addColorStop(0.7, 'rgba(198,50,34,0.18)');
      gr.addColorStop(1, 'rgba(170,36,24,0.55)');
      g.fillStyle = gr;
      g.fillRect(0, 0, W, H);
    });
    S.redSplat = times(3, (v) => sprite(64, 64, 32, 32, (g) => {
      K.wash(g, 0, 0, 4.5, { col: PIGF[0], a: 0.75, seed: 14000 + v, rough: 0.3 });
      K.splatter(g, 0, 0, 8, 18, 1.9, 0.9, 14010 + v, PIGF[0]);
    }));
    S.redBig = times(1, () => sprite(150, 150, 75, 75, (g) => {
      K.wash(g, 0, 0, 16, { col: PIGF[0], a: 0.8, seed: 14100, rough: 0.35, rim: '150,30,20', rimA: 0.5 });
      K.splatter(g, 0, 0, 26, 56, 2.6, 0.95, 14101, PIGF[0]);
      K.splatter(g, 0, 0, 12, 40, 1.6, 0.8, 14102);
    }));
    S.hat = sprite(52, 30, 26, 15, (g) => A.hat(g, 0, 0));
    S.ghost = sprite(40, 40, 20, 28, (g) => A.ghost(g, 0, 0, 0.45, 7200));
    // 冰緩、凍住、麻痺的記號
    S.chillU = times(3, (v) => mark('markUnder', 'chill', 6200 + v * 7));
    S.chillO = times(3, (v) => mark('markOver', 'chill', 6300 + v * 7));
    S.freezeO = times(3, (v) => mark('markOver', 'freeze', 6400 + v * 7));
    S.shockU = times(3, (v) => mark('markUnder', 'shock', 7150 + v * 7));
    S.shockO = times(3, (v) => mark('markOver', 'shock', 7180 + v * 7));
    // 吹雪：冰刀波（朝右烘，畫的時候轉）、碎冰（半徑 200）
    S.crescent = times(3, (v) => sprite(48, 82, 32, 41, (g) => TR.crescent(g, O, 0, 'ice', 6500 + v * 10)));
    S.iai = [44, 26].map((wd, i) => sprite(2 * 220 + 40, 2 * 220 + 40, 240, 240, (g) => A.iaiRing(g, TR, 220, wd, 15500 + i * 13)));
    S.iceBurst = times(2, (v) => sprite(480, 480, 240, 240, (g) => TR.area(g, O, 220, 'ice', 6100 + v * 13)));
    // 落雷的圈（妙爾尼爾用）
    S.tRing = times(2, (v) => sprite(236, 236, 118, 118, (g) => TR.ring(g, O, 90, 'thunder', 7300 + v * 11)));
    // 妙爾尼爾：錘（柄朝下）、錘子帶的電網（半徑 100）
    S.mjolnir = sprite(84, 84, 42, 42, (g) => A.mjolnir(g, O, Math.PI / 2, 15700));
    S.net = times(2, (v) => sprite(240, 240, 120, 120, (g) => TR.area(g, O, 100, 'thunder', 15710 + v * 9, { ringOnly: true, motes: 8 })));
    // 歸燕：箭（朝右、箭頭在原點）、燕子兩個翅膀位置、命中爆炸的墨圈
    S.arrow = sprite(62, 22, 50, 11, (g) => A.arrow(g, O, 0, 3400));
    S.swallow = times(2, (f) => sprite(60, 60, 30, 30, (g) => A.swallow(g, O, 0, 3300, f ? 0.55 : 1)));
    S.iring = times(3, (v) => sprite(132, 132, 66, 66, (g) => TR.ring(g, O, 50, null, 3100 + v * 10)));
    // 鬼燈：光環（半徑 280）、鬼火、鬼火的彈
    S.lanAura = sprite(600, 600, 300, 300, (g) => TR.area(g, O, 280, 'fire', 8100, { ringOnly: true, motes: 0 }));
    S.wisp = times(2, (v) => sprite(40, 50, 20, 32, (g) => A.wisp(g, TR, O, 8900 + v * 10)));
    S.seek = sprite(34, 22, 22, 11, (g) => TR.orb(g, O, { x: 1, y: 0 }, 'ghost', 4.5, 8850));
    // 花札：雄鹿（朝右／朝左）、鹿的震盪區、蝴蝶、蝶的彈、豬與花見酒的震波
    S.stag = times(2, (f) => sprite(196, 166, f ? 76 : 120, 98, (g) => A.stag(g, TR, O, f ? Math.PI : 0, 10400)));
    S.stagZone = times(2, (v) => sprite(240, 240, 120, 120, (g) => TR.ring(g, O, 100, null, 10050 + v * 7)));
    S.fly = times(2, (f) => sprite(32, 26, 16, 13, (g) => A.butterfly(g, TR, O, 0, f ? 0.45 : 1)));
    S.flyDot = sprite(12, 12, 6, 6, (g) => { const c = []; for (let j = 0; j < 14; j++) { const t = (j / 14) * TAU; c.push([Math.cos(t) * 3.4, Math.sin(t) * 3.4]); } window.FX.block(g, c, '#f8f3e6', 1.1, 10310); });
    S.wave150 = sprite(340, 340, 170, 170, (g) => A.inkWave(g, O, 150, 10600));
    S.wave460 = sprite(964, 964, 482, 482, (g) => A.inkWave(g, O, 460, 10100));
    // 火山：三圈火的震波（120、200、300）、火球
    S.vring = [120, 200, 300].map((R, i) => sprite(2 * R + 30, 2 * R + 30, R + 15, R + 15, (g) => TR.area(g, O, R, 'fire', 11400 + i * 17, { ringOnly: true, motes: 0 })));
    S.fam = sprite(30, 30, 15, 15, (g) => TR.orb(g, O, { x: 1, y: 0 }, 'fire', 6, 15400));
    S.fireOrb = sprite(42, 30, 28, 15, (g) => TR.orb(g, O, { x: 1, y: 0 }, 'fire', 8, 11550));
    // 火山：小火山、噴發的煙
    S.mount = times(2, (v) => sprite(80, 60, 40, 34, (g) => A.volcano(g, O, 15600 + v * 11)));
    S.smoke = sprite(50, 50, 25, 32, (g) => A.smoke(g, O, 15650));
    // 蜻蛉切：突刺（朝右、從原點起，長 220）
    S.thrust = times(2, (v) => sprite(250, 40, 10, 20, (g) => A.thrust(g, 220, 15810 + v * 7)));
    // 風神：風爆（半徑 70）、龍捲四格
    S.wburst = times(3, (v) => sprite(170, 170, 85, 85, (g) => A.windBurst(g, O, 70, 15900 + v * 13)));
    S.tornado = times(4, (f) => sprite(110, 120, 55, 100, (g) => A.tornado(g, O, f, 15950)));
    // 鼓神：砸點的墨滴環（R55）、音波（半徑 220，畫的時候依半徑縮）、巴紋（沒疊／已疊）
    S.drumHit = times(3, (v) => splashSpr(55, 16000 + v * 31));
    S.sound = times(2, (v) => sprite(480, 480, 240, 240, (g) => A.soundRing(g, O, 220, 16100 + v * 9)));
    S.tomoe = [0, 1].map((on) => sprite(26, 30, 13, 12, (g) => A.tomoe(g, 0, 0, 6, !!on, 16200 + on)));
    // 梨花針：針（朝右、針尖在原點）、毒爆（半徑 150）、毒雲（半徑 90）
    S.needle = sprite(30, 10, 22, 5, (g) => A.needle(g, O, 0, 16400));
    S.pboom = times(2, (v) => sprite(340, 340, 170, 170, (g) => A.poisonBoom(g, O, 150, 16410 + v * 9)));
    S.cloud = times(2, (v) => sprite(220, 220, 110, 110, (g) => TR.area(g, O, 90, 'poison', 16450 + v * 9)));
    // 死神之鐮：黑刀波（朝右）、斬痕（半徑 160、朝右）、變身的腳下墨團、頭上量表（0–10 格）
    S.rwave = sprite(60, 100, 50, 50, (g) => A.reapWave(g, 16510));
    S.mark = times(2, (v) => sprite(2 * 160 + 40, 2 * 160 + 40, 180, 180, (g) => A.reapMark(g, 160, REAP.HALF, 16520 + v * 7)));
    S.reapAura = sprite(150, 80, 75, 40, (g) => A.reapAura(g, 16540));
    // 量表：底下一筆淡墨的全長，上面依進度一筆濃墨（第 0 格只有底）
    S.meter = times(11, (i) => sprite(40, 12, 2, 6, (g) => {
      K.stroke(g, [[0, 0], [33, 0]], { w: 4, a: 0.25, ti: 0.05, to: 0.1, dry: 0.4, seed: 16549, bristles: 3 });
      if (i) K.stroke(g, [[0, 0], [3 + 30 * (i / 10), 0]], { w: 4.5, a: 0.95, ti: 0.05, to: 0.2, dry: 0.3, seed: 16550, bristles: 3 });
    }));
    SPR = S;
    STATS.bake = performance.now() - t0;
  }

  // ============================== 狀態 ==============================
  // 各武器自己的場上物件：換武器、重來時清掉
  const FIELD = ['orbs', 'stars', 'spiders', 'webs', 'grounds', 'crescents', 'arrows', 'wisps', 'seekers', 'cards', 'stags', 'zones', 'flies', 'waves', 'shocks', 'balls', 'famOrbs', 'famZones', 'minis', 'mounts', 'hammers', 'pillars', 'winds', 'tornados', 'sound', 'needles', 'clouds', 'rwaves', 'marks'];
  let G = null;
  function newGame() {
    const weapon = G ? G.weapon : clamp(+(QS.get('w') || 0) | 0, 0, WEAPONS.length - 1);
    uiPage = WEAPONS[weapon].page;
    G = {
      t: 0, p: { x: 0, y: 0, face: -0.4, moveFace: -0.4, step: 0, moving: false },
      enemies: [], herds: [], souls: [], decals: [], fx: [], nums: [],
      stock: [0, 0, 0, 0, 0], kills: 0, shake: 0, hitstop: 0, herdT: 9, tideColor: pick(4), tideT: 40, weapon, w: null, nextId: 1,
      hp: PLAYER_HP, maxHp: PLAYER_HP, invuln: 0, hurtT: 0, blinkT: 0, dodgeCd: 0, dash: null, dead: false, deadT: 0, hat: null, damageTaken: 0,
      stat: {},
    };
    for (const f of FIELD) G[f] = [];
    G.w = newWeaponState();
    inkChunks.clear();
    updateButtons();
  }
  function newWeaponState() { return { phase: 'idle', t: 0, cd: 0.3, aim: G ? G.p.face : 0, volley: 0, spin: 0, dir: 1, count: 0, extra: 0, glow: 0, boarT: 0, round: [], showT: 0, throws: 0, beat: 0, beatT: 0 }; }
  function setWeapon(i) {
    if (!G || i < 0 || i >= WEAPONS.length) return;
    uiPage = WEAPONS[i].page;
    if (i !== G.weapon) {
      G.weapon = i;
      G.w = newWeaponState();
      for (const f of FIELD) G[f] = [];
    }
    updateButtons();
  }
  function mkE(kind, x, y, o) {
    return {
      id: G.nextId++, kind, x, y, r: o.r, hp: o.hp, maxHp: o.hp, speed: o.speed, color: o.color, herd: o.herd || null, elite: kind === 'leader',
      v: pick(3), ph: rnd(), wob: rnd() * TAU, face: 0, flash: 0, poison: 0, poisonT: 0, poisonTick: 0.5, bleed: 0, bleedT: 0, bleedTick: 0.5, burnT: 0, burnTick: 0.5, slowT: 0, stunT: 0,
      chillT: 0, freezeT: 0, shockT: 0, kx: 0, ky: 0, dead: false,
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
  // 測試用：招式發生的次數（probe 讀 G.stat）
  function bump(k) { G.stat[k] = (G.stat[k] || 0) + 1; }
  function addNum(e, amt, crit) {
    G.nums.push({ x: e.x + (rnd() - 0.5) * 12, y: e.y - e.r - 6, text: String(Math.round(amt)), crit: !!crit, t: 0, v: pick(3) });
    if (G.nums.length > 48) G.nums.shift();
  }
  function hurt(e, amt, o) {
    if (e.dead) return false;
    o = o || {};
    e.hp -= amt;
    if (!o.dot) { e.flash = 0.12; if (!o.quiet) addNum(e, amt, o.crit); }
    if (e.hp <= 0) { kill(e, o); return true; }
    return false;
  }
  // 一般的命中：20% 暴擊 ×2；回傳有沒有打死
  function hit(e, dmg, o) {
    const crit = rnd() < 0.2;
    return hurt(e, dmg * (crit ? 2 : 1), Object.assign({ crit }, o));
  }
  function kill(e, o) {
    e.dead = true;
    if (!G.dead) G.kills++;
    const n = e.kind === 'leader' ? 8 : 1;
    for (let i = 0; i < n; i++) spawnSoul(e.x, e.y, e.color);
    if (!o.exec) G.fx.push({ kind: 'death', x: e.x, y: e.y, t: 0, life: 1.3, v: pick(6), rot: rnd() * TAU, sc: e.kind === 'leader' ? 1.9 : 1 });
    if (G.weapon === WI.knee && e.poison > 0) spawnSpider(e);
    if (G.weapon === WI.lantern && e.burnT > 0) spawnWisp(e);
    // 死神變身中：每殺一隻回 1 血，每秒最多 8
    if (curKey() === 'reaper' && G.w.form > 0 && G.w.healSec < REAP.HEAL_CAP && !G.dead) { G.w.healSec++; G.hp = Math.min(G.maxHp, G.hp + 1); }
  }
  function addPoison(e, n) { e.poison = Math.min(10, e.poison + n); e.poisonT = 3; }
  // 流血（死神之鐮用）：每 0.5 秒扣 2 × 層數（拿著死神之鐮 ×2），3 秒沒補就清掉，上限 12
  const BLEED = { TICK: 0.5, DMG: 2, TIME: 3, CAP: 12 };
  function addBleed(e, n) { if (e.dead) return; e.bleed = Math.min(BLEED.CAP, e.bleed + n); e.bleedT = BLEED.TIME; }
  function bleedMul() { return curKey() === 'reaper' ? 2 : 1; }
  function tickStatus(e, dt) {
    if (e.poison > 0) {
      e.poisonT -= dt;
      e.poisonTick -= dt;
      if (e.poisonTick <= 0) { e.poisonTick += 0.5; hurt(e, 2.5 * e.poison, { dot: true }); }
      if (e.poisonT <= 0) e.poison = 0;
    }
    if (e.bleed > 0) {
      e.bleedT -= dt;
      e.bleedTick -= dt;
      if (e.bleedTick <= 0) { e.bleedTick += BLEED.TICK; hurt(e, BLEED.DMG * e.bleed * bleedMul(), { dot: true }); }
      if (e.bleedT <= 0) e.bleed = 0;
    }
    if (e.burnT > 0) {
      e.burnT -= dt;
      e.burnTick -= dt;
      if (e.burnTick <= 0) { e.burnTick += 0.5; hurt(e, 6, { dot: true }); }
    }
    if (e.slowT > 0) e.slowT -= dt;
    if (e.stunT > 0) e.stunT -= dt;
    if (e.chillT > 0) e.chillT -= dt;
    if (e.freezeT > 0) e.freezeT -= dt;
    if (e.shockT > 0) e.shockT -= dt;
    if (e.flash > 0) e.flash -= dt;
  }
  function chill(e, t) { if (!e.dead) e.chillT = Math.max(e.chillT, t); }
  function freeze(e, t) { if (!e.dead) e.freezeT = Math.max(e.freezeT, t); }
  function shock(e, t) { if (!e.dead) e.shockT = Math.max(e.shockT, t); }
  function speedMul(e) {
    if (e.freezeT > 0 || e.shockT > 0 || e.stunT > 0) return 0;
    return Math.min(e.slowT > 0 ? 0.7 : 1, e.chillT > 0 ? 0.6 : 1);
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

  // ============================== 處刑・斷罪（T4）：砸擊，落點留墨滴環；圈裡 25% 以下的被斬殺、斬殺了就免冷卻；
  // 每第 4 下是迴旋斬（半徑 215，外圈 ×2、內圈 ×0.5 吸血），迴旋斬有斬殺下一下也是迴旋斬 ==============================
  const AXE = { DIST: 135, R: 80, RAISE: 0.24, DROP: 0.07, HOLD: 0.16, REC: 0.22, CD: 0.7, DMG: 49, EVERY: 4, WHIRL_R: 215, SPIN: 0.22, HEAL: 0.05, HEAL_CAP: 0.15 };
  function axeRest(right) { return right ? -2.0 : -Math.PI + 2.0; }
  function axeUpdate(w, dt) {
    const p = G.p;
    if (w.phase === 'idle') {
      w.cd -= dt;
      if (w.cd > 0) return;
      // 每第 4 下、或上一下迴旋斬有斬殺：迴旋斬（看身邊一圈有沒有怪）
      const whirl = w.chain || (w.count + 1) % AXE.EVERY === 0;
      if (!nearestEnemy(p.x, p.y, whirl ? AXE.WHIRL_R : AXE.DIST + AXE.R)) return;
      w.count++;
      w.isWhirl = whirl; w.chain = false;
      if (whirl) w.aim = p.face;
      else {
        let best = -1e9, ba = p.face;
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * TAU;
          const n = countIn(pol(p, a, AXE.DIST), AXE.R) - Math.abs(angDiff(a, p.face)) * 0.05;
          if (n > best) { best = n; ba = a; }
        }
        w.aim = ba;
      }
      w.phase = 'raise'; w.t = 0; w.free = false;
      w.from = axeRest(Math.cos(p.face) >= 0);
      return;
    }
    w.t += dt;
    if (w.phase === 'raise' && w.t >= AXE.RAISE) { w.phase = 'drop'; w.t = 0; }
    else if (w.phase === 'drop' && w.t >= (w.isWhirl ? AXE.SPIN : AXE.DROP)) { if (w.isWhirl) whirlImpact(w); else axeImpact(w); w.phase = 'hold'; w.t = 0; }
    else if (w.phase === 'hold' && w.t >= AXE.HOLD) { w.phase = 'rec'; w.t = 0; }
    else if (w.phase === 'rec' && w.t >= AXE.REC) { w.phase = 'idle'; w.cd = w.free ? 0 : AXE.CD; }
  }
  function axeImpact(w) {
    bump('slam');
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
  // 斷罪迴旋斬：以自己為中心一次結算整圈；外圈 ×2、內圈 ×0.5 但吸血（內圈扣掉的血 ×5%，一次最多 15%）；
  // 有斬殺下一下也是迴旋斬，但迴旋斬的斬殺不免冷卻
  function whirlImpact(w) {
    const p = G.p, R = AXE.WHIRL_R;
    let drained = 0, execd = false, n = 0;
    for (const e of G.enemies) {
      if (e.dead) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d > R + e.r * 0.5) continue;
      const near = d <= R / 2, before = e.hp, crit = rnd() < 0.2;
      const killed = hurt(e, AXE.DMG * (near ? 0.5 : 2) * (crit ? 2 : 1), { crit, quiet: n++ % 3 !== 0 });
      if (near) drained += before - Math.max(0, e.hp);
      if (!killed && e.hp <= e.maxHp * (e.elite ? 0.1 : 0.25)) { execute(e, angTo(p, e), false); execd = true; }
    }
    w.chain = execd; w.free = false;
    const heal = Math.min(drained * AXE.HEAL, G.maxHp * AXE.HEAL_CAP, G.maxHp - G.hp);
    if (heal > 0) { G.hp += heal; G.fx.push({ kind: 'heal', t: 0, life: 0.6 }); }
    G.fx.push({ kind: 'whirl', x: p.x, y: p.y, rot: w.aim, t: 0, life: 0.45 });
    bump('whirl');
    G.shake = Math.max(G.shake, 6);
    G.hitstop = Math.max(G.hitstop, 0.05);
  }
  function execute(e, aim, seal) {
    G.fx.push({ kind: 'exec', x: e.x, y: e.y, r: e.r, ek: e.kind, v: e.v, d: dirIdx(e.face, 8), color: e.color, cut: aim + Math.PI / 2 + (rnd() - 0.5) * 1.0, seal, t: 0, life: 0.85, seed: pick(1000) });
    kill(e, { exec: true });
  }

  // ============================== 2. 賢者法杖・火（T4）：本體同火法杖——施法 0.6 秒放出三顆追蹤火球；命中炸一圈（半徑 50）並留下火地（半徑 100） ==============================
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
    sageFamiliars(w, dt);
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
  // 賢者法杖・火：三隻火使魔繞著轉，每 0.8 秒各射一顆追蹤球；命中留火區（2 秒），火區結束落一顆小隕石
  const SAGE = { N: 3, ORBIT: 80, SPIN: 1.6, INT: 0.8, RANGE: 400, LIFE: STAFF.LIFE * 2, DMG: STAFF.DMG, SPLASH: 50, BALL_MAX: 24, ZONE_R: 70, ZONE_LIFE: 2, ZONE_TICK: 0.5, ZONE_MUL: 0.3, ZONE_MAX: 12, MET_WARN: 0.4, MET_R: 60, MET_MUL: 0.6 };
  function famPos(i) { return pol(G.p, G.t * SAGE.SPIN + (i * TAU) / SAGE.N, SAGE.ORBIT); }
  function sageFamiliars(w, dt) {
    if (!w.fam) w.fam = times(SAGE.N, (i) => ({ cd: 0.3 + i * 0.27 }));
    w.fam.forEach((f, i) => {
      f.cd -= dt;
      if (f.cd > 0) return;
      const at = famPos(i), tg = nearestEnemy(at.x, at.y, SAGE.RANGE);
      if (!tg || G.famOrbs.length >= SAGE.BALL_MAX) return;
      f.cd = SAGE.INT;
      G.famOrbs.push({ x: at.x, y: at.y, a: angTo(at, tg), t: 0, tg, hist: [[at.x, at.y]] });
      bump('famShot');
    });
  }
  function updateFamOrbs(dt) {
    for (const o of G.famOrbs) {
      o.t += dt;
      if (!o.tg || o.tg.dead) o.tg = nearestEnemy(o.x, o.y, SAGE.RANGE);
      if (o.tg) o.a += clamp(angDiff(angTo(o, o.tg), o.a), -STAFF.TURN * dt, STAFF.TURN * dt);
      o.x += Math.cos(o.a) * STAFF.SPEED * dt;
      o.y += Math.sin(o.a) * STAFF.SPEED * dt;
      pushHist(o, 8, 4);
      for (const e of G.enemies) {
        if (e.dead || Math.hypot(e.x - o.x, e.y - o.y) > STAFF.R + e.r) continue;
        const at = { x: e.x, y: e.y };
        hit(e, SAGE.DMG);
        for (const f of G.enemies) if (!f.dead && f !== e && Math.hypot(f.x - at.x, f.y - at.y) < SAGE.SPLASH + f.r * 0.5) hurt(f, SAGE.DMG * 0.5, { quiet: true });
        G.fx.push({ kind: 'ring', x: at.x, y: at.y, t: 0, life: 0.4, v: pick(3), rot: rnd() * TAU });
        G.famZones.push({ x: at.x, y: at.y, t: 0, tick: SAGE.ZONE_TICK, v: pick(3) });
        if (G.famZones.length > SAGE.ZONE_MAX) G.famZones.shift();
        bump('famZone');
        o.done = true;
        break;
      }
      if (o.t > SAGE.LIFE) o.done = true;
    }
    G.famOrbs = G.famOrbs.filter((o) => !o.done);
    for (const z of G.famZones) {
      z.t += dt;
      z.tick -= dt;
      if (z.tick <= 0) {
        z.tick += SAGE.ZONE_TICK;
        for (const e of G.enemies) if (!e.dead && Math.hypot(e.x - z.x, e.y - z.y) < SAGE.ZONE_R + e.r * 0.5) hurt(e, SAGE.DMG * SAGE.ZONE_MUL, { quiet: true });
      }
      if (z.t >= SAGE.ZONE_LIFE) { z.done = true; G.minis.push({ x: z.x, y: z.y, t: 0, v: pick(3) }); }
    }
    G.famZones = G.famZones.filter((z) => !z.done);
    for (const m of G.minis) {
      m.t += dt;
      if (m.t < SAGE.MET_WARN) continue;
      m.done = true;
      for (const e of G.enemies) if (!e.dead && Math.hypot(e.x - m.x, e.y - m.y) < SAGE.MET_R + e.r * 0.5) hurt(e, SAGE.DMG * SAGE.MET_MUL, { quiet: true });
      addDecal('starHit', m.x, m.y, { a0: 1, a1: 0.35, settle: 0.5 });
      G.shake = Math.max(G.shake, 1.5);
      bump('mini');
    }
    G.minis = G.minis.filter((m) => !m.done);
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

  // ============================== 4. 流星・天墜（T4）：每次出手在身邊 200 內落 12 顆星（預告 0.35–0.6 秒）；每 4 輪一顆大流星（落在身邊 100 內） ==============================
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
      // 大流星落在玩家身邊 100 內（遊戲：R 的一半）
      const d = Math.sqrt(rnd()) * 100, c = pol(p, rnd() * TAU, d);
      G.stat.bigFar = Math.max(G.stat.bigFar || 0, d);
      G.stars.push({ x: c.x, y: c.y, t: 0, warn: MET.BIG_WARN, v: 0, big: true, vol });
      bump('bigMeteor');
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

  // ============================== 第二批的共用 ==============================
  function segDist(e, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy || 1;
    const t = clamp(((e.x - a.x) * dx + (e.y - a.y) * dy) / l2, 0, 1);
    return Math.hypot(e.x - (a.x + dx * t), e.y - (a.y + dy * t));
  }
  function sectorTargets(R, aim, half) {
    const p = G.p;
    return G.enemies.filter((e) => !e.dead && Math.hypot(e.x - p.x, e.y - p.y) < R + e.r * 0.6 && Math.abs(angDiff(angTo(p, e), aim)) < half);
  }
  // 24 個方向裡扇形內怪最多的（偏向原本的朝向）
  function bestAim(R, half, fallback) {
    const p = G.p;
    let best = -1e9, ba = fallback;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU;
      let n = -Math.abs(angDiff(a, fallback)) * 0.05;
      for (const e of G.enemies) if (!e.dead && Math.hypot(e.x - p.x, e.y - p.y) < R + e.r * 0.6 && Math.abs(angDiff(angTo(p, e), a)) < half) n++;
      if (n > best) { best = n; ba = a; }
    }
    return ba;
  }
  function eliteOrNearest(from, R) {
    let best = null, bd = R;
    for (const e of G.enemies) {
      if (e.dead || !e.elite) continue;
      const d = Math.hypot(e.x - from.x, e.y - from.y) - e.r;
      if (d < bd) { bd = d; best = e; }
    }
    return best || nearestEnemy(from.x, from.y, R);
  }
  function pushHist(o, gap, max) {
    const last = o.hist[o.hist.length - 1];
    if (Math.hypot(o.x - last[0], o.y - last[1]) > gap) { o.hist.push([o.x, o.y]); if (o.hist.length > max) o.hist.shift(); }
  }

  // ============================== 5. 破碎刀・冰閃（T4）：居合——以自己為中心半徑 220 的圓斬，0.18、0.40 秒各一次，出手變慢（×0.6）；
  // 起手朝十字各放一道冰刀波；冰緩中的再挨一下凍住，凍住被打死炸半徑 220 的碎冰 ==============================
  const FUB = { R: 220, HITS: [0.18, 0.4], DUR: 0.5, CD: 0.7, DMG: 52, BLADE: 92, W_SPEED: 400, W_LIFE: 0.75, W_DMG: 26, CHILL: 2, BURST_R: 220, BURST_DMG: 42 };
  function fubukiUpdate(w, dt) {
    const p = G.p;
    if (w.phase === 'idle') {
      w.cd -= dt;
      if (w.cd > 0 || !nearestEnemy(p.x, p.y, FUB.R)) return;
      w.aim = p.face; w.phase = 'iai'; w.t = 0; w.next = 0;
      for (let k = 0; k < 4; k++) {
        const a = w.aim + (k * Math.PI) / 2, c = pol(p, a, 30);
        G.crescents.push({ x: c.x, y: c.y, a, t: 0, hits: new Set(), n: 0, v: pick(3) });
        bump('iaiWave');
      }
      return;
    }
    w.t += dt;
    while (w.next < 2 && w.t >= FUB.HITS[w.next]) iaiCut(w, w.next++);
    if (w.t >= FUB.DUR) { w.phase = 'idle'; w.cd = FUB.CD; }
  }
  function iaiCut(w, i) {
    const p = G.p, bursts = [];
    let n = 0;
    for (const e of G.enemies) {
      if (e.dead || Math.hypot(e.x - p.x, e.y - p.y) > FUB.R + e.r * 0.6) continue;
      if (iceHit(e, FUB.DMG, n++ % 3 !== 0)) bursts.push({ x: e.x, y: e.y });
    }
    bursts.slice(0, 3).forEach(shatter);
    G.fx.push({ kind: 'iai', i, x: p.x, y: p.y, rot: w.aim + i * 0.9, t: 0, life: 0.3 });
    if (i === 0 && n) G.hitstop = Math.max(G.hitstop, 0.05);
    G.shake = Math.max(G.shake, i ? 2 : 3);
    bump('iai');
  }
  // 冰的一下：冰緩中的先凍住（凍住的時間＝剩下的冰緩 ×0.5），再扣血、再冰緩。回傳「打死了一隻凍住的」
  function iceHit(e, dmg, quiet) {
    if (e.chillT > 0) freeze(e, Math.max(0.3, e.chillT * 0.5));
    const killed = hit(e, dmg, { quiet: !!quiet });
    if (!killed) chill(e, FUB.CHILL);
    return killed && e.freezeT > 0;
  }
  function shatter(c) {
    G.fx.push({ kind: 'shatter', x: c.x, y: c.y, t: 0, life: 0.7, v: pick(2), rot: rnd() * TAU });
    let i = 0;
    for (const e of G.enemies) if (!e.dead && Math.hypot(e.x - c.x, e.y - c.y) < FUB.BURST_R + e.r * 0.5) { if (!hit(e, FUB.BURST_DMG, { quiet: i++ % 3 !== 0 })) chill(e, 1); }
    G.shake = Math.max(G.shake, 4);
  }
  function updateCrescents(dt) {
    for (const c of G.crescents) {
      c.t += dt;
      const u = { x: Math.cos(c.a), y: Math.sin(c.a) };
      c.x += u.x * FUB.W_SPEED * dt; c.y += u.y * FUB.W_SPEED * dt;
      for (const e of G.enemies) {
        if (e.dead || c.hits.has(e.id)) continue;
        const dx = e.x - c.x, dy = e.y - c.y;
        if (Math.abs(dx * u.x + dy * u.y) > 8 + e.r || Math.abs(-dx * u.y + dy * u.x) > 32 + e.r * 0.5) continue;
        c.hits.add(e.id);
        iceHit(e, FUB.W_DMG);
        if (++c.n >= 2) { c.done = true; break; }
      }
      if (c.t >= FUB.W_LIFE) c.done = true;
    }
    G.crescents = G.crescents.filter((c) => !c.done);
  }

  // 落雷的畫面（妙爾尼爾的雷柱用）：從上方 430 劈下來的閃電＋地上的雷圈
  function boltFx(c) {
    const r = U.rng(pick(100000));
    const pts = [];
    for (let i = 0; i <= 9; i++) { const t = i / 9; pts.push([c.x + 46 * (1 - t) + (i === 0 || i === 9 ? 0 : (r() - 0.5) * 40), c.y - 430 * (1 - t)]); }
    G.fx.push({ kind: 'bolt', x: c.x, y: c.y, pts, t: 0, life: 0.3, seed: pick(999) });
    G.fx.push({ kind: 'tring', x: c.x, y: c.y, t: 0, life: 0.5, v: pick(2), rot: rnd() * TAU });
  }

  // ============================== 妙爾尼爾（T4）：扇形丟 2 把迴旋錘，飛到 600 折返、兩把都收回才再丟；去回都穿透、麻痺並跳一隻；
  // 錘子帶半徑 100 的電網（每 0.1 秒、連鎖 3 跳）；折返時炸雷暴；錘子打死的怪落雷柱 ==============================
  const MJ = { N: 2, SPREAD: 0.26, SPEED: 600, RANGE: 600, CATCH: 24, R: 14, TRIGGER: 520, DMG: 60, SHOCK: 0.3, CHAIN_R: 60, CHAIN_MUL: 0.5, NET_R: 100, NET_TICK: 0.1, NET_MUL: 0.2, NET_SHOCK: 0.05, NET_JUMPS: 3, TURN_R: 120, TURN_MUL: 0.5, TURN_SHOCK: 0.4, PIL_WARN: 0.4, PIL_R: 70, PIL_MUL: 0.8, PIL_SHOCK: 0.15, PIL_CD: 0.25, PIL_MAX: 8, ZAP_MAX: 10 };
  function mjUpdate(w, dt) {
    const p = G.p;
    if (w.throwT > 0) w.throwT -= dt;
    if (G.hammers.length) return;
    const tg = nearestEnemy(p.x, p.y, MJ.TRIGGER);
    if (!tg) return;
    w.aim = angTo(p, tg); w.throwT = 0.18;
    for (let i = 0; i < MJ.N; i++) G.hammers.push({ x: p.x, y: p.y, a: w.aim + MJ.SPREAD * (i - (MJ.N - 1) / 2), d: 0, back: false, hit: new Set(), net: MJ.NET_TICK, spin: rnd() * TAU });
    bump('hammerThrow');
  }
  function zap(a, b) { if (G.fx.filter((f) => f.kind === 'zap').length < MJ.ZAP_MAX) G.fx.push({ kind: 'zap', a: { x: a.x, y: a.y }, b: { x: b.x, y: b.y }, t: 0, life: 0.12, seed: pick(999) }); }
  // 錘子的一下：麻痺，並跳到 60 內另一隻（×0.5）；打死就落雷柱
  function mjHit(e, dmg, quiet) {
    if (hit(e, dmg, { quiet })) mjPillar(e); else shock(e, MJ.SHOCK);
    const f = nearestEnemy(e.x, e.y, MJ.CHAIN_R, e);
    if (!f) return;
    zap(e, f);
    if (hit(f, dmg * MJ.CHAIN_MUL, { quiet: true })) mjPillar(f); else shock(f, MJ.SHOCK);
  }
  function mjNet(h) {
    let first = null, n = 0;
    for (const e of G.enemies) {
      if (e.dead || Math.hypot(e.x - h.x, e.y - h.y) > MJ.NET_R + e.r * 0.5) continue;
      if (!first) first = e;
      if (n++ < 2) zap(h, e);
      if (hurt(e, MJ.DMG * MJ.NET_MUL, { quiet: true })) mjPillar(e); else shock(e, MJ.NET_SHOCK);
    }
    if (!first) return;
    bump('net');
    // 往外連鎖：從第一隻往 60 內、不在網裡的怪跳，最多 3 跳
    let node = first;
    const seen = new Set([first.id]);
    for (let j = 0; j < MJ.NET_JUMPS; j++) {
      let best = null, bd = MJ.CHAIN_R;
      for (const e of G.enemies) {
        if (e.dead || seen.has(e.id) || Math.hypot(e.x - h.x, e.y - h.y) <= MJ.NET_R) continue;
        const d = Math.hypot(e.x - node.x, e.y - node.y);
        if (d < bd) { bd = d; best = e; }
      }
      if (!best) break;
      zap(node, best);
      seen.add(best.id);
      if (hurt(best, MJ.DMG * MJ.NET_MUL, { quiet: true })) mjPillar(best); else shock(best, MJ.NET_SHOCK);
      node = best;
    }
  }
  function mjBurst(h) {
    G.fx.push({ kind: 'tring', x: h.x, y: h.y, t: 0, life: 0.5, v: pick(2), rot: rnd() * TAU, sc: MJ.TURN_R / 90 });
    let n = 0;
    for (const e of G.enemies) if (!e.dead && Math.hypot(e.x - h.x, e.y - h.y) < MJ.TURN_R + e.r * 0.5) { if (!hurt(e, MJ.DMG * MJ.TURN_MUL, { quiet: n++ % 3 !== 0 })) shock(e, MJ.TURN_SHOCK); }
    G.shake = Math.max(G.shake, 3);
    bump('hammerTurn');
  }
  function mjPillar(at) {
    const w = G.w;
    if (curKey() !== 'mjolnir' || G.t < (w.pilCd || 0) || G.pillars.length >= MJ.PIL_MAX) return;
    w.pilCd = G.t + MJ.PIL_CD;
    G.pillars.push({ x: at.x, y: at.y, t: 0 });
  }
  function updateHammers(dt) {
    const p = G.p;
    for (const h of G.hammers) {
      if (!h.back) {
        const step = MJ.SPEED * dt;
        h.x += Math.cos(h.a) * step; h.y += Math.sin(h.a) * step; h.d += step;
        if (h.d >= MJ.RANGE) { h.back = true; h.hit.clear(); mjBurst(h); }
      } else {
        const dx = p.x - h.x, dy = p.y - h.y, l = Math.hypot(dx, dy);
        if (l <= MJ.CATCH + MJ.SPEED * dt) { h.done = true; continue; }
        h.a = Math.atan2(dy, dx);
        h.x += (dx / l) * MJ.SPEED * dt; h.y += (dy / l) * MJ.SPEED * dt;
      }
      h.spin += dt * 18;
      for (const e of G.enemies) {
        if (e.dead || h.hit.has(e.id) || Math.hypot(e.x - h.x, e.y - h.y) > MJ.R + e.r) continue;
        h.hit.add(e.id);
        mjHit(e, MJ.DMG, h.hit.size % 3 !== 1);
      }
      h.net -= dt;
      if (h.net <= 0) { h.net += MJ.NET_TICK; mjNet(h); }
    }
    G.hammers = G.hammers.filter((h) => !h.done);
    for (const pl of G.pillars) {
      pl.t += dt;
      if (pl.t < MJ.PIL_WARN) continue;
      pl.done = true;
      boltFx(pl);
      // 雷柱打死的不再落雷柱：直接 hurt、不經過 mjHit
      for (const e of G.enemies) if (!e.dead && Math.hypot(e.x - pl.x, e.y - pl.y) < MJ.PIL_R + e.r * 0.5) { if (!hurt(e, MJ.DMG * MJ.PIL_MUL, { quiet: true })) shock(e, MJ.PIL_SHOCK); }
      G.shake = Math.max(G.shake, 4);
      bump('pillar');
    }
    G.pillars = G.pillars.filter((pl) => !pl.done);
  }

  // ============================== 7. 歸燕・群翔（T4）：金屬長弓；箭穿透兩隻、每一下炸一圈（半徑 50）；
  // 飛到盡頭折返成燕子（回程 ×1.5），接住一支下一次多射一支（最多三支、左右各偏 12°） ==============================
  const BOW = { RANGE: 430, DRAW: 0.42, REL: 0.14, CD: 0.5, SPEED: 900, LIFE: 0.5, DMG: 64, PIERCE: 2, SPLASH: 50, SPREAD: 0.21, CATCH: 24, BACK_MUL: 1.5, EXTRA: 2, R: 7 };
  function bowUpdate(w, dt) {
    const p = G.p;
    if (w.phase === 'idle') {
      w.cd -= dt;
      const tg = w.cd <= 0 && nearestEnemy(p.x, p.y, BOW.RANGE);
      if (tg) { w.phase = 'draw'; w.t = 0; w.tg = tg; w.aim = angTo(p, tg); }
      return;
    }
    w.t += dt;
    if (w.phase === 'draw') {
      if (w.tg && !w.tg.dead) w.aim = lerpAng(w.aim, angTo(p, w.tg), Math.min(1, dt * 12));
      if (w.t >= BOW.DRAW) {
        const n = 1 + w.extra;
        w.extra = 0;
        for (let i = 0; i < n; i++) {
          const a = w.aim + BOW.SPREAD * (i - (n - 1) / 2), s = pol(p, a, 30);
          G.arrows.push({ x: s.x, y: s.y, a, flown: 0, life: BOW.LIFE, pierce: BOW.PIERCE, hit: new Set(), inside: new Set(), back: false, dmg: BOW.DMG, hist: [[s.x, s.y]], seed: pick(999) });
        }
        w.phase = 'rel'; w.t = 0;
      }
    } else if (w.phase === 'rel' && w.t >= BOW.REL) { w.phase = 'idle'; w.cd = BOW.CD; }
  }
  function updateArrows(dt) {
    const p = G.p;
    for (const o of G.arrows) {
      if (o.back) {
        const dx = p.x - o.x, dy = p.y - o.y, l = Math.hypot(dx, dy);
        if (l <= BOW.CATCH + BOW.SPEED * dt && !G.dead) {
          o.done = true;
          if (G.weapon === WI.bow) G.w.extra = Math.min(BOW.EXTRA, G.w.extra + 1);
          G.fx.push({ kind: 'catch', t: 0, life: 0.3 });
          continue;
        }
        o.a = Math.atan2(dy, dx);
      } else o.flown += dt;
      o.x += Math.cos(o.a) * BOW.SPEED * dt;
      o.y += Math.sin(o.a) * BOW.SPEED * dt;
      o.life -= dt;
      pushHist(o, 9, 16);
      let gone = o.life <= 0;
      const now = new Set();
      for (const e of G.enemies) {
        if (e.dead || Math.hypot(e.x - o.x, e.y - o.y) > BOW.R + e.r) continue;
        now.add(e.id);
        if (o.inside.has(e.id) || o.hit.has(e.id) || gone) continue;
        o.hit.add(e.id);
        const at = { x: e.x, y: e.y };
        hit(e, o.dmg);
        // 命中爆炸：圈裡其他的怪吃一半
        for (const f of G.enemies) if (!f.dead && f !== e && Math.hypot(f.x - at.x, f.y - at.y) < BOW.SPLASH + f.r * 0.5) hurt(f, o.dmg * 0.5, { quiet: true });
        G.fx.push({ kind: 'iring', x: at.x, y: at.y, t: 0, life: 0.4, v: pick(3), rot: rnd() * TAU, sc: 1 });
        if (o.pierce > 0) o.pierce--; else gone = true;
      }
      o.inside = now;
      if (gone && !o.back) {
        o.back = true; o.hit.clear(); o.pierce = BOW.PIERCE; o.life = Math.max(o.flown, 0.05) * 1.5; o.dmg *= BOW.BACK_MUL;
        o.hist = [[o.x, o.y]];
      } else if (gone) o.done = true;
    }
    G.arrows = G.arrows.filter((o) => !o.done);
  }

  // ============================== 風神・龍捲（T4）：木弓放風矢，穿透全部，命中炸風爆（半徑 70、緩速）；
  // 每第 4 箭第一次打到怪時生一道直行的龍捲（3 秒、每 0.5 秒 ×0.4） ==============================
  const FUJIN = { RANGE: 520, DRAW: 0.35, REL: 0.12, CD: 0.45, SPEED: 900, LIFE: 0.6, R: 7, DMG: 56, BURST_R: 70, SLOW: 1.2, EVERY: 4, TOR_R: 60, TOR_SPEED: 80, TOR_LIFE: 3, TOR_TICK: 0.5, TOR_MUL: 0.4, TOR_MAX: 6 };
  function fujinUpdate(w, dt) {
    const p = G.p;
    if (w.phase === 'idle') {
      w.cd -= dt;
      const tg = w.cd <= 0 && nearestEnemy(p.x, p.y, FUJIN.RANGE);
      if (tg) { w.phase = 'draw'; w.t = 0; w.tg = tg; w.aim = angTo(p, tg); }
      return;
    }
    w.t += dt;
    if (w.phase === 'draw') {
      if (w.tg && !w.tg.dead) w.aim = lerpAng(w.aim, angTo(p, w.tg), Math.min(1, dt * 12));
      if (w.t >= FUJIN.DRAW) {
        w.count++;
        const s = pol(p, w.aim, 30);
        G.winds.push({ x: s.x, y: s.y, a: w.aim, t: 0, hit: new Set(), tor: w.count % FUJIN.EVERY === 0, hist: [[s.x, s.y]], seed: pick(999) });
        w.phase = 'rel'; w.t = 0;
      }
    } else if (w.phase === 'rel' && w.t >= FUJIN.REL) { w.phase = 'idle'; w.cd = FUJIN.CD; }
  }
  function updateWinds(dt) {
    for (const o of G.winds) {
      o.t += dt;
      o.x += Math.cos(o.a) * FUJIN.SPEED * dt;
      o.y += Math.sin(o.a) * FUJIN.SPEED * dt;
      pushHist(o, 9, 16);
      for (const e of G.enemies) {
        if (e.dead || o.hit.has(e.id) || Math.hypot(e.x - o.x, e.y - o.y) > FUJIN.R + e.r) continue;
        o.hit.add(e.id);
        const at = { x: e.x, y: e.y };
        hit(e, FUJIN.DMG);
        e.slowT = Math.max(e.slowT, FUJIN.SLOW);
        for (const f of G.enemies) {
          if (f.dead || f === e || Math.hypot(f.x - at.x, f.y - at.y) > FUJIN.BURST_R + f.r * 0.5) continue;
          hurt(f, FUJIN.DMG * 0.5, { quiet: true });
          f.slowT = Math.max(f.slowT, FUJIN.SLOW);
        }
        G.fx.push({ kind: 'wburst', x: at.x, y: at.y, t: 0, life: 0.4, v: pick(3), rot: rnd() * TAU });
        bump('wburst');
        if (o.tor) {
          o.tor = false;
          if (G.tornados.length >= FUJIN.TOR_MAX) G.tornados.shift();
          G.tornados.push({ x: at.x, y: at.y, a: o.a, t: 0, tick: FUJIN.TOR_TICK });
          bump('tornado');
        }
      }
      if (o.t >= FUJIN.LIFE) o.done = true;
    }
    G.winds = G.winds.filter((o) => !o.done);
    for (const tw of G.tornados) {
      tw.t += dt;
      tw.x += Math.cos(tw.a) * FUJIN.TOR_SPEED * dt;
      tw.y += Math.sin(tw.a) * FUJIN.TOR_SPEED * dt;
      tw.tick -= dt;
      if (tw.tick <= 0) {
        tw.tick += FUJIN.TOR_TICK;
        for (const e of G.enemies) if (!e.dead && Math.hypot(e.x - tw.x, e.y - tw.y) < FUJIN.TOR_R + e.r * 0.5) hurt(e, FUJIN.DMG * FUJIN.TOR_MUL, { quiet: true });
      }
    }
    G.tornados = G.tornados.filter((tw) => tw.t < FUJIN.TOR_LIFE);
  }

  // ============================== 8. 鬼燈・百鬼夜行（T4）：不揮武器，每秒對身邊半徑 280 脈動一次、點燃；
  // 燃燒中死掉的怪變成鬼火（最多 7 座、20 秒），每秒往 350 內的怪射一發，首領級優先 ==============================
  const LAN = { R: 280, CD: 1.0, DMG: 30, IGNITE: 2.5, WISP_MAX: 7, WISP_LIFE: 20, WISP_INT: 1.0, WISP_RANGE: 350, WISP_DMG: 36, SEEK_SPEED: 480, SEEK_TURN: 6, SEEK_LIFE: 1.4, SEEK_MAX: 32 };
  function lanternUpdate(w, dt) {
    const p = G.p;
    w.glow = Math.max(0, w.glow - dt * 2.2);
    w.cd -= dt;
    if (w.cd > 0) return;
    const inside = G.enemies.filter((e) => !e.dead && Math.hypot(e.x - p.x, e.y - p.y) < LAN.R + e.r * 0.5);
    if (!inside.length) return;
    w.cd = LAN.CD; w.glow = 1;
    G.fx.push({ kind: 'pulse', t: 0, life: 0.55 });
    inside.forEach((e, i) => { e.burnT = Math.max(e.burnT, LAN.IGNITE); hurt(e, LAN.DMG, { quiet: i % 5 !== 0 }); });
  }
  function spawnWisp(e) {
    if (G.wisps.length >= LAN.WISP_MAX) return;
    G.wisps.push({ x: e.x, y: e.y - 4, t: 0, cd: 0.3 + rnd() * 0.5, v: pick(2), ph: rnd() * TAU });
  }
  function updateWisps(dt) {
    for (const w of G.wisps) {
      w.t += dt;
      w.cd -= dt;
      if (w.cd <= 0 && w.t < LAN.WISP_LIFE - 0.5) {
        const tg = eliteOrNearest(w, LAN.WISP_RANGE);
        if (tg && G.seekers.length < LAN.SEEK_MAX) {
          G.seekers.push({ kind: 'wisp', x: w.x, y: w.y - 4, a: angTo(w, tg), tg, t: 0, hist: [[w.x, w.y - 4]], seed: pick(999) });
          w.cd = LAN.WISP_INT;
        }
      }
    }
    G.wisps = G.wisps.filter((w) => w.t < LAN.WISP_LIFE);
  }
  // 鬼火與蝴蝶的彈：鎖定一隻追著打，目標死了就找最近的
  function updateSeekers(dt) {
    for (const s of G.seekers) {
      s.t += dt;
      const fly = s.kind === 'fly';
      if (!s.tg || s.tg.dead) s.tg = nearestEnemy(s.x, s.y, 350);
      if (s.tg) s.a += clamp(angDiff(angTo(s, s.tg), s.a), -LAN.SEEK_TURN * dt, LAN.SEEK_TURN * dt);
      const sp = fly ? 520 : LAN.SEEK_SPEED;
      s.x += Math.cos(s.a) * sp * dt;
      s.y += Math.sin(s.a) * sp * dt;
      pushHist(s, 6, 10);
      for (const e of G.enemies) {
        if (e.dead || Math.hypot(e.x - s.x, e.y - s.y) > 6 + e.r) continue;
        s.done = true;
        if (fly) {
          const at = { x: e.x, y: e.y };
          hit(e, HANA.FLY_DMG);
          for (const f of G.enemies) if (!f.dead && f !== e && Math.hypot(f.x - at.x, f.y - at.y) < HANA.FLY_SPLASH + f.r * 0.5) hurt(f, HANA.FLY_DMG * 0.5, { quiet: true });
          G.fx.push({ kind: 'iring', x: at.x, y: at.y, t: 0, life: 0.3, v: pick(3), rot: rnd() * TAU, sc: 0.8 });
        } else {
          e.burnT = Math.max(e.burnT, LAN.IGNITE);
          hit(e, LAN.WISP_DMG);
        }
        break;
      }
      if (s.t > LAN.SEEK_LIFE) s.done = true;
    }
    G.seekers = G.seekers.filter((s) => !s.done);
  }

  // ============================== 9. 花札・花見酒（T4）：木飛刀丟牌；每第 4 次出手抽一張——
  // 豬：回 10% 血、5 秒出手 ×1.3 與移動 +20%、身邊 150 震波；鹿：雄鹿之靈連跳三下、最後留震盪區；蝶：兩隻蝴蝶繞著射。
  // 每三張一輪，湊齊豬鹿蝶就放半徑 460 的花見酒 ==============================
  const HANA = {
    CD: 0.55, RANGE: 450, SPEED: 650, LIFE: 0.7, DMG: 40, PIERCE: 1, EVERY: 4,
    BOAR_HEAL: 0.1, BOAR_T: 5, BOAR_RATE: 1.3, BOAR_MOVE: 0.2, BOAR_R: 150, BOAR_DMG: 80,
    STAG_MAX: 4, STAG_HOPS: 3, STAG_HOP: 110, STAG_HOP_T: 0.3, STAG_R: 100, STAG_DMG: 32, ZONE_R: 100, ZONE_LIFE: 3, ZONE_TICK: 0.5, ZONE_DMG: 12,
    FLY_MAX: 6, FLY_LIFE: 8, FLY_INT: 0.8, FLY_RANGE: 300, FLY_DMG: 16, FLY_SPLASH: 40, FLY_ORBIT: 50, FLY_SPIN: 3,
    HANAMI_R: 460, HANAMI_DMG: 200, HANAMI_ELITE: 400,
  };
  const HANA_KINDS = ['boar', 'deer', 'butterfly'];
  function hanaUpdate(w, dt) {
    const p = G.p;
    if (w.boarT > 0) w.boarT -= dt;
    if (w.throwT > 0) w.throwT -= dt;
    for (const c of w.round) c.t += dt;
    if (w.showT > 0) { w.showT -= dt; if (w.showT <= 0) w.round = []; }
    w.cd -= dt * (w.boarT > 0 ? HANA.BOAR_RATE : 1);
    if (w.cd > 0) return;
    const tg = nearestEnemy(p.x, p.y, HANA.RANGE);
    if (!tg) return;
    w.cd = HANA.CD;
    w.aim = angTo(p, tg);
    const s = pol(p, w.aim, 18);
    G.cards.push({ x: s.x, y: s.y, a: w.aim, t: 0, n: 0, hits: new Set(), hist: [[s.x, s.y]], seed: pick(999), spin: rnd() * TAU });
    w.throwT = 0.15;
    w.throws++;
    if (w.throws % HANA.EVERY === 0) drawHanafuda(w);
  }
  function drawHanafuda(w) {
    if (w.showT > 0) { w.round = []; w.showT = 0; }
    const kind = HANA_KINDS[pick(3)];
    w.round.push({ kind, t: 0 });
    playCard(kind);
    if (w.round.length === 3) {
      if (new Set(w.round.map((c) => c.kind)).size === 3) hanami();
      w.showT = 1.3;
    }
  }
  function playCard(kind) {
    const p = G.p, w = G.w;
    if (kind === 'boar') {
      G.hp = Math.min(G.maxHp, G.hp + G.maxHp * HANA.BOAR_HEAL);
      w.boarT = HANA.BOAR_T;
      G.waves.push({ x: p.x, y: p.y, R: HANA.BOAR_R, T: 0.22, life: 0.5, t: 0, dmg: HANA.BOAR_DMG, hit: new Set(), spr: 'wave150' });
      G.fx.push({ kind: 'heal', t: 0, life: 0.6 });
    } else if (kind === 'deer') {
      if (G.stags.length < HANA.STAG_MAX) G.stags.push({ x: p.x, y: p.y, hops: 0, st: 'wait', t: 0.08, h: 0, dir: p.face, fixed: false, dmg: HANA.STAG_DMG, zdmg: HANA.ZONE_DMG });
    } else {
      const base = rnd() * TAU;
      for (let i = 0; i < 2; i++) if (G.flies.length < HANA.FLY_MAX) G.flies.push({ ang: base + i * Math.PI, t: 0, cd: 0.3 + i * 0.4, x: p.x, y: p.y, rot: 0 });
    }
  }
  function hanami() {
    const p = G.p;
    const petals = times(46, () => ({ a: rnd() * TAU, d: (rnd() - 0.6) * 46, rot: rnd() * TAU }));
    G.waves.push({ x: p.x, y: p.y, R: HANA.HANAMI_R, T: 0.45, life: 1.0, t: 0, dmg: HANA.HANAMI_DMG, elite: HANA.HANAMI_ELITE, hit: new Set(), spr: 'wave460', petals, n: 0 });
    G.shake = Math.max(G.shake, 9);
    G.hitstop = Math.max(G.hitstop, 0.07);
  }
  // 震波：圈往外擴到 R，擴到哪打到哪（每隻一次）
  function updateWaves(dt) {
    for (const wv of G.waves) {
      wv.t += dt;
      const rr = wv.R * ease(wv.t / wv.T);
      for (const e of G.enemies) {
        if (e.dead || wv.hit.has(e.id) || Math.hypot(e.x - wv.x, e.y - wv.y) > rr + e.r * 0.5) continue;
        wv.hit.add(e.id);
        const dmg = e.elite && wv.elite ? wv.elite : wv.dmg;
        hurt(e, dmg, { crit: !!wv.elite && e.elite, quiet: wv.hit.size % 4 !== 1 });
      }
    }
    G.waves = G.waves.filter((wv) => wv.t < wv.life);
  }
  function updateCards(dt) {
    for (const c of G.cards) {
      c.t += dt;
      c.x += Math.cos(c.a) * HANA.SPEED * dt;
      c.y += Math.sin(c.a) * HANA.SPEED * dt;
      pushHist(c, 8, 10);
      for (const e of G.enemies) {
        if (e.dead || c.hits.has(e.id) || Math.hypot(e.x - c.x, e.y - c.y) > 9 + e.r) continue;
        c.hits.add(e.id);
        hit(e, HANA.DMG);
        if (++c.n > HANA.PIERCE) { c.done = true; break; }
      }
      if (c.t >= HANA.LIFE) c.done = true;
    }
    G.cards = G.cards.filter((c) => !c.done);
  }
  function updateStags(dt) {
    for (const s of G.stags) {
      if (s.st === 'fade') { s.t += dt; if (s.t >= 0.5) s.done = true; continue; }
      if (s.st === 'wait') {
        s.t -= dt;
        if (s.t <= 0) {
          let a = s.dir, d = HANA.STAG_HOP;
          if (!s.fixed) {
            const tg = nearestEnemy(s.x, s.y, 420);
            a = tg ? angTo(s, tg) : rnd() * TAU;
            d = tg ? clamp(dist(s, tg), 50, HANA.STAG_HOP) : HANA.STAG_HOP;
          }
          s.from = { x: s.x, y: s.y }; s.to = pol(s, a, d); s.dir = a; s.st = 'hop'; s.t = 0;
        }
        continue;
      }
      s.t += dt;
      const q = Math.min(1, s.t / HANA.STAG_HOP_T);
      s.x = s.from.x + (s.to.x - s.from.x) * q;
      s.y = s.from.y + (s.to.y - s.from.y) * q;
      s.h = Math.sin(q * Math.PI) * 36;
      if (q < 1) continue;
      s.h = 0;
      addDecal('starHit', s.x, s.y, { a0: 0.5, a1: 0.16, settle: 0.5 });
      G.fx.push({ kind: 'iring', x: s.x, y: s.y, t: 0, life: 0.35, v: pick(3), rot: rnd() * TAU, sc: 2 });
      let i = 0;
      for (const e of G.enemies) if (!e.dead && Math.hypot(e.x - s.x, e.y - s.y) < HANA.STAG_R + e.r * 0.5) hit(e, s.dmg, { quiet: i++ % 3 !== 0 });
      G.shake = Math.max(G.shake, 2);
      if (++s.hops >= HANA.STAG_HOPS) {
        G.zones.push({ x: s.x, y: s.y, t: 0, tick: HANA.ZONE_TICK, v: pick(2), dmg: s.zdmg }); if (G.zones.length > 12) G.zones.shift();
        s.st = 'fade'; s.t = 0;
      } else { s.st = 'wait'; s.t = 0.12; }
    }
    G.stags = G.stags.filter((s) => !s.done);
    for (const z of G.zones) {
      z.t += dt;
      z.tick -= dt;
      if (z.tick > 0) continue;
      z.tick += HANA.ZONE_TICK;
      for (const e of G.enemies) if (!e.dead && Math.hypot(e.x - z.x, e.y - z.y) < HANA.ZONE_R + e.r * 0.5) hurt(e, z.dmg, { quiet: true });
    }
    G.zones = G.zones.filter((z) => z.t < HANA.ZONE_LIFE);
  }
  function updateFlies(dt) {
    const p = G.p;
    for (const f of G.flies) {
      f.t += dt;
      const a = f.ang + f.t * HANA.FLY_SPIN;
      f.x = p.x + Math.cos(a) * HANA.FLY_ORBIT;
      f.y = p.y - 8 + Math.sin(a) * HANA.FLY_ORBIT * 0.8;
      f.rot = a + Math.PI / 2 + Math.sin(f.t * 9) * 0.2;
      f.cd -= dt;
      if (f.cd <= 0) {
        const tg = nearestEnemy(f.x, f.y, HANA.FLY_RANGE);
        if (tg && G.seekers.length < LAN.SEEK_MAX) {
          G.seekers.push({ kind: 'fly', x: f.x, y: f.y, a: angTo(f, tg), tg, t: 0, hist: [[f.x, f.y]], seed: pick(999) });
          f.cd = HANA.FLY_INT;
        }
      }
    }
    G.flies = G.flies.filter((f) => f.t < HANA.FLY_LIFE);
  }

  // ============================== 0. 火山巨人錘（T4）：長柄巨錘砸在前方 160，依序炸開三圈震波
  // （半徑 120 → 200 → 300，間隔 0.4 秒，×1.3／×0.9／×0.5、點燃）；震波打死怪留小火山，第 2、4、6 秒各噴 3 顆火球，撞怪或飛完炸半徑 60 ==============================
  const VOL = { OFF: 160, RAISE: 0.36, DROP: 0.08, HOLD: 0.2, REC: 0.3, CD: 0.9, DMG: 60, RADII: [120, 200, 300], MULS: [1.3, 0.9, 0.5], TIMES: [0, 0.4, 0.8], BALL_SPEED: 300, BALL_LIFE: 0.6, BLAST_R: 60, BLAST_DMG: 18, BURN: 2.5, MAX_BALLS: 24, TRIGGER: 320, MT_MAX: 3, MT_LIFE: 6, MT_AT: [2, 4, 6], MT_BALLS: 3, MT_CD: 0.25, BALL_DMG: 24, BALL_R: 8 };
  function volRest(right) { return right ? -2.25 : -Math.PI + 2.25; }
  function volUpdate(w, dt) {
    const p = G.p;
    if (w.phase === 'idle') {
      w.cd -= dt;
      if (w.cd <= 0 && nearestEnemy(p.x, p.y, VOL.TRIGGER)) {
        let best = -1e9, ba = p.face;
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * TAU;
          const n = countIn(pol(p, a, VOL.OFF), 200) - Math.abs(angDiff(a, p.face)) * 0.05;
          if (n > best) { best = n; ba = a; }
        }
        w.aim = ba; w.phase = 'raise'; w.t = 0;
        w.from = volRest(Math.cos(p.face) >= 0);
      }
      return;
    }
    w.t += dt;
    if (w.phase === 'raise' && w.t >= VOL.RAISE) { w.phase = 'drop'; w.t = 0; }
    else if (w.phase === 'drop' && w.t >= VOL.DROP) {
      const c = pol(p, w.aim, VOL.OFF);
      addDecal('big', c.x, c.y, { a0: 0.95, a1: 0.3, settle: 0.7 });
      G.shocks.push({ x: c.x, y: c.y, t: 0, next: 0 });
      fireShocks(G.shocks[G.shocks.length - 1]);
      G.shake = Math.max(G.shake, 7);
      G.hitstop = Math.max(G.hitstop, 0.06);
      w.phase = 'hold'; w.t = 0;
    } else if (w.phase === 'hold' && w.t >= VOL.HOLD) { w.phase = 'rec'; w.t = 0; }
    else if (w.phase === 'rec' && w.t >= VOL.REC) { w.phase = 'idle'; w.cd = VOL.CD; w.from = null; }
  }
  function fireShocks(s) {
    while (s.next < 3 && s.t >= VOL.TIMES[s.next] - 1e-6) {
      const i = s.next++, R = VOL.RADII[i];
      G.fx.push({ kind: 'vring', i, x: s.x, y: s.y, t: 0, life: 0.6, rot: rnd() * TAU });
      let n = 0;
      for (const e of G.enemies) {
        if (e.dead || Math.hypot(e.x - s.x, e.y - s.y) > R + e.r * 0.5) continue;
        e.burnT = Math.max(e.burnT, VOL.BURN);
        if (hit(e, VOL.DMG * VOL.MULS[i], { quiet: n++ % 3 !== 0 })) spawnMount(e);
      }
      if (i) G.shake = Math.max(G.shake, 3);
    }
    if (s.next >= 3) s.done = true;
  }
  // 小火山：最多 3 座、6 秒，第 2、4、6 秒各噴 3 顆火球；滿了擠掉最舊的（不噴）
  function spawnMount(e) {
    const w = G.w;
    if (G.t < (w.mtCd || 0)) return;
    w.mtCd = G.t + VOL.MT_CD;
    if (G.mounts.length >= VOL.MT_MAX) G.mounts.shift();
    G.mounts.push({ x: e.x, y: e.y, t: 0, next: 0, puff: 0, v: pick(2) });
    G.stat.mountMax = Math.max(G.stat.mountMax || 0, G.mounts.length);
    bump('mount');
  }
  function updateShocks(dt) {
    for (const s of G.shocks) { s.t += dt; fireShocks(s); }
    G.shocks = G.shocks.filter((s) => !s.done);
    for (const m of G.mounts) {
      m.t += dt;
      if (m.puff > 0) m.puff -= dt;
      while (m.next < 3 && m.t >= VOL.MT_AT[m.next]) {
        m.next++; m.puff = 0.35; bump('erupt');
        for (let k = 0; k < VOL.MT_BALLS && G.balls.length < VOL.MAX_BALLS; k++) G.balls.push({ x: m.x, y: m.y - 14, a: rnd() * TAU, t: 0, hist: [[m.x, m.y - 14]], seed: pick(999) });
      }
      if (m.t >= VOL.MT_LIFE) m.done = true;
    }
    G.mounts = G.mounts.filter((m) => !m.done);
    for (const b of G.balls) {
      b.t += dt;
      b.x += Math.cos(b.a) * VOL.BALL_SPEED * dt;
      b.y += Math.sin(b.a) * VOL.BALL_SPEED * dt;
      pushHist(b, 7, 4);
      // 打到第一隻就扣 ×0.4 並消失；撞到或飛完都在原地炸一圈
      let struck = null;
      for (const e of G.enemies) if (!e.dead && Math.hypot(e.x - b.x, e.y - b.y) < VOL.BALL_R + e.r) { struck = e; break; }
      if (struck) { struck.burnT = Math.max(struck.burnT, VOL.BURN); hurt(struck, VOL.BALL_DMG, {}); bump('ballHit'); }
      if (!struck && b.t < VOL.BALL_LIFE) continue;
      b.done = true;
      G.fx.push({ kind: 'fring', x: b.x, y: b.y, t: 0, life: 0.4, v: pick(3), rot: rnd() * TAU });
      for (const e of G.enemies) if (!e.dead && Math.hypot(e.x - b.x, e.y - b.y) < VOL.BLAST_R + e.r * 0.5) { e.burnT = Math.max(e.burnT, VOL.BURN); hurt(e, VOL.BLAST_DMG, { quiet: true }); }
    }
    G.balls = G.balls.filter((b) => !b.done);
  }

  // ============================== 蜻蛉切・無雙（T4）：長槍直刺（觸及 220、半寬 10），最外三分之一是槍尖：×2 且必定暴擊；
  // 移動 +20%、受傷 −20%；一刺有暴擊就召三隻雄鹿之靈（正中、左右 25°），各自直跳三下、留震盪區 ==============================
  const SPEAR = { REACH: 220, HALF_W: 10, TIP: 1 / 3, TIP_MUL: 2, THRUST: 0.12, REC: 0.16, CD: 0.5, DMG: 54, MOVE: 0.2, GUARD: 0.2, STAG_MAX: 9, STAG_SPREAD: 0.436, STAG_MUL: 0.8, ZONE_MUL: 0.3 };
  function spearUpdate(w, dt) {
    const p = G.p;
    if (w.phase === 'idle') {
      w.cd -= dt;
      if (w.cd > 0 || !nearestEnemy(p.x, p.y, SPEAR.REACH)) return;
      let best = -1e9, ba = p.face;
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * TAU, b = pol(p, a, SPEAR.REACH);
        let n = -Math.abs(angDiff(a, p.face)) * 0.05;
        // 槍尖那段的怪算 1.5 隻，盡量讓怪落在槍尖
        for (const e of G.enemies) if (!e.dead && segDist(e, p, b) < SPEAR.HALF_W + e.r) n += Math.hypot(e.x - p.x, e.y - p.y) > SPEAR.REACH * (1 - SPEAR.TIP) ? 1.5 : 1;
        if (n > best) { best = n; ba = a; }
      }
      w.aim = ba; w.phase = 'thrust'; w.t = 0; w.hitDone = false;
      return;
    }
    w.t += dt;
    if (w.phase === 'thrust') {
      if (!w.hitDone && w.t >= SPEAR.THRUST * 0.5) { w.hitDone = true; spearHit(w); }
      if (w.t >= SPEAR.THRUST) { w.phase = 'rec'; w.t = 0; }
    } else if (w.phase === 'rec' && w.t >= SPEAR.REC) { w.phase = 'idle'; w.cd = SPEAR.CD; }
  }
  function spearHit(w) {
    const p = G.p, u = { x: Math.cos(w.aim), y: Math.sin(w.aim) }, tip = pol(p, w.aim, SPEAR.REACH);
    let crit = false, tipHit = false, n = 0;
    for (const e of G.enemies) {
      if (e.dead) continue;
      const d = (e.x - p.x) * u.x + (e.y - p.y) * u.y;
      if (d < 0 || d > SPEAR.REACH + e.r || segDist(e, p, tip) > SPEAR.HALF_W + e.r) continue;
      const inTip = d >= SPEAR.REACH * (1 - SPEAR.TIP), c = inTip || rnd() < 0.2;
      if (c) crit = true;
      if (inTip) tipHit = true;
      hurt(e, SPEAR.DMG * (inTip ? SPEAR.TIP_MUL : 1) * (c ? 2 : 1), { crit: c, quiet: !c && n++ % 3 !== 0 });
    }
    G.fx.push({ kind: 'thrust', x: p.x, y: p.y, rot: w.aim, t: 0, life: 0.28 });
    if (tipHit) bump('tip');
    if (crit) summonStags(w.aim);
  }
  // 雄鹿之靈：正中先、再左右；場上滿 9 隻就不召
  function summonStags(aim) {
    const p = G.p;
    let any = false;
    for (const d of [0, -SPEAR.STAG_SPREAD, SPEAR.STAG_SPREAD]) {
      if (G.stags.length >= SPEAR.STAG_MAX) break;
      G.stags.push({ x: p.x, y: p.y, hops: 0, st: 'wait', t: 0.05, h: 0, dir: aim + d, fixed: true, dmg: SPEAR.DMG * SPEAR.STAG_MUL, zdmg: SPEAR.DMG * SPEAR.ZONE_MUL });
      any = true;
    }
    if (any) bump('stagCall');
  }

  // ============================== 鼓神・雷鳴（T4）：雙槌砸左右兩個落點（±30°，兩圈共用命中名單）；每砸疊一層節奏（最多 5、每層出手 +10%、3 秒沒砸全掉）；
  // 砸之前已經滿層的那一砸從身上放 3 圈音波（30→220、間隔 0.15 秒、×0.5、麻痺 0.4） ==============================
  const DRUM = { DIST: 90, ANG: 0.5236, R: 55, TRIGGER: 150, RAISE: 0.12, DROP: 0.06, REC: 0.12, CD: 0.55, DMG: 50, MUL: 0.8, MAX: 5, DECAY: 3, SPEED: 0.1, W_FROM: 30, W_TO: 220, W_TIME: 0.35, W_GAP: 0.15, W_MUL: 0.5, W_SHOCK: 0.4, W_MAX: 12 };
  function drumUpdate(w, dt) {
    const p = G.p;
    w.beatT += dt;
    if (w.beatT >= DRUM.DECAY) w.beat = 0;
    if (w.phase === 'idle') {
      w.cd -= dt * (1 + DRUM.SPEED * w.beat);
      if (w.cd > 0 || !nearestEnemy(p.x, p.y, DRUM.TRIGGER)) return;
      w.aim = bestAim(DRUM.DIST + DRUM.R, 0.9, p.face);
      w.phase = 'raise'; w.t = 0;
      return;
    }
    w.t += dt;
    if (w.phase === 'raise' && w.t >= DRUM.RAISE) { w.phase = 'drop'; w.t = 0; }
    else if (w.phase === 'drop' && w.t >= DRUM.DROP) { drumImpact(w); w.phase = 'rec'; w.t = 0; }
    else if (w.phase === 'rec' && w.t >= DRUM.REC) { w.phase = 'idle'; w.cd = DRUM.CD; }
  }
  function drumImpact(w) {
    const p = G.p, hitSet = new Set();
    let n = 0;
    for (const s of [-1, 1]) {
      const c = pol(p, w.aim + s * DRUM.ANG, DRUM.DIST);
      addDecal('drumHit', c.x, c.y, { a0: 0.75, a1: 0.3, settle: 0.4 });
      for (const e of G.enemies) {
        if (e.dead || Math.hypot(e.x - c.x, e.y - c.y) > DRUM.R + e.r * 0.5) continue;
        if (hitSet.has(e.id)) { bump('drumOverlap'); continue; }
        hitSet.add(e.id);
        hit(e, DRUM.DMG * DRUM.MUL, { quiet: n++ % 3 !== 0 });
      }
    }
    if (w.beat >= DRUM.MAX) {
      for (let i = 0; i < 3; i++) {
        if (G.sound.length >= DRUM.W_MAX) G.sound.shift();
        G.sound.push({ x: p.x, y: p.y, delay: i * DRUM.W_GAP, t: 0, hit: new Set(), v: pick(2) });
      }
      bump('soundWave');
    }
    w.beat = Math.min(DRUM.MAX, w.beat + 1); w.beatT = 0;
    G.shake = Math.max(G.shake, 2.5);
    bump('drumSlam');
  }
  function updateSound(dt) {
    for (const s of G.sound) {
      if (s.delay > 0) { s.delay -= dt; continue; }
      s.t += dt;
      const r = DRUM.W_FROM + (DRUM.W_TO - DRUM.W_FROM) * Math.min(1, s.t / DRUM.W_TIME);
      for (const e of G.enemies) {
        if (e.dead || s.hit.has(e.id) || Math.hypot(e.x - s.x, e.y - s.y) > r + e.r) continue;
        s.hit.add(e.id);
        if (!hurt(e, DRUM.DMG * DRUM.W_MUL, { quiet: s.hit.size % 4 !== 1 })) shock(e, DRUM.W_SHOCK);
      }
      if (s.t >= DRUM.W_TIME) s.done = true;
    }
    G.sound = G.sound.filter((s) => !s.done);
  }

  // ============================== 梨花針・毒雨（T4）：扇形丟 3 根毒針；命中疊 2 層，再往 180 內跳 5 隻各疊 2 層；
  // 只有針與跳鏈會檢查引爆：到 10 層清空、炸半徑 150（×1.3、圈內其他的疊 3 層）、留 3 秒毒雲（每 0.5 秒疊 1 層） ==============================
  const NEEDLE = { CD: 0.5, N: 3, SPREAD: 0.17, SPEED: 700, LIFE: 0.6, R: 6, TRIGGER: 450, DMG: 30, STACKS: 2, CAP: 10, JUMPS: 5, RANGE: 180, BOOM_R: 150, BOOM_MUL: 1.3, BOOM_STACKS: 3, CLOUD_R: 90, CLOUD_LIFE: 3, CLOUD_TICK: 0.5, CLOUD_MAX: 8, MAX: 30 };
  function needleUpdate(w, dt) {
    const p = G.p;
    if (w.throwT > 0) w.throwT -= dt;
    w.cd -= dt;
    if (w.cd > 0) return;
    const tg = nearestEnemy(p.x, p.y, NEEDLE.TRIGGER);
    if (!tg) return;
    w.cd = NEEDLE.CD; w.aim = angTo(p, tg); w.throwT = 0.15;
    for (let i = 0; i < NEEDLE.N && G.needles.length < NEEDLE.MAX; i++) {
      const a = w.aim + NEEDLE.SPREAD * (i - (NEEDLE.N - 1) / 2), s = pol(p, a, 16);
      G.needles.push({ x: s.x, y: s.y, a, t: 0 });
    }
  }
  function checkBoom(e) {
    if (e.dead || e.poison < NEEDLE.CAP) return;
    e.poison = 0; e.poisonT = 0;
    let n = 0;
    for (const f of G.enemies) {
      if (f.dead || Math.hypot(f.x - e.x, f.y - e.y) > NEEDLE.BOOM_R + f.r * 0.5) continue;
      if (f !== e) addPoison(f, NEEDLE.BOOM_STACKS);
      hurt(f, NEEDLE.DMG * NEEDLE.BOOM_MUL, { quiet: n++ % 3 !== 0 });
    }
    G.fx.push({ kind: 'pboom', x: e.x, y: e.y, t: 0, life: 0.5, v: pick(2), rot: rnd() * TAU });
    if (G.clouds.length >= NEEDLE.CLOUD_MAX) G.clouds.shift();
    G.clouds.push({ x: e.x, y: e.y, t: 0, tick: NEEDLE.CLOUD_TICK, v: pick(2) });
    G.shake = Math.max(G.shake, 3);
    bump('pboom'); bump('cloud');
  }
  function needleHit(e) {
    hit(e, NEEDLE.DMG);
    addPoison(e, NEEDLE.STACKS);
    const seen = new Set([e.id]);
    let node = e;
    for (let j = 0; j < NEEDLE.JUMPS; j++) {
      let best = null, bd = NEEDLE.RANGE;
      for (const o of G.enemies) {
        if (o.dead || seen.has(o.id)) continue;
        const d = Math.hypot(o.x - node.x, o.y - node.y);
        if (d < bd) { bd = d; best = o; }
      }
      if (!best) break;
      G.fx.push({ kind: 'chain', a: { x: node.x, y: node.y }, b: { x: best.x, y: best.y }, t: 0, life: 0.25, seed: pick(999) });
      addPoison(best, NEEDLE.STACKS);
      checkBoom(best);
      seen.add(best.id);
      node = best;
      bump('chain');
    }
    checkBoom(e);
  }
  function updateNeedles(dt) {
    for (const o of G.needles) {
      o.t += dt;
      o.x += Math.cos(o.a) * NEEDLE.SPEED * dt;
      o.y += Math.sin(o.a) * NEEDLE.SPEED * dt;
      for (const e of G.enemies) if (!e.dead && Math.hypot(e.x - o.x, e.y - o.y) < NEEDLE.R + e.r) { needleHit(e); o.done = true; break; }
      if (o.t >= NEEDLE.LIFE) o.done = true;
    }
    G.needles = G.needles.filter((o) => !o.done);
    for (const c of G.clouds) {
      c.t += dt;
      c.tick -= dt;
      if (c.tick > 0) continue;
      c.tick += NEEDLE.CLOUD_TICK;
      for (const e of G.enemies) if (!e.dead && Math.hypot(e.x - c.x, e.y - c.y) < NEEDLE.CLOUD_R + e.r * 0.5) addPoison(e, 1);
    }
    G.clouds = G.clouds.filter((c) => c.t < NEEDLE.CLOUD_LIFE);
  }

  // ============================== 死神之鐮（T4）：大扇形斬 ×1.6、每下疊流血（拿著這把流血 ×2）；量表＝min(擊殺/120, 秒/18) 滿了變身 12 秒：
  // 開始放八方黑刀波；變身中每一刀在地上留斬痕（3 秒、每 0.5 秒疊流血）；每殺一隻回 1 血（每秒最多 8） ==============================
  const REAP = { REACH: 200, HALF: 1.6, WIND: 0.12, SWING: 0.2, REC: 0.25, CD: 0.9, DMG: 77, KILLS: 120, SECS: 18, DUR: 12, WAVES: 8, W_SPEED: 450, W_RANGE: 400, W_HALF_LEN: 8, W_HALF_WID: 32, W_DMG: 48, MARK_R: 160, MARK_LIFE: 3, MARK_TICK: 0.5, MARK_HALF_W: 12, MARK_MAX: 12, HEAL_CAP: 8 };
  function reaperMeter(w) { return w.form > 0 ? 1 : Math.min((G.kills - w.k0) / REAP.KILLS, (G.t - w.t0) / REAP.SECS); }
  function startReaper(w) {
    const p = G.p;
    w.form = REAP.DUR; w.healClock = 1; w.healSec = 0;
    for (let k = 0; k < REAP.WAVES; k++) G.rwaves.push({ x: p.x, y: p.y, a: (k * TAU) / REAP.WAVES, d: 0, hit: new Set() });
    G.shake = Math.max(G.shake, 8);
    G.hitstop = Math.max(G.hitstop, 0.06);
    bump('reapStart'); for (let k = 0; k < REAP.WAVES; k++) bump('rwave');
  }
  function reaperUpdate(w, dt) {
    const p = G.p;
    if (w.t0 == null) { w.t0 = G.t; w.k0 = G.kills; w.form = 0; }
    if (w.form > 0) {
      w.form -= dt;
      w.healClock -= dt;
      if (w.healClock <= 0) { w.healClock += 1; w.healSec = 0; }
      if (w.form <= 0) { w.form = 0; w.t0 = G.t; w.k0 = G.kills; }
    } else if (reaperMeter(w) >= 1) startReaper(w);
    if (w.phase === 'idle') {
      w.cd -= dt;
      if (w.cd > 0 || !nearestEnemy(p.x, p.y, REAP.REACH)) return;
      w.aim = bestAim(REAP.REACH, REAP.HALF, p.face);
      w.dir = -w.dir;
      w.phase = 'wind'; w.t = 0; w.hitDone = false;
      return;
    }
    w.t += dt;
    if (w.phase === 'wind' && w.t >= REAP.WIND) { w.phase = 'swing'; w.t = 0; }
    else if (w.phase === 'swing') {
      if (!w.hitDone && w.t >= REAP.SWING * 0.5) {
        w.hitDone = true;
        let n = 0;
        for (const e of sectorTargets(REAP.REACH, w.aim, REAP.HALF)) { addBleed(e, 1); hit(e, REAP.DMG, { quiet: n++ % 3 !== 0 }); }
        if (w.form > 0) {
          G.marks.push({ x: p.x, y: p.y, rot: w.aim, t: 0, tick: REAP.MARK_TICK, v: pick(2) });
          if (G.marks.length > REAP.MARK_MAX) G.marks.shift();
          bump('mark');
        }
        bump('reapSwing');
      }
      if (w.t >= REAP.SWING) { w.phase = 'rec'; w.t = 0; }
    } else if (w.phase === 'rec' && w.t >= REAP.REC) { w.phase = 'idle'; w.cd = REAP.CD; }
  }
  function updateReaper(dt) {
    for (const o of G.rwaves) {
      const step = REAP.W_SPEED * dt, u = { x: Math.cos(o.a), y: Math.sin(o.a) };
      o.x += u.x * step; o.y += u.y * step; o.d += step;
      for (const e of G.enemies) {
        if (e.dead || o.hit.has(e.id)) continue;
        const dx = e.x - o.x, dy = e.y - o.y;
        if (Math.abs(dx * u.x + dy * u.y) > REAP.W_HALF_LEN + e.r || Math.abs(-dx * u.y + dy * u.x) > REAP.W_HALF_WID + e.r * 0.5) continue;
        o.hit.add(e.id);
        addBleed(e, 1);
        hit(e, REAP.W_DMG, { quiet: o.hit.size % 3 !== 1 });
      }
      if (o.d >= REAP.W_RANGE) o.done = true;
    }
    G.rwaves = G.rwaves.filter((o) => !o.done);
    // 斬痕：揮過的弧線（半徑 160、張角 ±HALF），碰到的怪每 0.5 秒疊 1 層流血
    for (const m of G.marks) {
      m.t += dt;
      m.tick -= dt;
      if (m.tick > 0) continue;
      m.tick += REAP.MARK_TICK;
      for (const e of G.enemies) {
        if (e.dead) continue;
        const d = Math.hypot(e.x - m.x, e.y - m.y);
        if (Math.abs(d - REAP.MARK_R) <= REAP.MARK_HALF_W + e.r * 0.5 && Math.abs(angDiff(Math.atan2(e.y - m.y, e.x - m.x), m.rot)) <= REAP.HALF) addBleed(e, 1);
      }
    }
    G.marks = G.marks.filter((m) => m.t < REAP.MARK_LIFE);
  }

  // ============================== 主角受傷、倒下、衝刺 ==============================
  function contactDamage() {
    if (G.invuln > 0 || GOD) return;
    const p = G.p, minute = 5 + G.t / 60;
    for (const e of G.enemies) {
      if (e.dead || e.freezeT > 0 || Math.hypot(e.x - p.x, e.y - p.y) > e.r + PLAYER_R + 1.5) continue;
      playerHurt((3.5 + 0.5 * minute) * (e.kind === 'leader' ? 1.6 : e.kind === 'herd' ? 1.15 : 1));
      return;
    }
  }
  // 主角的移動速度與受傷倍率，看目前的武器
  function moveMul() {
    if (curKey() === 'spear') return 1 + SPEAR.MOVE;
    return curKey() === 'hana' && G.w.boarT > 0 ? 1 + HANA.BOAR_MOVE : 1;
  }
  function guardMul() { return curKey() === 'spear' ? 1 - SPEAR.GUARD : 1; }
  function playerHurt(amt) {
    amt *= guardMul();
    const p = G.p;
    G.invuln = HURT_INVULN; G.blinkT = HURT_INVULN; G.hurtT = 0.35;
    G.hp -= amt;
    G.damageTaken += amt;
    G.nums.push({ x: p.x + (rnd() - 0.5) * 10, y: p.y - 34, text: String(Math.round(amt)), crit: false, red: true, t: 0, v: pick(3) });
    addDecal('redSplat', p.x + (rnd() - 0.5) * 12, p.y + 8 + (rnd() - 0.5) * 8, { a0: 0.95, a1: 0.7, settle: 0.4 });
    G.shake = Math.max(G.shake, 3.5);
    // 受傷時推開貼身的小怪（頭目不推）
    for (const e of G.enemies) {
      if (e.dead || e.kind === 'leader') continue;
      const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1;
      if (d < 70) { e.kx += (dx / d) * 240; e.ky += (dy / d) * 240; }
    }
    if (G.hp <= 0) die();
  }
  function die() {
    const p = G.p;
    G.hp = 0; G.dead = true; G.deadT = 0; G.dash = null;
    addDecal('big', p.x, p.y + 6, { a0: 0.95, a1: 0.7, settle: 0.8 });
    addDecal('redBig', p.x, p.y + 4, { a0: 1, a1: 0.9, settle: 0.5 });
    for (let i = 0; i < 4; i++) addDecal('redSplat', p.x + (rnd() - 0.5) * 70, p.y + (rnd() - 0.5) * 50, { a0: 1, a1: 0.8, settle: 0.5 });
    // 最後一口氣：身邊的怪被震開，之後原地不動，倒下的那一幕才看得到
    for (const e of G.enemies) {
      if (e.dead) continue;
      const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1;
      if (d < 170) { e.kx += (dx / d) * 700 * (1 - d / 240); e.ky += (dy / d) * 700 * (1 - d / 240); }
    }
    G.hat = { x: p.x + 12, y: p.y + 12, rot: 0.3 };
    G.shake = 10; G.hitstop = 0.15;
  }
  function dodge() {
    if (!G || G.dead || G.dash || G.dodgeCd > 0 || !started || paused) return;
    const p = G.p, mv = moveVec();
    const a = Math.hypot(mv.x, mv.y) > 0.1 ? Math.atan2(mv.y, mv.x) : p.moveFace;
    G.dash = { from: { x: p.x, y: p.y }, to: pol(p, a, DODGE.DIST), t: 0, T: DODGE.TIME, kind: 'dodge', ang: a, gt: 0 };
    G.invuln = Math.max(G.invuln, DODGE.TIME + 0.05);
    G.dodgeCd = DODGE.CD;
  }
  // 衝刺中：照直線移過去，一路留淡墨的殘影
  function updateDash(dt) {
    const d = G.dash, p = G.p;
    d.t += dt;
    d.gt += dt;
    const q = Math.min(1, d.t / d.T);
    p.x = d.from.x + (d.to.x - d.from.x) * q;
    p.y = d.from.y + (d.to.y - d.from.y) * q;
    p.moving = true; p.step += dt * 20;
    if (d.kind === 'dodge') p.moveFace = d.ang;
    if (d.gt >= 0.03) { d.gt = 0; G.fx.push({ kind: 'ghost', x: p.x, y: p.y, t: 0, life: 0.4 }); }
    if (q >= 1) G.dash = null;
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
  const UPDATE = { axe: axeUpdate, staff: staffUpdate, knee: kneeUpdate, meteor: meteorUpdate, fubuki: fubukiUpdate, bow: bowUpdate, lantern: lanternUpdate, hana: hanaUpdate, volcano: volUpdate, mjolnir: mjUpdate, spear: spearUpdate, fujin: fujinUpdate, drum: drumUpdate, needle: needleUpdate, reaper: reaperUpdate };
  // 出手中臉朝出手的方向：膝丸只看揮的那一下，這些是 phase 不是 idle 就算
  const BUSY = new Set(['axe', 'fubuki', 'bow', 'volcano', 'spear', 'fujin', 'drum', 'reaper']);
  function busy() {
    const w = G.w, key = curKey();
    if (key === 'knee') return w.phase === 'swing';
    return BUSY.has(key) && w.phase !== 'idle';
  }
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
      if (e.kx || e.ky) {
        e.x += e.kx * dt; e.y += e.ky * dt;
        const f = Math.max(0, 1 - 9 * dt);
        e.kx *= f; e.ky *= f;
        if (Math.abs(e.kx) + Math.abs(e.ky) < 2) { e.kx = 0; e.ky = 0; }
      }
      const mul = speedMul(e);
      if (e.herd) {
        e.x += e.herd.u.x * e.herd.speed * dt * mul;
        e.y += e.herd.u.y * e.herd.speed * dt * mul;
        e.face = Math.atan2(e.herd.u.y, e.herd.u.x);
        if (e.herd.travel > 1900) e.gone = true;
        continue;
      }
      const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
      e.face = Math.atan2(dy, dx);
      if (d > e.r + 8 && !G.dead) { const v = e.speed * mul * dt; e.x += (dx / d) * v; e.y += (dy / d) * v; }
      if (d > 1100) { const q = perimeter(); e.x = p.x + q.x; e.y = p.y + q.y; e.poison = 0; e.bleed = 0; e.burnT = 0; }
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
    const p = G.p;
    if (!G.dead) {
      if (G.invuln > 0) G.invuln -= dt;
      if (G.blinkT > 0) G.blinkT -= dt;
      if (G.hurtT > 0) G.hurtT -= dt;
      if (G.dodgeCd > 0) G.dodgeCd -= dt;
      G.hp = Math.min(G.maxHp, G.hp + G.maxHp * REGEN * dt);
      if (G.dash) updateDash(dt);
      else {
        const mv = moveVec();
        const sp = PLAYER_SPEED * moveMul();
        p.x += mv.x * sp * dt;
        p.y += mv.y * sp * dt;
        p.moving = Math.hypot(mv.x, mv.y) > 0.05;
        if (p.moving) { p.step += dt * 13; p.moveFace = Math.atan2(mv.y, mv.x); } else p.step = 0;
      }
      UPDATE[curKey()](G.w, dt);
      p.face = busy() ? G.w.aim : p.moveFace;
    } else G.deadT += dt;
    updateEnemies(dt);
    if (!G.dead) contactDamage();
    updateOrbs(dt);
    updateFamOrbs(dt);
    updateStars(dt);
    updateSpiders(dt);
    updateGrounds(dt);
    updateCrescents(dt);
    updateArrows(dt);
    updateWinds(dt);
    updateWisps(dt);
    updateSeekers(dt);
    updateCards(dt);
    updateStags(dt);
    updateFlies(dt);
    updateWaves(dt);
    updateShocks(dt);
    updateHammers(dt);
    updateSound(dt);
    updateNeedles(dt);
    updateReaper(dt);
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
    if (G.weapon === WI.axe) {
      let a;
      if (w.phase === 'raise') a = lerpAng(w.from, w.isWhirl ? w.aim : w.aim - 1.75, ease(w.t / AXE.RAISE));
      else if (w.phase === 'drop') a = w.isWhirl ? w.aim + TAU * ease(w.t / AXE.SPIN) : w.aim - 1.75 * (1 - w.t / AXE.DROP);
      else if (w.phase === 'hold') a = w.aim;
      else if (w.phase === 'rec') a = lerpAng(w.aim, axeRest(right), ease(w.t / AXE.REC));
      else a = axeRest(right);
      hand = pol(p, a, 14);
      fn = () => A.axe(ctx, hand, a, true, w.phase === 'hold' || w.phase === 'drop');
    } else if (G.weapon === WI.staff) {
      const pose = staffPose(p, w);
      hand = pose.hand;
      fn = () => A.staff(ctx, pose.hand, pose.sa, pose.charge);
    } else if (G.weapon === WI.knee) {
      let a = right ? 0.75 : Math.PI - 0.75;
      if (w.phase === 'swing') a = w.aim - KNEE.HALF + 2 * KNEE.HALF * ease(w.t / KNEE.SWING);
      hand = pol(p, a, 14);
      fn = () => A.dagger(ctx, hand, a);
    } else if (G.weapon === WI.meteor) {
      hand = pol(p, right ? -1.3 : Math.PI + 1.3, 14);
      fn = () => A.meteorHammer(ctx, hand, p, w.spin);
    } else if (G.weapon === WI.fubuki) {
      // 收刀在腰間；居合時刀轉一整圈（到第二段斬完）
      const a = w.phase === 'iai' ? w.aim + TAU * ease(Math.min(1, w.t / FUB.HITS[1])) : right ? 2.5 : Math.PI - 2.5;
      hand = pol(p, a, 14);
      fn = () => A.katana(ctx, hand, a, FUB.BLADE);
    } else if (G.weapon === WI.bow || G.weapon === WI.fujin) {
      const a = w.phase === 'idle' ? p.face : w.aim;
      hand = pol(p, a, 14);
      const DR = G.weapon === WI.bow ? BOW : FUJIN;
      const pull = w.phase === 'draw' ? ease(w.t / DR.DRAW) : 0;
      const trem = w.phase === 'rel' ? 1 - w.t / DR.REL : 0;
      fn = () => A.longbow(ctx, hand, a, pull, trem);
      return A.hero(ctx, p, hand, fn, p.step, true);
    } else if (G.weapon === WI.lantern) {
      const a = right ? -1.25 : Math.PI + 1.25;
      hand = pol(p, right ? -1.0 : Math.PI + 1.0, 14);
      const sway = Math.sin(G.t * 3.1) * 0.22 + (right ? -1 : 1) * w.glow * 0.35;
      fn = () => A.lanternStaff(ctx, TR, hand, a, sway, w.glow);
    } else if (G.weapon === WI.hana) {
      const a = w.throwT > 0 ? w.aim : right ? -0.2 : Math.PI + 0.2;
      hand = pol(p, a, w.throwT > 0 ? 18 : 14);
      fn = () => A.card(ctx, hand.x + 3, hand.y - 2, 0.5, null, 0.7);
    } else if (G.weapon === WI.volcano) {
      let a;
      const rest = volRest(right);
      if (w.phase === 'raise') a = lerpAng(w.from, w.aim - 1.75, ease(w.t / VOL.RAISE));
      else if (w.phase === 'drop') a = w.aim - 1.75 * (1 - w.t / VOL.DROP);
      else if (w.phase === 'hold') a = w.aim;
      else if (w.phase === 'rec') a = lerpAng(w.aim, rest, ease(w.t / VOL.REC));
      else a = rest;
      hand = pol(p, a, 14);
      fn = () => A.bigHammer(ctx, hand, a, true, w.phase === 'hold' || w.phase === 'drop');
    } else if (G.weapon === WI.mjolnir) {
      // 錘子丟出去時手是空的
      const a = w.throwT > 0 ? w.aim : right ? -0.5 : Math.PI + 0.5;
      hand = pol(p, a, 14);
      fn = G.hammers.length ? () => {} : () => A.mjolnir(ctx, pol(hand, a, 26), a + Math.PI, 15720);
    } else if (G.weapon === WI.spear) {
      const a = w.phase === 'idle' ? (right ? -0.35 : Math.PI + 0.35) : w.aim;
      const push = w.phase === 'thrust' ? 16 * ease(w.t / SPEAR.THRUST) : w.phase === 'rec' ? 16 * (1 - ease(w.t / SPEAR.REC)) : 0;
      hand = pol(p, a, 12 + push);
      fn = () => A.spear(ctx, hand, a);
    } else if (G.weapon === WI.needle) {
      const a = w.throwT > 0 ? w.aim : right ? -0.3 : Math.PI + 0.3;
      hand = pol(p, a, w.throwT > 0 ? 18 : 14);
      fn = () => { for (const d of [-0.3, 0, 0.3]) A.needle(ctx, pol(hand, a + d, 10), a + d, 16420); };
    } else if (G.weapon === WI.drum) {
      // 兩手各一根，舉起往後、砸下到落點方向
      const lift = w.phase === 'raise' ? ease(w.t / DRUM.RAISE) : w.phase === 'drop' ? 1 - w.t / DRUM.DROP : 0;
      const base = w.phase === 'idle' ? p.face : w.aim;
      const a1 = base - DRUM.ANG - lift * 1.4, a2 = base + DRUM.ANG + lift * 1.4;
      hand = pol(p, a1, 14);
      const h2 = pol(p, a2, 13);
      fn = () => {
        K.stroke(ctx, [[p.x - 2, p.y - 2], [(p.x + h2.x) / 2, (p.y + h2.y) / 2 + 1], [h2.x, h2.y]], { w: 3.2, a: 0.95, ti: 0.1, to: 0.2, dry: 0.2, seed: 16300 + A.seedOff, bristles: 3 });
        A.mallet(ctx, hand, a1, 16310);
        A.mallet(ctx, h2, a2, 16320);
      };
    } else if (G.weapon === WI.reaper) {
      let a = right ? -0.9 : Math.PI + 0.9;
      if (w.phase === 'wind') a = lerpAng(a, w.aim - w.dir * (REAP.HALF + 0.3), ease(w.t / REAP.WIND));
      else if (w.phase === 'swing') a = w.aim - w.dir * REAP.HALF + 2 * w.dir * REAP.HALF * ease(w.t / REAP.SWING);
      else if (w.phase === 'rec') a = w.aim + w.dir * REAP.HALF;
      hand = pol(p, a, 14);
      const side = w.phase === 'idle' ? (right ? 1 : -1) : w.dir;
      fn = () => A.scythe(ctx, hand, a, w.form > 0, side);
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
    for (const z of G.famZones) put(SPR.fireG[z.v], z.x, z.y, Math.min(1, z.t / 0.12) * (z.t > SAGE.ZONE_LIFE - 0.4 ? (SAGE.ZONE_LIFE - z.t) / 0.4 : 1), 0, 0.7);
    for (const w of G.webs) put(SPR.web[w.v], w.x, w.y, Math.min(1, w.t / 0.15) * (w.t > w.life - 0.6 ? (w.life - w.t) / 0.6 : 1), w.rot);
    // 地上：鹿的震盪區、碎冰、火山的三圈、鬼燈的光環
    for (const z of G.zones) put(SPR.stagZone[z.v], z.x, z.y, Math.min(1, z.t / 0.15) * (z.t > HANA.ZONE_LIFE - 0.6 ? (HANA.ZONE_LIFE - z.t) / 0.6 : 1));
    for (const f of G.fx) {
      const q = f.t / f.life;
      if (f.kind === 'shatter') put(SPR.iceBurst[f.v], f.x, f.y, q < 0.4 ? 1 : 1 - (q - 0.4) / 0.6, f.rot, 0.55 + 0.45 * ease(f.t / 0.14));
      else if (f.kind === 'iai') put(SPR.iai[f.i], f.x, f.y, 1 - q * q, f.rot);
      else if (f.kind === 'whirl') put(SPR.whirl, f.x, f.y, q < 0.3 ? 1 : 1 - (q - 0.3) / 0.7, f.rot, 0.85 + 0.15 * ease(f.t / 0.12));
      else if (f.kind === 'vring') put(SPR.vring[f.i], f.x, f.y, q < 0.3 ? 1 : 1 - (q - 0.3) / 0.7, f.rot, 0.8 + 0.2 * ease(f.t / 0.16));
      else if (f.kind === 'wburst') put(SPR.wburst[f.v], f.x, f.y, 1 - q * q, f.rot, 0.7 + 0.3 * ease(f.t / 0.12));
      else if (f.kind === 'thrust') put(SPR.thrust[0], f.x, f.y, q < 0.4 ? 1 : 1 - (q - 0.4) / 0.6, f.rot);
      else if (f.kind === 'pboom') put(SPR.pboom[f.v], f.x, f.y, q < 0.3 ? 1 : 1 - (q - 0.3) / 0.7, f.rot, 0.6 + 0.4 * ease(f.t / 0.12));
    }
    if (G.weapon === WI.lantern && !G.dead) {
      put(SPR.lanAura, p.x, p.y, 0.2);
      for (const f of G.fx) if (f.kind === 'pulse') { const q = f.t / f.life; put(SPR.lanAura, p.x, p.y, 0.95 * (1 - q * q), 0, 0.3 + 0.7 * ease(q / 0.45)); }
    }
    for (const m of G.minis) put(SPR.warn60[m.v], m.x, m.y, Math.min(1, m.t / 0.08));
    for (const s of G.stars) put(SPR[s.big ? 'warn120' : 'warn60'][s.big ? s.v % 2 : s.v], s.x, s.y, Math.min(1, s.t / 0.08));
    for (const pl of G.pillars) put(SPR.warn60[0], pl.x, pl.y, Math.min(1, pl.t / 0.08), 0, MJ.PIL_R / 60);
    for (const m of G.mounts) {
      const al = Math.min(1, m.t / 0.2) * (m.t > VOL.MT_LIFE - 0.5 ? (VOL.MT_LIFE - m.t) / 0.5 : 1);
      put(SPR.mount[m.v], m.x + (m.puff > 0 ? Math.sin(m.t * 60) * 1.5 : 0), m.y, al);
      if (m.puff > 0) put(SPR.smoke, m.x, m.y - 18 - (0.35 - m.puff) * 50, (m.puff / 0.35) * al, 0, 1 + (0.35 - m.puff) * 1.5);
    }
    // 梨花針的毒雲
    for (const c of G.clouds) put(SPR.cloud[c.v], c.x, c.y, 0.85 * Math.min(1, c.t / 0.3) * (c.t > NEEDLE.CLOUD_LIFE - 0.6 ? (NEEDLE.CLOUD_LIFE - c.t) / 0.6 : 1), c.t * 0.3, 0.6 + 0.4 * ease(c.t / 0.4));
    // 死神的斬痕
    for (const m of G.marks) put(SPR.mark[m.v], m.x, m.y, Math.min(1, m.t / 0.1) * (m.t > REAP.MARK_LIFE - 0.6 ? (REAP.MARK_LIFE - m.t) / 0.6 : 1), m.rot);
    // 鼓神的音波
    for (const s of G.sound) if (s.delay <= 0) { const q = Math.min(1, s.t / DRUM.W_TIME); put(SPR.sound[s.v], s.x, s.y, 0.9 * (1 - q * q), 0, (DRUM.W_FROM + (DRUM.W_TO - DRUM.W_FROM) * q) / DRUM.W_TO); }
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
      if (e.bleed > 0) put(SPR.bleedU[e.v], e.x, e.y, null, 0, sc);
      if (e.chillT > 0) put(SPR.chillU[e.v], e.x, e.y, null, 0, sc);
      if (e.shockT > 0) put(SPR.shockU[e.v], e.x, e.y, null, 0, sc);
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
      if (e.bleed > 0) put(SPR.bleedO[v], e.x, y, null, 0, sc);
      if (e.freezeT > 0) put(SPR.freezeO[v], e.x, y, null, 0, sc);
      else if (e.chillT > 0) put(SPR.chillO[v], e.x, y, null, 0, sc);
      if (e.shockT > 0) put(SPR.shockO[v], e.x, y, null, 0, sc);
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
      else if (f.kind === 'iring') put(SPR.iring[f.v], f.x, f.y, 1 - q * q, f.rot, f.sc * (0.75 + 0.25 * ease(f.t / 0.1)));
      else if (f.kind === 'fring') put(SPR.fireRing[f.v], f.x, f.y, 1 - q * q, f.rot, 1.2 * (0.8 + 0.2 * ease(f.t / 0.1)));
      else if (f.kind === 'tring') put(SPR.tRing[f.v], f.x, f.y, 1 - q * q, f.rot, (f.sc || 1) * (0.8 + 0.2 * ease(f.t / 0.1)));
      else if (f.kind === 'ghost') put(SPR.ghost, f.x, f.y, 1 - q);
    }
    // 鹿的震盪區上面：雄鹿之靈（跳起來時影子留在地上）
    for (const s of G.stags) {
      const al = s.st === 'fade' ? 1 - s.t / 0.5 : 1;
      K.wash(ctx, s.x, s.y + 22, 26, { col: INKC, a: 0.07 * al, sx: 1.4, sy: 0.3, seed: 10399 });
      put(SPR.stag[Math.cos(s.dir) < 0 ? 1 : 0], s.x, s.y - s.h, al);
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
    // 賢者法杖：小隕石、使魔球、使魔
    for (const m of G.minis) if (m.t > SAGE.MET_WARN - 0.28) { const c = pol(m, FALL, -320 * ((SAGE.MET_WARN - m.t) / 0.28)); put(SPR.star[m.v], c.x, c.y); }
    for (const o of G.famOrbs) {
      o.hist.forEach(([x, y], j) => put(SPR.fam, x, y, 0.2 + 0.15 * j, o.a, 0.7));
      put(SPR.fireOrb, o.x, o.y, null, o.a, 0.85);
    }
    if (!G.dead && G.weapon === WI.staff && G.w.fam) for (let i = 0; i < SAGE.N; i++) { const f = famPos(i); put(SPR.fam, f.x, f.y - 6, null, G.t * SAGE.SPIN + (i * TAU) / SAGE.N + Math.PI / 2); }
    // 第二批的投射物：冰刀波、箭與燕、鬼火與蝴蝶的彈、牌、火球
    for (const c of G.crescents) put(SPR.crescent[c.v], c.x, c.y, c.t > FUB.W_LIFE - 0.15 ? (FUB.W_LIFE - c.t) / 0.15 : 1, c.a);
    for (const o of G.arrows) {
      if (!inView(o.x, o.y, 60)) continue;
      const pts = o.hist.concat([[o.x, o.y]]);
      if (pts.length >= 4) TR.trail(ctx, pts, null, o.back ? 12 : 9, o.seed + (o.back ? 7 : 0));
      if (o.back) put(SPR.swallow[Math.floor(G.t * 12 + o.seed) % 2], o.x, o.y, null, o.a);
      else put(SPR.arrow, o.x, o.y, null, o.a);
    }
    for (const o of G.winds) {
      const pts = o.hist.concat([[o.x, o.y]]);
      if (pts.length >= 4) TR.trail(ctx, pts, null, 11, o.seed);
      put(SPR.arrow, o.x, o.y, null, o.a);
    }
    for (const tw of G.tornados) put(SPR.tornado[Math.floor(G.t * 12) % 4], tw.x, tw.y, Math.min(1, tw.t / 0.2) * (tw.t > FUJIN.TOR_LIFE - 0.4 ? (FUJIN.TOR_LIFE - tw.t) / 0.4 : 1));
    for (const s of G.seekers) {
      const pts = s.hist.concat([[s.x, s.y]]);
      if (pts.length >= 4) TR.trail(ctx, pts, s.kind === 'fly' ? null : 'ghost', s.kind === 'fly' ? 6 : 7, s.seed);
      if (s.kind === 'fly') put(SPR.flyDot, s.x, s.y); else put(SPR.seek, s.x, s.y, null, s.a);
    }
    for (const c of G.cards) {
      const pts = c.hist.concat([[c.x, c.y]]);
      if (pts.length >= 4) TR.trail(ctx, pts, null, 9, c.seed);
      A.card(ctx, c.x, c.y, c.spin + c.t * 14, null, 0.8);
    }
    for (const b of G.balls) {
      const pts = b.hist.concat([[b.x, b.y]]);
      if (pts.length >= 3) TR.trail(ctx, pts, 'fire', 14, b.seed);
      put(SPR.fireOrb, b.x, b.y, null, b.a);
    }
    for (const h of G.hammers) {
      put(SPR.net[Math.floor(G.t * 10) % 2], h.x, h.y, 0.45, G.t * 3);
      put(SPR.mjolnir, h.x, h.y, null, h.spin);
    }
    // 梨花針：飛行的針、跳鏈的細綠線
    for (const o of G.needles) put(SPR.needle, o.x, o.y, null, o.a);
    // 死神的黑刀波
    for (const o of G.rwaves) put(SPR.rwave, o.x, o.y, o.d > REAP.W_RANGE - 60 ? (REAP.W_RANGE - o.d) / 60 : 1, o.a);
    for (const f of G.fx) {
      if (f.kind !== 'chain') continue;
      K.stroke(ctx, [[f.a.x, f.a.y], [f.b.x, f.b.y]], { w: 1.6, a: 0.85 * (1 - f.t / f.life), col: GREEN, ti: 0.1, to: 0.1, dry: 0.3, seed: f.seed, bristles: 1, body: 1 });
    }
    for (const f of G.fx) {
      if (f.kind !== 'zap') continue;
      ctx.globalAlpha = 1 - f.t / f.life;
      TR.link(ctx, f.a, f.b, 'thunder', f.seed);
      ctx.globalAlpha = 1;
    }
    for (const f of G.fx) {
      if (f.kind !== 'bolt') continue;
      ctx.globalAlpha = 1 - (f.t / f.life) * (f.t / f.life);
      TR.bolt(ctx, f.pts, 'thunder', 12, f.seed);
      ctx.globalAlpha = 1;
    }
    // 鬼火、蝴蝶
    for (const w of G.wisps) {
      const al = Math.min(1, w.t / 0.25) * (w.t > LAN.WISP_LIFE - 1.5 ? (LAN.WISP_LIFE - w.t) / 1.5 : 1);
      put(SPR.wisp[w.v], w.x, w.y + Math.sin(G.t * 3 + w.ph) * 2.5, al);
    }
    for (const f of G.flies) put(SPR.fly[Math.floor(G.t * 14 + f.ang * 3) % 2], f.x, f.y, f.t > HANA.FLY_LIFE - 0.5 ? (HANA.FLY_LIFE - f.t) / 0.5 : 1, f.rot);
    // 震波（豬、花見酒）：圈往外擴，花見酒帶一圈花瓣
    for (const wv of G.waves) {
      const rr = ease(wv.t / wv.T), al = wv.t < wv.T ? 1 : 1 - (wv.t - wv.T) / (wv.life - wv.T);
      put(SPR[wv.spr], wv.x, wv.y, al, 0, 0.15 + 0.85 * rr);
      if (wv.petals) for (const pt of wv.petals) A.petal(ctx, wv.x + Math.cos(pt.a) * (wv.R + pt.d) * rr, wv.y + Math.sin(pt.a) * (wv.R + pt.d) * rr, pt.rot + wv.t * 3, al);
    }
    // 揮砍的刀痕
    const w = G.w;
    if (!G.dead && G.weapon === WI.knee && w.phase === 'swing') {
      const q = Math.min(1, w.t / KNEE.SWING);
      ctx.globalAlpha = w.t > KNEE.SWING ? Math.max(0, 1 - (w.t - KNEE.SWING) / 0.1) : 1;
      TR.sweep(ctx, p, w.aim - KNEE.HALF, w.aim - KNEE.HALF + 2 * KNEE.HALF * Math.max(0.15, ease(q)), KNEE.REACH, 26, 12400 + A.seedOff);
      ctx.globalAlpha = 1;
    }
    if (!G.dead && G.weapon === WI.reaper && (w.phase === 'swing' || (w.phase === 'rec' && w.t < 0.16))) {
      const q = w.phase === 'swing' ? Math.min(1, w.t / REAP.SWING) : 1, a0 = w.aim - w.dir * REAP.HALF;
      ctx.globalAlpha = w.phase === 'rec' ? 1 - w.t / 0.16 : 1;
      TR.sweep(ctx, p, a0, a0 + 2 * w.dir * REAP.HALF * Math.max(0.15, ease(q)), REAP.REACH, 48, 16570 + A.seedOff);
      ctx.globalAlpha = 1;
    }
    // 死神變身：腳下一大團濃墨
    if (!G.dead && G.weapon === WI.reaper && G.w.form > 0) put(SPR.reapAura, p.x, p.y + 10, 0.75 + 0.15 * Math.sin(G.t * 4), 0, 1 + 0.05 * Math.sin(G.t * 3));
    if (G.dead) put(SPR.hat, G.hat.x, G.hat.y, Math.min(1, G.deadT / 0.2), G.hat.rot);
    else {
      // 受傷後的無敵時間：主角一閃一閃
      const blink = G.blinkT > 0 && Math.floor(G.blinkT * 16) % 2 === 0;
      if (blink) ctx.globalAlpha = 0.4;
      drawHero();
      ctx.globalAlpha = 1;
    }
    if (!G.dead && G.weapon === WI.reaper && G.w.t0 != null) {
      // 死神量表：頭上一筆墨條；變身中改成朱色滿條、剩下的時間往回縮
      const m = G.w.form > 0 ? G.w.form / REAP.DUR : reaperMeter(G.w);
      if (G.w.form > 0) { put(SPR.meter[0], p.x - 17, p.y - 48); ctx.globalAlpha = 0.9; K.stroke(ctx, [[p.x - 15, p.y - 48], [p.x - 15 + 30 * m, p.y - 48]], { w: 4, a: 0.95, col: PIGF[0], ti: 0.05, to: 0.2, dry: 0.3, seed: 16560, bristles: 3 }); ctx.globalAlpha = 1; }
      else put(SPR.meter[Math.round(clamp(m, 0, 1) * 10)], p.x - 17, p.y - 48);
    }
    // 鼓神：頭上 5 顆巴紋（已疊的層數是濃墨）
    if (!G.dead && G.weapon === WI.drum) for (let i = 0; i < DRUM.MAX; i++) put(SPR.tomoe[i < G.w.beat ? 1 : 0], p.x + (i - 2) * 15, p.y - 58);
    // 花札：這一輪抽到的牌在頭上翻開
    if (!G.dead && G.weapon === WI.hana && w.round.length) {
      const fade = w.showT > 0 ? Math.min(1, w.showT / 0.4) : 1;
      ctx.globalAlpha = fade;
      w.round.forEach((c, i) => {
        const fq = Math.min(1, c.t / 0.25), sx = Math.max(0.08, Math.abs(Math.cos(fq * Math.PI)));
        A.card(ctx, p.x + (i - 1) * 24, p.y - 52 - (i === 1 ? 6 : 0), (i - 1) * 0.22, fq > 0.5 ? c.kind : null, 1, sx);
      });
      ctx.globalAlpha = 1;
    }
    for (const f of G.fx) {
      if (f.kind === 'pop') put(SPR.glow[f.color], p.x, p.y - 4, 1 - f.t / f.life, 0, 1 + (f.t / f.life) * 1.6);
      else if (f.kind === 'catch') put(SPR.glow[4], p.x, p.y - 4, 1 - f.t / f.life, 0, 0.8 + (f.t / f.life) * 1.2);
      else if (f.kind === 'heal') put(SPR.glow[3], p.x, p.y - 6, 1 - f.t / f.life, 0, 1.2 + (f.t / f.life) * 3);
    }
    // 傷害數字
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.lineJoin = 'round';
    for (const n of G.nums) {
      const q = n.t / 0.75, y = n.y - 26 * ease(q), al = q < 0.7 ? 1 : 1 - (q - 0.7) / 0.3;
      if (n.crit) { put(SPR.crit[n.v], n.x, y - 7, al); ctx.font = `400 30px ${K.BRUSH_FONT}`; ctx.lineWidth = 6; }
      else { ctx.font = `400 20px ${K.BRUSH_FONT}`; ctx.lineWidth = 4; }
      if (n.red) { ctx.font = `400 24px ${K.BRUSH_FONT}`; ctx.lineWidth = 5; }
      ctx.globalAlpha = al;
      ctx.strokeStyle = 'rgba(240,232,212,0.85)';
      ctx.strokeText(n.text, n.x, y);
      ctx.fillStyle = n.red ? 'rgba(190,40,26,0.97)' : `rgba(${INKC},0.95)`;
      ctx.fillText(n.text, n.x, y);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    // 受傷一下四周泛朱；血少的時候一直淡淡地跳
    const low = G.hp < G.maxHp * 0.3 && !G.dead ? 0.35 + 0.2 * Math.sin(G.t * 5) : 0;
    const hv = Math.max(low, G.hurtT > 0 ? G.hurtT / 0.35 : 0, G.dead ? Math.min(1, G.deadT / 0.6) * 0.8 : 0);
    if (hv > 0.01) put(SPR.hurtVig, 0, 0, Math.min(1, hv));
    drawHud();
  }
  // 有滑鼠＝大概有鍵盤，才列 1–8 與 T（matchMedia 開場查一次就好）
  const FINE = !!(window.matchMedia && window.matchMedia('(pointer: fine)').matches);
  function drawPageList(x0, y0) {
    const MAXW = 470, LH = 22, PADX = 10, PADY = 6;
    const label = `【${PAGES[uiPage]}】`;
    ctx.font = `400 18px ${K.BRUSH_FONT}`;
    const lw = ctx.measureText(label).width;
    // 先排版（量字寬、折行），再畫底與字
    const items = [];
    if (FINE) {
      ctx.font = `400 15px ${K.BRUSH_FONT}`;
      let slot = 0, x = lw + 8, row = 0;
      const place = (text, a) => {
        const w = ctx.measureText(text).width;
        if (x + w > MAXW && x > lw + 8) { row++; x = lw + 8; }
        items.push({ text, x, row, a });
        x += w + 12;
      };
      const here = WEAPONS[G.weapon].page === uiPage;
      WEAPONS.forEach((w, i) => { if (w.page === uiPage) place(`${++slot} ${w.short}`, here && i === G.weapon ? 0.92 : 0.45); });
      place(`T → ${PAGES[1 - uiPage]}`, 0.6);
    }
    const rows = items.length ? items[items.length - 1].row + 1 : 1;
    const right = items.length ? Math.max(...items.map((it) => it.x + ctx.measureText(it.text).width)) : lw;
    ctx.fillStyle = 'rgba(240,231,208,0.78)';
    ctx.beginPath();
    ctx.roundRect(x0 - PADX, y0 - PADY, right + PADX * 2, rows * LH + PADY * 2 - 4, 8);
    ctx.fill();
    ctx.textBaseline = 'middle';
    ctx.font = `400 18px ${K.BRUSH_FONT}`;
    ctx.fillStyle = `rgba(${INKC},0.9)`;
    ctx.fillText(label, x0, y0 + LH / 2 - 2);
    ctx.font = `400 15px ${K.BRUSH_FONT}`;
    for (const it of items) {
      ctx.fillStyle = `rgba(${INKC},${it.a})`;
      ctx.fillText(it.text, x0 + it.x, y0 + it.row * LH + LH / 2 - 2);
    }
    ctx.textBaseline = 'alphabetic';
  }
  function drawHud() {
    put(SPR.hud, 0, 0);
    const H0 = U.HUD;
    // 血條：底一筆淡墨，朱的長短照血量
    put(SPR.hpBg, 0, 0);
    const lv = Math.ceil(clamp(G.hp / G.maxHp, 0, 1) * 30);
    if (lv > 0) put(SPR.hpFill[lv], 0, 0);
    ctx.save();
    ctx.font = `400 15px ${K.BRUSH_FONT}`;
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(120,30,20,0.55)';
    const hpText = `${Math.ceil(G.hp)}／${G.maxHp}`;
    ctx.strokeText(hpText, H0.hp.x + 10, H0.hp.y + H0.hp.h / 2 + 1);
    ctx.fillStyle = 'rgba(250,244,230,0.97)';
    ctx.fillText(hpText, H0.hp.x + 10, H0.hp.y + H0.hp.h / 2 + 1);
    ctx.restore();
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
    // 衝刺好了沒：字是深的＝可以衝；淡的＝冷卻中，底下一條線慢慢長滿
    const dx = 18 + nw + 8 + ctx.measureText(wpn.tier).width + 16;
    const ready = G.dodgeCd <= 0;
    ctx.fillStyle = `rgba(${INKC},${ready ? 0.85 : 0.3})`;
    ctx.fillText('衝刺', dx, 78);
    if (!ready) ctx.fillRect(dx, 82, 28 * (1 - G.dodgeCd / DODGE.CD), 2);
    // 這頁的 1–8：【類別】大字＋這頁的武器（手上那把深），最後「T → 另一頁」。觸控裝置只畫【類別】（換武器靠按鈕列）
    drawPageList(18, 92);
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
    if (G.dead && G.deadT > 1.4) showDeath();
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
  const ovTitle = document.getElementById('ov-title'), ovSmall = document.getElementById('ov-small');
  let deathShown = false;
  function start() {
    if (!ready) return;
    if (G.dead) { restart(); return; }
    started = true; paused = false;
    ov.hidden = true;
    last = 0;
  }
  function restart() {
    newGame();
    deathShown = false;
    ovTitle.textContent = '水墨試玩';
    ovSmall.hidden = false;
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
  // 倒下：停在倒下的那一幕，蓋一張紙寫撐了多久
  function showDeath() {
    if (deathShown) return;
    deathShown = true;
    paused = true;
    keys.clear(); touch = null;
    const sec = Math.floor(G.t - G.deadT);
    ovTitle.textContent = '倒下了';
    ovMsg.textContent = `撐了 ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}，打倒 ${G.kills} 隻（${WEAPONS[G.weapon].name}）`;
    ovSmall.hidden = true;
    goBtn.textContent = '再來一局';
    ov.hidden = false;
  }
  goBtn.addEventListener('click', (e) => { e.stopPropagation(); start(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  window.addEventListener('blur', () => { keys.clear(); touch = null; });
  window.addEventListener('keydown', (e) => {
    const kk = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(kk)) e.preventDefault();
    // T 換頁、1–8 換武器：看實體鍵位，注音輸入法開著（e.key 是 'Process'）也能用
    if (e.code === 'KeyT') { if (!e.repeat) { uiPage = 1 - uiPage; updateButtons(); if (ready && (!started || paused)) render(); } return; }
    const dg = /^(?:Digit|Numpad)([1-8])$/.exec(e.code || '');
    if (dg) { const i = weaponAt(uiPage, +dg[1] - 1); if (i >= 0) setWeapon(i); }
    if (!started || paused) {
      if (ready && (kk === ' ' || kk === 'enter')) start();
      else if (ready && kk === 'r' && G.dead) restart();
      return;
    }
    if (kk === 'escape' || kk === 'p') { pause(); return; }
    if (kk === 'r') newGame();
    if ((kk === ' ' || kk === 'shift') && !e.repeat) dodge();
    keys.add(kk);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  // 觸控／滑鼠：按住拖動＝類比搖桿（按鈕列上不算）；拖動中另一根手指點一下＝衝刺
  document.addEventListener('pointerdown', (e) => {
    if (e.target.closest('#bar') || e.target.closest('#ov')) return;
    if (!started || paused) return;
    if (touch && e.pointerId !== touch.id) { dodge(); return; }
    touch = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY };
  });
  document.addEventListener('pointermove', (e) => { if (touch && e.pointerId === touch.id) { touch.x = e.clientX; touch.y = e.clientY; } });
  const endTouch = (e) => { if (touch && e.pointerId === touch.id) touch = null; };
  document.addEventListener('pointerup', endTouch);
  document.addEventListener('pointercancel', endTouch);

  const bar = document.getElementById('bar');
  PAGES.forEach((name, pg) => {
    const grp = document.getElementById(`wpn${pg}`);
    grp.innerHTML = `<span class="lab" data-page="${pg}">${name}</span>`;
    let slot = 0;
    WEAPONS.forEach((w, i) => {
      if (w.page !== pg) return;
      const b = document.createElement('button');
      b.dataset.w = String(i);
      b.textContent = `${++slot} ${w.short}`;
      grp.appendChild(b);
    });
  });
  function updateButtons() {
    bar.querySelectorAll('button[data-w]').forEach((b) => b.setAttribute('aria-pressed', String(G && +b.dataset.w === G.weapon)));
    bar.querySelectorAll('.lab[data-page]').forEach((l) => l.classList.toggle('cur', +l.dataset.page === uiPage));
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
    else if (b.id === 'restart') { if (G.dead) restart(); else newGame(); }
    else if (b.id === 'dash') dodge();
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
          document.fonts.load(`400 20px "Yuji Syuku"`, `0123456789:場上隻T34／衝刺【】→${PAGES.join('')}${WEAPONS.map((w) => w.name + w.tier + w.short).join('')}`),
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
  window.__PLAY = {
    get G() { return G; }, get ready() { return ready; }, get page() { return uiPage; }, SET, STATS, WEAPONS, setWeapon, start, pause, dodge, restart, get k() { return k; },
    // 固定步長跑 sec 秒的模擬，每 0.5 秒畫一張（畫圖的錯誤也要抓得到）
    sim(sec) { const n = Math.round(sec * 60); for (let i = 0; i < n; i++) { update(1 / 60); if (i % 30 === 29) render(); } render(); },
    dbg: { playCard, hanami, hurt: playerHurt, addBleed, addPoison, bleedMul },
  };
  boot();
})();
