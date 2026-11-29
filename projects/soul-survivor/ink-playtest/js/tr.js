// 四種畫法：A 淡彩（上一版）、B1 特效螢光、B2 魂螢光（特效照 A）、C 浮世繪特效。
// 每把武器的畫面只寫一次，元素特效與魂一律經過這裡畫。魂在 A、B1、C 都一樣（04 的顏料點）。
// el：'fire' | 'ice' | 'thunder' | 'poison' | null（沒有元素＝墨）
(function () {
  'use strict';
  const U = window.SCENE_UTIL;
  const K = window.INK;
  const { stroke, arcPts, wash, splatter, rgb, PIG } = K;
  const INKC = K.INK;
  const PAPERW = '255,252,242';
  const PRINT_INK = '#1d1713';
  const TAU = Math.PI * 2;
  const pol = (p, a, d) => ({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d });
  const xy = (p) => [p.x, p.y];
  const EL = { fire: 0, ice: 1, thunder: 2, poison: 3 };
  const pig = (el) => ({ f: rgb(PIG[EL[el]].fill), r: rgb(PIG[EL[el]].rim) });

  // 大面積的暈：平滑的輪廓（幾個正弦諧波），邊緣顏料堆積得比較深
  function softWash(ctx, x, y, rad, o) {
    const r = U.rng(o.seed || 7);
    const N = 120;
    const harm = [2, 3, 5, 7, 11].map((k) => ({ k, ph: r() * TAU, amp: (o.rough || 0.08) * (0.6 + r() * 0.8) / Math.sqrt(k) }));
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU;
      let m = 1;
      harm.forEach((h) => (m += h.amp * Math.sin(h.k * a + h.ph)));
      const px = x + Math.cos(a) * rad * m * (o.sx || 1), py = y + Math.sin(a) * rad * m * (o.sy || 1);
      if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    }
    ctx.closePath();
    const g = ctx.createRadialGradient(x, y, rad * 0.05, x, y, rad * 1.1);
    g.addColorStop(0, `rgba(${o.col},${o.a * (o.center == null ? 0.5 : o.center)})`);
    g.addColorStop(0.75, `rgba(${o.col},${o.a * 0.8})`);
    g.addColorStop(1, `rgba(${o.col},${o.a * 1.25})`);
    ctx.fillStyle = g;
    ctx.fill();
    if (o.rim) {
      ctx.lineJoin = 'round';
      ctx.strokeStyle = `rgba(${o.rim},${o.rimA})`;
      ctx.lineWidth = o.rimW || 2;
      ctx.stroke();
      ctx.strokeStyle = `rgba(${o.rim},${o.rimA * 0.35})`;
      ctx.lineWidth = (o.rimW || 2) * 3;
      ctx.stroke();
    }
    ctx.restore();
  }
  function zig(a, b, n, amp, r) {
    const pts = [xy(a)];
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1, ux = (b.x - a.x) / l, uy = (b.y - a.y) / l;
    for (let i = 1; i < n; i++) {
      const t = i / n, j = (r() - 0.5) * 2 * amp;
      pts.push([a.x + (b.x - a.x) * t - uy * j, a.y + (b.y - a.y) * t + ux * j]);
    }
    pts.push(xy(b));
    return pts;
  }
  function star(cx, cy, R, rIn, rot) {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const rr = i % 2 ? rIn : R, a = rot + (i / 10) * TAU;
      pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
    }
    return pts;
  }

  // ============================== A：淡彩 ==============================
  const A = {
    id: 'A',
    souls(ctx, S) { K.souls(ctx, S); },
    trail(ctx, pts, el, w, seed) {
      if (!el) {
        stroke(ctx, pts, { w, a: 0.3, ti: 0.9, to: 0.05, dry: 0.9, dryAt: (t) => 1 - t, seed, bristles: 6, body: 0.15 });
        return;
      }
      const c = pig(el);
      stroke(ctx, pts, { w, a: 0.72, col: c.f, ti: 0.85, to: 0.05, dry: 0.85, dryAt: (t) => 1 - t, seed, bristles: 9, body: 0.2 });
      stroke(ctx, pts.slice(Math.floor(pts.length / 3)), { w: Math.max(1.4, w * 0.2), a: 0.45, ti: 0.8, to: 0.1, dry: 0.8, dryAt: (t) => 1 - t, seed: seed + 3, bristles: 2, body: 0.2 });
    },
    orb(ctx, pos, v, el, size, seed) {
      const c = el ? pig(el) : { f: INKC, r: INKC };
      const back = Math.atan2(-v.y, -v.x);
      const r = U.rng(seed);
      const k = size / 12;
      for (let j = -1; j <= 1; j++) {
        const a = back + j * 0.5 + (r() - 0.5) * 0.2;
        const l = (20 + r() * 8 - Math.abs(j) * 6) * k;
        const mid = pol(pos, a + j * 0.25, l * 0.5), end = pol(pos, a + j * 0.45, l);
        stroke(ctx, [xy(pos), xy(mid), xy(end)], { w: (10 - Math.abs(j) * 2.5) * k, a: 0.92, col: c.f, ti: 0.05, to: 0.9, dry: 0.35, seed: seed + 1 + j, bristles: 6 });
      }
      wash(ctx, pos.x, pos.y, size, { col: c.f, a: 1, center: 0.6, seed: seed + 5, rim: c.r, rimA: 0.9, rimW: 1.6, rough: 0.14 });
      wash(ctx, pos.x + v.x * 2.5 * k, pos.y + v.y * 2.5 * k, size * 0.38, { col: '255,240,206', a: 0.95, seed: seed + 6 });
      stroke(ctx, arcPts(pos.x, pos.y, size + 1, size + 1, back + 0.7, back + 0.7 + Math.PI * 1.45, 16, 0.08, r), { w: 3 * Math.max(0.6, k), a: 0.9, ti: 0.1, to: 0.5, dry: 0.35, seed: seed + 7, bristles: 3 });
    },
    area(ctx, c, R, el, seed, o) {
      o = o || {};
      const s = o.strength == null ? 1 : o.strength;
      const r = U.rng(seed);
      if (!el) {
        softWash(ctx, c.x, c.y, R, { col: INKC, a: 0.06 * s, center: 0.6, seed, rough: 0.1, rim: INKC, rimA: 0.2 * s, rimW: 1.4 });
        return;
      }
      const p = pig(el);
      if (!o.ringOnly) {
        softWash(ctx, c.x, c.y, R, { col: p.f, a: 0.11 * s, center: 0.4, seed, rough: 0.07, rim: p.r, rimA: 0.3 * s, rimW: 1.6 });
        softWash(ctx, c.x + 8, c.y + 6, R * 0.6, { col: p.f, a: 0.08 * s, seed: seed + 1, rough: 0.12 });
      } else {
        stroke(ctx, arcPts(c.x, c.y, R, R, -0.3, -0.3 + TAU * 0.97, 120, 0.02, r), { w: 9, a: 0.5 * s, col: p.f, ti: 0.05, to: 0.4, dry: 0.8, seed: seed + 2, bristles: 10, body: 0.25 });
        softWash(ctx, c.x, c.y, R, { col: p.f, a: 0.035 * s, center: 0.2, seed, rough: 0.04 });
      }
      const n = o.motes == null ? Math.round(R / 4) : o.motes;
      for (let i = 0; i < n; i++) {
        const a = r() * TAU, d = R * Math.sqrt(r()) * 0.95;
        const x = c.x + Math.cos(a) * d, y = c.y + Math.sin(a) * d;
        if (el === 'fire') {
          const h = 6 + r() * 8;
          stroke(ctx, [[x, y], [x + (r() - 0.5) * 4, y - h * 0.5], [x + (r() - 0.5) * 6, y - h]], { w: 3, a: (0.35 + r() * 0.3) * s, col: p.f, ti: 0.05, to: 0.9, dry: 0.4, seed: seed + 10 + i, bristles: 3 });
        } else if (el === 'poison') {
          wash(ctx, x, y, 1.5 + r() * 2, { col: p.f, a: 0.7 * s, seed: seed + 10 + i });
        } else if (el === 'ice') {
          const l = 4 + r() * 4;
          for (let k = 0; k < 3; k++) {
            const aa = (k / 3) * Math.PI + r() * 0.2;
            stroke(ctx, [[x - Math.cos(aa) * l, y - Math.sin(aa) * l], [x + Math.cos(aa) * l, y + Math.sin(aa) * l]], { w: 1.6, a: 0.55 * s, col: p.r, ti: 0.2, to: 0.2, dry: 0.3, seed: seed + 10 + i * 3 + k, bristles: 1, body: 1 });
          }
        } else if (el === 'thunder') {
          const a2 = r() * TAU;
          stroke(ctx, zig({ x, y }, pol({ x, y }, a2, 12), 3, 3, r), { w: 2.2, a: 0.7 * s, col: p.r, ti: 0.1, to: 0.3, dry: 0.3, seed: seed + 10 + i, bristles: 2 });
        }
      }
      if (o.burst) {
        // 爆開：外圈幾段乾筆、往外噴的點、放射狀的乾筆
        for (let k = 0; k < 3; k++) {
          const a0 = -1.0 + k * 2.15 + (r() - 0.5) * 0.3;
          stroke(ctx, arcPts(c.x, c.y, R - 6, R - 6, a0, a0 + 1.5 + r() * 0.3, 24, 0.05, r), { w: 11, a: 0.55 * s, col: p.f, ti: 0.1, to: 0.6, dry: 0.75, seed: seed + 300 + k, bristles: 12 });
        }
        splatter(ctx, c.x, c.y, Math.round(R / 4.4), R * 0.95, 2.6, 0.75 * s, seed + 310, p.f);
        splatter(ctx, c.x, c.y, 10, R * 0.8, 1.8, 0.6 * s, seed + 311);
        for (let k = 0; k < 9; k++) {
          const a = (k / 9) * TAU + (r() - 0.5) * 0.4;
          stroke(ctx, [xy(pol(c, a, R * (0.35 + r() * 0.2))), xy(pol(c, a, R * (0.75 + r() * 0.2)))], { w: 4, a: 0.45 * s, col: p.f, ti: 0.3, to: 0.6, dry: 0.8, seed: seed + 320 + k, bristles: 4 });
        }
      }
      if (el === 'ice' && !o.ringOnly) {
        // 冰裂：從中心放射的幾道折線
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * TAU + r() * 0.3;
          const pts = [xy(pol(c, a, R * 0.1))];
          let d = R * 0.1, aa = a;
          for (let k = 0; k < 4; k++) { d += R * 0.2 * (0.6 + r() * 0.5); aa += (r() - 0.5) * 0.4; pts.push(xy(pol(c, aa, Math.min(d, R)))); }
          stroke(ctx, pts, { w: 2.2, a: 0.45 * s, col: p.r, ti: 0.05, to: 0.6, dry: 0.4, seed: seed + 200 + i, bristles: 2 });
        }
      }
    },
    ring(ctx, c, R, el, seed, o) {
      o = o || {};
      const rr = U.rng(seed);
      const col = el ? pig(el).f : INKC;
      const heavy = !!o.heavy;
      softWash(ctx, c.x, c.y, R * 0.96, { col, a: el ? 0.16 : heavy ? 0.08 : 0.06, center: 0.4, seed, rough: 0.12 });
      stroke(ctx, arcPts(c.x, c.y, R, R * (heavy ? 0.95 : 1), -1.2 + rr(), -1.2 + rr() + Math.PI * 1.75, Math.max(24, Math.round(R)), 0.04, rr), {
        w: heavy ? 11 : el ? 7 : 5, a: heavy ? 0.62 : el ? 0.85 : 0.55, col, ti: 0.04, to: 0.5, dry: heavy ? 0.75 : 0.6, seed: seed + 1, bristles: heavy ? 14 : el ? 10 : 8,
      });
      splatter(ctx, c.x, c.y, Math.round(R / 4), R * 1.12, heavy ? 2.3 : 1.9, 0.65, seed + 2, col);
    },
    bolt(ctx, pts, el, w, seed) {
      const p = pig(el || 'thunder');
      stroke(ctx, pts.map(([x, y]) => [x + 3, y + 1]), { w: w * 0.75, a: 0.5, col: p.r, ti: 0.02, to: 0.12, dry: 0.55, seed, bristles: 8, body: 0.3 });
      stroke(ctx, pts, { w, a: 0.95, col: p.f, ti: 0.02, to: 0.15, dry: 0.45, seed: seed + 1, bristles: 12 });
      stroke(ctx, pts.map(([x, y]) => [x - 1, y]), { w: w * 0.33, a: 0.9, col: '255,248,210', ti: 0.02, to: 0.2, dry: 0.5, seed: seed + 2, bristles: 3, body: 0.6 });
    },
    link(ctx, a, b, el, seed) {
      const p = pig(el);
      const r = U.rng(seed);
      const pts = zig(a, b, 4, 8, r);
      stroke(ctx, pts, { w: 4.2, a: 0.9, col: p.f, ti: 0.05, to: 0.1, dry: 0.6, seed: seed + 1, bristles: 4, body: 0.4 });
      stroke(ctx, pts, { w: 1.2, a: 0.6, col: p.r, ti: 0.05, to: 0.1, dry: 0.5, seed: seed + 3, bristles: 1, body: 0.6 });
    },
    strip(ctx, a, b, half, el, seed) {
      const p = pig(el);
      const r = U.rng(seed);
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      stroke(ctx, [xy(a), xy(b)], { w: half * 2, a: 0.22, col: p.f, ti: 0.15, to: 0.15, dry: 0.7, seed, bristles: 16, body: 0.35 });
      for (let k = 0; k < 3; k++) {
        const off = (k - 1) * half * 0.55;
        const a2 = pol(a, ang + Math.PI / 2, off), b2 = pol(b, ang + Math.PI / 2, off);
        stroke(ctx, zig(a2, b2, 12, 6, r), { w: 2.4, a: 0.8, col: p.r, ti: 0.1, to: 0.1, dry: 0.5, seed: seed + 5 + k, bristles: 2 });
      }
    },
    crescent(ctx, c, a, el, seed) {
      const p = pig(el);
      const back = pol(c, a, -34);
      const pts = arcPts(back.x, back.y, 36, 36, a - 0.95, a + 0.95, 18, 0.03, U.rng(seed));
      stroke(ctx, pts, { w: 12, a: 0.85, col: p.f, ti: 0.3, to: 0.3, dry: 0.4, seed, bristles: 10, body: 0.45, prof: (t) => 0.4 + 0.6 * Math.sin(t * Math.PI) });
      stroke(ctx, pts.map(([x, y]) => [x + Math.cos(a) * 4, y + Math.sin(a) * 4]), { w: 2, a: 0.85, col: p.r, ti: 0.3, to: 0.3, dry: 0.3, seed: seed + 1, bristles: 2 });
      const tail = arcPts(back.x - Math.cos(a) * 14, back.y - Math.sin(a) * 14, 30, 30, a - 0.8, a + 0.8, 14, 0.03, U.rng(seed + 2));
      stroke(ctx, tail, { w: 6, a: 0.35, col: p.f, ti: 0.3, to: 0.3, dry: 0.85, seed: seed + 3, bristles: 6, body: 0.2 });
    },
    sweep(ctx, p, from, to, R, w, seed) {
      const arc = [], edge = [];
      for (let i = 0; i <= 80; i++) {
        const t = i / 80, a = from + (to - from) * t;
        arc.push(xy(pol(p, a, R - w * 0.57 - w * 0.31 * t)));
        edge.push(xy(pol(p, a, R - 2)));
      }
      stroke(ctx, arc, { w, a: 0.42, ti: 0.6, to: 0.04, dry: 0.7, dryAt: (t) => Math.pow(1 - t, 1.3), seed, bristles: 26, body: 0.32, prof: (t) => 0.25 + 0.75 * t });
      if (w > 50) stroke(ctx, arc.map(([x, y]) => [p.x + (x - p.x) * 0.62, p.y + (y - p.y) * 0.62]), { w: w * 0.49, a: 0.22, ti: 0.6, to: 0.05, dry: 0.8, dryAt: (t) => Math.pow(1 - t, 1.2), seed: seed + 1, bristles: 16, body: 0.25, prof: (t) => 0.3 + 0.7 * t });
      stroke(ctx, edge.slice(18), { w: 5, a: 0.8, ti: 0.55, to: 0.05, dry: 0.55, dryAt: (t) => 1 - t, seed: seed + 2, bristles: 5, body: 0.5 });
    },
    markUnder(ctx, e, kind, seed) {
      if (kind === 'burn') wash(ctx, e.x, e.y, e.r * 1.3, { col: pig('fire').f, a: 0.22, center: 0.5, seed, rough: 0.3 });
      else if (kind === 'poison') wash(ctx, e.x, e.y + 1, e.r * 1.25, { col: pig('poison').f, a: 0.32, center: 0.55, seed, rough: 0.3, rim: pig('poison').r, rimA: 0.25 });
      else if (kind === 'chill') wash(ctx, e.x, e.y, e.r * 1.3, { col: pig('ice').f, a: 0.24, center: 0.5, seed, rough: 0.25 });
      else if (kind === 'shock') wash(ctx, e.x, e.y, e.r * 1.3, { col: pig('thunder').f, a: 0.22, center: 0.5, seed, rough: 0.3 });
    },
    markOver(ctx, e, kind, seed) {
      const r = U.rng(seed);
      if (kind === 'burn') {
        for (let k = 0; k < 3; k++) {
          const side = k - 1, x = e.x + side * e.r * 0.55 + (r() - 0.5) * 3, y0 = e.y - e.r * (0.6 - Math.abs(side) * 0.25);
          const h = 10 + r() * 7 - Math.abs(side) * 4, sw = (r() - 0.5) * 7;
          stroke(ctx, [[x, y0], [x + sw * 0.4, y0 - h * 0.5], [x + sw, y0 - h]], { w: 4.4, a: 0.9, col: pig('fire').f, ti: 0.05, to: 0.9, dry: 0.3, seed: seed + 10 + k, bristles: 4 });
        }
      } else if (kind === 'poison') {
        for (let k = 0; k < 2; k++) {
          const x = e.x + (k ? 1 : -1) * e.r * (0.35 + r() * 0.3), y = e.y + e.r * (0.85 + r() * 0.2);
          stroke(ctx, [[x, y - 1], [x + 0.5, y + 4]], { w: 2.4, a: 0.8, col: pig('poison').f, ti: 0.1, to: 0.3, dry: 0.2, seed: seed + 8 + k, bristles: 2 });
          wash(ctx, x + 0.5, y + 6, 1.9, { col: pig('poison').r, a: 0.85, seed: seed + 5 + k });
        }
      } else if (kind === 'chill') {
        for (let k = 0; k < 2; k++) {
          const x = e.x + (k ? 1 : -1) * e.r * 0.9, y = e.y - e.r * 0.5;
          for (let j = 0; j < 3; j++) {
            const aa = (j / 3) * Math.PI;
            stroke(ctx, [[x - Math.cos(aa) * 3.5, y - Math.sin(aa) * 3.5], [x + Math.cos(aa) * 3.5, y + Math.sin(aa) * 3.5]], { w: 1.5, a: 0.85, col: pig('ice').r, ti: 0.1, to: 0.1, dry: 0.2, seed: seed + 20 + k * 3 + j, bristles: 1, body: 1 });
          }
        }
      } else if (kind === 'freeze') {
        const pts = [];
        for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.3; pts.push([e.x + Math.cos(a) * e.r * 1.45, e.y + Math.sin(a) * e.r * 1.35]); }
        ctx.save();
        ctx.fillStyle = `rgba(${pig('ice').f},0.3)`;
        ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fill();
        ctx.restore();
        stroke(ctx, pts.concat([pts[0]]), { w: 2.2, a: 0.85, col: pig('ice').r, ti: 0.02, to: 0.05, dry: 0.4, seed: seed + 30, bristles: 2 });
        stroke(ctx, [pts[4], [e.x + 2, e.y - 2]], { w: 1.6, a: 0.8, col: PAPERW, ti: 0.1, to: 0.4, dry: 0.3, seed: seed + 31, bristles: 1, body: 1 });
      } else if (kind === 'shock') {
        for (let k = 0; k < 2; k++) {
          const a = -2.2 + k * 1.4 + (r() - 0.5) * 0.4;
          const s0 = pol(e, a, e.r * 0.9);
          stroke(ctx, zig(s0, pol(s0, a, 9), 3, 3, r), { w: 2.4, a: 0.9, col: pig('thunder').r, ti: 0.1, to: 0.3, dry: 0.2, seed: seed + 40 + k, bristles: 2 });
        }
      }
    },
  };

  // ============================== B1：特效螢光 ==============================
  // 元素特效換成螢光色：外面一圈柔光、中間留白發亮。沒有元素的特效照 A
  const NEON = { fire: '255,98,22', ice: '18,214,255', thunder: '228,255,24', poison: '118,255,36' };
  function glowPath(ctx, pts, col, w, blur, alpha, core) {
    if (pts.length < 2) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = `rgba(${col},0.95)`;
    ctx.shadowBlur = blur;
    ctx.strokeStyle = `rgba(${col},${alpha})`;
    ctx.lineWidth = w;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
    if (core) {
      ctx.shadowBlur = 0;
      ctx.strokeStyle = `rgba(255,255,244,${core})`;
      ctx.lineWidth = Math.max(1, w * 0.35);
      ctx.stroke();
    }
    ctx.restore();
  }
  // 由細到粗的發光線（拖尾）：分段畫，越靠頭越粗越亮
  function glowTaper(ctx, pts, col, w, blur) {
    const n = pts.length;
    for (let i = 1; i < n; i++) {
      const t = i / (n - 1);
      glowPath(ctx, [pts[i - 1], pts[i]], col, Math.max(0.8, w * t), blur * (0.4 + 0.6 * t), 0.25 + 0.7 * t, t > 0.5 ? 0.85 * t : 0);
    }
  }
  function halo(ctx, x, y, R, col, a) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, R);
    g.addColorStop(0, `rgba(${col},${a})`);
    g.addColorStop(0.45, `rgba(${col},${a * 0.45})`);
    g.addColorStop(1, `rgba(${col},0)`);
    ctx.save();
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, R, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  function glowDot(ctx, x, y, r, col) {
    halo(ctx, x, y, r * 3.2, col, 0.55);
    ctx.save();
    ctx.shadowColor = `rgba(${col},1)`;
    ctx.shadowBlur = r * 2.2;
    ctx.fillStyle = `rgba(${col},1)`;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,246,0.95)';
    ctx.beginPath(); ctx.arc(x, y, r * 0.5, 0, TAU); ctx.fill();
    ctx.restore();
  }
  const B1 = {
    id: 'B1',
    souls: A.souls,
    trail(ctx, pts, el, w, seed) {
      if (!el) return A.trail(ctx, pts, el, w, seed);
      glowTaper(ctx, pts, NEON[el], w * 0.55, 14);
    },
    orb(ctx, pos, v, el, size, seed) {
      if (!el) return A.orb(ctx, pos, v, el, size, seed);
      const col = NEON[el];
      const back = Math.atan2(-v.y, -v.x);
      const r = U.rng(seed);
      for (let j = -1; j <= 1; j++) {
        const a = back + j * 0.5 + (r() - 0.5) * 0.2, l = size * (1.8 - Math.abs(j) * 0.5);
        glowPath(ctx, [xy(pos), xy(pol(pos, a + j * 0.25, l * 0.5)), xy(pol(pos, a + j * 0.45, l))], col, size * 0.45, 10, 0.9, 0);
      }
      glowDot(ctx, pos.x, pos.y, size * 0.85, col);
    },
    area(ctx, c, R, el, seed, o) {
      if (!el) return A.area(ctx, c, R, el, seed, o);
      o = o || {};
      const s = o.strength == null ? 1 : o.strength;
      const col = NEON[el];
      const r = U.rng(seed);
      halo(ctx, c.x, c.y, R, col, (o.ringOnly ? 0.04 : 0.1) * s);
      const ring = [];
      for (let i = 0; i <= 120; i++) { const a = (i / 120) * TAU; ring.push([c.x + Math.cos(a) * R, c.y + Math.sin(a) * R]); }
      glowPath(ctx, ring, col, 3.2, 18, 0.85 * s, 0.7 * s);
      const n = o.motes == null ? Math.round(R / 6) : Math.round(o.motes * 0.7);
      for (let i = 0; i < n; i++) {
        const a = r() * TAU, d = R * Math.sqrt(r()) * 0.92;
        glowDot(ctx, c.x + Math.cos(a) * d, c.y + Math.sin(a) * d, 1.4 + r() * 1.4, col);
      }
    },
    ring(ctx, c, R, el, seed, o) {
      if (!el) return A.ring(ctx, c, R, el, seed, o);
      const col = NEON[el];
      halo(ctx, c.x, c.y, R * 1.1, col, 0.22);
      const ring = [];
      for (let i = 0; i <= 90; i++) { const a = (i / 90) * TAU; ring.push([c.x + Math.cos(a) * R, c.y + Math.sin(a) * R]); }
      glowPath(ctx, ring, col, 4, 16, 0.95, 0.85);
      const r = U.rng(seed);
      for (let i = 0; i < 10; i++) {
        const a = r() * TAU, d = R * (0.95 + r() * 0.3);
        glowDot(ctx, c.x + Math.cos(a) * d, c.y + Math.sin(a) * d, 1.3 + r(), col);
      }
    },
    bolt(ctx, pts, el, w, seed) {
      const col = NEON[el || 'thunder'];
      glowPath(ctx, pts, col, w * 0.55, 22, 0.95, 0.95);
    },
    link(ctx, a, b, el, seed) {
      glowPath(ctx, zig(a, b, 4, 8, U.rng(seed)), NEON[el], 2.6, 10, 0.95, 0.7);
    },
    strip(ctx, a, b, half, el, seed) {
      const col = NEON[el];
      const r = U.rng(seed);
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      for (let k = 0; k < 3; k++) {
        const off = (k - 1) * half * 0.55;
        glowPath(ctx, zig(pol(a, ang + Math.PI / 2, off), pol(b, ang + Math.PI / 2, off), 12, 6, r), col, 2.2, 12, 0.9, 0.6);
      }
    },
    crescent(ctx, c, a, el, seed) {
      const col = NEON[el];
      const back = pol(c, a, -34);
      const pts = arcPts(back.x, back.y, 36, 36, a - 0.95, a + 0.95, 18, 0, U.rng(seed));
      glowPath(ctx, pts, col, 7, 16, 0.95, 0.9);
      glowPath(ctx, arcPts(back.x - Math.cos(a) * 14, back.y - Math.sin(a) * 14, 30, 30, a - 0.8, a + 0.8, 14, 0, U.rng(seed + 2)), col, 3, 10, 0.4, 0);
    },
    sweep: A.sweep,
    markUnder(ctx, e, kind, seed) {
      const col = { burn: NEON.fire, poison: NEON.poison, chill: NEON.ice, shock: NEON.thunder }[kind];
      if (col) halo(ctx, e.x, e.y, e.r * 1.9, col, 0.4);
    },
    markOver(ctx, e, kind, seed) {
      const r = U.rng(seed);
      if (kind === 'burn') {
        for (let k = 0; k < 3; k++) {
          const side = k - 1, x = e.x + side * e.r * 0.55, y0 = e.y - e.r * (0.6 - Math.abs(side) * 0.25), h = 10 + r() * 6 - Math.abs(side) * 4;
          glowPath(ctx, [[x, y0], [x + (r() - 0.5) * 4, y0 - h * 0.5], [x + (r() - 0.5) * 6, y0 - h]], NEON.fire, 2.6, 8, 0.95, 0.6);
        }
      } else if (kind === 'poison') {
        for (let k = 0; k < 2; k++) glowDot(ctx, e.x + (k ? 1 : -1) * e.r * 0.5, e.y + e.r * (1 + r() * 0.2), 1.8, NEON.poison);
      } else if (kind === 'chill') {
        for (let k = 0; k < 2; k++) glowDot(ctx, e.x + (k ? 1 : -1) * e.r * 0.9, e.y - e.r * 0.5, 1.6, NEON.ice);
      } else if (kind === 'freeze') {
        const pts = [];
        for (let i = 0; i <= 6; i++) { const a = (i / 6) * TAU + 0.3; pts.push([e.x + Math.cos(a) * e.r * 1.45, e.y + Math.sin(a) * e.r * 1.35]); }
        halo(ctx, e.x, e.y, e.r * 1.8, NEON.ice, 0.35);
        glowPath(ctx, pts, NEON.ice, 2, 10, 0.95, 0.6);
      } else if (kind === 'shock') {
        for (let k = 0; k < 2; k++) {
          const a = -2.2 + k * 1.4, s0 = pol(e, a, e.r * 0.9);
          glowPath(ctx, zig(s0, pol(s0, a, 9), 3, 3, r), NEON.thunder, 2, 8, 0.95, 0.6);
        }
      }
    },
  };

  // ============================== B2：魂螢光（特效照 A） ==============================
  const SOUL_GLOW = ['255,84,52', '66,150,255', '255,206,36', '84,226,96', '255,255,255'];
  const B2 = Object.assign({}, A, {
    id: 'B2',
    souls(ctx, S) {
      // 先在五色魂底下鋪一圈光，再畫原本的顏料點，最後點一顆發亮的芯
      S.souls.forEach((s) => {
        if (s.color < 0) return;
        const col = SOUL_GLOW[s.color], rad = s.size * 1.35;
        if (s.flying) {
          const pts = [];
          for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push([s.x - s.vx * 34 * (1 - t), s.y - s.vy * 34 * (1 - t)]); }
          glowTaper(ctx, pts, col, rad * 1.1, 12);
        }
        halo(ctx, s.x, s.y, rad * (s.color === 4 ? 3.6 : 3.2), col, s.color === 4 ? 0.85 : 0.6);
      });
      K.souls(ctx, S);
      S.souls.forEach((s) => {
        if (s.color < 0) return;
        const col = SOUL_GLOW[s.color], rad = s.size * 1.35;
        ctx.save();
        ctx.shadowColor = `rgba(${col},1)`;
        ctx.shadowBlur = 8;
        ctx.fillStyle = 'rgba(255,255,248,0.95)';
        ctx.beginPath(); ctx.arc(s.x, s.y, rad * 0.42, 0, TAU); ctx.fill();
        ctx.restore();
      });
    },
  });

  // ============================== C：浮世繪特效 ==============================
  // 平塗＋粗黑輪廓＋套色偏移；火焰紋、捲雲渦、雪輪、鋸齒閃電。沒有元素的特效用墨線的捲雲圈
  const PR = { fire: ['#d8452a', '#f4a73b'], ice: ['#3d7fd0', '#d2ecf8'], thunder: ['#f2c21c', '#fff3b0'], poison: ['#3c9a48', '#b5dc86'], ghost: ['#7a4cc2', '#dccbf6'] };
  function smooth(ctrl, closed, sub) {
    const out = [];
    const n = ctrl.length;
    const get = (i) => (closed ? ctrl[(i + n) % n] : ctrl[Math.max(0, Math.min(n - 1, i))]);
    const segs = closed ? n : n - 1;
    for (let i = 0; i < segs; i++) {
      const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
      for (let k = 0; k < sub; k++) {
        const t = k / sub, t2 = t * t, t3 = t2 * t;
        const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
        out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
      }
    }
    if (!closed) out.push(ctrl[n - 1]);
    return out;
  }
  function trace(ctx, pts, closed) {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    if (closed) ctx.closePath();
  }
  function brush(ctx, pts, closed, w, seed, color) {
    const r = U.rng(seed);
    const p1 = r() * TAU, p2 = r() * TAU;
    const k1 = 1 + Math.floor(r() * 2), k2 = 3 + Math.floor(r() * 3);
    const n = pts.length, segs = closed ? n : n - 1;
    ctx.save();
    ctx.strokeStyle = color || PRINT_INK;
    ctx.lineCap = 'round';
    for (let i = 0; i < segs; i++) {
      const t = (i + 0.5) / segs;
      const f = 0.5 + 0.32 * Math.sin(t * TAU * k1 + p1) + 0.18 * Math.sin(t * TAU * k2 + p2);
      let v = w * (0.45 + f * 1.1);
      if (!closed) { const e = Math.min(t, 1 - t) / 0.2; if (e < 1) v *= 0.3 + 0.7 * e; }
      ctx.lineWidth = Math.max(0.5, v);
      const a = pts[i], b = pts[(i + 1) % n];
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }
    ctx.restore();
  }
  function block(ctx, pts, fill, w, seed, alpha) {
    if (fill) {
      ctx.save();
      ctx.globalAlpha = alpha == null ? 1 : alpha;
      ctx.translate(0.9, 0.7);
      ctx.fillStyle = fill;
      trace(ctx, pts, true);
      ctx.fill();
      ctx.restore();
    }
    if (w > 0) brush(ctx, pts, true, w, seed);
  }
  function curl(ctx, x, y, r, a, dir, w, seed, color) {
    const pts = [];
    for (let i = 0; i <= 22; i++) {
      const t = i / 22, rr = r * (1 - t * 0.85), aa = a + dir * t * TAU * 1.05;
      pts.push([x + Math.cos(aa) * rr, y + Math.sin(aa) * rr]);
    }
    brush(ctx, pts, false, w, seed, color);
  }
  function cloudRing(cx, cy, r, bumps, bump) {
    const pts = [];
    for (let i = 0; i < bumps; i++) {
      const a0 = (i / bumps) * TAU, a1 = ((i + 1) / bumps) * TAU;
      const mx = cx + Math.cos((a0 + a1) / 2) * r, my = cy + Math.sin((a0 + a1) / 2) * r;
      const sx = cx + Math.cos(a0) * r, sy = cy + Math.sin(a0) * r;
      const base = Math.atan2(sy - my, sx - mx);
      for (let k = 0; k <= 8; k++) pts.push([mx + Math.cos(base - (k / 8) * Math.PI) * bump, my + Math.sin(base - (k / 8) * Math.PI) * bump]);
    }
    return pts;
  }
  function band(pts, w0, w1) {
    const n = pts.length, left = [], right = [];
    for (let i = 0; i < n; i++) {
      const p = pts[i], o = pts[Math.max(0, i - 1)], q = pts[Math.min(n - 1, i + 1)];
      const dx = q[0] - o[0], dy = q[1] - o[1], l = Math.hypot(dx, dy) || 1;
      const w = w0 + (w1 - w0) * (i / (n - 1));
      left.push([p[0] - (dy / l) * w, p[1] + (dx / l) * w]);
      right.push([p[0] + (dy / l) * w, p[1] - (dx / l) * w]);
    }
    return left.concat(right.reverse());
  }
  // 一片火焰紋：兩色的水滴形，尖端朝 a
  function flameTongue(ctx, x, y, a, h, seed, cols) {
    const cc = cols || PR.fire;
    const wdt = h * 0.42;
    const ctrl = [
      [x - Math.cos(a + Math.PI / 2) * wdt, y - Math.sin(a + Math.PI / 2) * wdt],
      [x + Math.cos(a) * h * 0.5 - Math.cos(a + Math.PI / 2) * wdt * 0.55, y + Math.sin(a) * h * 0.5 - Math.sin(a + Math.PI / 2) * wdt * 0.55],
      [x + Math.cos(a + 0.25) * h, y + Math.sin(a + 0.25) * h],
      [x + Math.cos(a) * h * 0.45 + Math.cos(a + Math.PI / 2) * wdt * 0.6, y + Math.sin(a) * h * 0.45 + Math.sin(a + Math.PI / 2) * wdt * 0.6],
      [x + Math.cos(a + Math.PI / 2) * wdt, y + Math.sin(a + Math.PI / 2) * wdt],
      [x - Math.cos(a) * wdt * 0.6, y - Math.sin(a) * wdt * 0.6],
    ];
    const outer = smooth(ctrl, true, 6);
    block(ctx, outer, cc[0], Math.max(1, h * 0.07), seed);
    const inner = outer.map(([px, py]) => [x + (px - x) * 0.5 + Math.cos(a) * h * 0.08, y + (py - y) * 0.5 + Math.sin(a) * h * 0.08]);
    block(ctx, inner, cc[1], 0, seed + 1);
  }
  function snowflake(ctx, x, y, R, seed) {
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI + 0.26;
      brush(ctx, [[x - Math.cos(a) * R, y - Math.sin(a) * R], [x + Math.cos(a) * R, y + Math.sin(a) * R]], false, Math.max(1, R * 0.18), seed + k);
    }
  }
  const C = {
    id: 'C',
    souls: A.souls,
    trail(ctx, pts, el, w, seed) {
      // 沒有元素的投射物（箭、牌、流星、蝴蝶的彈）也描邊：紙色的帶子加墨線
      const pc = el ? PR[el] : ['#efe7d1', '#fbf7ec'];
      const sm = pts.length > 3 ? smooth(pts.filter((_, i) => i % 3 === 0 || i === pts.length - 1), false, 4) : pts;
      const poly = band(sm, 0.6, w * 0.45);
      block(ctx, poly, pc[0], 1.4, seed, 0.95);
      const inner = band(sm.slice(Math.floor(sm.length * 0.4)), 0.4, w * 0.18);
      block(ctx, inner, pc[1], 0, seed + 1);
      const t0 = sm[Math.floor(sm.length * 0.3)];
      curl(ctx, t0[0], t0[1], Math.max(3, w * 0.35), 0, 1, 1.2, seed + 2);
    },
    orb(ctx, pos, v, el, size, seed) {
      if (!el) return A.orb(ctx, pos, v, el, size, seed);
      const back = Math.atan2(-v.y, -v.x);
      if (el === 'fire' || el === 'ghost') {
        // 火焰寶珠：圓頭，後面拖三片火焰紋
        for (let j = -1; j <= 1; j++) flameTongue(ctx, pos.x + Math.cos(back) * size * 0.3, pos.y + Math.sin(back) * size * 0.3, back + j * 0.55, size * (2 - Math.abs(j) * 0.6), seed + 3 + j, PR[el]);
      } else {
        const tail = [xy(pos), xy(pol(pos, back + 0.25, size * 1.2)), xy(pol(pos, back - 0.15, size * 2.2))];
        block(ctx, band(smooth(tail, false, 6), size * 0.7, 0.8), PR[el][0], 1.3, seed + 2);
      }
      const circ = [];
      for (let i = 0; i < 28; i++) { const a = (i / 28) * TAU; circ.push([pos.x + Math.cos(a) * size, pos.y + Math.sin(a) * size]); }
      block(ctx, circ, PR[el][0], Math.max(1.4, size * 0.16), seed);
      block(ctx, circ.map(([x, y]) => [pos.x + (x - pos.x) * 0.55 + v.x * size * 0.15, pos.y + (y - pos.y) * 0.55 + v.y * size * 0.15]), PR[el][1], 0, seed + 1);
      curl(ctx, pos.x, pos.y, size * 0.42, back, 1, Math.max(1, size * 0.09), seed + 9);
    },
    area(ctx, c, R, el, seed, o) {
      o = o || {};
      const s = o.strength == null ? 1 : o.strength;
      const r = U.rng(seed);
      if (!el) {
        brush(ctx, cloudRing(c.x, c.y, R - 6, Math.max(8, Math.round(R / 7)), 7), true, 1.8, seed);
        return;
      }
      if (el === 'fire') {
        // 火焰紋圍成一圈，圈裡一層很淡的平塗
        const circ = [];
        for (let i = 0; i < 90; i++) { const a = (i / 90) * TAU; circ.push([c.x + Math.cos(a) * R, c.y + Math.sin(a) * R]); }
        block(ctx, circ, PR.fire[1], 0, seed, (o.ringOnly ? 0.06 : 0.16) * s);
        brush(ctx, circ, true, 1.4, seed + 1);
        const n = Math.max(10, Math.round(R / 9));
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU + r() * 0.1;
          const h = 15 + r() * 7;
          const bx = c.x + Math.cos(a) * (R - 4), by = c.y + Math.sin(a) * (R - 4);
          flameTongue(ctx, bx, by, -Math.PI / 2 + Math.cos(a) * 0.5, h * Math.min(1.2, R / 100), seed + 10 + i);
        }
      } else if (el === 'poison') {
        const ring = cloudRing(c.x, c.y, R - 10, Math.max(9, Math.round(R / 13)), 13);
        block(ctx, ring, PR.poison[1], 2.2, seed, (o.ringOnly ? 0.25 : 0.55) * s);
        const n = Math.max(4, Math.round(R / 22));
        for (let i = 0; i < n; i++) {
          const a = r() * TAU, d = R * Math.sqrt(r()) * 0.7;
          curl(ctx, c.x + Math.cos(a) * d, c.y + Math.sin(a) * d, 8 + r() * 6, r() * TAU, r() < 0.5 ? 1 : -1, 1.6, seed + 20 + i, PR.poison[0]);
        }
      } else if (el === 'ice') {
        // 雪輪：六瓣往外鼓的圓弧，瓣與瓣之間一個往內的小缺口；裡面放雪花與冰裂
        const pts = [];
        for (let i = 0; i < 6; i++) {
          const th = (i / 6) * TAU + 0.26;
          const ci = pol(c, th, R * 0.6);
          for (let k = 0; k <= 16; k++) pts.push(xy(pol(ci, th - 1.72 + 3.44 * (k / 16), R * 0.42)));
        }
        block(ctx, pts, PR.ice[1], 2.2, seed, (o.ringOnly ? 0.3 : 0.55) * s);
        if (!o.ringOnly) {
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * TAU + 0.5;
            const pts2 = [xy(pol(c, a, R * 0.15)), xy(pol(c, a + 0.2, R * 0.45)), xy(pol(c, a - 0.05, R * 0.7))];
            brush(ctx, pts2, false, 1.6, seed + 30 + i, PR.ice[0]);
          }
        }
        const n = Math.max(3, Math.round(R / 30));
        for (let i = 0; i < n; i++) {
          const a = r() * TAU, d = R * (0.25 + r() * 0.5);
          snowflake(ctx, c.x + Math.cos(a) * d, c.y + Math.sin(a) * d, 6 + r() * 4, seed + 40 + i * 3);
        }
      } else if (el === 'thunder') {
        const circ = [];
        for (let i = 0; i < 60; i++) { const a = (i / 60) * TAU; circ.push([c.x + Math.cos(a) * R, c.y + Math.sin(a) * R]); }
        block(ctx, circ, PR.thunder[1], 1.6, seed, 0.3 * s);
        const n = Math.max(10, Math.round(R / 6));
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU + r() * 0.2, r0 = R - 2, r1 = R + 10 + r() * 10;
          block(ctx, [xy(pol(c, a - 0.06, r0)), xy(pol(c, a, r1)), xy(pol(c, a + 0.06, r0))], PR.thunder[0], 1.2, seed + 50 + i);
        }
      }
    },
    ring(ctx, c, R, el, seed, o) {
      o = o || {};
      if (!el) {
        const ring = cloudRing(c.x, c.y, R - 6, Math.max(7, Math.round(R / 6)), o.heavy ? 10 : 8);
        block(ctx, ring, '#ece2c8', o.heavy ? 2.6 : 2, seed, 0.55);
        for (let i = 0; i < 6; i++) {
          const a = ((i + 0.5) / 6) * TAU;
          curl(ctx, c.x + Math.cos(a) * (R - 2), c.y + Math.sin(a) * (R - 2), 6, a + Math.PI * 0.6, 1, 1.4, seed + 10 + i);
        }
        return;
      }
      C.area(ctx, c, R, el, seed, { strength: 1, ringOnly: false });
    },
    bolt(ctx, pts, el, w, seed) {
      const e = el || 'thunder';
      const out = [pts[0]];
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, s = i % 2 ? 1 : -1;
        out.push([a[0] + dx * 0.5 - (dy / l) * 8 * s, a[1] + dy * 0.5 + (dx / l) * 8 * s]);
        out.push(b);
      }
      block(ctx, band(out, w * 0.7, 1.2), PR[e][0], 2.4, seed);
      ctx.save();
      ctx.strokeStyle = PR[e][1];
      ctx.lineWidth = 1.8;
      trace(ctx, out.slice(0, out.length - 2), false);
      ctx.stroke();
      ctx.restore();
    },
    link(ctx, a, b, el, seed) {
      const pts = zig(a, b, 4, 7, U.rng(seed));
      block(ctx, band(pts, 2.6, 2.6), PR[el][0], 1.2, seed);
    },
    strip(ctx, a, b, half, el, seed) {
      const r = U.rng(seed);
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      const n = pol({ x: 0, y: 0 }, ang + Math.PI / 2, half);
      block(ctx, [[a.x + n.x, a.y + n.y], [b.x + n.x, b.y + n.y], [b.x - n.x, b.y - n.y], [a.x - n.x, a.y - n.y]], PR[el][1], 0, seed, 0.45);
      for (let k = 0; k < 2; k++) {
        const off = (k ? 1 : -1) * half * 0.45;
        const pts = zig(pol(a, ang + Math.PI / 2, off), pol(b, ang + Math.PI / 2, off), 10, 7, r);
        block(ctx, band(pts, 2.4, 2.4), PR[el][0], 1.1, seed + 3 + k);
      }
    },
    crescent(ctx, c, a, el, seed) {
      const back = pol(c, a, -34);
      const outer = arcPts(back.x, back.y, 38, 38, a - 0.95, a + 0.95, 18, 0, U.rng(seed));
      const inner = arcPts(back.x - Math.cos(a) * 9, back.y - Math.sin(a) * 9, 33, 33, a + 0.85, a - 0.85, 18, 0, U.rng(seed + 1));
      block(ctx, outer.concat(inner), PR[el][1], 2, seed);
      brush(ctx, outer.slice(3, -3).map(([x, y]) => [x - Math.cos(a) * 3, y - Math.sin(a) * 3]), false, 1.6, seed + 2, PR[el][0]);
    },
    sweep(ctx, p, from, to, R, w, seed) {
      // 版畫的揮痕：一條平塗的帶子，外緣粗墨線，收尾一個捲
      const outer = [], inner = [];
      for (let i = 0; i <= 60; i++) {
        const t = i / 60, a = from + (to - from) * t;
        outer.push(xy(pol(p, a, R)));
        inner.push(xy(pol(p, a, R - w * (0.15 + 0.85 * t))));
      }
      block(ctx, outer.concat(inner.slice().reverse()), '#d9d4c6', 0, seed, 0.85);
      brush(ctx, outer, false, 3, seed + 1);
      brush(ctx, inner.slice(10), false, 1.4, seed + 2);
      const end = pol(p, to, R - w * 0.5);
      curl(ctx, end.x, end.y, w * 0.35, to + Math.PI / 2, 1, 1.8, seed + 3);
    },
    markUnder(ctx, e, kind, seed) {
      if (kind === 'freeze' || kind === 'burn') return;
      const col = { poison: PR.poison[1], chill: PR.ice[1], shock: PR.thunder[1] }[kind];
      if (!col) return;
      const circ = [];
      for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; circ.push([e.x + Math.cos(a) * e.r * 1.35, e.y + Math.sin(a) * e.r * 1.35]); }
      block(ctx, circ, col, 1.2, seed, 0.85);
    },
    markOver(ctx, e, kind, seed) {
      const r = U.rng(seed);
      if (kind === 'burn') {
        for (let k = 0; k < 3; k++) flameTongue(ctx, e.x + (k - 1) * e.r * 0.6, e.y - e.r * 0.55, -Math.PI / 2 + (k - 1) * 0.35, 11 - Math.abs(k - 1) * 3, seed + k * 3);
      } else if (kind === 'poison') {
        for (let k = 0; k < 2; k++) {
          const x = e.x + (k ? 1 : -1) * e.r * 0.5, y = e.y + e.r * 1.05;
          const drop = smooth([[x, y - 5], [x + 3, y + 1], [x, y + 4], [x - 3, y + 1]], true, 4);
          block(ctx, drop, PR.poison[0], 1, seed + k);
        }
      } else if (kind === 'chill') {
        snowflake(ctx, e.x + e.r * 0.95, e.y - e.r * 0.7, 4.5, seed);
      } else if (kind === 'freeze') {
        const pts = [];
        for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.3; pts.push([e.x + Math.cos(a) * e.r * 1.45, e.y + Math.sin(a) * e.r * 1.35]); }
        block(ctx, pts, PR.ice[1], 2, seed, 0.55);
        brush(ctx, [pts[4], [e.x + 1, e.y - 1]], false, 1.2, seed + 1, '#ffffff');
      } else if (kind === 'shock') {
        for (let k = 0; k < 2; k++) {
          const a = -2.2 + k * 1.4, s0 = pol(e, a, e.r * 0.9);
          block(ctx, band(zig(s0, pol(s0, a, 10), 3, 3, r), 1.6, 0.6), PR.thunder[0], 1, seed + k);
        }
      }
    },
  };

  // ============================== D：組合版 ==============================
  // 魂照 B2 發光；投射物（拖尾、彈頭、冰刀波、流星）與預告圈照 C 描邊；召喚物（雄鹿、蝴蝶）上五色以外的顏色；
  // 砸擊（處刑斧、流星落地、雄鹿落地）改成潑墨；其餘（大範圍、狀態、閃電、揮痕）照 A 淡彩
  const PAPER_RGB = '240,232,212';
  function inkSplash(ctx, c, R, seed, o) {
    o = o || {};
    const s = o.strength == null ? 1 : o.strength;
    const r = U.rng(seed);
    // 滲開的淡墨
    softWash(ctx, c.x, c.y, R * 1.05, { col: INKC, a: 0.07 * s, center: 0.6, seed, rough: 0.24, rim: INKC, rimA: 0.14 * s, rimW: 1.2 });
    // 中墨：幾團疊在一起，邊緣顏料堆積
    for (let i = 0; i < 5; i++) {
      const a = r() * TAU, d = R * 0.28 * r();
      softWash(ctx, c.x + Math.cos(a) * d, c.y + Math.sin(a) * d, R * (0.42 + r() * 0.22), { col: INKC, a: 0.15 * s, center: 0.7, seed: seed + 10 + i, rough: 0.32, rim: INKC, rimA: 0.28 * s, rimW: 1.3 });
    }
    // 甩出去的墨條，末端一滴
    const n = 9 + Math.floor(r() * 4);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + (r() - 0.5) * 0.5;
      const len = R * (0.75 + r() * 0.55), bend = (r() - 0.5) * 0.35;
      const p0 = pol(c, a, R * 0.22), p1 = pol(c, a + bend * 0.5, len * 0.6), p2 = pol(c, a + bend, len);
      stroke(ctx, [xy(p0), xy(p1), xy(p2)], { w: (5 + r() * 6) * Math.min(1.4, R / 70), a: 0.85 * s, ti: 0.05, to: 0.9, dry: 0.3, seed: seed + 30 + i, bristles: 5 });
      if (r() < 0.75) wash(ctx, p2.x + Math.cos(a) * 3, p2.y + Math.sin(a) * 3, 1.6 + r() * 2.4, { col: INKC, a: 0.85 * s, seed: seed + 60 + i });
    }
    // 濃墨的核心
    softWash(ctx, c.x, c.y, R * 0.34, { col: INKC, a: 0.62 * s, center: 0.85, seed: seed + 20, rough: 0.38, rim: INKC, rimA: 0.5 * s, rimW: 1.5 });
    // 噴點
    splatter(ctx, c.x, c.y, Math.round(R * 0.5), R * 1.05, 2.6, 0.85 * s, seed + 80);
    splatter(ctx, c.x, c.y, Math.round(R * 0.25), R * 1.5, 1.5, 0.7 * s, seed + 81);
    // 飛白：核心裡沒沾到墨的幾點紙色
    ctx.save();
    for (let i = 0; i < 9; i++) {
      const a = r() * TAU, d = R * 0.3 * Math.sqrt(r());
      ctx.fillStyle = `rgba(${PAPER_RGB},${0.35 + r() * 0.35})`;
      ctx.beginPath();
      ctx.ellipse(c.x + Math.cos(a) * d, c.y + Math.sin(a) * d, 1 + r() * 2.2, 0.6 + r() * 1.2, r() * Math.PI, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
  // 預告圈：C 的平塗加粗墨輪廓，但外框是正圓（判定是圓的，捲雲的凹凸會讓邊界差 7–9 px）。
  // 淺色平塗讓重疊的預告圈看起來是一塊區域，不會纏成一團線
  function warnC(ctx, c, R, seed, heavy) {
    const ring = [];
    for (let i = 0; i < 72; i++) { const a = (i / 72) * TAU; ring.push([c.x + Math.cos(a) * R, c.y + Math.sin(a) * R]); }
    block(ctx, ring, heavy ? '#d9cfb6' : '#e6dcc2', 0, seed, heavy ? 0.75 : 0.6);
    brush(ctx, ring, true, heavy ? 2.4 : 1.6, seed + 1);
    brush(ctx, [[c.x - 5, c.y], [c.x + 5, c.y]], false, 1.4, seed + 2);
    brush(ctx, [[c.x, c.y - 5], [c.x, c.y + 5]], false, 1.4, seed + 3);
  }
  const D = Object.assign({}, A, {
    id: 'D',
    outline: true,
    summonColor: true,
    souls: B2.souls,
    trail: C.trail,
    orb: C.orb,
    crescent: C.crescent,
    warn: warnC,
    // 砸擊：潑墨第 8 組「墨滴環」（operator 2026-11-29 選定）：一攤接近正圓的墨，邊緣濺出一圈短短的圓墨滴
    slam(ctx, c, R, seed, layer, o) {
      if (layer !== 'under') return;
      const s = o && o.strength != null ? o.strength : 1;
      ctx.save();
      ctx.globalAlpha = s;
      window.SPLASH.splash(ctx, 7, c.x, c.y, R, seed);
      ctx.restore();
    },
  });
  C.outline = true;

  window.TR = { A, B1, B2, C, D };
  window.TR_LIST = [
    { id: 'A', name: '淡彩', note: '上一版：特效與魂都是礦物顏料' },
    { id: 'B1', name: '特效螢光', note: '元素特效換成螢光色、會發光；魂不動' },
    { id: 'B2', name: '魂螢光', note: '五色魂發光；特效照淡彩' },
    { id: 'C', name: '浮世繪特效', note: '元素特效換成版畫圖樣：平塗＋粗黑輪廓；魂不動' },
    { id: 'D', name: '組合版', note: '魂發光＋投射物與預告圈描邊＋召喚物上色＋砸擊潑墨' },
  ];
  window.FX = { softWash, inkSplash, pol, xy, zig, star, smooth, brush, block, curl, cloudRing, band, PRINT_INK, PR };
})();
