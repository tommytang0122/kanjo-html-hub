// 試玩版的畫法：從 style-refs（04 水墨 → 組合版 D）的 weapons*.js 抄出來，改成吃位置、角度與動畫相位。
// 長相跟靜態圖一樣；會一直重畫的（主角、武器）每畫格現畫，其他的在 game.js 先烘成小圖。
(function () {
  'use strict';
  const U = window.SCENE_UTIL;
  const K = window.INK;
  const F = window.FX;
  const { arcPts, wash, rgb, PIG } = K;
  const INKC = K.INK;
  const PAPERW = '255,252,242';
  const TAU = Math.PI * 2;
  const RED = rgb(PIG[0].fill), RED_RIM = rgb(PIG[0].rim);
  const FALL = 2.3; // 流星從右上往左下落
  const pol = (p, a, d) => ({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d });
  const xy = (p) => [p.x, p.y];
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  // 筆觸抖動：每一筆的 seed 加上 ART.seedOff（固定＝0）
  const ART = { seedOff: 0, FALL, pol, xy, dist };
  function stroke(ctx, pts, o) {
    if (ART.seedOff) o = Object.assign({}, o, { seed: (o.seed || 1) + ART.seedOff });
    K.stroke(ctx, pts, o);
  }

  // ---- 主角：戴斗笠的墨線武者；step 是走路的相位（兩腳前後交替、身體上下一點） ----
  ART.hero = function (ctx, p, hand, weapon, step, front) {
    wash(ctx, p.x + 1, p.y + 16, 12, { col: INKC, a: 0.15, sx: 1.2, sy: 0.35, seed: 903 });
    const s = Math.sin(step || 0);
    const bob = -Math.abs(s) * 1.5;
    ctx.save();
    ctx.translate(0, bob);
    const fx = Math.cos(p.face) < 0 ? -1 : 1;
    const robe = [[p.x - 2, p.y - 6], [p.x - 11 * fx, p.y + 5], [p.x - 9 * fx, p.y + 15], [p.x + 6 * fx, p.y + 14], [p.x + 5 * fx, p.y - 4]];
    ctx.save();
    ctx.fillStyle = `rgba(${INKC},0.28)`;
    ctx.beginPath();
    robe.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    const cape = s * 2.5;
    stroke(ctx, [[p.x - 1, p.y - 6], [p.x - 8 * fx, p.y + 3], [p.x - 14 * fx, p.y + 9 + cape * 0.4], [p.x - 20 * fx, p.y + 11 + cape]], { w: 5.5, a: 0.9, ti: 0.05, to: 0.6, dry: 0.5, seed: 904, bristles: 6 });
    stroke(ctx, [[p.x + 3 * fx, p.y - 4], [p.x + 5 * fx, p.y + 6], [p.x + 4 * fx, p.y + 14]], { w: 5, a: 0.9, ti: 0.05, to: 0.5, dry: 0.35, seed: 905, bristles: 6 });
    stroke(ctx, [[p.x - 6 * fx, p.y + 13], [p.x - 8 * fx + s * 3.5 * fx, p.y + 17]], { w: 3, a: 0.9, ti: 0.1, to: 0.4, dry: 0.2, seed: 906, bristles: 3 });
    stroke(ctx, [[p.x + 3 * fx, p.y + 13], [p.x + 5 * fx - s * 3.5 * fx, p.y + 17]], { w: 3, a: 0.9, ti: 0.1, to: 0.4, dry: 0.2, seed: 907, bristles: 3 });
    stroke(ctx, [[p.x + 2, p.y - 3], [(p.x + hand.x) / 2 + 1, (p.y + hand.y) / 2 - 3], [hand.x, hand.y]], { w: 3.4, a: 0.95, ti: 0.1, to: 0.2, dry: 0.2, seed: 908, bristles: 3 });
    if (!front) weapon();
    wash(ctx, p.x, p.y - 9, 4.5, { col: INKC, a: 0.5, seed: 911 });
    ctx.save();
    ctx.fillStyle = `rgba(${INKC},0.82)`;
    ctx.beginPath();
    ctx.moveTo(p.x - 17, p.y - 9);
    ctx.quadraticCurveTo(p.x - 6, p.y - 17, p.x + 1, p.y - 21);
    ctx.quadraticCurveTo(p.x + 7, p.y - 17, p.x + 17, p.y - 9);
    ctx.quadraticCurveTo(p.x, p.y - 6, p.x - 17, p.y - 9);
    ctx.fill();
    ctx.restore();
    stroke(ctx, [[p.x - 20, p.y - 8], [p.x - 4, p.y - 7], [p.x + 20, p.y - 9]], { w: 4.2, a: 0.95, ti: 0.1, to: 0.35, dry: 0.5, seed: 912, bristles: 6 });
    stroke(ctx, [[p.x - 10, p.y - 13], [p.x + 1, p.y - 21]], { w: 2, a: 0.4, ti: 0.1, to: 0.6, dry: 0.6, seed: 913, bristles: 2, col: '255,250,235' });
    if (front) weapon();
    ctx.restore();
  };

  // ---- 過境群的頭目：大一號、雙層顏料、粗輪廓、外面一圈淡墨的圓相（style-refs 的 enemies() 裡那段） ----
  ART.leader = function (ctx, L, color) {
    const col = rgb(PIG[color].fill), rim = rgb(PIG[color].rim);
    const rr = U.rng(4100);
    K.stroke(ctx, arcPts(L.x, L.y, L.r + 9, L.r + 9, -2.2, -2.2 + Math.PI * 1.8, 40, 0.05, rr), { w: 7, a: 0.35, ti: 0.05, to: 0.5, dry: 0.75, seed: 4101, bristles: 10 });
    wash(ctx, L.x, L.y, L.r, { col, a: 0.75, center: 0.55, seed: 4102, rim, rimA: 0.6, rimW: 1.8 });
    wash(ctx, L.x + 2, L.y + L.r * 0.3, L.r * 0.65, { col: rim, a: 0.25, sy: 0.6, seed: 4103 });
    for (const s of [-1, 1]) {
      const hx = L.x + s * L.r * 0.55, hy = L.y - L.r * 0.65;
      K.stroke(ctx, [[hx, hy], [hx + s * 6, hy - 9], [hx + s * 4, hy - 17]], { w: 6, a: 0.9, ti: 0.05, to: 0.85, dry: 0.3, seed: 4110 + s, bristles: 6 });
    }
    K.stroke(ctx, arcPts(L.x, L.y, L.r + 1, L.r + 1, -2.6, -2.6 + Math.PI * 1.7, 30, 0.05, rr), { w: 4.2, a: 0.9, ti: 0.06, to: 0.4, dry: 0.4, seed: 4104, bristles: 7 });
    K.eyes(ctx, L, 1.1, true);
    ctx.save();
    ctx.strokeStyle = `rgba(${INKC},0.9)`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(L.x - 4, L.y + 8);
    ctx.quadraticCurveTo(L.x + 4, L.y + 13, L.x + 12, L.y + 6);
    ctx.stroke();
    ctx.fillStyle = '#f7f0de';
    for (const dx of [-2, 7]) {
      ctx.beginPath();
      ctx.moveTo(L.x + dx, L.y + 9);
      ctx.lineTo(L.x + dx + 3, L.y + 9);
      ctx.lineTo(L.x + dx + 1.5, L.y + 14);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  };

  // ---- 處刑斧：中等長度的金屬斧；lines＝往下砸的速度線；keyline＝斧頭與柄墊一圈紙色（壓在潑墨上才看得到） ----
  ART.axe = function (ctx, hand, a, keyline, lines) {
    const u = { x: Math.cos(a), y: Math.sin(a) }, n = { x: -u.y, y: u.x };
    const P = (d, k) => [hand.x + u.x * d + n.x * k, hand.y + u.y * d + n.y * k];
    if (lines) {
      for (const [k, al] of [[0, 0.32], [1, 0.2]]) {
        const pts = [];
        for (let i = 0; i <= 12; i++) {
          const t = i / 12, ang = a - 1.1 + 1.0 * t;
          pts.push([hand.x + Math.cos(ang) * (86 - k * 14), hand.y + Math.sin(ang) * (86 - k * 14)]);
        }
        stroke(ctx, pts, { w: 14 - k * 5, a: al, ti: 0.8, to: 0.05, dry: 0.85, dryAt: (t) => 1 - t, seed: 2740 + k, bristles: 8, body: 0.2 });
      }
    }
    stroke(ctx, [P(-12, 0), P(104, 0)], { w: 4.8, a: 0.95, ti: 0.05, to: 0.05, dry: 0.35, seed: 2751, bristles: 4, body: 0.8 });
    const head = [P(80, 2), P(94, 2), P(99, 10), P(110, 21), P(116, 31), P(106, 38), P(91, 41), P(76, 38), P(63, 31), P(69, 20), P(77, 10)];
    if (keyline) {
      ctx.save();
      ctx.strokeStyle = 'rgba(244,236,216,0.95)';
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.lineWidth = 7;
      ctx.beginPath(); head.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.stroke();
      ctx.lineWidth = 9;
      ctx.beginPath(); ctx.moveTo(...P(40, 0)); ctx.lineTo(...P(104, 0)); ctx.stroke();
      ctx.restore();
      stroke(ctx, [P(40, 0), P(104, 0)], { w: 4.8, a: 0.95, ti: 0.05, to: 0.05, dry: 0.35, seed: 2758, bristles: 4, body: 0.8 });
    }
    ctx.save();
    ctx.fillStyle = `rgba(${INKC},0.72)`;
    ctx.beginPath();
    head.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    stroke(ctx, [P(66, 29), P(77, 35), P(91, 37.5), P(105, 35), P(113, 29)], { w: 6.5, a: 0.97, col: PAPERW, ti: 0.15, to: 0.15, dry: 0.25, seed: 2752, bristles: 4, body: 0.9 });
    stroke(ctx, [P(63, 31), P(76, 38.5), P(91, 41.5), P(106, 38.5), P(116, 31)], { w: 2.6, a: 0.95, ti: 0.1, to: 0.1, dry: 0.3, seed: 2755, bristles: 3 });
    stroke(ctx, [P(80, 2), P(77, 10), P(69, 20), P(63, 31)], { w: 3, a: 0.9, ti: 0.05, to: 0.3, dry: 0.4, seed: 2753, bristles: 3 });
    stroke(ctx, [P(94, 2), P(99, 10), P(110, 21), P(116, 31)], { w: 3, a: 0.9, ti: 0.05, to: 0.3, dry: 0.4, seed: 2756, bristles: 3 });
    stroke(ctx, [P(84, 8), P(88, 22)], { w: 2, a: 0.5, col: PAPERW, ti: 0.2, to: 0.4, dry: 0.5, seed: 2757, bristles: 2 });
    stroke(ctx, [P(102, -2), P(110, -6)], { w: 4, a: 0.9, ti: 0.1, to: 0.6, dry: 0.3, seed: 2754, bristles: 3 });
  };

  // ---- 火法杖：短晶杖，杖頭一顆朱色的晶石；charge＝施法時晶石的光（0–1） ----
  ART.staff = function (ctx, hand, a, charge) {
    const gem = pol(hand, a, 58);
    const back = pol(hand, a, -12);
    stroke(ctx, [xy(back), xy(pol(gem, a, -7))], { w: 4.6, a: 0.95, ti: 0.05, to: 0.1, dry: 0.3, seed: 2201, bristles: 4 });
    const n = a + Math.PI / 2;
    for (const s of [-1, 1]) {
      const base = pol(pol(gem, a, -9), n, s * 2);
      const tip = pol(pol(gem, a, 3), n, s * 7);
      stroke(ctx, [xy(base), xy(pol(pol(gem, a, -3), n, s * 7)), xy(tip)], { w: 2.4, a: 0.9, ti: 0.1, to: 0.6, dry: 0.3, seed: 2205 + s, bristles: 2 });
    }
    if (charge > 0) {
      const R = 10 + charge * 20;
      const g = ctx.createRadialGradient(gem.x, gem.y, 0, gem.x, gem.y, R);
      g.addColorStop(0, `rgba(244,167,59,${0.75 * charge})`);
      g.addColorStop(0.5, `rgba(216,69,42,${0.35 * charge})`);
      g.addColorStop(1, 'rgba(216,69,42,0)');
      ctx.save(); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(gem.x, gem.y, R, 0, TAU); ctx.fill(); ctx.restore();
    }
    wash(ctx, gem.x, gem.y, 7, { col: RED, a: 1, center: 0.6, seed: 2202, rim: RED_RIM, rimA: 0.9, rimW: 1.4, rough: 0.1 });
    wash(ctx, gem.x - 2, gem.y - 2.5, 2.2, { col: '255,240,214', a: 0.95, seed: 2203 });
    const r = U.rng(2210);
    for (let k = 0; k < 3; k++) {
      const st = pol(gem, a - 0.6 + k * 0.6, 7);
      const end = pol(st, a + (r() - 0.5) * 0.6, 8 + r() * 5 + charge * 6);
      stroke(ctx, [xy(st), xy(end)], { w: 3, a: 0.8, col: RED, ti: 0.05, to: 0.9, dry: 0.3, seed: 2211 + k, bristles: 3 });
    }
    return gem;
  };

  // ---- 膝丸：象牙白的短骨匕首，刃尖帶一滴綠毒 ----
  ART.dagger = function (ctx, hand, a) {
    const u = { x: Math.cos(a), y: Math.sin(a) }, n = { x: -u.y, y: u.x };
    const P = (d, k) => [hand.x + u.x * d + n.x * k, hand.y + u.y * d + n.y * k];
    stroke(ctx, [P(-7, 0), P(3, 0)], { w: 4.2, a: 0.95, ti: 0.05, to: 0.05, dry: 0.3, seed: 12001, bristles: 3 });
    const blade = [P(3, 3.2), P(18, 3.6), P(34, 0), P(18, -2.4), P(3, -3.2)];
    ctx.save();
    ctx.fillStyle = 'rgba(244,236,214,0.98)';
    ctx.beginPath(); blade.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fill();
    ctx.restore();
    stroke(ctx, blade.concat([blade[0]]), { w: 1.7, a: 0.92, ti: 0.02, to: 0.05, dry: 0.3, seed: 12002, bristles: 2 });
    [8, 14, 20].forEach((d, i) => stroke(ctx, [P(d, -1.6), P(d + 1, 2.4)], { w: 1, a: 0.55, ti: 0.1, to: 0.1, dry: 0.3, seed: 12003 + i, bristles: 1, body: 1 }));
    wash(ctx, ...P(35, 2.5), 2.2, { col: rgb(PIG[3].fill), a: 0.95, seed: 12006 });
  };

  // ---- 小蜘蛛：八條腿；D 版背上一塊紫斑（召喚物上五色以外的顏色） ----
  ART.spider = function (ctx, tr, x, y, ang, seed, hop) {
    const r = U.rng(seed);
    const c = { x, y };
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const base = ang + s * (0.5 + i * 0.5);
        const knee = pol(c, base, hop ? 5.5 : 8 + r() * 1.5);
        const foot = pol(knee, base + s * (hop ? 1.1 : 0.7), hop ? 3.5 : 6);
        K.stroke(ctx, [[x, y], xy(knee), xy(foot)], { w: 1.5, a: 0.92, ti: 0.05, to: 0.5, dry: 0.2, seed: seed + i + (s > 0 ? 10 : 0), bristles: 1, body: 1 });
      }
    }
    const ab = pol(c, ang + Math.PI, 4), hd = pol(c, ang, 3.2);
    const circ = (q, rx, ry) => { const pts = []; for (let i = 0; i < 16; i++) { const t = (i / 16) * TAU; pts.push([q.x + Math.cos(t) * rx * Math.cos(ang) - Math.sin(t) * ry * Math.sin(ang), q.y + Math.cos(t) * rx * Math.sin(ang) + Math.sin(t) * ry * Math.cos(ang)]); } return pts; };
    F.block(ctx, circ(ab, 6, 5), '#2a2430', 1.1, seed + 20);
    F.block(ctx, circ(hd, 3.2, 2.8), '#2a2430', 1, seed + 21);
    F.block(ctx, circ(pol(ab, ang + Math.PI, 0.6), 4, 3.2), '#a86ae6', 0, seed + 22);
    F.block(ctx, circ(pol(ab, ang + Math.PI, 0.6), 1.6, 1.2), '#2a2430', 0, seed + 23);
    ctx.save();
    ctx.fillStyle = 'rgba(255,250,235,0.95)';
    for (const s of [-1, 1]) { const q = pol(hd, ang + s * 0.7, 1.6); ctx.beginPath(); ctx.arc(q.x, q.y, 0.8, 0, TAU); ctx.fill(); }
    ctx.restore();
  };
  // 撲的弧線：淡墨的虛點；回傳弧線的控制點
  ART.hopArc = function (ctx, a, b, upto) {
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - dist(a, b) * 0.35 };
    ctx.save();
    ctx.fillStyle = `rgba(${INKC},0.4)`;
    for (let i = 1; i < 9; i++) {
      const t = i / 9;
      if (t > upto) break;
      const u = 1 - t;
      const x = u * u * a.x + 2 * u * t * mid.x + t * t * b.x, y = u * u * a.y + 2 * u * t * mid.y + t * t * b.y;
      ctx.beginPath(); ctx.arc(x, y, 1 + t * 0.8, 0, TAU); ctx.fill();
    }
    ctx.restore();
    return mid;
  };
  // ---- 蛛網：放射線＋往中心垂的同心環，淡淡一層綠（疊毒） ----
  ART.web = function (ctx, c, R, seed) {
    const r = U.rng(seed);
    F.softWash(ctx, c.x, c.y, R, { col: rgb(PIG[3].fill), a: 0.08, center: 0.7, seed: seed + 1, rough: 0.06 });
    const N = 9;
    const spokes = [];
    for (let i = 0; i < N; i++) spokes.push((i / N) * TAU + (r() - 0.5) * 0.25);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = `rgba(${INKC},0.62)`;
    ctx.lineWidth = 1;
    spokes.forEach((a) => { ctx.beginPath(); ctx.moveTo(c.x, c.y); const e = pol(c, a, R * (0.94 + r() * 0.1)); ctx.lineTo(e.x, e.y); ctx.stroke(); });
    [0.24, 0.46, 0.68, 0.9].forEach((k) => {
      ctx.beginPath();
      spokes.forEach((a, i) => {
        const p0 = pol(c, a, R * k), p1 = pol(c, spokes[(i + 1) % N], R * k);
        const mid = pol(c, (a + spokes[(i + 1) % N] + (i === N - 1 ? TAU : 0)) / 2, R * k * 0.86);
        if (i === 0) ctx.moveTo(p0.x, p0.y);
        ctx.quadraticCurveTo(mid.x, mid.y, p1.x, p1.y);
      });
      ctx.stroke();
    });
    ctx.strokeStyle = 'rgba(255,252,240,0.5)';
    ctx.lineWidth = 0.7;
    spokes.slice(0, 4).forEach((a) => { ctx.beginPath(); const s0 = pol(c, a + 0.04, R * 0.2), e = pol(c, a + 0.04, R * 0.8); ctx.moveTo(s0.x, s0.y); ctx.lineTo(e.x, e.y); ctx.stroke(); });
    ctx.restore();
  };

  // ---- 流星錘：結晶的投索在頭上甩；phase 是繩子轉到哪 ----
  ART.meteorHammer = function (ctx, hand, p, phase) {
    const c = { x: p.x + 2, y: p.y - 18 };
    const rope = arcPts(c.x, c.y, 30, 15, phase - 0.2, phase + 3.9, 28, 0, U.rng(9001));
    stroke(ctx, [xy(hand)].concat([rope[0]]), { w: 1.6, a: 0.9, ti: 0.05, to: 0.05, dry: 0.3, seed: 9002, bristles: 1, body: 1 });
    stroke(ctx, rope, { w: 1.8, a: 0.85, ti: 0.05, to: 0.1, dry: 0.5, seed: 9003, bristles: 2 });
    stroke(ctx, arcPts(c.x, c.y, 31, 16, phase + 2.4, phase + 3.9, 14, 0, U.rng(9004)), { w: 7, a: 0.2, ti: 0.8, to: 0.1, dry: 0.85, dryAt: (t) => 1 - t, seed: 9005, bristles: 6, body: 0.2 });
    const h = { x: rope[rope.length - 1][0], y: rope[rope.length - 1][1] };
    const gem = [[h.x, h.y - 7], [h.x + 5, h.y - 1], [h.x + 2, h.y + 6], [h.x - 3, h.y + 6], [h.x - 5, h.y - 1]];
    ctx.save();
    ctx.fillStyle = 'rgba(248,246,236,0.97)';
    ctx.beginPath(); gem.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fill();
    ctx.restore();
    stroke(ctx, gem.concat([gem[0]]), { w: 1.8, a: 0.95, ti: 0.02, to: 0.05, dry: 0.2, seed: 9006, bristles: 2 });
    stroke(ctx, [[h.x, h.y - 7], [h.x, h.y + 6]], { w: 1, a: 0.6, ti: 0.1, to: 0.1, dry: 0.3, seed: 9007, bristles: 1 });
  };
  // 落下中的星（D：紙色描邊的拖尾帶＋描邊的星）。c 是星的位置
  ART.star = function (ctx, tr, pos, seed, size) {
    const tail = [];
    for (let i = 0; i <= 10; i++) tail.push(xy(pol(pos, FALL, -size * 9 * (1 - i / 10) - size)));
    tr.trail(ctx, tail, null, size * 1.6, seed);
    F.block(ctx, F.star(pos.x, pos.y, size, size * 0.45, -Math.PI / 2 + seed * 0.37), '#f6eed6', Math.max(1.4, size * 0.22), seed + 1);
  };
  ART.bigMeteor = function (ctx, tr, pos, seed) {
    const tail = [];
    for (let i = 0; i <= 14; i++) tail.push(xy(pol(pos, FALL, -190 * (1 - i / 14) - 10)));
    tr.trail(ctx, tail, null, 38, seed);
    const r = U.rng(seed + 1);
    const rock = [];
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; rock.push([pos.x + Math.cos(a) * 17 * (0.8 + r() * 0.35), pos.y + Math.sin(a) * 17 * (0.8 + r() * 0.35)]); }
    F.block(ctx, rock, '#4a4440', 2.6, seed + 2);
    F.brush(ctx, [rock[5], rock[6], rock[7]], false, 2.2, seed + 3, '#f6eed6');
  };

  // ---- 單字朱印（斬） ----
  ART.seal1 = function (ctx, x, y, size, ch, seed) {
    const r = U.rng(seed);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.06);
    ctx.fillStyle = 'rgba(200,52,36,0.93)';
    ctx.beginPath();
    for (let i = 0; i < 24; i++) {
      const t = i / 24;
      let px, py;
      if (t < 0.25) { px = -1 + t * 8; py = -1; } else if (t < 0.5) { px = 1; py = -1 + (t - 0.25) * 8; } else if (t < 0.75) { px = 1 - (t - 0.5) * 8; py = 1; } else { px = -1; py = 1 - (t - 0.75) * 8; }
      ctx.lineTo((px * size) / 2 + (r() - 0.5) * 1.6, (py * size) / 2 + (r() - 0.5) * 1.6);
    }
    ctx.closePath();
    ctx.fill();
    ctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 22; i++) {
      ctx.fillStyle = `rgba(0,0,0,${0.3 + r() * 0.4})`;
      ctx.beginPath();
      ctx.arc((r() - 0.5) * size, (r() - 0.5) * size, 0.4 + r() * 0.9, 0, TAU);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = 'rgba(246,238,220,0.95)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(-size / 2 + 2.5, -size / 2 + 2.5, size - 5, size - 5);
    ctx.fillStyle = 'rgba(246,238,220,0.98)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${Math.round(size * 0.66)}px "Noto Serif TC", serif`;
    ctx.fillText(ch, 0, 1);
    ctx.restore();
  };
  // 斬殺的那一刀：一道紙白斜痕，兩端濺墨
  ART.cut = function (ctx, e, cutA, seed, len) {
    const L = e.r * 3.2 * len;
    const a0 = pol(e, cutA, -L), a1 = pol(e, cutA, L);
    stroke(ctx, [xy(a0), xy(a1)], { w: 10, a: 0.6, ti: 0.3, to: 0.3, dry: 0.45, seed: seed + 1, bristles: 7, body: 0.35 });
    stroke(ctx, [xy(a0), xy(a1)], { w: 5.5, a: 0.98, col: PAPERW, ti: 0.3, to: 0.3, dry: 0.15, seed: seed + 2, bristles: 3, body: 1 });
  };

  window.ART = ART;
})();
