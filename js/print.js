/* 印刷用：答えを、国税庁の様式（令和9年分・白紙）のマス目の位置に印字するための部品。
 * 座標は regions.js と同じ「幅1024・高さ724」の仮想座標（A4 よこ 297×210mm 全体）。
 * 1 単位 = 約 0.29mm。位置は、様式の白紙PDFの文字・□・罫線を測って決めた値です。
 * このファイルは画面（DOM）にさわりません。マーク（印字する物）の一覧を作り、SVG の文字列にします。 */
(function (root) {
  'use strict';
  var W = 1024, H = 724;
  var MM = 297 / W; // 1単位が何mmか
  var FONT = 'Tehon, "Hiragino Mincho ProN", "Yu Mincho", serif';

  // ---- 生年月日（元号を○で囲み、年・月・日の数字を入れる）----
  function eraAB(y1, y2) {
    return { 明: [315.2, y1], 大: [329.1, y1], 昭: [315.2, y2], 平: [328.9, y2] };
  }
  function ab(eraY1, eraY2, mid) {
    return { era: eraAB(eraY1, eraY2), r: 4.6, yr: 346.5, mo: 382.3, dy: 417.0, y: mid, size: 11 };
  }
  var DATE = {
    head: { era: { 明: [708.5, 45.0], 大: [721.3, 45.9], 昭: [733.2, 45.0], 平: [708.7, 50.9], 令: [721.1, 51.8] }, r: 4.0, yr: 750.5, mo: 787.4, dy: 823.0, y: 48.4, size: 10, cell: 'birth' },
    A: ab(226.0, 234.3, 230.2),
    B1: ab(274.8, 283.2, 279.0),
    B2: ab(322.8, 331.6, 327.2),
    B3: ab(371.3, 379.6, 375.45),
    B4: ab(420.2, 428.5, 424.35),
    D1: { era: { 明: [281.7, 544.4], 大: [294.7, 544.4], 昭: [307.8, 544.5], 平: [281.7, 552.8], 令: [294.7, 552.7] }, r: 4.4, yr: 317.4, mo: 339.1, dy: 360.3, y: 548.4, size: 8.5 },
    D2: { era: { 明: [281.7, 563.9], 大: [294.7, 563.8], 昭: [307.8, 563.9], 平: [281.7, 572.2], 令: [294.7, 572.1] }, r: 4.4, yr: 317.4, mo: 339.1, dy: 360.3, y: 568.6, size: 8.5 },
    K1: { era: { 平: [445.3, 622.9], 令: [445.1, 633.4] }, r: 4.4, yr: 454.7, mo: 475.2, dy: 496.2, y: 627.75, size: 9 },
    K2: { era: { 平: [445.3, 647.1], 令: [445.1, 658.0] }, r: 4.4, yr: 454.7, mo: 475.2, dy: 496.2, y: 652.4, size: 9 }
  };

  // ---- 続柄（文字）----
  var REL = {
    hrel: { x: 776.5, y: 93.0, w: 140, size: 12, cell: 'hrel' },
    B1: { x: 276.7, y: 278.65, w: 58, size: 11 }, B2: { x: 276.7, y: 327.0, w: 58, size: 11 },
    B3: { x: 276.7, y: 375.4, w: 58, size: 11 }, B4: { x: 276.7, y: 424.0, w: 58, size: 11 },
    D1: { x: 253.7, y: 548.4, w: 42, size: 9 }, D2: { x: 253.7, y: 568.6, w: 42, size: 9 },
    D1o: { x: 672.4, y: 548.4, w: 42, size: 9, cell: 'D1.owner' }, D2o: { x: 672.4, y: 568.6, w: 42, size: 9, cell: 'D2.owner' },
    K1: { x: 427.7, y: 628.05, w: 22, size: 9.5 }, K2: { x: 427.7, y: 652.35, w: 22, size: 9.5 }
  };

  // ---- 所得の見積額（円の左に右そろえで）----
  var INC = {
    A: { x: 557.5, y: 233.95, w: 49 }, B1: { x: 557.5, y: 282.6, w: 49 }, B2: { x: 557.5, y: 331.0, w: 49 },
    B3: { x: 557.5, y: 379.5, w: 49 }, B4: { x: 557.5, y: 427.95, w: 49 },
    K1: { x: 819.5, y: 630.75, w: 46 }, K2: { x: 819.5, y: 655.2, w: 46 }
  };

  // ---- ✓（四角の中）と ○ ----
  var CHK = {};
  var CAT_X = 440.8, CAT_Y = { B1: [249.6, 259.2, 273.5, 283.4], B2: [298.0, 307.7, 322.0, 331.6], B3: [346.5, 356.1, 370.4, 380.1], B4: [394.9, 404.6, 418.6, 428.5] };
  var NR_X = 577.5, NR_Y = { B1: [245.3, 253.2, 261.5, 269.7], B2: [293.8, 301.8, 310.0, 318.2], B3: [342.3, 350.3, 358.5, 366.6], B4: [390.7, 398.7, 406.9, 415.1] };
  ['B1', 'B2', 'B3', 'B4'].forEach(function (k) {
    ['dokyo', 'sonota', 'tokuteiFuyo', 'tokutei'].forEach(function (n, i) { CHK[k + '.' + n] = { x: CAT_X, y: CAT_Y[k][i], cell: k + '.cat' }; });
    ['n16', 'study', 'dis', 'n38'].forEach(function (n, i) { CHK[k + '.nr.' + n] = { x: NR_X, y: NR_Y[k][i], cell: k + '.nonres' }; });
  });
  CHK['C.dis'] = { x: 129.9, y: 446.7, cell: 'C.dis' };
  CHK['C.kafu'] = { x: 372.8, y: 446.7, cell: 'C.misc' };
  CHK['C.hitori'] = { x: 372.8, y: 466.5, cell: 'C.misc' };
  CHK['C.kinro'] = { x: 372.8, y: 486.1, cell: 'C.misc' };
  var CROW_Y = { gen: 462.9, spec: 479.2, same: 495.6 };
  Object.keys(CROW_Y).forEach(function (r) {
    CHK['C.' + r + '.me'] = { x: 253.9, y: CROW_Y[r], cell: 'C.dis' };
    CHK['C.' + r + '.sp'] = { x: 298.6, y: CROW_Y[r], cell: 'C.dis' };
    CHK['C.' + r + '.dep'] = { x: 328.6, y: CROW_Y[r], cell: 'C.dis' };
  });
  var COUNT = {};
  Object.keys(CROW_Y).forEach(function (r) { COUNT['C.' + r + '.dep'] = { x: 348.5, y: CROW_Y[r], w: 12, size: 9, cell: 'C.dis' }; });

  var CIRC = {
    'sp.yes': { x: 814.3, y: 123.0, r: 5, cell: 'sp' },
    'sp.no': { x: 833.4, y: 122.8, r: 5, cell: 'sp' },
    'A.nonres': { x: 585.0, y: 214.3, r: 6, cell: 'A.nonres' },
    'K1.foreign': { x: 724.5, y: 628.05, r: 7, cell: 'K1.foreign' },
    'K2.foreign': { x: 724.5, y: 652.35, r: 7, cell: 'K2.foreign' }
  };

  // ✓ の形（□の中心からの相対位置）。□の一辺は約7なので、はみ出さない大きさ
  var TICK = [[-2.9, 0.3], [-1.0, 2.8], [3.3, -2.9]];
  var NUM_W = 0.57; // 数字1つの幅（文字の大きさに対する割合）
  function estW(s, size) {
    var w = 0;
    for (var i = 0; i < s.length; i++) w += (s.charCodeAt(i) < 0x80 ? (s.charAt(i) === ',' ? 0.31 : NUM_W) : 1) * size;
    return w;
  }
  function fitSize(s, size, maxW) {
    var w = estW(s, size);
    return w > maxW ? size * maxW / w : size;
  }
  function textMark(id, s, x, y, size, maxW, cell, anchor) {
    size = fitSize(s, size, maxW);
    return { t: 'text', id: id, s: s, x: x, y: y, size: size, w: estW(s, size), h: size, anchor: anchor || 'middle', cell: cell };
  }
  function pad2(n) { return String(n); }

  // items → marks。置けないもの（様式にその選択肢がない等）は unplaced に入れる。
  function marks(items) {
    var out = [], unplaced = [];
    (items || []).forEach(function (it) {
      var d, m;
      if (it.k === 'date') {
        d = DATE[it.ctx];
        var w = it.wareki;
        if (!d || !w || !d.era[w.era]) { unplaced.push(it); return; }
        var cell = d.cell || (it.ctx + '.birth');
        out.push({ t: 'circle', id: it.ctx + '.era', x: d.era[w.era][0], y: d.era[w.era][1], r: d.r, cell: cell });
        out.push(textMark(it.ctx + '.yr', pad2(w.y), d.yr, d.y, d.size, 12 * d.size / 11 + 1, cell));
        out.push(textMark(it.ctx + '.mo', pad2(w.m), d.mo, d.y, d.size, 10.5 * d.size / 11 + 0.5, cell));
        out.push(textMark(it.ctx + '.dy', pad2(w.d), d.dy, d.y, d.size, 12 * d.size / 11 + 1, cell));
      } else if (it.k === 'rel') {
        d = REL[it.ctx];
        if (!d || !it.text) { unplaced.push(it); return; }
        out.push(textMark('rel.' + it.ctx, it.text, d.x, d.y, d.size, d.w, d.cell || (it.ctx + '.rel')));
      } else if (it.k === 'inc') {
        d = INC[it.ctx];
        if (!d || it.yen == null) { unplaced.push(it); return; }
        var s = String(it.yen).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
        out.push(textMark('inc.' + it.ctx, s, d.x, d.y, 10.5, d.w, it.ctx + '.inc', 'end'));
      } else if (it.k === 'circle') {
        d = CIRC[it.id]; if (!d) { unplaced.push(it); return; }
        out.push({ t: 'circle', id: it.id, x: d.x, y: d.y, r: d.r, cell: d.cell });
      } else if (it.k === 'check') {
        d = CHK[it.id]; if (!d) { unplaced.push(it); return; }
        out.push({ t: 'check', id: it.id, x: d.x, y: d.y, r: 4.6, cell: d.cell });
      } else if (it.k === 'count') {
        d = COUNT[it.id]; if (!d) { unplaced.push(it); return; }
        out.push(textMark(it.id + '.n', String(it.n), d.x, d.y, d.size, d.w, d.cell));
      }
    });
    return { marks: out, unplaced: unplaced };
  }

  // マークの外側の四角 [x0,y0,x1,y1]
  function bbox(m) {
    if (m.t === 'text') {
      var x0 = m.anchor === 'end' ? m.x - m.w : m.x - m.w / 2;
      return [x0, m.y - m.h * 0.5, x0 + m.w, m.y + m.h * 0.5];
    }
    if (m.t === 'check') return [m.x + TICK[0][0] - 0.55, m.y + TICK[2][1] - 0.55, m.x + TICK[2][0] + 0.55, m.y + TICK[1][1] + 0.55];
    return [m.x - m.r, m.y - m.r, m.x + m.r, m.y + m.r];
  }

  function f1(n) { return Math.round(n * 100) / 100; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  // SVG の中身（<g>）。色は黒。
  function svgInner(ms) {
    var h = '';
    ms.forEach(function (m) {
      if (m.t === 'circle') h += '<circle cx="' + f1(m.x) + '" cy="' + f1(m.y) + '" r="' + f1(m.r) + '" fill="none" stroke="#000" stroke-width="0.85"/>';
      else if (m.t === 'check') {
        var x = m.x, y = m.y;
        h += '<path d="M' + f1(x + TICK[0][0]) + ' ' + f1(y + TICK[0][1]) + 'L' + f1(x + TICK[1][0]) + ' ' + f1(y + TICK[1][1]) + 'L' + f1(x + TICK[2][0]) + ' ' + f1(y + TICK[2][1]) + '" fill="none" stroke="#000" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/>';
      } else {
        // 文字の上下の中心を y にそろえる（数字・かんじとも、ベースラインは中心＋0.35字）
        h += '<text x="' + f1(m.x) + '" y="' + f1(m.y + m.size * 0.35) + '" font-size="' + f1(m.size) + '" text-anchor="' + m.anchor + '" font-family=\'' + FONT + '\' fill="#000">' + esc(m.s) + '</text>';
      }
    });
    return h;
  }
  // 1枚（よこ長 297×210mm）の HTML。paper=true なら様式の画像つき。dx,dy は mm、flip は上下左右を逆さにしない（回転の向き用）。
  function sheetHTML(ms, o) {
    o = o || {};
    var dx = +o.dx || 0, dy = +o.dy || 0;
    var h = '<div class="psheet">';
    if (o.paper) h += '<img class="ppaper" src="assets/form-r9-print.webp?v=5b" alt="" draggable="false">';
    h += '<svg class="pmarks" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"' +
      (dx || dy ? ' style="transform:translate(' + f1(dx) + 'mm,' + f1(dy) + 'mm)"' : '') + '>' + svgInner(ms) + '</svg></div>';
    return h;
  }

  var api = { W: W, H: H, MM: MM, DATE: DATE, REL: REL, INC: INC, CHK: CHK, CIRC: CIRC, COUNT: COUNT, marks: marks, bbox: bbox, svgInner: svgInner, sheetHTML: sheetHTML, estW: estW };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.NMPrint = api;
})(typeof window !== 'undefined' ? window : this);
