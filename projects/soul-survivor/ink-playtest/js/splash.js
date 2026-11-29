// 潑墨的十種畫法（給 operator 挑方向用）。共同點：整體接近正圓（判定半徑 R），沒有輪廓線，
// 形體靠墨在濕紙上滲開的濃淡來表現。墨先畫在一張透明的圖層上（可以模糊、可以被紙紋挖掉），再蓋到紙上。
(function () {
  'use strict';
  const U = window.SCENE_UTIL;
  const K = window.INK;
  const INKC = K.INK;
  const TAU = Math.PI * 2;

  function mk(size) { const cv = document.createElement('canvas'); cv.width = cv.height = size; return cv; }
  // 接近圓的不規則形：幾個正弦諧波，rough 越小越圓
  function blob(L, x, y, rad, rough, seed, sx, sy) {
    const r = U.rng(seed);
    const harm = [2, 3, 4, 5, 7, 9].map((k) => ({ k, ph: r() * TAU, amp: rough * (0.5 + r()) / Math.sqrt(k) }));
    L.beginPath();
    for (let i = 0; i <= 144; i++) {
      const a = (i / 144) * TAU;
      let m = 1;
      harm.forEach((h) => (m += h.amp * Math.sin(h.k * a + h.ph)));
      const px = x + Math.cos(a) * rad * m * (sx || 1), py = y + Math.sin(a) * rad * m * (sy || 1);
      if (i) L.lineTo(px, py); else L.moveTo(px, py);
    }
    L.closePath();
  }
  function radial(L, x, y, rad, stops) {
    const g = L.createRadialGradient(x, y, 0, x, y, rad);
    stops.forEach(([t, a]) => g.addColorStop(t, `rgba(${INKC},${a})`));
    return g;
  }
  function fillBlob(L, x, y, rad, rough, seed, style, blur) {
    L.save();
    if (blur) L.filter = `blur(${blur}px)`;
    blob(L, x, y, rad, rough, seed);
    L.fillStyle = style;
    L.fill();
    L.restore();
  }
  function tide(L, x, y, rad, rough, seed, w, a, blur) {
    L.save();
    if (blur) L.filter = `blur(${blur}px)`;
    blob(L, x, y, rad, rough, seed);
    L.strokeStyle = `rgba(${INKC},${a})`;
    L.lineWidth = w;
    L.stroke();
    L.restore();
  }
  // 宣紙吸墨不均：在墨層上挖掉細點與短纖維
  function grain(L, cx, cy, R, seed, amt) {
    const r = U.rng(seed);
    L.save();
    L.globalCompositeOperation = 'destination-out';
    const n = Math.round(R * R * 0.3 * amt);
    for (let i = 0; i < n; i++) {
      const a = r() * TAU, d = Math.sqrt(r()) * R * 1.35;
      L.fillStyle = `rgba(0,0,0,${0.06 + r() * 0.2})`;
      L.fillRect(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 1 + r() * 1.3, 1 + r() * 1.3);
    }
    const m = Math.round(R * 1.4 * amt);
    for (let i = 0; i < m; i++) {
      const a = r() * TAU, d = Math.sqrt(r()) * R * 1.3, ang = r() * Math.PI, l = 3 + r() * 10;
      const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
      L.strokeStyle = `rgba(0,0,0,${0.05 + r() * 0.12})`;
      L.lineWidth = 0.6 + r() * 0.7;
      L.beginPath(); L.moveTo(x, y); L.lineTo(x + Math.cos(ang) * l, y + Math.sin(ang) * l); L.stroke();
    }
    L.restore();
  }
  // 毛邊：墨沿著紙的纖維往外滲
  function fibers(L, cx, cy, R0, seed, n, maxLen, alpha) {
    const r = U.rng(seed);
    // 有的地方滲得多、有的地方幾乎沒滲：用幾個諧波決定每個角度的濃度
    const ph = [r() * TAU, r() * TAU, r() * TAU];
    const dens = (a) => Math.max(0, 0.35 + 0.45 * Math.sin(2 * a + ph[0]) + 0.3 * Math.sin(3 * a + ph[1]) + 0.2 * Math.sin(5 * a + ph[2]));
    L.save();
    L.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const a = r() * TAU;
      if (r() > dens(a)) continue;
      const d0 = R0 * (0.94 + r() * 0.08);
      const len = maxLen * Math.pow(r(), 1.8);
      const ang = a + (r() - 0.5) * 1.1;
      const x = cx + Math.cos(a) * d0, y = cy + Math.sin(a) * d0;
      const bend = (r() - 0.5) * 0.6;
      L.strokeStyle = `rgba(${INKC},${alpha * (0.4 + r() * 0.6)})`;
      L.lineWidth = 0.5 + r() * 0.8;
      L.beginPath();
      L.moveTo(x, y);
      L.quadraticCurveTo(x + Math.cos(ang) * len * 0.5, y + Math.sin(ang) * len * 0.5, x + Math.cos(ang + bend) * len, y + Math.sin(ang + bend) * len);
      L.stroke();
    }
    L.restore();
  }

  const V = [];
  // 1 濃淡同心：中心濃、往外一圈圈變淡，邊緣柔
  V.push({ name: '濃淡同心', note: '中心濃，往外一圈圈變淡，邊緣柔和地暈開。最直接的「一攤墨」。', draw(L, c, R, seed) {
    fillBlob(L, c, c, R, 0.006, seed, radial(L, c, c, R * 1.04, [[0, 0.9], [0.35, 0.76], [0.7, 0.44], [0.92, 0.2], [1, 0]]), 2.5);
    grain(L, c, c, R, seed + 1, 0.6);
  } });
  // 2 毛邊墨暈：墨池邊緣沿紙纖維往外滲出細毛
  V.push({ name: '毛邊墨暈', note: '一攤濃淡均勻的墨，邊緣沿著宣紙的纖維滲出一圈細毛。', draw(L, c, R, seed) {
    fillBlob(L, c, c, R * 1.03, 0.006, seed + 2, `rgba(${INKC},0.07)`, 4);
    fillBlob(L, c, c, R * 0.92, 0.006, seed, radial(L, c, c, R * 0.94, [[0, 0.84], [0.6, 0.66], [1, 0.42]]), 1.6);
    fibers(L, c, c, R * 0.9, seed + 3, 1100, R * 0.16, 0.22);
    grain(L, c, c, R, seed + 1, 0.5);
  } });
  // 3 水漬圈：裡面淡、乾掉的邊緣一圈深（水跡線）
  V.push({ name: '水漬圈', note: '裡面是淡墨，邊緣墨被水推過去乾成一圈深色的水跡線。邊界最清楚，等於直接畫出判定範圍。', draw(L, c, R, seed) {
    fillBlob(L, c, c, R * 1.05, 0.006, seed + 4, `rgba(${INKC},0.05)`, 5);
    fillBlob(L, c, c, R, 0.006, seed, `rgba(${INKC},0.22)`, 1.5);
    const r = U.rng(seed + 5);
    for (let i = 0; i < 6; i++) { const a = r() * TAU, d = r() * R * 0.55; fillBlob(L, c + Math.cos(a) * d, c + Math.sin(a) * d, R * (0.15 + r() * 0.2), 0.2, seed + 10 + i, `rgba(${INKC},0.06)`, 6); }
    tide(L, c, c, R, 0.006, seed, 3.2, 0.62, 1);
    tide(L, c, c, R * 0.97, 0.006, seed, 6, 0.12, 2.5);
    grain(L, c, c, R, seed + 1, 0.5);
  } });
  // 4 破墨：淡墨還濕時滴進濃墨，裡面一團團絨絨的深色
  V.push({ name: '破墨', note: '先一攤淡墨，還濕的時候滴進濃墨，裡面暈出一團團絨絨的深色。', draw(L, c, R, seed) {
    fillBlob(L, c, c, R, 0.006, seed, radial(L, c, c, R * 1.02, [[0, 0.36], [0.8, 0.3], [1, 0.16]]), 2);
    const r = U.rng(seed + 6);
    for (let i = 0; i < 7; i++) {
      const a = r() * TAU, d = Math.sqrt(r()) * R * 0.55, rr = R * (0.16 + r() * 0.2);
      fillBlob(L, c + Math.cos(a) * d, c + Math.sin(a) * d, rr, 0.25, seed + 20 + i, radial(L, c + Math.cos(a) * d, c + Math.sin(a) * d, rr * 1.2, [[0, 0.55 + r() * 0.3], [1, 0]]), 4 + r() * 4);
    }
    tide(L, c, c, R, 0.006, seed, 1.6, 0.3, 1);
    grain(L, c, c, R, seed + 1, 0.7);
  } });
  // 5 積墨：三層深淺不同、微微錯開的墨疊起來
  V.push({ name: '積墨', note: '三層深淺不同的墨微微錯開疊在一起，每層各留一圈淡淡的邊，看得出層次。', draw(L, c, R, seed) {
    const r = U.rng(seed + 7);
    [[0.98, 0.2], [0.86, 0.3], [0.68, 0.45]].forEach(([k, a], i) => {
      const ang = r() * TAU, off = R * 0.1 * i;
      const x = c + Math.cos(ang) * off, y = c + Math.sin(ang) * off;
      fillBlob(L, x, y, R * k, 0.007, seed + 30 + i, `rgba(${INKC},${a})`, 1.5);
      tide(L, x, y, R * k, 0.007, seed + 30 + i, 1.4, 0.3, 0.8);
    });
    grain(L, c, c, R, seed + 1, 0.6);
  } });
  // 6 回流花：水往外推，墨池裡留下幾朵淡色、邊緣皺皺的花
  V.push({ name: '回流花', note: '墨池裡水往外推，留下幾朵淡色、邊緣皺皺的水花（水彩的「回流」）。', draw(L, c, R, seed) {
    fillBlob(L, c, c, R, 0.006, seed, radial(L, c, c, R * 1.02, [[0, 0.62], [0.8, 0.55], [1, 0.4]]), 1.5);
    const r = U.rng(seed + 8);
    for (let i = 0; i < 6; i++) {
      const a = r() * TAU, d = Math.sqrt(r()) * R * 0.6, rr = R * (0.12 + r() * 0.13);
      const x = c + Math.cos(a) * d, y = c + Math.sin(a) * d;
      L.save();
      L.globalCompositeOperation = 'destination-out';
      L.filter = 'blur(4px)';
      blob(L, x, y, rr, 0.18, seed + 40 + i);
      L.fillStyle = 'rgba(0,0,0,0.32)';
      L.fill();
      L.restore();
      tide(L, x, y, rr * 1.04, 0.18, seed + 40 + i, 1.4, 0.26, 1);
    }
    tide(L, c, c, R, 0.006, seed, 2, 0.4, 1);
    grain(L, c, c, R, seed + 1, 0.6);
  } });
  // 7 偏心墨池：墨往砸下的那一側積，另一側淡
  V.push({ name: '偏心墨池', note: '輪廓是圓的，墨往砸下的那一側積得深、另一側淡，看得出這一下從哪裡來。', draw(L, c, R, seed, dir) {
    const d = dir == null ? -2.3 : dir;
    fillBlob(L, c, c, R, 0.006, seed, radial(L, c, c, R * 1.02, [[0, 0.32], [1, 0.22]]), 1.5);
    L.save();
    L.filter = 'blur(2px)';
    blob(L, c, c, R, 0.006, seed);
    const g = L.createLinearGradient(c + Math.cos(d) * R, c + Math.sin(d) * R, c - Math.cos(d) * R, c - Math.sin(d) * R);
    g.addColorStop(0, `rgba(${INKC},0)`);
    g.addColorStop(0.5, `rgba(${INKC},0.2)`);
    g.addColorStop(1, `rgba(${INKC},0.62)`);
    L.fillStyle = g;
    L.fill();
    L.restore();
    tide(L, c, c, R, 0.006, seed, 2.2, 0.38, 1);
    grain(L, c, c, R, seed + 1, 0.6);
  } });
  // 8 墨滴環：一攤圓墨，邊緣濺出一圈短短的圓墨滴（不是長刺）
  V.push({ name: '墨滴環', note: '一攤圓墨，邊緣濺出一圈短短的圓形墨滴，有「砸下去」的衝擊，但不是往外刺的尖角。', draw(L, c, R, seed) {
    fillBlob(L, c, c, R * 0.84, 0.006, seed, radial(L, c, c, R * 0.88, [[0, 0.85], [0.6, 0.66], [1, 0.35]]), 1.8);
    const r = U.rng(seed + 9);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU + (r() - 0.5) * 0.3, d = R * (0.9 + r() * 0.22), s = 2 + r() * 5;
      L.save();
      L.filter = 'blur(0.6px)';
      L.translate(c + Math.cos(a) * d, c + Math.sin(a) * d);
      L.rotate(a);
      L.fillStyle = `rgba(${INKC},${0.6 + r() * 0.3})`;
      L.beginPath(); L.ellipse(0, 0, s * (1 + r() * 0.8), s, 0, 0, TAU); L.fill();
      L.restore();
    }
    grain(L, c, c, R, seed + 1, 0.6);
  } });
  // 9 圓相飛白：濕墨的核心，外面一筆乾筆的圓（像禪畫的圓相）
  V.push({ name: '圓相飛白', note: '中間一團濕墨，外面一筆帶飛白的乾筆圓（禪畫的圓相）。圓的那一筆就是判定範圍。', post: true, draw(L, c, R, seed) {
    fillBlob(L, c, c, R * 0.62, 0.008, seed, radial(L, c, c, R * 0.66, [[0, 0.85], [0.7, 0.6], [1, 0]]), 3);
    fillBlob(L, c, c, R * 0.95, 0.006, seed + 2, `rgba(${INKC},0.08)`, 4);
    grain(L, c, c, R * 0.7, seed + 1, 0.6);
  }, after(ctx, cx, cy, R, seed) {
    const r = U.rng(seed + 50);
    const a0 = -2.4 + r() * 0.4;
    K.stroke(ctx, K.arcPts(cx, cy, R * 0.94, R * 0.94, a0, a0 + TAU * 0.92, 90, 0.015, r), { w: 13, a: 0.9, ti: 0.04, to: 0.45, dry: 0.75, seed: seed + 51, bristles: 18 });
  } });
  // 10 霧化：很淡、很軟，像從霧裡浮出來
  V.push({ name: '霧化', note: '整攤都很淡、邊緣很軟，像從霧裡浮出來。最安靜，連續砸很多下也不會把畫面染黑。', draw(L, c, R, seed) {
    fillBlob(L, c, c, R * 1.05, 0.007, seed, radial(L, c, c, R * 1.08, [[0, 0.55], [0.5, 0.38], [0.85, 0.14], [1, 0]]), 9);
    fillBlob(L, c, c, R * 0.42, 0.1, seed + 3, radial(L, c, c, R * 0.46, [[0, 0.5], [1, 0]]), 5);
    grain(L, c, c, R, seed + 1, 0.3);
  } });

  // 在 (x, y) 畫第 i 種，判定半徑 R
  function splash(ctx, i, x, y, R, seed, dir) {
    const v = V[i];
    const size = Math.ceil(R * 3.4);
    const L0 = mk(size), L = L0.getContext('2d');
    const c = size / 2;
    v.draw(L, c, R, seed, dir);
    ctx.drawImage(L0, x - c, y - c);
    if (v.after) v.after(ctx, x, y, R, seed);
  }
  window.SPLASH = { V, splash };
})();
