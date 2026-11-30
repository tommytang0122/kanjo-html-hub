// 第二批六把的畫法：從 style-refs 的 weapons.js／weapons2.js／weapons3.js 抄出來（長相跟靜態圖一樣），
// 改成吃位置、角度與動畫相位。會重複出現的（箭、燕、鬼火、牌、雄鹿、蝴蝶）在 game.js 先烘成小圖。
(function () {
  'use strict';
  const U = window.SCENE_UTIL;
  const K = window.INK;
  const F = window.FX;
  const ART = window.ART;
  const { arcPts, wash } = K;
  const INKC = K.INK;
  const PAPERW = '255,252,242';
  const PAPER_KEY = 'rgba(244,236,216,0.95)';
  const TAU = Math.PI * 2;
  const { pol, xy } = ART;
  function stroke(ctx, pts, o) {
    if (ART.seedOff) o = Object.assign({}, o, { seed: (o.seed || 1) + ART.seedOff });
    K.stroke(ctx, pts, o);
  }

  // ---- 吹雪：名刀（刀身微彎、刀背一道紙白） ----
  ART.katana = function (ctx, hand, a, len) {
    const u = { x: Math.cos(a), y: Math.sin(a) }, n = { x: -u.y, y: u.x };
    const P = (d, k) => [hand.x + u.x * d + n.x * k, hand.y + u.y * d + n.y * k];
    stroke(ctx, [P(-16, 0), P(2, 0)], { w: 4.4, a: 0.95, ti: 0.05, to: 0.05, dry: 0.3, seed: 6001, bristles: 3, body: 0.85 });
    [-13, -8, -3].forEach((d, i) => stroke(ctx, [P(d - 1.5, -2.2), P(d + 1.5, 2.2)], { w: 1.2, a: 0.8, col: PAPERW, ti: 0.1, to: 0.1, dry: 0.2, seed: 6010 + i, bristles: 1, body: 1 }));
    ctx.save();
    ctx.fillStyle = `rgba(${INKC},0.95)`;
    ctx.beginPath();
    const g = P(3, 0);
    ctx.ellipse(g[0], g[1], 2.2, 6, a, 0, TAU);
    ctx.fill();
    ctx.restore();
    const blade = [];
    for (let i = 0; i <= 14; i++) { const t = i / 14; blade.push(P(5 + (len - 5) * t, -len * 0.06 * t * t)); }
    stroke(ctx, blade, { w: 3.4, a: 0.95, ti: 0.02, to: 0.75, dry: 0.15, seed: 6020, bristles: 2, body: 0.95 });
    stroke(ctx, blade.slice(1).map(([x, y]) => [x + n.x * 1.3, y + n.y * 1.3]), { w: 1.1, a: 0.85, col: PAPERW, ti: 0.05, to: 0.6, dry: 0.2, seed: 6021, bristles: 1, body: 1 });
  };

  // ---- 雷切：雙持的短刀 ----
  ART.twinDagger = function (ctx, hand, a, seed) {
    const P = (d, k) => [hand.x + Math.cos(a) * d - Math.sin(a) * (k || 0), hand.y + Math.sin(a) * d + Math.cos(a) * (k || 0)];
    stroke(ctx, [P(-6), P(3)], { w: 3.8, a: 0.95, ti: 0.05, to: 0.05, dry: 0.2, seed, bristles: 3 });
    stroke(ctx, [P(3, -4), P(3, 4)], { w: 2.4, a: 0.95, ti: 0.05, to: 0.05, dry: 0.2, seed: seed + 1, bristles: 2 });
    stroke(ctx, [P(4), P(31)], { w: 3, a: 0.95, ti: 0.02, to: 0.75, dry: 0.15, seed: seed + 2, bristles: 2, body: 0.95 });
    stroke(ctx, [P(6, -1), P(27, -1)], { w: 1, a: 0.8, col: PAPERW, ti: 0.05, to: 0.6, dry: 0.2, seed: seed + 3, bristles: 1, body: 1 });
  };
  // 衝刺留下的殘影：淡墨的身影＋斗笠（衝刺也用）
  ART.ghost = function (ctx, x, y, al, seed) {
    wash(ctx, x, y + 4, 9, { col: INKC, a: al * 0.7, sx: 0.85, sy: 1.15, seed, rough: 0.2 });
    ctx.save();
    ctx.fillStyle = `rgba(${INKC},${al})`;
    ctx.beginPath();
    ctx.moveTo(x - 16, y - 9);
    ctx.quadraticCurveTo(x - 6, y - 17, x + 1, y - 21);
    ctx.quadraticCurveTo(x + 7, y - 17, x + 16, y - 9);
    ctx.quadraticCurveTo(x, y - 6, x - 16, y - 9);
    ctx.fill();
    ctx.restore();
  };
  // 掉在地上的斗笠（倒下之後）
  ART.hat = function (ctx, x, y) {
    wash(ctx, x + 2, y + 5, 15, { col: INKC, a: 0.18, sx: 1.3, sy: 0.4, seed: 931 });
    ctx.save();
    ctx.fillStyle = `rgba(${INKC},0.82)`;
    ctx.beginPath();
    ctx.moveTo(x - 17, y + 3);
    ctx.quadraticCurveTo(x - 6, y - 5, x + 1, y - 9);
    ctx.quadraticCurveTo(x + 7, y - 5, x + 17, y + 3);
    ctx.quadraticCurveTo(x, y + 6, x - 17, y + 3);
    ctx.fill();
    ctx.restore();
    stroke(ctx, [[x - 20, y + 4], [x - 4, y + 5], [x + 20, y + 3]], { w: 4.2, a: 0.95, ti: 0.1, to: 0.35, dry: 0.5, seed: 932, bristles: 6 });
    stroke(ctx, [[x - 10, y - 1], [x + 1, y - 9]], { w: 2, a: 0.4, ti: 0.1, to: 0.6, dry: 0.6, seed: 933, bristles: 2, col: '255,250,235' });
  };

  // ---- 歸燕：金屬長弓；pull＝拉弓（0–1），0 的時候弦還在抖 ----
  ART.longbow = function (ctx, hand, a, pull, tremble) {
    const u = { x: Math.cos(a), y: Math.sin(a) }, n = { x: -u.y, y: u.x };
    const L = 33;
    const tip = (s) => ({ x: hand.x + n.x * L * s - u.x * (13 + pull * 4), y: hand.y + n.y * L * s * (1 - pull * 0.08) - u.y * (13 + pull * 4) });
    const ctl = { x: hand.x + u.x * 9, y: hand.y + u.y * 9 };
    const limb = [];
    const A0 = tip(1), B0 = tip(-1);
    for (let i = 0; i <= 20; i++) {
      const t = i / 20, v = 1 - t;
      limb.push([v * v * A0.x + 2 * v * t * ctl.x + t * t * B0.x, v * v * A0.y + 2 * v * t * ctl.y + t * t * B0.y]);
    }
    if (pull > 0.02) {
      const nock = { x: hand.x - u.x * (13 + 20 * pull), y: hand.y - u.y * (13 + 20 * pull) };
      stroke(ctx, [xy(A0), xy(nock), xy(B0)], { w: 1.3, a: 0.8, ti: 0.02, to: 0.02, dry: 0.2, seed: 3001, bristles: 1, body: 1 });
      // 搭在弦上的箭
      const head = pol(nock, a, 46);
      stroke(ctx, [xy(nock), xy(pol(head, a, -6))], { w: 2.2, a: 0.95, ti: 0.02, to: 0.02, dry: 0.15, seed: 3010, bristles: 2, body: 1 });
      ctx.save();
      ctx.fillStyle = `rgba(${INKC},0.95)`;
      ctx.beginPath();
      ctx.moveTo(head.x + u.x * 3, head.y + u.y * 3);
      ctx.lineTo(head.x - u.x * 8 + n.x * 4, head.y - u.y * 8 + n.y * 4);
      ctx.lineTo(head.x - u.x * 6, head.y - u.y * 6);
      ctx.lineTo(head.x - u.x * 8 - n.x * 4, head.y - u.y * 8 - n.y * 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else {
      const tr = tremble == null ? 1 : tremble;
      for (const [off, al] of [[0, 0.75], [-2.5 * tr, 0.22 * tr], [-5 * tr, 0.12 * tr]]) {
        if (al < 0.02) continue;
        stroke(ctx, [[A0.x + u.x * off, A0.y + u.y * off], [B0.x + u.x * off, B0.y + u.y * off]], { w: 1.3, a: al, ti: 0.02, to: 0.02, dry: 0.2, seed: 3001 + off, bristles: 1, body: 1 });
      }
    }
    stroke(ctx, limb, { w: 5.2, a: 0.95, ti: 0.3, to: 0.3, dry: 0.35, seed: 3005, bristles: 6, prof: (t) => 0.55 + 0.45 * Math.sin(t * Math.PI) });
    stroke(ctx, limb.map(([x, y]) => [x + u.x * 1.6, y + u.y * 1.6]), { w: 1.3, a: 0.55, col: PAPERW, ti: 0.3, to: 0.3, dry: 0.5, seed: 3006, bristles: 1, body: 1 });
    wash(ctx, hand.x + u.x * 2, hand.y + u.y * 2, 3.4, { col: INKC, a: 0.9, seed: 3007 });
  };
  // 描邊的箭（D）：箭頭在 head、朝 a；拖尾另外畫
  ART.arrow = function (ctx, head, a, seed) {
    const u = { x: Math.cos(a), y: Math.sin(a) }, n = { x: -u.y, y: u.x };
    const P = (d, k) => [head.x + u.x * d + n.x * k, head.y + u.y * d + n.y * k];
    F.block(ctx, [P(-40, -1.6), P(-6, -1.6), P(-6, 1.6), P(-40, 1.6)], '#e9dcc0', 1.1, seed + 2);
    F.block(ctx, [P(4, 0), P(-9, 5.2), P(-6, 0), P(-9, -5.2)], '#3b3532', 1.2, seed + 3);
    for (const s2 of [-1, 1]) F.block(ctx, [P(-28, 0), P(-34, s2 * 6.5), P(-43, s2 * 6.5), P(-38, 0)], '#f8f3e6', 1.1, seed + 5 + s2);
  };
  // 折返的箭＝一隻燕子；flap 是翅膀張開的程度
  ART.swallow = function (ctx, b, h, seed, flap) {
    const fl = flap == null ? 1 : flap;
    const f = (d, s) => [b.x + Math.cos(h) * d - Math.sin(h) * s, b.y + Math.sin(h) * d + Math.cos(h) * s];
    for (const s of [-1, 1]) {
      stroke(ctx, [f(2, 0), f(-2, s * 8 * fl), f(-9 + (1 - fl) * 4, s * 15 * fl), f(-17 + (1 - fl) * 6, s * 19 * fl)], { w: 5.5, a: 0.92, ti: 0.05, to: 0.95, dry: 0.4, seed: seed + 2 + s, bristles: 5 });
      stroke(ctx, [f(-9, s * 1.5), f(-16, s * 4), f(-23, s * 7.5)], { w: 2.6, a: 0.9, ti: 0.05, to: 0.9, dry: 0.3, seed: seed + 5 + s, bristles: 3 });
    }
    stroke(ctx, [f(-11, 0), f(-2, 0), f(8, 0)], { w: 5.5, a: 0.97, ti: 0.4, to: 0.15, dry: 0.2, seed: seed + 1, bristles: 4 });
    ctx.save();
    ctx.fillStyle = `rgba(${INKC},0.95)`;
    ctx.beginPath();
    const A = f(15, 0), B = f(7, 4), C = f(9, 0), D = f(7, -4);
    ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.lineTo(C[0], C[1]); ctx.lineTo(D[0], D[1]);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    wash(ctx, ...f(1, -2), 1.6, { col: PAPERW, a: 0.9, seed: seed + 9 });
  };

  // ---- 鬼燈：提燈的杖；sway＝燈籠晃的角度，glow＝脈動時燈芯的光（0–1） ----
  ART.lanternStaff = function (ctx, tr, hand, a, sway, glow) {
    const top = pol(hand, a, 50);
    const hs = Math.cos(a) >= 0 ? 0.9 : -0.9; // 朝左時鉤子也往左
    stroke(ctx, [xy(pol(hand, a, -10)), xy(top)], { w: 4.2, a: 0.95, ti: 0.05, to: 0.1, dry: 0.4, seed: 8001, bristles: 4 });
    stroke(ctx, [xy(top), xy(pol(top, a + hs, 9))], { w: 3, a: 0.95, ti: 0.05, to: 0.4, dry: 0.3, seed: 8002, bristles: 3 });
    const hook = pol(top, a + hs, 9);
    const L = pol(hook, Math.PI / 2 + (sway || 0), 15);
    stroke(ctx, [xy(hook), xy(pol(hook, Math.PI / 2 + (sway || 0), 5))], { w: 1.2, a: 0.9, ti: 0.1, to: 0.1, dry: 0.2, seed: 8003, bristles: 1, body: 1 });
    if (glow > 0) {
      const R = 12 + glow * 26;
      const g = ctx.createRadialGradient(L.x, L.y, 0, L.x, L.y, R);
      g.addColorStop(0, `rgba(244,167,59,${0.7 * glow})`);
      g.addColorStop(0.5, `rgba(216,69,42,${0.3 * glow})`);
      g.addColorStop(1, 'rgba(216,69,42,0)');
      ctx.save(); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(L.x, L.y, R, 0, TAU); ctx.fill(); ctx.restore();
    }
    ctx.save();
    ctx.fillStyle = 'rgba(250,244,226,0.97)';
    ctx.beginPath(); ctx.ellipse(L.x, L.y, 8.5, 10.5, 0, 0, TAU); ctx.fill();
    ctx.restore();
    tr.orb(ctx, { x: L.x, y: L.y + 2 }, { x: 0, y: 1 }, 'fire', 4, 8004);
    ctx.save();
    ctx.strokeStyle = `rgba(${INKC},0.75)`;
    ctx.lineWidth = 0.9;
    for (const dy of [-5, 0, 5]) { ctx.beginPath(); ctx.ellipse(L.x, L.y + dy, 8.5 * Math.sqrt(1 - (dy / 10.5) ** 2), 1.6, 0, 0, Math.PI); ctx.stroke(); }
    ctx.restore();
    stroke(ctx, arcPts(L.x, L.y, 9, 11, -1.6, -1.6 + TAU * 0.95, 26, 0, U.rng(8005)), { w: 1.8, a: 0.9, ti: 0.05, to: 0.1, dry: 0.3, seed: 8006, bristles: 2 });
    ctx.save();
    ctx.fillStyle = `rgba(${INKC},0.95)`;
    ctx.fillRect(L.x - 5, L.y - 12.5, 10, 3);
    ctx.fillRect(L.x - 5, L.y + 9.5, 10, 3);
    ctx.restore();
  };
  // 鬼火：紫色的火焰寶珠，兩點眼睛（D：召喚物上五色以外的顏色）
  ART.wisp = function (ctx, tr, c, seed) {
    tr.orb(ctx, c, { x: 0.12, y: 1 }, tr.summonColor ? 'ghost' : 'fire', 9, seed);
    ctx.save();
    ctx.fillStyle = `rgba(${INKC},0.9)`;
    for (const dx of [-3.2, 3.2]) { ctx.beginPath(); ctx.ellipse(c.x + dx, c.y - 0.5, 1.4, 2, 0, 0, TAU); ctx.fill(); }
    ctx.restore();
  };

  // ---- 花札 ----
  function cardIcon(ctx, kind) {
    ctx.fillStyle = `rgba(${INKC},0.92)`;
    ctx.strokeStyle = `rgba(${INKC},0.92)`;
    ctx.lineWidth = 1.2;
    ctx.lineCap = 'round';
    if (kind === 'boar') {
      ctx.beginPath(); ctx.ellipse(0, 2, 6, 3.8, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(-6, 1, 2.4, 1.8, 0, 0, TAU); ctx.fill();
      for (const x of [-3.5, -1, 2, 4.5]) { ctx.beginPath(); ctx.moveTo(x, 5); ctx.lineTo(x, 8); ctx.stroke(); }
    } else if (kind === 'deer') {
      ctx.beginPath(); ctx.ellipse(0, 3, 5, 2.8, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-3.5, 2); ctx.lineTo(-5, -3); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(-5.5, -3.5, 1.8, 1.3, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-5.5, -4.5); ctx.lineTo(-3.5, -9); ctx.moveTo(-4.4, -7); ctx.lineTo(-1.6, -8); ctx.moveTo(-6, -4.5); ctx.lineTo(-8, -9); ctx.stroke();
      for (const x of [-3, -1, 2, 3.8]) { ctx.beginPath(); ctx.moveTo(x, 5); ctx.lineTo(x, 9); ctx.stroke(); }
    } else {
      for (const s of [-1, 1]) {
        ctx.beginPath(); ctx.ellipse(s * 3.6, -2.5, 3.8, 2.8, s * 0.5, 0, TAU); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(s * 2.8, 3, 2.6, 2.2, -s * 0.4, 0, TAU); ctx.stroke();
      }
      ctx.beginPath(); ctx.moveTo(0, -5); ctx.lineTo(0, 6); ctx.stroke();
    }
  }
  // face＝null 是牌背（黑底紙框）；scaleX 用來做翻牌
  ART.card = function (ctx, x, y, rot, face, scale, scaleX) {
    const k = scale || 1, w = 18 * k, h = 28 * k;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    if (scaleX != null) ctx.scale(scaleX, 1);
    ctx.fillStyle = `rgba(${INKC},0.16)`;
    ctx.fillRect(-w / 2 + 2, -h / 2 + 3, w, h);
    if (!face) {
      ctx.fillStyle = `rgba(${INKC},0.92)`;
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.strokeStyle = 'rgba(240,232,212,0.8)';
      ctx.lineWidth = 1;
      ctx.strokeRect(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4);
    } else {
      ctx.fillStyle = 'rgba(250,246,234,1)';
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.strokeStyle = `rgba(${INKC},0.9)`;
      ctx.lineWidth = 1.4;
      ctx.strokeRect(-w / 2, -h / 2, w, h);
      ctx.scale(k, k);
      cardIcon(ctx, face);
    }
    ctx.restore();
  };
  // 雄鹿之靈：D 上青磁色（五色以外）；半透明的身體、後半身散成靈氣
  const STAG_COL = '96,176,160', STAG_DARK = '38,104,96';
  ART.stag = function (ctx, tr, c, dir, seed) {
    const k = 2.2;
    const r = U.rng(seed);
    const col = tr.summonColor ? STAG_COL : '252,249,240';
    const line = tr.summonColor ? STAG_DARK : INKC;
    const flip = Math.cos(dir) < 0 ? -1 : 1;
    const g = (d, up) => ({ x: c.x + flip * d * k, y: c.y - up * k });
    const halo = ctx.createRadialGradient(c.x, c.y - 4 * k, 2, c.x, c.y - 4 * k, 30 * k);
    halo.addColorStop(0, `rgba(${col},${tr.summonColor ? 0.32 : 0.5})`);
    halo.addColorStop(1, `rgba(${col},0)`);
    ctx.save(); ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(c.x, c.y - 4 * k, 30 * k, 0, TAU); ctx.fill(); ctx.restore();
    for (let i = 0; i < 6; i++) {
      const y0 = (r() - 0.5) * 10, len = 22 + r() * 20;
      const p0 = g(-8, y0 * 0.6), p1 = g(-8 - len * 0.5, y0 + (r() - 0.5) * 8), p2 = g(-8 - len, y0 + (r() - 0.5) * 14);
      stroke(ctx, [xy(p0), xy(p1), xy(p2)], { w: (5 + r() * 4) * k * 0.6, a: 0.35, col, ti: 0.2, to: 0.9, dry: 0.7, dryAt: (t) => t, seed: seed + 10 + i, bristles: 5, body: 0.3 });
      stroke(ctx, [xy(p1), xy(p2)], { w: 1.4, a: 0.45, col: line, ti: 0.2, to: 0.9, dry: 0.6, seed: seed + 20 + i, bristles: 1 });
    }
    const body = [];
    for (let i = 0; i < 28; i++) { const t = (i / 28) * TAU; const q = g(Math.cos(t) * 15, -Math.sin(t) * 7); body.push([q.x, q.y]); }
    const gr = ctx.createLinearGradient(g(-15, 0).x, 0, g(15, 0).x, 0);
    gr.addColorStop(0, `rgba(${col},0.08)`);
    gr.addColorStop(0.6, `rgba(${col},${tr.summonColor ? 0.55 : 0.85})`);
    gr.addColorStop(1, `rgba(${col},${tr.summonColor ? 0.7 : 0.95})`);
    ctx.save(); ctx.fillStyle = gr; ctx.beginPath(); body.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fill(); ctx.restore();
    const top = body.slice(0, 15), bottom = body.slice(14);
    stroke(ctx, top.filter(([x]) => flip * (x - c.x) > -8 * k), { w: 2.4, a: 0.85, col: line, ti: 0.5, to: 0.05, dry: 0.4, seed: seed + 30, bristles: 2 });
    stroke(ctx, bottom.filter(([x]) => flip * (x - c.x) > -4 * k), { w: 2.2, a: 0.8, col: line, ti: 0.05, to: 0.5, dry: 0.4, seed: seed + 31, bristles: 2 });
    const neck0 = g(10, 3), neck1 = g(16, 10), head = g(21, 15);
    stroke(ctx, [xy(neck0), xy(neck1), xy(head)], { w: 4.5 * k, a: tr.summonColor ? 0.6 : 0.9, col, ti: 0.1, to: 0.1, dry: 0.3, seed: seed + 32, bristles: 6, body: 0.8 });
    stroke(ctx, [xy(g(13, 8)), xy(neck1), xy(g(20, 17))], { w: 2, a: 0.85, col: line, ti: 0.1, to: 0.3, dry: 0.4, seed: seed + 33, bristles: 2 });
    const snout = g(26, 13);
    stroke(ctx, [xy(head), xy(snout)], { w: 3.2 * k, a: tr.summonColor ? 0.6 : 0.9, col, ti: 0.1, to: 0.4, dry: 0.3, seed: seed + 34, bristles: 4, body: 0.8 });
    stroke(ctx, [xy(g(19, 18.5)), xy(g(25, 15.5)), xy(snout)], { w: 1.8, a: 0.85, col: line, ti: 0.1, to: 0.3, dry: 0.3, seed: seed + 35, bristles: 2 });
    const eye = g(22, 15.5);
    ctx.save(); ctx.fillStyle = 'rgba(255,255,250,0.98)'; ctx.beginPath(); ctx.arc(eye.x, eye.y, 2.2, 0, TAU); ctx.fill();
    ctx.fillStyle = `rgba(${line},0.95)`; ctx.beginPath(); ctx.arc(eye.x + flip * 0.6, eye.y, 1.1, 0, TAU); ctx.fill(); ctx.restore();
    for (const s2 of [0, 1]) {
      const b0 = g(19 - s2 * 3, 18);
      const m = g(15 - s2 * 3, 26), t1 = g(9 - s2 * 3, 32), br1 = g(19 - s2 * 3, 30), br2 = g(12 - s2 * 3, 37);
      stroke(ctx, [xy(b0), xy(m), xy(t1)], { w: 2.4 - s2 * 0.6, a: 0.9 - s2 * 0.25, col: line, ti: 0.05, to: 0.7, dry: 0.3, seed: seed + 40 + s2, bristles: 2 });
      stroke(ctx, [xy(m), xy(br1)], { w: 1.8 - s2 * 0.4, a: 0.85 - s2 * 0.25, col: line, ti: 0.05, to: 0.7, dry: 0.3, seed: seed + 42 + s2, bristles: 2 });
      stroke(ctx, [xy(g(12 - s2 * 3, 29)), xy(br2)], { w: 1.6 - s2 * 0.4, a: 0.85 - s2 * 0.25, col: line, ti: 0.05, to: 0.7, dry: 0.3, seed: seed + 44 + s2, bristles: 2 });
    }
    stroke(ctx, [xy(g(9, -4)), xy(g(16, -10)), xy(g(23, -12))], { w: 2.6, a: 0.85, col: line, ti: 0.1, to: 0.6, dry: 0.3, seed: seed + 50, bristles: 2 });
    stroke(ctx, [xy(g(5, -5)), xy(g(11, -12)), xy(g(17, -15))], { w: 2.4, a: 0.7, col: line, ti: 0.1, to: 0.6, dry: 0.3, seed: seed + 51, bristles: 2 });
    stroke(ctx, [xy(g(-9, -4)), xy(g(-17, -9)), xy(g(-26, -8))], { w: 2.2, a: 0.4, col: line, ti: 0.1, to: 0.9, dry: 0.7, seed: seed + 52, bristles: 2 });
    for (let i = 0; i < 14; i++) {
      const q = g(-30 + r() * 60, -14 + r() * 50);
      const rad = 0.8 + r() * 1.8;
      ctx.save();
      ctx.fillStyle = `rgba(${tr.summonColor ? col : '255,255,250'},${0.5 + r() * 0.4})`;
      ctx.beginPath(); ctx.arc(q.x, q.y, rad, 0, TAU); ctx.fill();
      ctx.restore();
    }
  };
  ART.butterfly = function (ctx, tr, c, rot, flap) {
    const fl = flap == null ? 1 : flap;
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(rot);
    ctx.fillStyle = tr.summonColor ? 'rgba(236,140,184,0.95)' : 'rgba(252,249,240,0.97)';
    ctx.strokeStyle = `rgba(${INKC},0.9)`;
    ctx.lineWidth = tr.outline ? 1.6 : 1.2;
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.ellipse(s * 6 * fl, -3, 6 * fl + 0.6, 4.2, s * 0.5, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(s * 4.4 * fl, 4, 3.8 * fl + 0.5, 3, -s * 0.4, 0, TAU); ctx.fill(); ctx.stroke();
    }
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(0, 7); ctx.stroke();
    ctx.restore();
  };
  ART.petal = function (ctx, x, y, rot, al) {
    const pts = [];
    for (let i = 0; i < 12; i++) {
      const t = (i / 12) * TAU;
      const rr = 4.2 * (0.75 + 0.25 * Math.cos(t)) * (t > Math.PI * 0.9 && t < Math.PI * 1.1 ? 0.6 : 1);
      pts.push([x + Math.cos(t + rot) * rr * 1.3, y + Math.sin(t + rot) * rr * 0.8]);
    }
    ctx.save();
    ctx.globalAlpha = al == null ? 1 : al;
    ctx.fillStyle = 'rgba(253,250,242,0.95)';
    ctx.beginPath(); pts.forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b))); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = `rgba(${INKC},0.9)`;
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.restore();
  };
  // 沒有元素的大圈（花見酒、豬的震波）：乾墨的一圈
  ART.inkWave = function (ctx, c, R, seed) {
    const r = U.rng(seed);
    K.stroke(ctx, arcPts(c.x, c.y, R, R, -2.0, -2.0 + TAU * 0.96, Math.max(60, Math.round(R / 1.5)), 0.02, r), { w: R > 200 ? 16 : 11, a: 0.55, ti: 0.05, to: 0.3, dry: 0.8, seed: seed + 1, bristles: 18, body: 0.25 });
    K.stroke(ctx, arcPts(c.x, c.y, R - 20, R - 20, 0.5, 0.5 + TAU * 0.7, Math.max(40, Math.round(R / 2)), 0.02, r), { w: 6, a: 0.3, ti: 0.1, to: 0.4, dry: 0.8, seed: seed + 2, bristles: 8, body: 0.2 });
  };

  // ---- 火山巨人錘：長柄的火焰巨錘，錘面一道朱 ----
  ART.bigHammer = function (ctx, hand, a, keyline, lines) {
    const u = { x: Math.cos(a), y: Math.sin(a) }, n = { x: -u.y, y: u.x };
    const P = (d, k) => [hand.x + u.x * d + n.x * k, hand.y + u.y * d + n.y * k];
    const L = 150;
    if (lines) {
      for (const [k, al] of [[0, 0.3], [1, 0.18]]) {
        const pts = [];
        for (let i = 0; i <= 12; i++) {
          const t = i / 12, ang = a - 1.0 + 0.95 * t;
          pts.push([hand.x + Math.cos(ang) * (L - k * 22), hand.y + Math.sin(ang) * (L - k * 22)]);
        }
        stroke(ctx, pts, { w: 18 - k * 6, a: al, ti: 0.8, to: 0.05, dry: 0.85, dryAt: (t) => 1 - t, seed: 11020 + k, bristles: 9, body: 0.2 });
      }
    }
    const head = [P(L - 15, -24), P(L + 15, -24), P(L + 15, 24), P(L - 15, 24)];
    if (keyline) {
      ctx.save();
      ctx.strokeStyle = PAPER_KEY;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.lineWidth = 9;
      ctx.beginPath(); head.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.stroke();
      ctx.lineWidth = 11;
      ctx.beginPath(); ctx.moveTo(...P(70, 0)); ctx.lineTo(...P(L - 15, 0)); ctx.stroke();
      ctx.restore();
    }
    stroke(ctx, [P(-16, 0), P(L - 14, 0)], { w: 5.6, a: 0.95, ti: 0.04, to: 0.04, dry: 0.35, seed: 11001, bristles: 5, body: 0.85 });
    [20, 60, 100].forEach((d, i) => stroke(ctx, [P(d, -3.6), P(d, 3.6)], { w: 2.2, a: 0.7, col: PAPERW, ti: 0.1, to: 0.1, dry: 0.3, seed: 11010 + i, bristles: 1, body: 1 }));
    ctx.save();
    ctx.fillStyle = `rgba(${INKC},0.9)`;
    ctx.beginPath(); head.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fill();
    ctx.restore();
    stroke(ctx, head.concat([head[0]]), { w: 2.6, a: 0.95, ti: 0.02, to: 0.05, dry: 0.4, seed: 11002, bristles: 3 });
    for (const d of [L - 8, L + 8]) stroke(ctx, [P(d, -22), P(d, 22)], { w: 2, a: 0.75, col: PAPERW, ti: 0.1, to: 0.1, dry: 0.4, seed: 11003 + d, bristles: 1, body: 1 });
    stroke(ctx, [P(L + 13, -20), P(L + 13, 20)], { w: 4, a: 0.9, col: K.rgb(K.PIG[0].fill), ti: 0.1, to: 0.1, dry: 0.4, seed: 11004, bristles: 3 });
  };
})();
