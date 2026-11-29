// 共用的小工具：亂數與 HUD 的擺放位置（從 style-refs 的 scene.js 抽出；試玩版沒有固定的場景資料）
(function () {
  'use strict';
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // HUD 的位置跟靜態圖一樣（1152×648 的畫面座標）
  const HUD = {
    hp: { x: 16, y: 16, w: 240, h: 20 },
    xp: { x: 16, y: 40, w: 240, h: 6 },
    lv: { x: 268, y: 34 },
    time: { x: 576, y: 34 },
    sub: { x: 576, y: 56 },
    stock: { x: 934, y: 14, w: 202, h: 60 },
  };
  window.SCENE_UTIL = { rng, HUD, onRoute: () => ({ x: 0, y: 0 }) };
})();
