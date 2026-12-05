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
})();
