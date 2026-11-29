// 04 水墨的筆刷與共用畫法（從 art-style-refs 分支的 styles/04-ink.js 抽出）。原本：米色紙底，所有形體用墨筆畫；五色是唯一的彩色（顏料暈開的點、淡彩設色）
(function () {
  'use strict';
  const U = window.SCENE_UTIL;
  const BRUSH_FONT = '"Yuji Syuku", "Noto Serif TC", serif';
  const PAPER = '#e8dcc0';
  const INK = '20,17,14';
  // 五色在紙上的顏料：朱、群青、藤黃、綠青、胡粉（白要靠一圈淡藍灰的邊才浮得出紙面）
  const PIG = [
    { fill: '#d63f2a', rim: '#8e2214' },
    { fill: '#2f72d6', rim: '#173f86' },
    { fill: '#f5b800', rim: '#a86e00' },
    { fill: '#3f9f45', rim: '#1f5e26' },
    { fill: '#ffffff', rim: '#8f9bb8' },
  ];
  const GRAY_PIG = { fill: '#8a847a', rim: '#4a453f' };

  function rgb(hex) {
    const s = hex.replace('#', '');
    return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)].join(',');
  }

  // ---- 筆刷 ----
  function resample(pts, step) {
    const out = [];
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
      const len = Math.hypot(bx - ax, by - ay);
      const n = Math.max(1, Math.ceil(len / step));
      for (let k = 0; k < n; k++) out.push([ax + (bx - ax) * (k / n), ay + (by - ay) * (k / n)]);
    }
    out.push(pts[pts.length - 1]);
    return out.map((p, i) => {
      const a = out[Math.max(0, i - 1)], b = out[Math.min(out.length - 1, i + 1)];
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const l = Math.hypot(dx, dy) || 1;
      return { x: p[0], y: p[1], nx: -dy / l, ny: dx / l };
    });
  }
  // o: w 粗細、a 濃度、col 顏色、ti/to 起收筆的長度比例、dry 乾筆程度、seed
  function stroke(ctx, pts, o) {
    const r = U.rng(o.seed || 1);
    const P = resample(pts, 1.3);
    const n = P.length;
    const col = o.col || INK;
    const ti = o.ti == null ? 0.15 : o.ti, to = o.to == null ? 0.3 : o.to;
    const wob = [];
    let wv = 0;
    for (let i = 0; i < n; i++) { wv += (r() - 0.5) * 0.12; wv *= 0.92; wob.push(1 + wv); }
    const width = (i) => {
      const t = n > 1 ? i / (n - 1) : 0;
      const a = ti > 0 ? Math.min(1, t / ti) : 1;
      const b = to > 0 ? Math.min(1, (1 - t) / to) : 1;
      const prof = o.prof ? o.prof(t) : 1;
      return o.w * (0.2 + 0.8 * Math.sqrt(a)) * (0.08 + 0.92 * Math.sqrt(b)) * wob[i] * prof;
    };
    const dryAt = (t) => (o.dryAt ? o.dryAt(t) : Math.pow(t, 1.6));
    // 墨的身體：可變寬度的多邊形，淡淡一層
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.fillStyle = `rgba(${col},${o.a * (o.body == null ? 0.45 : o.body)})`;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const p = P[i], w = width(i) * 0.42;
      if (i === 0) ctx.moveTo(p.x + p.nx * w, p.y + p.ny * w);
      else ctx.lineTo(p.x + p.nx * w, p.y + p.ny * w);
    }
    for (let i = n - 1; i >= 0; i--) {
      const p = P[i], w = width(i) * 0.42;
      ctx.lineTo(p.x - p.nx * w, p.y - p.ny * w);
    }
    ctx.closePath();
    ctx.fill();
    // 筆毛：每根一條線，墨少的地方斷開，就是飛白
    const nb = o.bristles || Math.max(5, Math.min(26, Math.round(o.w * 1.1)));
    const dry = o.dry == null ? 0.4 : o.dry;
    for (let b = 0; b < nb; b++) {
      const off = (nb === 1 ? 0 : b / (nb - 1) - 0.5) * 2 * 0.95 + (r() - 0.5) * 0.08;
      const load = 0.7 + r() * 0.6;
      const alpha = o.a * (0.35 + r() * 0.5);
      const lw = Math.max(0.6, (o.w / nb) * 1.5);
      let on = true;
      ctx.strokeStyle = `rgba(${col},${alpha})`;
      ctx.lineWidth = lw;
      ctx.beginPath();
      let started = false;
      for (let i = 0; i < n; i++) {
        const t = n > 1 ? i / (n - 1) : 0;
        const d = dry * (dryAt(t) * 1.3 + Math.abs(off) * 0.55) / load;
        if (on && r() < d * 0.22) on = false;
        else if (!on && r() < (1 - Math.min(1, d)) * 0.35) on = true;
        const p = P[i], w = width(i) * 0.5;
        const x = p.x + p.nx * w * off, y = p.y + p.ny * w * off;
        if (on) {
          if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
        } else if (started) {
          ctx.stroke();
          ctx.beginPath();
          started = false;
        }
      }
      if (started) ctx.stroke();
    }
    ctx.restore();
  }
  function arcPts(cx, cy, rx, ry, a0, a1, n, jitter, rr) {
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const a = a0 + (a1 - a0) * (i / n);
      const j = jitter ? 1 + (rr() - 0.5) * jitter : 1;
      pts.push([cx + Math.cos(a) * rx * j, cy + Math.sin(a) * ry * j]);
    }
    return pts;
  }
  // 暈：不規則的一團，邊緣顏料堆積比較深
  function wash(ctx, x, y, rad, o) {
    const r = U.rng(o.seed || 3);
    const n = 18;
    const pts = [];
    let v = 0;
    for (let i = 0; i < n; i++) {
      v += (r() - 0.5) * 0.18; v *= 0.7;
      const a = (i / n) * Math.PI * 2;
      const rr = rad * (1 + v + (r() - 0.5) * (o.rough || 0.12));
      pts.push([x + Math.cos(a) * rr * (o.sx || 1), y + Math.sin(a) * rr * (o.sy || 1)]);
    }
    ctx.save();
    const g = ctx.createRadialGradient(x - rad * 0.2, y - rad * 0.25, rad * 0.1, x, y, rad * 1.1);
    g.addColorStop(0, `rgba(${o.col},${o.a * (o.center == null ? 0.55 : o.center)})`);
    g.addColorStop(1, `rgba(${o.col},${o.a})`);
    ctx.fillStyle = g;
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.closePath();
    ctx.fill();
    if (o.rim) {
      ctx.strokeStyle = `rgba(${o.rim},${o.rimA == null ? o.a : o.rimA})`;
      ctx.lineWidth = o.rimW || 1.2;
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
    ctx.restore();
  }
  function splatter(ctx, x, y, n, spread, size, a, seed, col) {
    const r = U.rng(seed);
    ctx.save();
    for (let i = 0; i < n; i++) {
      const ang = r() * Math.PI * 2, d = spread * (0.4 + r() * 0.8);
      ctx.fillStyle = `rgba(${col || INK},${a * (0.5 + r() * 0.5)})`;
      ctx.beginPath();
      ctx.arc(x + Math.cos(ang) * d, y + Math.sin(ang) * d, size * (0.3 + r() * 0.8), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // ---- 紙 ----
  function paper(ctx, S) {
    const r = U.rng(404);
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, S.W, S.H);
    // 大片的斑
    for (let i = 0; i < 36; i++) {
      const x = r() * S.W, y = r() * S.H, rad = 80 + r() * 220;
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      const dark = r() < 0.55;
      g.addColorStop(0, dark ? 'rgba(150,118,70,0.07)' : 'rgba(255,250,235,0.09)');
      g.addColorStop(1, 'rgba(150,118,70,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    // 紙纖維
    ctx.lineCap = 'round';
    for (let i = 0; i < 2600; i++) {
      const x = r() * S.W, y = r() * S.H, a = r() * Math.PI, l = 3 + r() * 12;
      ctx.strokeStyle = r() < 0.6 ? `rgba(120,95,55,${0.05 + r() * 0.08})` : `rgba(255,252,240,${0.12 + r() * 0.15})`;
      ctx.lineWidth = 0.5 + r() * 0.6;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + (r() - 0.5) * 3, y + Math.sin(a) * l * 0.5 + (r() - 0.5) * 3, x + Math.cos(a) * l, y + Math.sin(a) * l);
      ctx.stroke();
    }
    // 細顆粒
    for (let i = 0; i < 9000; i++) {
      ctx.fillStyle = `rgba(90,70,40,${0.04 + r() * 0.08})`;
      ctx.fillRect(r() * S.W, r() * S.H, 1, 1);
    }
    // 四角暗
    const g = ctx.createRadialGradient(S.W / 2, S.H / 2, S.H * 0.35, S.W / 2, S.H / 2, S.W * 0.62);
    g.addColorStop(0, 'rgba(120,90,50,0)');
    g.addColorStop(1, 'rgba(110,80,40,0.28)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S.W, S.H);
  }

  // 地上的草與石：幾筆淡墨，不要多
  function groundMarks(ctx, S) {
    const r = U.rng(405);
    // 地面的皴：很淡、很乾的大筆，像山水畫裡的地
    const rs = U.rng(406);
    for (let i = 0; i < 16; i++) {
      const x = rs() * S.W, y = 80 + rs() * (S.H - 80);
      const len = 140 + rs() * 220, a = (rs() - 0.5) * 0.35;
      const pts = [];
      for (let k = 0; k <= 8; k++) {
        const t = k / 8;
        pts.push([x + Math.cos(a) * len * t, y + Math.sin(a) * len * t + Math.sin(t * 3 + i) * 6]);
      }
      stroke(ctx, pts, { w: 30 + rs() * 40, a: 0.05 + rs() * 0.03, ti: 0.1, to: 0.5, dry: 0.95, seed: 880 + i, bristles: 18, body: 0.1 });
    }
    const avoid = (x, y) => Math.hypot(x - S.player.x, y - S.player.y) < 110 || (x < 300 && y < 70) || (x > 900 && y < 90);
    for (let i = 0; i < 46; i++) {
      const x = r() * S.W, y = 40 + r() * (S.H - 40);
      if (avoid(x, y)) continue;
      const n = 2 + Math.floor(r() * 3);
      for (let k = 0; k < n; k++) {
        const a = -Math.PI / 2 + (k - (n - 1) / 2) * 0.35 + (r() - 0.5) * 0.3;
        const l = 8 + r() * 10;
        stroke(ctx, [[x + k * 2, y], [x + k * 2 + Math.cos(a) * l * 0.5, y + Math.sin(a) * l * 0.6], [x + k * 2 + Math.cos(a) * l, y + Math.sin(a) * l]], {
          w: 2.4, a: 0.22 + r() * 0.12, ti: 0.05, to: 0.8, dry: 0.3, seed: 900 + i * 7 + k, bristles: 3,
        });
      }
    }
    // 淡墨的石頭
    for (let i = 0; i < 9; i++) {
      const x = r() * S.W, y = 60 + r() * (S.H - 60);
      if (avoid(x, y)) continue;
      const rad = 7 + r() * 8;
      wash(ctx, x, y, rad, { col: INK, a: 0.12, sx: 1.4, sy: 0.75, seed: 950 + i, rim: INK, rimA: 0.18 });
      stroke(ctx, arcPts(x, y, rad * 1.35, rad * 0.72, Math.PI * 1.05, Math.PI * 1.95, 10, 0.06, r), { w: 2.6, a: 0.4, dry: 0.5, seed: 960 + i, bristles: 4 });
    }
    // 左下一片淡墨暈開的地面
    wash(ctx, 170, 560, 120, { col: INK, a: 0.05, sx: 1.6, sy: 0.6, seed: 970, rough: 0.3 });
    wash(ctx, 900, 600, 90, { col: INK, a: 0.04, sx: 1.8, sy: 0.5, seed: 971, rough: 0.3 });
  }

  // ---- 過境群的路線：一道淡墨刷痕，順著前進方向收筆變乾；上面有幾道〉 ----
  function route(ctx, S) {
    const h = S.herd, R = h.route;
    const pts = [];
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      pts.push([R.x1 + (R.x2 - R.x1) * t, R.y1 + (R.y2 - R.y1) * t + Math.sin(t * 7.0) * 4]);
    }
    stroke(ctx, pts, { w: 44, a: 0.17, ti: 0.02, to: 0.35, dry: 0.8, seed: 501, bristles: 26, body: 0.4 });
    stroke(ctx, pts, { w: 14, a: 0.16, ti: 0.05, to: 0.5, dry: 0.7, seed: 502, bristles: 8, body: 0.25 });
    const ux = Math.cos(h.dir), uy = Math.sin(h.dir);
    let k = 0;
    for (let t = 0.05; t < 1; t += 0.115) {
      const p = U.onRoute(t, 0);
      if (p.x > 560 && p.x < 920) { k++; continue; }
      const back = 12, side = 11;
      for (const s of [-1, 1]) {
        stroke(ctx, [[p.x - ux * back - uy * side * s, p.y - uy * back + ux * side * s], [p.x, p.y]], {
          w: 5, a: 0.68, ti: 0.1, to: 0.6, dry: 0.4, seed: 520 + k * 3 + (s > 0 ? 1 : 0), bristles: 5,
        });
      }
      k++;
    }
  }

  // ---- 怪 ----
  function eyes(ctx, e, k, fierce) {
    const fx = Math.cos(e.face), fy = Math.sin(e.face);
    const sep = e.r * 0.36;
    for (const s of [-1, 1]) {
      const x = e.x + fx * e.r * 0.3 - fy * s * sep, y = e.y + fy * e.r * 0.3 + fx * s * sep - e.r * 0.12;
      ctx.fillStyle = '#f7f0de';
      ctx.beginPath();
      ctx.ellipse(x, y, e.r * 0.22 * k, e.r * 0.17 * k, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(${INK},0.95)`;
      ctx.beginPath();
      ctx.arc(x + fx * e.r * 0.06, y + fy * e.r * 0.06, e.r * 0.09 * k + 0.4, 0, Math.PI * 2);
      ctx.fill();
      if (fierce) {
        ctx.strokeStyle = `rgba(${INK},0.9)`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x - e.r * 0.25, y - e.r * 0.3 * (s > 0 ? 1 : 0.6));
        ctx.lineTo(x + e.r * 0.25, y - e.r * 0.3 * (s > 0 ? 0.6 : 1));
        ctx.stroke();
      }
    }
  }
  function imp(ctx, e, seed, opt) {
    const r = U.rng(seed);
    const a0 = -Math.PI * 0.95 + (r() - 0.5) * 0.8;
    if (opt.hit) {
      // 受擊：整隻變成白紙，四周濺墨
      const g = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, e.r * 1.9);
      g.addColorStop(0, 'rgba(255,253,245,0.95)');
      g.addColorStop(0.55, 'rgba(255,253,245,0.8)');
      g.addColorStop(1, 'rgba(255,253,245,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r * 1.9, 0, Math.PI * 2);
      ctx.fill();
      stroke(ctx, arcPts(e.x, e.y, e.r, e.r, a0, a0 + Math.PI * 1.5, 14, 0.08, r), { w: 1.8, a: 0.7, dry: 0.6, seed: seed + 1, bristles: 3 });
      splatter(ctx, e.x, e.y, 6, e.r * 1.8, 1.6, 0.7, seed + 2);
      eyes(ctx, e, 1, false);
      return;
    }
    // 身體的暈
    wash(ctx, e.x, e.y + 1, e.r, { col: opt.col, a: opt.a, center: 0.5, seed: seed + 3, rim: opt.col, rimA: opt.a * 1.2, rimW: 1.4 });
    wash(ctx, e.x + 1, e.y + e.r * 0.35, e.r * 0.62, { col: opt.col, a: opt.a * 0.55, sy: 0.6, seed: seed + 4 });
    // 頭上一撮（像鬼火或小角）
    const fx = Math.cos(e.face), fy = Math.sin(e.face);
    const tx = e.x - fx * e.r * 0.4, ty = e.y - e.r * 0.85;
    stroke(ctx, [[tx, ty + 3], [tx - fx * 4, ty - 4], [tx - fx * 9, ty - 7]], { w: 3.6, a: 0.75, ti: 0.05, to: 0.9, dry: 0.3, seed: seed + 5, bristles: 4, col: opt.ink || INK });
    if (opt.horns) {
      for (const s of [-1, 1]) {
        const hx = e.x + s * e.r * 0.55, hy = e.y - e.r * 0.7;
        stroke(ctx, [[hx, hy], [hx + s * 2, hy - 5], [hx + s * 1, hy - 8]], { w: 3, a: 0.85, ti: 0.05, to: 0.9, dry: 0.2, seed: seed + 8 + s, bristles: 3 });
      }
    }
    // 輪廓：沒有封口的一筆
    stroke(ctx, arcPts(e.x, e.y + 1, e.r * 1.02, e.r * 1.02, a0, a0 + Math.PI * (1.35 + r() * 0.35), 16, 0.07, r), {
      w: opt.lw || 2.6, a: opt.la || 0.8, ti: 0.08, to: 0.5, dry: 0.45, seed: seed + 6, bristles: 4,
    });
    eyes(ctx, e, 1, opt.fierce);
  }

  function enemies(ctx, S) {
    const red = rgb(PIG[S.herd.color].fill);
    const list = [];
    S.base.forEach((e, i) => list.push({ e, i, kind: 'base' }));
    S.herd.members.forEach((e, i) => list.push({ e, i, kind: 'herd' }));
    list.sort((a, b) => a.e.y - b.e.y);
    for (const o of list) {
      if (o.kind === 'base') {
        imp(ctx, o.e, 1000 + o.i * 13, { col: INK, a: 0.2, hit: o.e.hit, lw: 3.4, la: 0.9 });
      } else {
        imp(ctx, o.e, 3000 + o.i * 13, { col: red, a: 0.6, horns: true, lw: 2.4, la: 0.85 });
      }
    }
    // 頭目：大一號、雙層朱、粗輪廓、外面一圈淡墨的圓相
    const L = S.herd.leader;
    const rr = U.rng(4100);
    stroke(ctx, arcPts(L.x, L.y, L.r + 9, L.r + 9, -2.2, -2.2 + Math.PI * 1.8, 40, 0.05, rr), { w: 7, a: 0.35, ti: 0.05, to: 0.5, dry: 0.75, seed: 4101, bristles: 10 });
    wash(ctx, L.x, L.y, L.r, { col: red, a: 0.75, center: 0.55, seed: 4102, rim: rgb(PIG[0].rim), rimA: 0.6, rimW: 1.8 });
    wash(ctx, L.x + 2, L.y + L.r * 0.3, L.r * 0.65, { col: rgb(PIG[0].rim), a: 0.25, sy: 0.6, seed: 4103 });
    for (const s of [-1, 1]) {
      const hx = L.x + s * L.r * 0.55, hy = L.y - L.r * 0.65;
      stroke(ctx, [[hx, hy], [hx + s * 6, hy - 9], [hx + s * 4, hy - 17]], { w: 6, a: 0.9, ti: 0.05, to: 0.85, dry: 0.3, seed: 4110 + s, bristles: 6 });
    }
    stroke(ctx, arcPts(L.x, L.y, L.r + 1, L.r + 1, -2.6, -2.6 + Math.PI * 1.7, 30, 0.05, rr), { w: 4.2, a: 0.9, ti: 0.06, to: 0.4, dry: 0.4, seed: 4104, bristles: 7 });
    eyes(ctx, L, 1.1, true);
    // 嘴與獠牙
    ctx.save();
    ctx.strokeStyle = `rgba(${INK},0.9)`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(L.x - 8 + 4, L.y + 8);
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
  }

  // ---- 色首領：朱色設色的大鬼，粗墨線，金泥王冠 ----
  function boss(ctx, S) {
    const b = S.boss;
    const red = rgb(PIG[b.color].fill), rim = rgb(PIG[b.color].rim);
    const r = U.rng(4200);
    // 肩與身體
    wash(ctx, b.x, b.y + 20, b.r * 1.35, { col: red, a: 0.55, sx: 1.35, sy: 0.7, seed: 4201, rough: 0.18 });
    wash(ctx, b.x, b.y, b.r, { col: red, a: 0.78, center: 0.6, seed: 4202, rim, rimA: 0.55, rimW: 2.2 });
    wash(ctx, b.x + 10, b.y + 14, b.r * 0.7, { col: rim, a: 0.25, seed: 4203 });
    // 角
    for (const s of [-1, 1]) {
      const x0 = b.x + s * b.r * 0.55, y0 = b.y - b.r * 0.72;
      stroke(ctx, [[x0, y0], [x0 + s * 22, y0 - 12], [x0 + s * 30, y0 - 34], [x0 + s * 22, y0 - 50]], {
        w: 15, a: 0.92, ti: 0.04, to: 0.85, dry: 0.45, seed: 4210 + s, bristles: 14,
      });
    }
    // 輪廓：粗的乾筆
    stroke(ctx, arcPts(b.x, b.y, b.r + 2, b.r + 2, Math.PI * 0.95, Math.PI * 2.05, 40, 0.04, r), { w: 9, a: 0.92, ti: 0.05, to: 0.25, dry: 0.55, seed: 4220, bristles: 16 });
    stroke(ctx, arcPts(b.x, b.y + 22, b.r * 1.45, b.r * 0.72, Math.PI * 1.0, Math.PI * 1.32, 14, 0.04, r), { w: 6, a: 0.8, ti: 0.1, to: 0.6, dry: 0.5, seed: 4221, bristles: 9 });
    stroke(ctx, arcPts(b.x, b.y + 22, b.r * 1.45, b.r * 0.72, Math.PI * 1.68, Math.PI * 2.0, 14, 0.04, r), { w: 6, a: 0.8, ti: 0.1, to: 0.6, dry: 0.5, seed: 4222, bristles: 9 });
    // 眉、眼、嘴
    const ey = b.y - b.r * 0.38;
    for (const s of [-1, 1]) {
      const ex = b.x + s * 19 - 4;
      ctx.save();
      ctx.fillStyle = '#f8f1df';
      ctx.beginPath();
      ctx.moveTo(ex - 10, ey + s * 1);
      ctx.quadraticCurveTo(ex, ey - 7, ex + 10, ey - s * 3);
      ctx.quadraticCurveTo(ex, ey + 6, ex - 10, ey + s * 1);
      ctx.fill();
      ctx.fillStyle = `rgba(${INK},0.95)`;
      ctx.beginPath();
      ctx.arc(ex - 3, ey - 1, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      stroke(ctx, [[ex - 13 * s, ey - 13 + s * 4], [ex, ey - 10], [ex + 13 * s, ey - 15 - s * 2]].map(([x, y]) => [x, y + (s < 0 ? 0 : 0)]), {
        w: 7, a: 0.92, ti: 0.1, to: 0.7, dry: 0.35, seed: 4230 + s, bristles: 8,
      });
    }
    stroke(ctx, [[b.x - 24, b.y + 2], [b.x - 4, b.y + 12], [b.x + 22, b.y]], { w: 6, a: 0.92, ti: 0.1, to: 0.4, dry: 0.3, seed: 4240, bristles: 8 });
    ctx.save();
    ctx.fillStyle = '#f8f1df';
    for (const [dx, up] of [[-15, 1], [-6, 0], [6, 0], [15, 1]]) {
      ctx.beginPath();
      ctx.moveTo(b.x + dx - 3.5, b.y + 6 + (dx > 0 ? -dx * 0.15 : dx * 0.1));
      ctx.lineTo(b.x + dx + 3.5, b.y + 6 + (dx > 0 ? -dx * 0.15 : dx * 0.1));
      ctx.lineTo(b.x + dx, b.y + 6 + (up ? -9 : 9));
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    // 金泥王冠
    const cy = b.y - b.r - 4;
    const crown = [[b.x - 26, cy + 10], [b.x - 28, cy - 12], [b.x - 13, cy - 2], [b.x, cy - 20], [b.x + 13, cy - 2], [b.x + 28, cy - 12], [b.x + 26, cy + 10]];
    ctx.save();
    ctx.fillStyle = 'rgba(196,160,72,0.75)';
    ctx.beginPath();
    crown.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    stroke(ctx, crown.concat([crown[0]]), { w: 3.4, a: 0.9, ti: 0.02, to: 0.1, dry: 0.4, seed: 4250, bristles: 5 });
    splatter(ctx, b.x, cy - 14, 5, 6, 1.6, 0.8, 4251, '120,90,30');
  }

  // ---- 寶箱：墨線的漆箱 ----
  function chest(ctx, S) {
    const { x, y } = S.chest;
    wash(ctx, x + 2, y + 15, 20, { col: INK, a: 0.12, sx: 1.2, sy: 0.3, seed: 601 });
    wash(ctx, x, y + 2, 17, { col: INK, a: 0.55, sx: 1.05, sy: 0.75, seed: 602, rough: 0.05 });
    const r = 4;
    stroke(ctx, [[x - 19, y - 6], [x - 12, y - 14], [x + 12, y - 14], [x + 19, y - 6]], { w: 4, a: 0.9, ti: 0.05, to: 0.2, dry: 0.4, seed: 603, bristles: 5 });
    stroke(ctx, [[x - 19, y - 5], [x - 18, y + 14], [x + 18, y + 14], [x + 19, y - 5]], { w: 4.2, a: 0.9, ti: 0.05, to: 0.2, dry: 0.4, seed: 604, bristles: 5 });
    stroke(ctx, [[x - 20, y - 4], [x + 20, y - 4]], { w: 3.2, a: 0.85, ti: 0.05, to: 0.4, dry: 0.4, seed: 605, bristles: 4 });
    ctx.save();
    ctx.fillStyle = 'rgba(196,160,72,0.85)';
    ctx.fillRect(x - r, y - 7, r * 2, 9);
    ctx.fillStyle = `rgba(${INK},0.9)`;
    ctx.fillRect(x - 1, y - 4, 2, 4);
    ctx.restore();
    splatter(ctx, x + 22, y - 18, 3, 4, 1.4, 0.6, 606, '160,120,40');
  }

  // ---- 魂：顏料暈開的點，飛的拖一筆同色的刷痕 ----
  function souls(ctx, S) {
    S.souls.forEach((s, i) => {
      const pig = s.color < 0 ? GRAY_PIG : PIG[s.color];
      const col = rgb(pig.fill), rim = rgb(pig.rim);
      const rad = s.size * (s.color < 0 ? 1.05 : 1.35);
      if (s.flying) {
        stroke(ctx, [[s.x - s.vx * 34, s.y - s.vy * 34], [s.x - s.vx * 16, s.y - s.vy * 16], [s.x, s.y]], {
          w: rad * 1.7, a: s.color === 4 ? 0.85 : 0.55, col: s.color === 4 ? '255,255,255' : col, ti: 0.7, to: 0.05,
          dry: 0.8, dryAt: (t) => 1 - t, seed: 7000 + i, bristles: 6, body: 0.25,
        });
        if (s.color === 4) {
          stroke(ctx, [[s.x - s.vx * 26 + s.vy * 3, s.y - s.vy * 26 - s.vx * 3], [s.x + s.vy * 3, s.y - s.vx * 3]], {
            w: 1.4, a: 0.35, col: rim, ti: 0.6, to: 0.1, dry: 0.6, dryAt: (t) => 1 - t, seed: 7100 + i, bristles: 2,
          });
        }
      }
      // 外圈暈開
      wash(ctx, s.x, s.y, rad * 1.7, { col, a: s.color === 4 ? 0.5 : 0.16, seed: 7200 + i, rough: 0.35 });
      wash(ctx, s.x, s.y, rad, {
        col, a: s.color === 4 ? 1 : 0.88, center: s.color === 4 ? 1 : 0.7, seed: 7300 + i, rim, rimA: s.color === 4 ? 0.7 : 0.75, rimW: 1.3, rough: 0.2,
      });
    });
  }

  // ---- 落雷：黃色的筆觸；命中爆炸：黃色的圓相＋濺墨 ----
  function strike(ctx, S) {
    const b = S.bolt, sp = S.splash;
    const y = rgb(PIG[sp.color].fill), yr = rgb(PIG[sp.color].rim);
    wash(ctx, sp.x, sp.y, sp.r * 0.95, { col: y, a: 0.22, center: 0.4, seed: 801, rough: 0.25, rim: yr, rimA: 0.3, rimW: 1.5 });
    const rr = U.rng(802);
    stroke(ctx, arcPts(sp.x, sp.y, sp.r, sp.r, -1.2, -1.2 + Math.PI * 1.85, 48, 0.04, rr), { w: 9, a: 0.85, col: y, ti: 0.04, to: 0.5, dry: 0.55, seed: 803, bristles: 12 });
    stroke(ctx, arcPts(sp.x, sp.y, sp.r + 2, sp.r + 2, -0.9, -0.9 + Math.PI * 1.1, 30, 0.04, rr), { w: 2.2, a: 0.55, col: yr, ti: 0.1, to: 0.5, dry: 0.5, seed: 804, bristles: 3 });
    splatter(ctx, sp.x, sp.y, 14, sp.r * 1.25, 2.2, 0.7, 805, y);
    splatter(ctx, sp.x, sp.y, 8, sp.r * 1.1, 1.6, 0.55, 806);
    // 閃電：先一筆淡赭當影子，再兩層黃
    const pts = b.points;
    stroke(ctx, pts.map(([x, yy]) => [x + 3, yy + 1]), { w: 9, a: 0.5, col: yr, ti: 0.02, to: 0.12, dry: 0.55, seed: 810, bristles: 8, body: 0.3 });
    stroke(ctx, pts, { w: 12, a: 0.95, col: y, ti: 0.02, to: 0.15, dry: 0.45, seed: 811, bristles: 12 });
    stroke(ctx, pts.map(([x, yy]) => [x - 1, yy]), { w: 4, a: 0.9, col: '255,248,210', ti: 0.02, to: 0.2, dry: 0.5, seed: 812, bristles: 3, body: 0.6 });
  }

  // ---- 刀光：一大筆，從軌跡尾端起筆（乾、細）掃到刀身（濃、粗），蓋在怪上面 ----
  function slash(ctx, S) {
    const p = S.player, w = S.swing;
    const reach = 14 + w.blade + w.trail;
    const arc = [], edge = [];
    for (let i = 0; i <= 48; i++) {
      const t = i / 48;
      const a = w.from + (w.to - w.from) * t;
      const rad = reach - 6 - 12 * t;
      arc.push([p.x + Math.cos(a) * rad, p.y + Math.sin(a) * rad]);
      edge.push([p.x + Math.cos(a) * (reach - 1), p.y + Math.sin(a) * (reach - 1)]);
    }
    stroke(ctx, arc, {
      w: 30, a: 0.55, ti: 0.55, to: 0.04, dry: 0.6, dryAt: (t) => Math.pow(1 - t, 1.4), seed: 901, bristles: 26, body: 0.4,
      prof: (t) => 0.3 + 0.7 * t,
    });
    stroke(ctx, edge.slice(10), {
      w: 4, a: 0.8, ti: 0.5, to: 0.05, dry: 0.5, dryAt: (t) => 1 - t, seed: 902, bristles: 4, body: 0.5,
    });
  }

  // 被刀砍中的怪：刀光蓋上去之後，再補一層白，閃白才不會被墨吃掉
  function hitOnTop(ctx, S) {
    S.base.forEach((e, i) => {
      if (!e.hit) return;
      const g = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, e.r * 1.3);
      g.addColorStop(0, 'rgba(255,253,245,0.85)');
      g.addColorStop(0.7, 'rgba(255,253,245,0.6)');
      g.addColorStop(1, 'rgba(255,253,245,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r * 1.3, 0, Math.PI * 2);
      ctx.fill();
      const r = U.rng(1000 + i * 13);
      const a0 = -Math.PI * 0.95 + (r() - 0.5) * 0.8;
      stroke(ctx, arcPts(e.x, e.y, e.r, e.r, a0, a0 + Math.PI * 1.5, 14, 0.08, r), { w: 1.8, a: 0.75, dry: 0.5, seed: 1000 + i * 13 + 1, bristles: 3 });
      eyes(ctx, e, 1, false);
    });
  }

  // ---- 主角：戴斗笠的墨線武者，刀握在手上 ----
  function hero(ctx, S) {
    const p = S.player, w = S.swing;
    // 影子
    wash(ctx, p.x + 1, p.y + 16, 12, { col: INK, a: 0.15, sx: 1.2, sy: 0.35, seed: 903 });
    // 身體：披風往後飄
    const fx = Math.cos(p.face) < 0 ? -1 : 1;
    const robe = [[p.x - 2, p.y - 6], [p.x - 11 * fx, p.y + 5], [p.x - 9 * fx, p.y + 15], [p.x + 6 * fx, p.y + 14], [p.x + 5 * fx, p.y - 4]];
    ctx.save();
    ctx.fillStyle = `rgba(${INK},0.28)`;
    ctx.beginPath();
    robe.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    stroke(ctx, [[p.x - 1, p.y - 6], [p.x - 8 * fx, p.y + 3], [p.x - 14 * fx, p.y + 9], [p.x - 20 * fx, p.y + 11]], { w: 5.5, a: 0.9, ti: 0.05, to: 0.6, dry: 0.5, seed: 904, bristles: 6 });
    stroke(ctx, [[p.x + 3 * fx, p.y - 4], [p.x + 5 * fx, p.y + 6], [p.x + 4 * fx, p.y + 14]], { w: 5, a: 0.9, ti: 0.05, to: 0.5, dry: 0.35, seed: 905, bristles: 6 });
    stroke(ctx, [[p.x - 6 * fx, p.y + 13], [p.x - 8 * fx, p.y + 17]], { w: 3, a: 0.9, ti: 0.1, to: 0.4, dry: 0.2, seed: 906, bristles: 3 });
    stroke(ctx, [[p.x + 3 * fx, p.y + 13], [p.x + 5 * fx, p.y + 17]], { w: 3, a: 0.9, ti: 0.1, to: 0.4, dry: 0.2, seed: 907, bristles: 3 });
    // 拿刀的手臂
    stroke(ctx, [[p.x + 2, p.y - 3], [(p.x + w.hx) / 2 + 1, (p.y + w.hy) / 2 - 3], [w.hx, w.hy]], { w: 3.4, a: 0.95, ti: 0.1, to: 0.2, dry: 0.2, seed: 908, bristles: 3 });
    // 刀：細而利的一筆
    const ca = Math.cos(w.angle), sa = Math.sin(w.angle);
    const ex = w.hx + ca * w.blade, ey = w.hy + sa * w.blade;
    stroke(ctx, [[w.hx - ca * 5, w.hy - sa * 5], [w.hx + ca * 3, w.hy + sa * 3]], { w: 4, a: 0.95, ti: 0.05, to: 0.05, dry: 0.1, seed: 909, bristles: 3 });
    stroke(ctx, [[w.hx + ca * 3, w.hy + sa * 3], [ex - sa * 1.5, ey + ca * 1.5]], { w: 2.6, a: 0.95, ti: 0.02, to: 0.6, dry: 0.15, seed: 910, bristles: 2, body: 0.9 });
    ctx.save();
    ctx.fillStyle = `rgba(${INK},0.95)`;
    ctx.beginPath();
    ctx.ellipse(w.hx + ca * 3, w.hy + sa * 3, 1.6, 3.6, w.angle, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // 頭與斗笠
    wash(ctx, p.x, p.y - 9, 4.5, { col: INK, a: 0.5, seed: 911 });
    ctx.save();
    ctx.fillStyle = `rgba(${INK},0.82)`;
    ctx.beginPath();
    ctx.moveTo(p.x - 17, p.y - 9);
    ctx.quadraticCurveTo(p.x - 6, p.y - 17, p.x + 1, p.y - 21);
    ctx.quadraticCurveTo(p.x + 7, p.y - 17, p.x + 17, p.y - 9);
    ctx.quadraticCurveTo(p.x, p.y - 6, p.x - 17, p.y - 9);
    ctx.fill();
    ctx.restore();
    stroke(ctx, [[p.x - 20, p.y - 8], [p.x - 4, p.y - 7], [p.x + 20, p.y - 9]], { w: 4.2, a: 0.95, ti: 0.1, to: 0.35, dry: 0.5, seed: 912, bristles: 6 });
    stroke(ctx, [[p.x - 10, p.y - 13], [p.x + 1, p.y - 21]], { w: 2, a: 0.4, ti: 0.1, to: 0.6, dry: 0.6, seed: 913, bristles: 2, col: '255,250,235' });
  }

  // ---- 傷害數字：毛筆字；暴擊大一號，底下一撇朱 ----
  function numbers(ctx, S) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    S.numbers.forEach((n, i) => {
      if (n.crit) {
        stroke(ctx, [[n.x - 30, n.y + 6], [n.x - 4, n.y + 2], [n.x + 34, n.y - 6]], {
          w: 9, a: 0.85, col: rgb(PIG[0].fill), ti: 0.05, to: 0.6, dry: 0.6, seed: 1500 + i, bristles: 9,
        });
        ctx.font = `400 34px ${BRUSH_FONT}`;
      } else {
        ctx.font = `400 21px ${BRUSH_FONT}`;
      }
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(240,232,212,0.85)';
      ctx.lineWidth = n.crit ? 6 : 4;
      ctx.strokeText(n.text, n.x, n.y);
      ctx.shadowColor = `rgba(${INK},0.4)`;
      ctx.shadowBlur = 2;
      ctx.fillStyle = `rgba(${INK},0.95)`;
      ctx.fillText(n.text, n.x, n.y);
      ctx.shadowBlur = 0;
    });
    ctx.restore();
  }

  // ---- HUD：毛筆字與朱印 ----
  function seal(ctx, x, y, size, chars) {
    const r = U.rng(1601);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.04);
    ctx.fillStyle = 'rgba(200,52,36,0.92)';
    ctx.beginPath();
    const n = 24;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      let px, py;
      if (t < 0.25) { px = -1 + t * 8; py = -1; }
      else if (t < 0.5) { px = 1; py = -1 + (t - 0.25) * 8; }
      else if (t < 0.75) { px = 1 - (t - 0.5) * 8; py = 1; }
      else { px = -1; py = 1 - (t - 0.75) * 8; }
      ctx.lineTo(px * size / 2 + (r() - 0.5) * 1.6, py * size / 2 + (r() - 0.5) * 1.6);
    }
    ctx.closePath();
    ctx.fill();
    // 印泥沒沾滿的地方
    ctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = `rgba(0,0,0,${0.3 + r() * 0.5})`;
      ctx.beginPath();
      ctx.arc((r() - 0.5) * size, (r() - 0.5) * size, 0.5 + r() * 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = 'rgba(246,238,220,0.95)';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(-size / 2 + 3, -size / 2 + 3, size - 6, size - 6);
    ctx.fillStyle = 'rgba(246,238,220,0.97)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `400 ${Math.round(size * 0.4)}px ${BRUSH_FONT}`;
    chars.forEach((c, i) => ctx.fillText(c, 0, (i - (chars.length - 1) / 2) * size * 0.4));
    ctx.restore();
  }
  function hud(ctx, S) {
    const H = U.HUD, h = S.hud;
    // 血條：一筆淡墨當底，上面一筆朱
    const y0 = H.hp.y + H.hp.h / 2;
    stroke(ctx, [[H.hp.x, y0], [H.hp.x + H.hp.w, y0 - 1]], { w: 22, a: 0.22, ti: 0.02, to: 0.08, dry: 0.5, seed: 1701, bristles: 16, body: 0.5 });
    const fw = H.hp.w * (h.hp / h.maxHp);
    stroke(ctx, [[H.hp.x + 2, y0], [H.hp.x + fw, y0 - 1]], { w: 17, a: 0.9, col: '198,50,34', ti: 0.03, to: 0.12, dry: 0.5, seed: 1702, bristles: 14, body: 0.6 });
    ctx.save();
    ctx.font = `400 15px ${BRUSH_FONT}`;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(250,244,230,0.97)';
    ctx.fillText(`${h.hp}／${h.maxHp}`, H.hp.x + 10, y0 + 1);
    ctx.restore();
    // 經驗：一條細墨線
    stroke(ctx, [[H.xp.x, H.xp.y + 3], [H.xp.x + H.xp.w, H.xp.y + 3]], { w: 4, a: 0.2, ti: 0.02, to: 0.1, dry: 0.4, seed: 1703, bristles: 4 });
    stroke(ctx, [[H.xp.x, H.xp.y + 3], [H.xp.x + H.xp.w * h.xp, H.xp.y + 3]], { w: 4, a: 0.85, ti: 0.05, to: 0.3, dry: 0.4, seed: 1704, bristles: 4 });
    // 等級：朱印
    seal(ctx, H.lv.x + 18, H.lv.y - 6, 36, ['十', '八']);
    ctx.save();
    ctx.font = `400 13px ${BRUSH_FONT}`;
    ctx.fillStyle = `rgba(${INK},0.75)`;
    ctx.textBaseline = 'middle';
    ctx.fillText('級', H.lv.x + 40, H.lv.y + 6);
    // 時間
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.font = `400 38px ${BRUSH_FONT}`;
    // 墨在紙上暈開一點
    ctx.shadowColor = `rgba(${INK},0.45)`;
    ctx.shadowBlur = 3;
    ctx.fillStyle = `rgba(${INK},0.93)`;
    ctx.fillText(h.time, H.time.x, H.time.y + 12);
    ctx.shadowBlur = 0;
    ctx.font = `400 16px ${BRUSH_FONT}`;
    ctx.fillStyle = `rgba(${INK},0.62)`;
    ctx.fillText(h.label, H.sub.x, H.sub.y + 10);
    ctx.restore();
    // 五色存量：一張淺紙條，上面點五個顏料
    const st = H.stock;
    ctx.save();
    ctx.fillStyle = 'rgba(80,60,30,0.12)';
    ctx.fillRect(st.x + 3, st.y + 4, st.w, st.h);
    ctx.fillStyle = 'rgba(248,242,226,0.92)';
    ctx.beginPath();
    const rr = U.rng(1705);
    ctx.moveTo(st.x, st.y);
    for (let x = st.x; x <= st.x + st.w; x += 6) ctx.lineTo(x, st.y + (rr() - 0.5) * 1.6);
    for (let y = st.y; y <= st.y + st.h; y += 6) ctx.lineTo(st.x + st.w + (rr() - 0.5) * 1.6, y);
    for (let x = st.x + st.w; x >= st.x; x -= 6) ctx.lineTo(x, st.y + st.h + (rr() - 0.5) * 2.2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    stroke(ctx, [[st.x - 2, st.y + 1], [st.x + st.w + 2, st.y]], { w: 2.4, a: 0.5, ti: 0.05, to: 0.3, dry: 0.5, seed: 1706, bristles: 3 });
    const colW = st.w / 5;
    h.stock.forEach((n, i) => {
      const cx = st.x + colW * (i + 0.5);
      const pig = PIG[i];
      wash(ctx, cx, st.y + 20, 8.5, { col: rgb(pig.fill), a: 0.95, center: 0.7, seed: 1710 + i, rim: rgb(pig.rim), rimA: 0.8, rimW: 1.3, rough: 0.2 });
      ctx.save();
      ctx.font = `400 16px ${BRUSH_FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = `rgba(${INK},0.9)`;
      ctx.fillText(String(n), cx, st.y + 50);
      ctx.restore();
    });
  }

  window.INK = {
    BRUSH_FONT, PAPER, INK, PIG, GRAY_PIG, rgb,
    stroke, arcPts, wash, splatter, paper, groundMarks, route, eyes, imp, enemies, boss, chest, souls,
    slash, hitOnTop, strike, hero, numbers, seal, hud,
  };
})();
