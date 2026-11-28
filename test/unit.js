const L = require('../js/logic.js');
let fails = 0;
function a(c, m) { if (!c) { fails++; console.error('FAIL', m); } else console.log('  ✓', m); }

a(L.wareki('1990-04-15').text === '平成2年4月15日', '和暦 平成2年');
a(L.isDate('2000-02-29') === true, '2000-02-29 はうるう日');
a(L.isDate('2001-02-29') === false, '2001-02-29 は無効');
a(L.isDate('2000-02-30') === false, '2000-02-30 は無効');

const baseSp = { seikei: 'yes', senju: 'no', income: { mode: 'none' } };
let s = L.classifySpouse({ income: { mode: 'salary', amount: 12000000 } }, baseSp);
a(s.cls === 'none', '本人1200万: A欄に書かない');
a(s.same === true, '本人1200万でも同一生計配偶者（配偶者所得0）');
a(/1,095/.test(s.reasons.join(' ')) && /1,110/.test(s.reasons.join(' ')), '理由に1,095万と1,110万: ' + s.reasons.join(' '));

s = L.classifySpouse({ income: { mode: 'salary', amount: 5000000 } }, { seikei: 'yes', senju: 'no', income: { mode: 'salary', amount: 1500000 } });
a(s.cls === 'A' && s.same === false, '配偶者150万: 源泉控除対象・同一生計は所得62万超');

s = L.classifySpouse({ income: { mode: 'salary', amount: 12000000 } }, { seikei: 'yes', senju: 'no', income: { mode: 'salary', amount: 1500000 } });
a(s.cls === 'none' && s.same === false, '本人1200万・配偶者150万: どちらもA欄・同一生計対象外');


s = L.classifySpouse({ income: { mode: 'salary', bracket: 'gt1110' } }, baseSp);
a(s.cls === 'none' && s.same === true, '本人区分 1,110万超でも同一生計（配偶者0）');
s = L.classifySpouse({ income: { mode: 'salary', bracket: 'gt677_le1095' } }, { seikei:'yes', senju:'no', income:{ mode:'salary', bracket:'le136' } });
a(s.cls === 'A' && s.same === true, '区分だけでも源泉控除対象配偶者・同一生計');
s = L.classifySpouse({ income: { mode: 'salary', bracket: 'gt677_le1095' } }, { seikei:'yes', senju:'no', income:{ mode:'salary', bracket:'gt136_le169' } });
a(s.cls === 'A' && s.same === false, '136超169以下は同一生計ではないが源泉控除対象');
a(L.within({ mode:'salary', bracket:'le136' }, 620000, 1360000), 'le136 は扶養の範囲内');
a(!L.within({ mode:'salary', bracket:'gt136_le169' }, 620000, 1360000), 'gt136 は扶養の範囲外');
a(L.shotokuOf({ mode:'salary', bracket:'le136' }) === null, '区分だけの所得はnull');
a(L.shotokuOf({ mode:'salary', amount: 700000 }) === 0, '年収74.1万未満の所得は0円');
a(L.shotokuOf({ mode:'salary', amount: 1300000 }) === 560000, '年収130万の所得は56万');

a(L.pensionShotoku(1100000, true) === 0, '65歳以上・年金110万の所得は0');
a(L.pensionShotoku(2000000, true) === 900000, '65歳以上・年金200万の所得は90万');
a(L.pensionShotoku(3500000, true) === 2350000, '65歳以上・年金350万は速算表どおり235万');
a(L.pensionShotoku(600000, false) === 0, '65歳未満・年金60万の所得は0');
a(L.pensionShotoku(1000000, false) === 400000, '65歳未満・年金100万の所得は40万');
a(L.isAge65R9('1963-01-01') === true, '昭和38年1月1日生まれは令和9年末で65歳以上');
a(L.isAge65R9('1963-01-02') === false, '昭和38年1月2日生まれは令和9年末で65歳未満');

// 給与100万（所得26万）+ 65歳以上の年金200万（所得90万）。控除74万+110万=184万 < 280万なので調整なし
a(L.shotokuOf({ mode:'other', salary: 1000000, pension: 2000000, pension65: true, business: 0 }) === 260000 + 900000 - 100000, '給与+年金は所得金額調整控除（10万）のあと');
a(L.shotokuOf({ mode:'other', business: 500000 }) === 500000, '事業所得はそのまま');

