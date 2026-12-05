// 第三批的畫法（死神之鐮、蜻蛉切、風神、鼓神、梨花針、妙爾尼爾、火山、居合）。會重複出現的在 game.js 先烘成小圖
(function () {
  'use strict';
  const U = window.SCENE_UTIL;
  const K = window.INK;
  const ART = window.ART;
  const { arcPts, wash } = K;
  const INKC = K.INK;
  const PAPERW = '255,252,242';
  const TAU = Math.PI * 2;
  const RED = K.rgb(K.PIG[0].fill), BLUE = K.rgb(K.PIG[1].fill), YEL = K.rgb(K.PIG[2].fill), GREEN = K.rgb(K.PIG[3].fill);
  const { pol, xy } = ART;
  function stroke(ctx, pts, o) {
    if (ART.seedOff) o = Object.assign({}, o, { seed: (o.seed || 1) + ART.seedOff });
    K.stroke(ctx, pts, o);
  }
  // 沿 a 方向的座標：d＝往前，k＝往左
  const along = (o, a) => { const u = { x: Math.cos(a), y: Math.sin(a) }, n = { x: -u.y, y: u.x }; return (d, k = 0) => [o.x + u.x * d + n.x * k, o.y + u.y * d + n.y * k]; };
  function fill(ctx, pts, col, a) {
    ctx.save();
    ctx.fillStyle = `rgba(${col},${a})`;
    ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // ---- 流血：腳下一攤淡朱、身側兩滴朱 ----
  ART.bleedMark = function (ctx, e, under, seed) {
    if (under) { wash(ctx, e.x, e.y + 1, e.r * 1.2, { col: RED, a: 0.22, center: 0.5, seed, rough: 0.3 }); return; }
    const r = U.rng(seed);
    for (let k = 0; k < 2; k++) {
      const x = e.x + (k ? 1 : -1) * e.r * (0.55 + r() * 0.25), y = e.y - e.r * 0.1 + r() * 4;
      stroke(ctx, [[x, y - 2], [x + 0.4, y + 4]], { w: 2.6, a: 0.85, col: RED, ti: 0.1, to: 0.3, dry: 0.2, seed: seed + 3 + k, bristles: 2 });
      wash(ctx, x + 0.4, y + 6, 2.1, { col: '150,30,20', a: 0.9, seed: seed + 6 + k });
    }
  };

  // ---- 居合：整圈的揮痕，內緣一道紙白 ----
  ART.iaiRing = function (ctx, tr, R, w, seed) {
    tr.sweep(ctx, { x: 0, y: 0 }, 0, TAU * 0.97, R, w, seed);
    stroke(ctx, arcPts(0, 0, R - w * 0.55, R - w * 0.55, 0.2, 0.2 + TAU * 0.9, 120, 0.01, U.rng(seed + 9)), { w: 2.6, a: 0.9, col: PAPERW, ti: 0.3, to: 0.05, dry: 0.3, seed: seed + 10, bristles: 2, body: 1 });
  };

  // ---- 小火山：矮的墨色山丘，火口點朱 ----
  ART.volcano = function (ctx, c, seed) {
    wash(ctx, c.x, c.y + 4, 22, { col: INKC, a: 0.3, sx: 1.5, sy: 0.55, center: 0.5, seed, rough: 0.25, rim: INKC, rimA: 0.35 });
    fill(ctx, [[c.x - 30, c.y + 10], [c.x - 9, c.y - 14], [c.x + 9, c.y - 14], [c.x + 30, c.y + 10]], INKC, 0.55);
    stroke(ctx, [[c.x - 31, c.y + 10], [c.x - 18, c.y - 3], [c.x - 9, c.y - 14]], { w: 4.6, a: 0.9, ti: 0.1, to: 0.2, dry: 0.5, seed: seed + 1, bristles: 5 });
    stroke(ctx, [[c.x + 9, c.y - 14], [c.x + 18, c.y - 3], [c.x + 31, c.y + 10]], { w: 4.2, a: 0.85, ti: 0.2, to: 0.1, dry: 0.5, seed: seed + 2, bristles: 5 });
    wash(ctx, c.x, c.y - 14, 8, { col: RED, a: 0.95, sx: 1.3, sy: 0.45, seed: seed + 3, rim: '150,30,20', rimA: 0.6 });
    const r = U.rng(seed + 4);
    for (let k = 0; k < 3; k++) stroke(ctx, [[c.x + (r() - 0.5) * 10, c.y - 12], [c.x + (r() - 0.5) * 14, c.y + 2 + r() * 6]], { w: 2.2, a: 0.7, col: RED, ti: 0.2, to: 0.6, dry: 0.4, seed: seed + 5 + k, bristles: 2 });
  };
  // ---- 噴發的煙：三團淡墨 ----
  ART.smoke = function (ctx, c, seed) {
    [[0, 0, 12], [-9, -10, 9], [8, -16, 10]].forEach(([dx, dy, r], i) => wash(ctx, c.x + dx, c.y + dy, r, { col: INKC, a: 0.32, center: 0.45, seed: seed + i, rough: 0.35, rim: INKC, rimA: 0.2 }));
  };
  // ---- 妙爾尼爾：短柄、方頭的戰錘（c＝錘頭中心，a＝柄的方向），錘面一道雷黃 ----
  ART.mjolnir = function (ctx, c, a, seed) {
    const P = along(c, a);
    stroke(ctx, [P(4), P(30)], { w: 4.2, a: 0.95, ti: 0.05, to: 0.05, dry: 0.3, seed, bristles: 3, body: 0.85 });
    stroke(ctx, [P(30, -3), P(30, 3)], { w: 3, a: 0.9, ti: 0.1, to: 0.1, dry: 0.3, seed: seed + 1, bristles: 2 });
    const head = [P(-8, -14), P(8, -14), P(8, 14), P(-8, 14)];
    fill(ctx, head, INKC, 0.92);
    stroke(ctx, head.concat([head[0]]), { w: 2.2, a: 0.95, ti: 0.02, to: 0.05, dry: 0.4, seed: seed + 2, bristles: 3 });
    stroke(ctx, [P(-5, -12), P(-5, 12)], { w: 2.6, a: 0.95, col: YEL, ti: 0.1, to: 0.1, dry: 0.3, seed: seed + 3, bristles: 2 });
    stroke(ctx, [P(4, -10), P(4, 10)], { w: 1.2, a: 0.8, col: PAPERW, ti: 0.1, to: 0.1, dry: 0.3, seed: seed + 4, bristles: 1, body: 1 });
  };

  // ---- 蜻蛉切：長墨桿，笹穂形的寬刃留白描邊，刃根一撮朱 ----
  ART.spear = function (ctx, hand, a) {
    // 長兵：槍尖離手 192，突刺往前送 16 時正好到觸及 220（12＋16＋192），跟突刺的墨線對齊
    const P = along(hand, a);
    stroke(ctx, [P(-40), P(150)], { w: 4, a: 0.95, ti: 0.04, to: 0.04, dry: 0.35, seed: 15801, bristles: 4, body: 0.85 });
    const blade = [P(150, 0), P(158, -6), P(176, -5), P(192, 0), P(176, 5), P(158, 6)];
    fill(ctx, blade, PAPERW, 0.95);
    stroke(ctx, blade.concat([blade[0]]), { w: 1.8, a: 0.95, ti: 0.02, to: 0.05, dry: 0.3, seed: 15802, bristles: 2 });
    stroke(ctx, [P(154), P(188)], { w: 1, a: 0.7, ti: 0.1, to: 0.3, dry: 0.3, seed: 15803, bristles: 1, body: 1 });
    stroke(ctx, [P(146, 0), P(138, 4), P(132, 9)], { w: 3.4, a: 0.9, col: RED, ti: 0.05, to: 0.7, dry: 0.4, seed: 15804, bristles: 4 });
  };
  // ---- 突刺：一筆由粗到細的直線（朝右、從原點起），槍尖那段點白 ----
  // 靠手的那頭乾、往槍尖越來越濃；槍尖那段（最外三分之一）墨上壓一道紙白，兩側各一絲細的飛白
  ART.thrust = function (ctx, len, seed) {
    stroke(ctx, [[0, 0], [len * 0.5, 0], [len, 0]], { w: 18, a: 0.72, ti: 0.05, to: 0.35, dry: 0.7, dryAt: (t) => 1 - t * 0.8, seed, bristles: 12, body: 0.45 });
    for (const k of [-1, 1]) stroke(ctx, [[len * 0.25, k * 11], [len * 0.95, k * 6]], { w: 1.6, a: 0.5, ti: 0.3, to: 0.4, dry: 0.6, seed: seed + 2 + k, bristles: 2 });
    stroke(ctx, [[len * (2 / 3), 0], [len * 0.99, 0]], { w: 5, a: 1, col: PAPERW, ti: 0.15, to: 0.6, dry: 0.15, seed: seed + 1, bristles: 2, body: 1 });
  };

  // ---- 風爆：一圈往外捲的乾筆 ----
  ART.windBurst = function (ctx, c, R, seed) {
    const r = U.rng(seed);
    wash(ctx, c.x, c.y, R * 0.6, { col: INKC, a: 0.05, center: 0.3, seed, rough: 0.2 });
    for (let i = 0; i < 7; i++) {
      const a0 = (i / 7) * TAU + r() * 0.3, pts = [];
      for (let k = 0; k <= 10; k++) { const t = k / 10; pts.push(xy(pol(c, a0 + t * 1.5, R * (0.3 + 0.7 * t)))); }
      stroke(ctx, pts, { w: 4.2, a: 0.6, ti: 0.4, to: 0.1, dry: 0.7, dryAt: (t) => 1 - t, seed: seed + 1 + i, bristles: 5, body: 0.3 });
    }
  };
  // ---- 龍捲：由上往下收窄的漏斗，一層層半圈的墨旋；frame 0–3 輪播 ----
  ART.tornado = function (ctx, c, frame, seed) {
    // 地上的影子用柔邊的橢圓（K.wash 壓扁後看得出稜角）
    ctx.save();
    ctx.translate(c.x, c.y + 4); ctx.scale(1.4, 0.35);
    const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, 24);
    gr.addColorStop(0, `rgba(${INKC},0.2)`); gr.addColorStop(0.6, `rgba(${INKC},0.12)`); gr.addColorStop(1, `rgba(${INKC},0)`);
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, 24, 0, TAU); ctx.fill();
    ctx.restore();
    for (let k = 0; k < 7; k++) {
      const y = c.y - k * 12, rx = 7 + k * 5, sway = Math.sin(k * 0.9 + frame * 1.2) * 4;
      const ph = frame * (TAU / 4) + k * 0.7;
      stroke(ctx, arcPts(c.x + sway, y, rx, rx * 0.32, ph, ph + Math.PI * 1.3, 24, 0.03, U.rng(seed + k)), { w: 3.4 + k * 0.35, a: 0.62, ti: 0.3, to: 0.3, dry: 0.65, seed: seed + 10 + k, bristles: 5, body: 0.35 });
    }
  };

  // ---- 鼓神的木槌：木柄＋圓頭 ----
  ART.mallet = function (ctx, hand, a, seed) {
    const P = along(hand, a);
    stroke(ctx, [P(-4), P(30)], { w: 3.4, a: 0.95, ti: 0.05, to: 0.05, dry: 0.4, seed, bristles: 3 });
    wash(ctx, ...P(36), 7.5, { col: INKC, a: 0.9, center: 0.7, seed: seed + 1, rim: INKC, rimA: 0.9 });
    wash(ctx, ...P(34, -2.5), 2.2, { col: PAPERW, a: 0.8, seed: seed + 2 });
  };
  // ---- 巴紋：已疊＝濃墨的勾玉，沒疊＝淡圈 ----
  ART.tomoe = function (ctx, x, y, r, on, seed) {
    if (!on) { stroke(ctx, arcPts(x, y, r * 0.85, r * 0.85, 0, TAU * 0.95, 16, 0.04, U.rng(seed)), { w: 1.8, a: 0.6, ti: 0.1, to: 0.1, dry: 0.2, seed: seed + 1, bristles: 2 }); return; }
    wash(ctx, x, y, r * 0.85, { col: INKC, a: 0.92, center: 0.8, seed: seed + 2 });
    stroke(ctx, [[x + r * 0.7, y], [x + r * 0.9, y + r * 0.8], [x + r * 0.1, y + r * 1.5]], { w: r * 0.9, a: 0.9, ti: 0.1, to: 0.9, dry: 0.3, seed: seed + 3, bristles: 3 });
  };
  // ---- 音波：一圈乾墨，裡面一圈短的雷黃 ----
  ART.soundRing = function (ctx, c, R, seed) {
    const r = U.rng(seed);
    stroke(ctx, arcPts(c.x, c.y, R, R, -1.5, -1.5 + TAU * 0.96, 90, 0.02, r), { w: 14, a: 0.7, ti: 0.05, to: 0.3, dry: 0.55, seed: seed + 1, bristles: 12, body: 0.4 });
    for (let k = 0; k < 3; k++) {
      const a0 = (k / 3) * TAU + r();
      stroke(ctx, arcPts(c.x, c.y, R - 12, R - 12, a0, a0 + 1.1, 20, 0.02, r), { w: 4, a: 0.9, col: YEL, ti: 0.2, to: 0.2, dry: 0.3, seed: seed + 5 + k, bristles: 3 });
    }
  };

  // ---- 梨花針：一筆細墨帶綠尖（c＝針尖，朝 a） ----
  ART.needle = function (ctx, c, a, seed) {
    const P = along(c, a);
    stroke(ctx, [P(-18), P(-3)], { w: 1.7, a: 0.95, ti: 0.3, to: 0.05, dry: 0.3, seed, bristles: 1, body: 1 });
    stroke(ctx, [P(-4), P(2)], { w: 2.4, a: 0.95, col: GREEN, ti: 0.05, to: 0.6, dry: 0.2, seed: seed + 1, bristles: 1, body: 1 });
  };
  // ---- 毒爆：綠的潑墨＋一圈綠 ----
  ART.poisonBoom = function (ctx, c, R, seed) {
    // 中間一團柔邊的綠（K.wash 只有 18 個頂點，半徑 80 上下就看得出稜角）
    const gr = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, R * 0.6);
    gr.addColorStop(0, `rgba(${GREEN},0.45)`);
    gr.addColorStop(0.6, `rgba(${GREEN},0.3)`);
    gr.addColorStop(1, `rgba(${GREEN},0)`);
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.arc(c.x, c.y, R * 0.6, 0, TAU); ctx.fill();
    K.splatter(ctx, c.x, c.y, Math.round(R / 4), R, 2.6, 0.8, seed + 1, GREEN);
    K.splatter(ctx, c.x, c.y, 8, R * 0.7, 1.6, 0.6, seed + 2);
    stroke(ctx, arcPts(c.x, c.y, R * 0.92, R * 0.92, -1, -1 + TAU * 0.8, 60, 0.03, U.rng(seed + 3)), { w: 6, a: 0.45, col: GREEN, ti: 0.1, to: 0.4, dry: 0.75, seed: seed + 4, bristles: 8 });
  };
})();
