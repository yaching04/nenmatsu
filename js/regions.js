/* 様式画像（令和9年分・表面）上のおおよその位置。座標は幅1024・高さ724の仮想座標。
 * プロトタイプ用の近似矩形（国税庁様式を pdftoppm で描画した画像に合わせて調整）。 */
(function (root) {
  'use strict';
  var W = 1024, H = 724;
  var R = {};
  function rect(id, x, y, w, h) { R[id] = [x, y, w, h]; }

  // ヘッダー（画像の罫線を画素解析して取得した位置）
  rect('tax', 35, 38.8, 87, 101.5);
  rect('payer', 122.6, 38.8, 279, 101.5);
  rect('name', 403.6, 38.8, 246, 40.4);
  rect('birth', 650, 38.8, 198, 19.4);
  rect('head', 650, 58.2, 198, 21);
  rect('hrel', 650, 79.2, 198, 27.6);
  rect('mynum', 403.6, 79.2, 246, 27.6);
  rect('addr', 403.6, 106.8, 358, 33.5);
  rect('sp', 764, 106.8, 84, 33.5);
  rect('sub', 848.6, 38.8, 64, 101.5);

  // 人の行（A, B1〜B4）: [y0, y1]
  var rows = { A: [198.3, 241.7], B1: [241.7, 289.8], B2: [289.8, 338.4], B3: [338.4, 386.6], B4: [386.6, 435.2] };
  Object.keys(rows).forEach(function (k) {
    var y0 = rows[k][0], y1 = rows[k][1], mid = (y0 + y1) / 2;
    rect(k + '.name', 120.8, y0, 124.4, y1 - y0);
    rect(k + '.num', 245.2, y0, 186.9, mid - y0);
    rect(k + '.rel', 245.2, mid, 60, y1 - mid);
    rect(k + '.birth', 305, mid, 127, y1 - mid);
    rect(k + '.cat', 432.1, y0, 73.6, y1 - y0);
    rect(k + '.inc', 505.7, y0, 65.6, y1 - y0);
    rect(k + '.nonres', 571.3, y0, 128.3, y1 - y0);
    rect(k + '.addr', 699.6, y0, 128.7, y1 - y0);
    rect(k + '.idou', 828.3, y0, 84.1, y1 - y0);
    rect(k + '.all', 35, y0, 877.4, y1 - y0);
  });

  // C 障害者・寡婦・ひとり親・勤労学生
  rect('A.all', 35, 198.3, 877.4, 43.4);
  rect('B.all', 35, 241.7, 877.4, 193.5);
  rect('C.dis', 120.8, 435.2, 247, 79.8);
  rect('C.misc', 367.8, 435.2, 72.2, 79.8); // 寡婦・ひとり親・勤労学生の3つ全体
  rect('C.content', 440, 435.2, 388, 30);
  rect('C.idou', 828, 435.2, 84.4, 30);
  rect('C.all', 35, 435.2, 877.4, 79.8);

  // D 他の所得者が控除を受ける扶養親族等
  var drows = { D1: [538.5, 558.2], D2: [558.2, 579] };
  Object.keys(drows).forEach(function (k) {
    var y0 = drows[k][0], y1 = drows[k][1];
    rect(k + '.name', 120.8, y0, 110.4, y1 - y0);
    rect(k + '.rel', 231.2, y0, 45, y1 - y0);
    rect(k + '.birth', 276.2, y0, 89.4, y1 - y0);
    rect(k + '.addr', 365.6, y0, 201.3, y1 - y0);
    rect(k + '.owner', 566.9, y0, 236.5, y1 - y0);
    rect(k + '.idou', 803.4, y0, 109, y1 - y0);
  });
  rect('D.all', 35, 515, 877.4, 64);

  // 住民税: 16歳未満の扶養親族（K1,K2）
  var krows = { K1: [616, 640.1], K2: [640.1, 664.6] };
  Object.keys(krows).forEach(function (k) {
    var y0 = krows[k][0], y1 = krows[k][1];
    rect(k + '.name', 120.8, y0, 113.4, y1 - y0);
    rect(k + '.num', 234.2, y0, 181.3, y1 - y0);
    rect(k + '.rel', 415.5, y0, 24, y1 - y0);
    rect(k + '.birth', 439.5, y0, 63.5, y1 - y0);
    rect(k + '.addr', 503, y0, 175.6, y1 - y0);
    rect(k + '.foreign', 678.9, y0, 91.2, y1 - y0);
    rect(k + '.inc', 770.1, y0, 61.5, y1 - y0);
    rect(k + '.idou', 831.6, y0, 87.8, y1 - y0);
    rect(k + '.all', 35, y0, 884, y1 - y0);
  });
  rect('K.all', 35, 595.8, 884, 68.8);
  rect('X.all', 35, 664.6, 884, 43.8); // 退職手当等を有する配偶者・扶養親族・特定親族 ／ 寡婦又はひとり親

  var api = { W: W, H: H, R: R };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.NMRegions = api;
})(typeof window !== 'undefined' ? window : this);