a(L.parseYen('1,200,000').ok && L.parseYen('1,200,000').amount === 1200000, '3けた区切りはOK');
a(!L.parseYen('1,2,3').ok, '1,2,3 は不可');
a(!L.parseYen('1,000.5').ok, '小数は不可');
a(!L.parseYen('-5').ok, 'マイナスは不可');
a(!L.parseYen('9'.repeat(20)).ok, '20桁は不可');


// --- QA3: 給与所得控除の全表（No.1410） ---
a(L.salaryShotoku(2190999) === 1450999, '219.1万未満は収入−74万');
a(L.salaryShotoku(2191000) === 1451000, '219.1万以上は注2で145.1万');
a(L.salaryShotoku(2192999) === 1451000, '219.3万未満は145.1万');
a(L.salaryShotoku(2193000) === 1453000, '219.3万は145.3万');
a(L.salaryShotoku(2196000) === 1456000, '219.6万は145.6万');
a(L.salaryShotoku(2199999) === 1456000, '220万未満は145.6万');
a(L.salaryShotoku(2200000) === 1460000, '220万ちょうどは控除74万');
a(L.salaryShotoku(3000000) === 3000000 - (3000000 * 0.3 + 80000), '300万は×30%+8万');
a(L.salaryShotoku(5000000) === 5000000 - (5000000 * 0.2 + 440000), '500万は×20%+44万');
a(L.salaryShotoku(7000000) === 7000000 - (7000000 * 0.1 + 1100000), '700万は×10%+110万');
a(L.salaryShotoku(9000000) === 9000000 - 1950000, '850万超は控除195万');
a(L.salaryShotoku(5000000) != null, 'お給料500万でも所得が出せる');

// --- QA3: 所得金額調整控除 No.1411 と判定の逆転5件 ---
function mix(s, p, o65, b) { return { mode:'other', salary: s || undefined, pension: p || undefined, pension65: o65, business: b || undefined }; }
a(L.shotokuOf(mix(1000000, 1500000, true, 0)) === 560000, '給与100万+年金150万(65+)は調整後56万');
a(L.shotokuOf(mix(741000, 1720000, true, 0)) === 620000, '給与74.1万+年金172万(65+)は調整後62万');
a(L.shotokuOf(mix(900000, 1500000, true, 100000)) === 560000, '給与90万+年金150万(65+)+事業10万は56万');
a(L.shotokuOf(mix(741000, 1220000, false, 0)) === 620000, '給与74.1万+年金122万(65未満)は調整後62万');
a(L.shotokuOf(mix(900000, 1100000, false, 0)) === 560000, '給与90万+年金110万(65未満)は調整後56万');
var relOk = L.classifyRelative({ birth:'1952-08-20', seikei:'yes', senju:'no', res:'home', rel:'父', income: mix(1000000, 1500000, true, 0) });
a(relOk.cls === 'B', '給与100万+年金150万(65+)の親は扶養に入る');
var relEdge = L.classifyRelative({ birth:'1952-08-20', seikei:'yes', senju:'no', res:'home', rel:'父', income: mix(741000, 1720000, true, 0) });
a(relEdge.cls === 'B', '調整控除で所得62万ちょうどの親は扶養に入る');

// 358通り（給与×年金×65歳×事業。両方0は除く）
var sals = [0,600000,741000,900000,1000000,1360000,1500000,2000000,2190999];
var pens = [0,500000,1100000,1220000,1500000,1720000,2000000,2500000,3500000,5000000];
function expectMix(sal, pen, o65, biz) {
  var sa = sal ? L.salaryShotoku(sal) : 0;
  var pk0 = 0, pk = 0;
  if (pen) {
    var pd0 = L.pensionDeduct(pen, o65);
    pk0 = Math.max(0, Math.floor(pen - pd0));
    var pd = pd0, sd = sal ? L.salaryDeduct(sal) : 0;
    if (sal && pen && pd + sd > 2800000) pd = Math.max(0, pd - (pd + sd - 2800000));
    pk = Math.max(0, Math.floor(pen - pd));
  }
  var adj = (sa > 0 && pk0 > 0) ? Math.max(0, Math.min(sa, 100000) + Math.min(pk0, 100000) - 100000) : 0;
  return sa + pk + biz - adj;
}
var gridN = 0, gridFail = 0, flipN = 0;
for (var oi = 0; oi < 2; oi++) for (var si = 0; si < sals.length; si++) for (var pi = 0; pi < pens.length; pi++) for (var bi = 0; bi < 2; bi++) {
  var s0 = sals[si], p0 = pens[pi], o0 = oi === 0, b0 = bi ? 100000 : 0;
  if (!s0 && !p0 && !b0) continue;
  gridN++;
  var got = L.shotokuOf(mix(s0, p0, o0, b0));
  var exp = expectMix(s0, p0, o0, b0);
  if (got !== exp) gridFail++;
  var appDep = L.classifyRelative({ birth:'1990-06-01', seikei:'yes', senju:'no', res:'home', rel:'母', income: mix(s0, p0, o0, b0) }).cls === 'B';
  if (appDep !== (exp <= 620000)) flipN++;
}
a(gridN === 359 || gridN === 358, '合算グリッドの件数 ' + gridN);
a(gridFail === 0, '所得金額調整控除グリッド不一致 ' + gridFail + ' / ' + gridN);
a(flipN === 0, '扶養判定のずれ ' + flipN);

