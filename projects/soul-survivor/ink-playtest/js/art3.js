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
})();