// 280万規則が届く例: 給与900万（控除195万）+ 年金350万（控除115万）= 310万 → 超過30万を年金控除から引く
var high = L.shotokuOf({ mode:'other', salary: 9000000, pension: 3500000, pension65: true });
var salH = 9000000 - 1950000; // 7,050,000
var penRaw = 3500000 - (3500000 * 0.25 + 275000); // 2,350,000
var penCap = 3500000 - (1150000 - 300000); // 控除115万−30万=85万 → 所得 2,650,000
var adjH = 100000;
a(Math.abs(penRaw - 2350000) < 1, '年金350万の調整前所得は235万');
a(high === salH + 2650000 - adjH, '280万規則適用後の合計所得 ' + high);
a(high != null, '給与900万+年金でも次へ進める金額が出せる');


// --- QA4: 別表第五（220万〜660万未満）と判定の逆転 ---
// 出典: 国税庁「令和8年分 年末調整等のための給与所得控除後の給与等の金額の表」（114.pdf）
// test/betsu5-r8.json は 114.pdf から抜いた行 [下限, 上限（含まない）, 所得]
const betsu5 = require('./betsu5-r8.json');
var b5fail = 0, b5n = 0, b5rows = 0;
betsu5.forEach(function (row) {
  var lo = row[0], hi = row[1], sk = row[2];
  b5rows++;
  [lo, hi - 1, lo + Math.floor((hi - lo) / 2)].forEach(function (a) {
    if (a < lo || a >= hi) return;
    b5n++;
    if (L.salaryShotoku(a) !== sk) b5fail++;
  });
});
a(b5rows === 1103, '別表第五の行数 ' + b5rows);
a(b5fail === 0, '別表第五と不一致 ' + b5fail + ' / ' + b5n + ' 点');
a(L.salaryShotoku(6599999) === 4836800, '給与 6,599,999 の所得は 4,836,800');
a(L.salaryDeduct(6599999) === 6599999 - 4836800, '280万規則に使う給与所得控除も別表第五と同じ');
a(L.shotokuOf({ mode:'other', salary: 6599999, business: 4162000 }) === 8998800, '給与6,599,999+事業4,162,000の所得は 8,998,800');
var flipMe = L.classifySpouse(
  { income: { mode:'other', salary: 6599999, business: 4162000 } },
  { seikei:'yes', senju:'no', income: { mode:'none' } }
);
a(flipMe.cls === 'A', '同ケースは本人所得 8,998,800 なので配偶者をA欄に書く（cls=' + flipMe.cls + '）');

// ---- 印刷：印字が様式の各欄の枠の中に入っていること ----
const PR = require('../js/print.js');
const RGN = require('../js/regions.js');
function inside(m, label) {
  const r = RGN.R[m.cell], b = PR.bbox(m);
  if (!r) { a(false, label + ': 欄 ' + m.cell + ' が regions にない'); return false; }
  const tol = 0.01;
  const ok = b[0] >= r[0] - tol && b[1] >= r[1] - tol && b[2] <= r[0] + r[2] + tol && b[3] <= r[1] + r[3] + tol;
  if (!ok) console.error('   はみ出し', m.id, 'bbox', b.map(v => v.toFixed(1)).join(','), '欄', m.cell, r.map(v => v.toFixed(1)).join(','));
  return ok;
}
(function () {
  let bad = 0, n = 0;
  const items = [];
  Object.keys(PR.CHK).forEach(id => items.push({ k: 'check', id }));
  Object.keys(PR.CIRC).forEach(id => items.push({ k: 'circle', id }));
  Object.keys(PR.COUNT).forEach(id => items.push({ k: 'count', id, n: 12 }));
  const wk = { 明: L.wareki('1900-01-01'), 大: L.wareki('1920-01-01'), 昭: L.wareki('1950-12-31'), 平: L.wareki('2000-12-31'), 令: L.wareki('2020-12-31') };
  wk.昭.y = 99; wk.昭.m = 12; wk.昭.d = 31; wk.平.y = 28; wk.平.m = 12; wk.平.d = 31;
  Object.keys(PR.DATE).forEach(ctx => Object.keys(PR.DATE[ctx].era).forEach(e => items.push({ k: 'date', ctx, wareki: wk[e] })));
  Object.keys(PR.REL).forEach(ctx => ['本人', '配偶者', '祖父', '祖母', '義父', '義母', '子', '孫', '夫', '妻'].forEach(t => items.push({ k: 'rel', ctx, text: t })));
  Object.keys(PR.INC).forEach(ctx => [0, 123456, 999999999].forEach(y => items.push({ k: 'inc', ctx, yen: y })));
  const res = PR.marks(items);
  a(res.unplaced.length === 0, '印字：用意した全部の位置に置ける（置けなかった数 ' + res.unplaced.length + '）');
  res.marks.forEach(m => { n++; if (!inside(m, m.id)) bad++; });
  a(bad === 0 && n > 150, '印字：' + n + ' 個の印字がすべて様式の欄の中に入る（はみ出し ' + bad + '）');
  // 元号の○は、その元号の文字の上にある（ずれると別の元号に見える）
  const bm = PR.marks([{ k: 'date', ctx: 'B1', wareki: wk.昭 }, { k: 'date', ctx: 'B1', wareki: wk.平 }]).marks.filter(m => m.t === 'circle');
  a(bm.length === 2 && bm[0].x === 315.2 && bm[0].y > 280 && bm[1].x === 328.9, '印字：元号の○が昭（下の行・左）と平（下の行・右）に付く');
  // 様式にない選択は置かない
  const un = PR.marks([{ k: 'date', ctx: 'B1', wareki: wk.令 }, { k: 'check', id: 'X.zzz' }, { k: 'rel', ctx: 'B1', text: '' }]);
  a(un.unplaced.length === 3 && un.marks.length === 0, '印字：様式にない元号（B欄の令和）・不明な欄・空の続柄は置かずに「手書き」へ回す');
  // 長い所得は文字を小さくして、円の前に収める
  const big = PR.marks([{ k: 'inc', ctx: 'B1', yen: 999999999 }]).marks[0], mid = PR.marks([{ k: 'inc', ctx: 'B1', yen: 1234567 }]).marks[0];
  a(big.size < mid.size && mid.size <= 10.5 && mid.s === '1,234,567', '印字：所得は3けたごとにカンマ。長いときは文字を小さくする');
  // SVG と HTML
  const html = PR.sheetHTML(res.marks.slice(0, 5), { paper: true });
  a(/<img class="ppaper"/.test(html) && /<svg class="pmarks"/.test(html) && !/<script/i.test(html), '印字：用紙の画像と文字の重ね（svg）が作られる');
  const t = PR.svgInner([{ t: 'text', s: '<b>&', x: 1, y: 1, size: 10, w: 10, h: 10, anchor: 'middle' }]);
  a(t.indexOf('<b>') < 0 && t.indexOf('&lt;b&gt;&amp;') >= 0, '印字：文字は HTML としてエスケープされる');

  // 配偶者の「非居住者」の○は、A欄の横罫線（仮想座標 y≈227）より上の白いマスに置く
  const an = PR.marks([{ k: 'circle', id: 'A.nonres' }]).marks[0];
  const ab = PR.bbox(an);
  a(an.y < 220 && ab[3] < 226.5, '印字：配偶者の非居住者の○は、横罫線（y≈227）より上の白いマスに入る y=' + an.y.toFixed(1) + ' 下端=' + ab[3].toFixed(1));
})();

console.log(fails ? '失敗 ' + fails + ' 件' : 'unit ok');
process.exit(fails ? 1 : 0);
