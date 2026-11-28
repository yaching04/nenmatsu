/* 扶養控除等申告書 書き方ガイド（令和9年分・試作）
 * 答えた内容は sessionStorage（このタブだけ）に残し、タブを閉じると消えます。サーバーには送りません。 */
(function () {
  'use strict';
  var L = window.NMLogic, RG = window.NMRegions, T = L.T, BR = L.BR;
  var SS_KEY = 'nenmatsu-draft-v1';

  // ---------- リンク（国税庁） ----------
  var URL = {
    form: 'https://www.nta.go.jp/taxes/tetsuzuki/shinsei/annai/gensen/pdf/2027bun_01.pdf',
    example: 'https://www.nta.go.jp/publication/pamph/gensen/nencho2026/pdf/309.pdf',
    page: 'https://www.nta.go.jp/taxes/tetsuzuki/shinsei/annai/gensen/annai/1648_01.htm',
    seikei: 'https://www.nta.go.jp/publication/pamph/gensen/nencho2026/pdf/207.pdf',
    ta1180: 'https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1180.htm',
    ta1191: 'https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1191.htm',
    ta1160: 'https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1160.htm',
    ta1170: 'https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1170.htm',
    ta1171: 'https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1171.htm',
    ta1175: 'https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1175.htm',
    ta1177: 'https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1177.htm',
    shikata: 'https://www.nta.go.jp/publication/pamph/gensen/nencho2026/pdf/nencho_all.pdf',
    nencho: 'https://www.nta.go.jp/users/gensen/nencho/index.htm',
    shokuji: 'https://www.nta.go.jp/taxes/tetsuzuki/shinsei/annai/gensen/annai/1648_73.htm',
    ta1600: 'https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1600.htm',
    ta1410: 'https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1410.htm',
    ta1411: 'https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1411.htm',
    ta2072: 'https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/2072.htm'
  };
  var DISCLAIMER = '計算は目安です。さいごは、会社や税務署で確認してください。';

  // ---------- 状態 ----------
  var S;
  function blankSpouse() {
    return { rel: '', birth: '', seikei: null, res: null, income: null, senju: null, dis: 'none' };
  }
  function fresh() {
    return {
      stepId: 'intro', hist: [], done: {}, checked: {}, notice: '', seq: 0,
      tri: {}, me: { headMe: null, headRel: '', sub: 'no', birth: '', income: null, dis: 'none', kafu: 'none', kinro: 'no' },
      sp: blankSpouse(),
      people: [], others: [], rosterSub: null,
      print: { mode: 'paper', dx: 0, dy: 0, flip: false, guide: false }
    };
  }
  function persist() {
    try { sessionStorage.setItem(SS_KEY, JSON.stringify(S)); } catch (e) {}
  }
  function loadPersisted() {
    try {
      var raw = sessionStorage.getItem(SS_KEY);
      if (!raw) return false;
      var saved = JSON.parse(raw);
      if (saved && saved.stepId) { S = saved; if (!S.rosterSub) S.rosterSub = null; fixPrint(); return true; }
    } catch (e) {}
    return false;
  }
  function fixPrint() {
    var p = S.print && typeof S.print === 'object' ? S.print : {};
    function mm(v) { v = +v; return isFinite(v) ? Math.max(-15, Math.min(15, Math.round(v * 2) / 2)) : 0; }
    S.print = { mode: p.mode === 'text' ? 'text' : 'paper', dx: mm(p.dx), dy: mm(p.dy), flip: !!p.flip, guide: !!p.guide };
  }
  function clearPersisted() { try { sessionStorage.removeItem(SS_KEY); } catch (e) {} }
  // 枝を閉じたときに、一覧へ漏れないよう古い回答を捨てる
  function sanitizeState() {
    S.tri.dep = peopleOf('dep').length ? 'yes' : 'no';
    S.tri.kid = peopleOf('kid').length ? 'yes' : 'no';
    if (S.tri.dis === 'no' && S.tri.kafu === 'no' && S.tri.kinro === 'no') S.tri.self = 'no';
    else if (S.tri.dis === 'yes' || S.tri.kafu === 'yes' || S.tri.kinro === 'yes') S.tri.self = 'yes';
    if (S.tri.dis !== 'yes') S.me.dis = 'none';
    if (S.tri.kafu !== 'yes') S.me.kafu = 'none';
    if (S.tri.kinro !== 'yes') S.me.kinro = 'no';
    if (S.tri.self !== 'yes') {
      S.me.dis = 'none'; S.me.kafu = 'none'; S.me.kinro = 'no';
    }
    if (S.tri.sp !== 'yes') S.sp = blankSpouse();
    else if (S.sp.seikei !== 'yes') {
      S.sp.res = null; S.sp.income = null; S.sp.senju = null; S.sp.dis = 'none';
    }
    if (S.tri.other !== 'yes') S.others = [];
    else {
      var keepO = activeOthers();
      S.others = S.others.filter(function (o) { return keepO.indexOf(o) >= 0; });
    }
    S.people.forEach(function (p) {
      if (p.seikei !== 'yes') { p.res = null; p.income = null; p.senju = null; p.dis = 'none'; p.nonres30 = ''; }
    });
  }
  function newPerson(kind, seed) {
    S.seq += 1;
    var p = { id: 'p' + S.seq, kind: kind, role: (seed && seed.role) || kind, rel: (seed && seed.rel) || '', birth: '', seikei: null, res: null, nonres30: '', income: null, senju: null, dis: 'none', more: null };
    S.people.push(p); return p;
  }
  function newOther() {
    S.seq += 1;
    var o = { id: 'o' + S.seq, rel: '', birth: '', who: '', more: null };
    S.others.push(o); return o;
  }

  var ANC = ['父', '母', '祖父', '祖母', '義父', '義母'];
  var REL_DEP = [
    { v: '子', l: '子（実子・養子など）' }, { v: '孫', l: '孫' }, { v: '父', l: '父' }, { v: '母', l: '母' },
    { v: '祖父', l: '祖父' }, { v: '祖母', l: '祖母' }, { v: '義父', l: '配偶者の父' }, { v: '義母', l: '配偶者の母' },
    { v: '兄弟姉妹', l: '兄・姉・弟・妹' }, { v: 'その他', l: 'その他の親族（おじ・おば・甥姪など）' }
  ];
  var REL_KID = [{ v: '子', l: '子（実子・養子など）' }, { v: '孫', l: '孫' }, { v: 'その他', l: 'その他の親族・里子など' }];
  function relWrite(v) {
    if (v === '義父') return '義父（配偶者の父）'; if (v === '義母') return '義母（配偶者の母）';
    if (v === '兄弟姉妹') return '兄／姉／弟／妹（当てはまるもの）'; if (v === 'その他') return '続柄（例：おじ、おば、甥、姪）';
    return v || '（続柄）';
  }
  function relShort(v) { return ({ 子: '子ども', 孫: 'お孫さん', 父: 'お父さん', 母: 'お母さん', 祖父: 'おじいちゃん', 祖母: 'おばあちゃん', 義父: '配偶者のお父さん', 義母: '配偶者のお母さん', 兄弟姉妹: '兄弟・姉妹', その他: 'そのほかの家族', 妻: '妻', 夫: '夫', 配偶者: '配偶者' })[v] || v || ''; }
  function yearOf(b) { return L.isDate(b) ? (b.slice(0, 4) + '年生まれ') : ''; }
  function personOrdinal(p) {
    var peers = S.people.filter(function (x) { return x.kind === p.kind && (x.rel || '') === (p.rel || ''); });
    if (peers.length < 2) return '';
    return (peers.indexOf(p) + 1) + '人目の';
  }
  function personChip(p) {
    var name = (personOrdinal(p) || '') + (relShort(p.rel) || (p.kind === 'kid' ? '子ども' : '家族'));
    var y = yearOf(p.birth);
    return y ? (name + '（' + y + '）について') : (name + 'について');
  }
  function personNamePlain(p) {
    return (personOrdinal(p) || '') + (relShort(p.rel) || (p.kind === 'kid' ? '子ども' : '家族'));
  }
  function spouseChip() {
    var name = S.sp.rel === '夫' ? '夫' : (S.sp.rel === '妻' ? '妻' : '配偶者');
    var y = yearOf(S.sp.birth);
    return y ? (name + '（' + y + '）について') : (name + 'について');
  }
  function docLine(d) { return d ? '<p class="docname">書類ではこう呼びます：' + esc(d) + '</p>' : ''; }

  // ---------- ユーティリティ ----------
  function $(s, r) { return (r || document).querySelector(s); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function yen(n) { return L.yen(n); }
  // 本文では 150万円のように書く。用紙に書く金額は yen() のまま。
  function yenMan(n) {
    if (n == null || isNaN(n)) return '—';
    n = Math.round(+n);
    if (n === 0) return '0円';
    if (n % 10000 === 0) {
      var m = n / 10000;
      return String(m).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '万円';
    }
    if (n % 1000 === 0) {
      var t = Math.round(n / 1000) / 10;
      return String(t) + '万円';
    }
    return yen(n);
  }
  function incomeText(inc) {
    var s = L.shotokuOf(inc);
    if (s !== null) return yen(s);
    return null;
  }
  function incomeNote(inc) {
    if (!inc) return '';
    if (inc.mode === 'salary' && inc.amount != null) {
      var sk = L.shotokuOf(inc);
      if (sk === 0) return '年収' + yenMan(inc.amount) + 'は 74.1万円未満なので、書く数字は 0円です。';
      if (sk != null) return '年収' + yenMan(inc.amount) + 'から控除を引くと、書く数字は ' + yen(sk);
      return '国税庁の表（No.1410）で確認してください。';
    }
    if (inc.mode === 'other') {
      var t = 'お給料・年金・事業などを足した金額です。';
      if (inc.salary && inc.pension) t += '所得金額調整控除を引いています。';
      t += '年金は公的年金等控除のあとです。事業は経費（と、青色申告なら特別控除）を引いたあとです。';
      return t;
    }
    return '';
  }
  function eraTehon(date) {
    var w = L.wareki(date); if (!w) return '';
    return w.era + '○ ' + w.y + '・' + w.m + '・' + w.d;
  }
  function eraWrite(date) {
    var w = L.wareki(date); if (!w) return '（生年月日）';
    return '「' + w.era + '」を○で囲み　' + w.y + ' 年　' + w.m + ' 月　' + w.d + ' 日';
  }
  function parseNum(s) { var r = parseIncome(s); return r.ok ? r.amount : null; }
  // 収入の入力。小数・マイナス・極端に長い値は受け付けない（整数の円、9桁まで）。
  var INCOME_MAX = 999999999;
  function parseIncome(s) { return L.parseYen(s); }
  function fmtNum(n) { return n == null ? '' : String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function ordinal(i) { return (i + 1) + '人目'; }

  function links(arr) {
    return '<ul class="links">' + arr.map(function (x) { return '<li><a href="' + x[1] + '" target="_blank" rel="noopener">' + esc(x[0]) + ' ↗</a></li>'; }).join('') + '</ul>';
  }
  function help(summary, html, lk) {
    return { summary: summary || 'よく分からない', html: html, links: lk || [] };
  }
  function defaultHelp(st) {
    if (st.type === 'date') {
      return help('よく分からない', '<p>西暦で選ぶと、昭和・平成・令和の書き方を見せます。</p><p>記載例では、年号に○を付け、数字を「25・4・4」のように書きます。</p>', [['記載例（令和9年分）', URL.example]]);
    }
    if (/\.res$/.test(st.id || '')) {
      return help('よく分からない', '<p>同じ家に住んでいるなら「あなたと同居」です。</p><p>日本に住んでいない人は、書類が必要になることがあります。くわしくは国税庁の案内を見てください。</p>', [['国税庁 手続案内（添付書類）', URL.page]]);
    }
    if (/\.senju$/.test(st.id || '')) {
      return help('よく分からない', '<p>家族が、個人の仕事を手伝ってお給料をもらっている人のことです。</p><p>会社勤めの人の家族には、まず関係ありません。</p>', [['令和9年分 様式（裏面）', URL.form]]);
    }
    if (/\.dis$/.test(st.id || '') || st.id === 'c.dis') {
      return help('よく分からない', '<p>身体障害者手帳・精神障害者保健福祉手帳・療育手帳などを持っている人などです。</p>', [['No.1160 障害者控除', URL.ta1160]]);
    }
    if (/\.n30$/.test(st.id || '')) {
      return help('よく分からない', '<p>海外に住む30歳以上70歳未満の人は、条件があります。</p><p>留学・障害者・年38万円以上の仕送り、のどれかがないと、『扶養』に入れません。</p>', [['No.1180 扶養控除', URL.ta1180]]);
    }
    if (st.id === 'm.head' || st.id === 'm.headrel') {
      return help('よく分からない', '<p>住民票で「世帯主」とされている人です。一人暮らしなら自分です。</p><p>書き方に迷ったら、会社に聞いてください。</p>', [['記載例（令和9年分）', URL.example]]);
    }
    return help('よく分からない', '<p>迷ったときは、下の国税庁の案内を見るか、会社に聞いてください。</p>', [['記載例（令和9年分）', URL.example], ['国税庁：扶養控除等の（異動）申告', URL.page]]);
  }

  // ---------- 判定の取得 ----------
  function relOf(p) { return Object.assign({}, p, { ancestor: ANC.indexOf(p.rel) >= 0 }); }
  function clsPerson(p) { return L.classifyRelative(relOf(p)); }
  function peopleOf(kind) { return S.people.filter(function (p) { return p.kind === kind; }); }
  function activePeople(kind) { return peopleOf(kind); }
  function activeOthers() {
    var out = [];
    for (var i = 0; i < S.others.length; i++) { if (i > 0 && S.others[i - 1].more !== 'yes') break; out.push(S.others[i]); }
    return out;
  }
  function spouseClass() { return L.classifySpouse({ income: S.me.income }, S.sp); }
  function inc0(i) {
    if (!i || i.mode === 'none') return false;
    if (i.amount != null) return +i.amount > 0;
    var r = L.salaryRange(i);
    return !!(r && r.max > 0);
  }


  function addSpouse() {
    if (S.tri.sp === 'yes') return;
    S.tri.sp = 'yes';
    S.sp = blankSpouse();
    S.rosterSub = 'spouse';
  }
  function addByRole(role, rel) {
    var kind = (role === 'child') ? 'kid' : 'dep';
    newPerson(kind, { role: role, rel: rel });
    S.rosterSub = null;
  }
  function removeFamily(id) {
    if (id === 'spouse') { S.tri.sp = 'no'; S.sp = blankSpouse(); return; }
    S.people = S.people.filter(function (p) { return p.id !== id; });
  }
  function rosterSubHTML() {
    var sub = S.rosterSub;
    if (!sub) return '';
    if (sub === 'spouse') {
      return '<div class="roster-sub" id="rosterSub"><p>妻ですか、夫ですか？（呼び方だけです。用紙の続柄マスは斜線なので書きません）</p>' +
        '<button type="button" class="opt" data-spref="妻">妻</button>' +
        '<button type="button" class="opt" data-spref="夫">夫</button>' +
        '<button type="button" class="opt ghost" data-relcancel="1">キャンセル</button></div>';
    }
    if (sub === 'parent') {
      return '<div class="roster-sub" id="rosterSub"><p>どの親ですか？</p>' +
        '<button type="button" class="opt" data-relpick="父">お父さん</button>' +
        '<button type="button" class="opt" data-relpick="母">お母さん</button>' +
        '<button type="button" class="opt" data-relpick="義父">配偶者のお父さん</button>' +
        '<button type="button" class="opt" data-relpick="義母">配偶者のお母さん</button>' +
        '<button type="button" class="opt ghost" data-relcancel="1">キャンセル</button></div>';
    }
    if (sub === 'child') {
      return '<div class="roster-sub" id="rosterSub"><p>どの子どもですか？</p>' +
        '<button type="button" class="opt" data-relpick="子">子ども</button>' +
        '<button type="button" class="opt" data-relpick="孫">孫</button>' +
        '<button type="button" class="opt ghost" data-relcancel="1">キャンセル</button></div>';
    }
    if (sub === 'other') {
      return '<div class="roster-sub" id="rosterSub"><p>あなたから見てだれですか？</p>' +
        REL_DEP.filter(function (r) { return ['子', '父', '母', '義父', '義母'].indexOf(r.v) < 0; }).map(function (r) {
          return '<button type="button" class="opt" data-relpick="' + esc(r.v) + '">' + esc(r.l) + '</button>';
        }).join('') +
        '<button type="button" class="opt ghost" data-relcancel="1">キャンセル</button></div>';
    }
    return '';
  }
  function rosterHTML(st) {
    var chips = '';
    if (S.tri.sp === 'yes') {
      var sl = relShort(S.sp.rel) || '配偶者';
      var sy = yearOf(S.sp.birth);
      chips += '<li class="fam-chip"><span>' + esc(sl) + (sy ? '（' + sy + '）' : '') + '</span><button type="button" class="fam-del" data-del="spouse" aria-label="' + esc(sl) + 'を名簿から消す">×</button></li>';
    }
    S.people.forEach(function (p) {
      var y = yearOf(p.birth);
      var label = relShort(p.rel) || (p.kind === 'kid' ? '子ども' : '家族');
      var pname = personNamePlain(p);
      chips += '<li class="fam-chip"><span>' + esc(pname) + (y ? '（' + y + '）' : '') + '</span><button type="button" class="fam-del" data-del="' + esc(p.id) + '" aria-label="' + esc(pname) + 'を名簿から消す">×</button></li>';
    });
    var has = !!(chips);
    return '<div class="card">' + eyebrow(st) + '<h2 class="q">' + esc(st.q) + '</h2>' +
      (st.sub ? '<p class="sub">' + st.sub + '</p>' : '') + docLine(st.doc) +
      '<div class="roster-add" role="group" aria-label="家族を追加">' +
        '<button type="button" class="opt roster-btn" data-add="spouse"' + (S.tri.sp === 'yes' ? ' disabled' : '') + '>妻・夫</button>' +
        '<button type="button" class="opt roster-btn" data-add="child">子ども</button>' +
        '<button type="button" class="opt roster-btn" data-add="parent">親</button>' +
        '<button type="button" class="opt roster-btn" data-add="other">そのほか</button>' +
      '</div>' +
      rosterSubHTML() +
      (has ? '<ul class="fam-list">' + chips + '</ul>' : '<p class="mut">まだ家族は入っていません。ひとり暮らしなどで家族がいなければ、そのまま「次へ」を進めてください。</p>') +
      helpHTML(st.help) + '</div>';
  }
  function wireRoster() {
    document.querySelectorAll('.roster-btn[data-add]').forEach(function (btn) {
      btn.onclick = function () {
        var t = btn.getAttribute('data-add');
        if (t === 'spouse') addSpouse();
        else S.rosterSub = t;
        persist(); render();
      };
    });
    document.querySelectorAll('[data-relpick]').forEach(function (btn) {
      btn.onclick = function () {
        var rel = btn.getAttribute('data-relpick');
        var role = S.rosterSub === 'child' ? 'child' : (S.rosterSub === 'parent' ? 'parent' : 'other');
        addByRole(role, rel);
        persist(); render();
      };
    });
    document.querySelectorAll('[data-spref]').forEach(function (btn) {
      btn.onclick = function () {
        S.sp.rel = btn.getAttribute('data-spref');
        S.rosterSub = null;
        persist(); render();
      };
    });
    document.querySelectorAll('[data-relcancel]').forEach(function (btn) {
      btn.onclick = function () {
        if (S.rosterSub === 'spouse' && !S.sp.rel) { /* keep spouse, rel later */ S.rosterSub = null; }
        else S.rosterSub = null;
        persist(); render();
      };
    });
    document.querySelectorAll('[data-del]').forEach(function (btn) {
      btn.onclick = function () { removeFamily(btn.getAttribute('data-del')); persist(); render(); };
    });
  }

  // ---------- ステップ定義 ----------
  var STAGE_ORDER = ['はじめに', '家族', 'あなた', '配偶者', '家族のくわしいこと', '16歳未満', '書き写し', '印刷'];

  function buildSteps() {
    sanitizeState();
    var st = [];
    function add(o) { st.push(o); return o; }

    add({ id: 'intro', stage: 'はじめに', type: 'intro', regions: [] });

    add({ id: 'roster', stage: '家族', type: 'roster', regions: [],
      q: 'あなたのお金で生活している家族はいますか？',
      sub: 'はなれて住んでいても、生活費を送っているならふくみます。',
      doc: '生計を一にする配偶者・親族',
      help: help('よく分からない', '<p>同じ家で生活している人です。</p><p>学校や仕事ではなれて住んでいても、<b>いつも生活費を送っている</b>なら、ふくみます。</p><p>送る金額の決まりはありません。</p><p>妻・夫は、婚姻届を出している人です。届出のない夫婦の人は、ふくめません。</p>', [['年末調整Q&A（令和8年分）問3', URL.seikei], ['No.1180 扶養控除', URL.ta1180], ['No.1191 配偶者控除', URL.ta1191]]) });

    add({
      id: 't.dis', stage: '家族', type: 'choice', regions: ['C.dis'],
      q: 'あなたは、障害者手帳などを持っていますか？',
      sub: '持っていない人が多いです。',
      doc: '障害者',
      opts: [{ v: 'no', l: 'いいえ' }, { v: 'yes', l: 'はい' }],
      get: function () { return S.tri.dis; }, set: function (v) { S.tri.dis = v; },
      help: help('よく分からない', '<p>身体障害者手帳・精神障害者保健福祉手帳・療育手帳などを持っている人などです。</p>', [['No.1160 障害者控除', URL.ta1160]])
    });
    add({
      id: 't.kafu', stage: '家族', type: 'choice', regions: ['C.misc'],
      q: '夫（妻）と別れた・亡くなったあと、ひとりで子どもを育てていますか？',
      sub: '当てはまらない人が多いです。',
      doc: '寡婦・ひとり親',
      opts: [{ v: 'no', l: 'いいえ' }, { v: 'yes', l: 'はい' }],
      get: function () { return S.tri.kafu; }, set: function (v) { S.tri.kafu = v; },
      help: help('よく分からない', '<p>いま結婚していなくて、いっしょに生活している子どもがいる人などです。</p><p>くわしい条件は、次の画面と国税庁の案内で確認できます。</p>', [['No.1170 寡婦控除', URL.ta1170], ['No.1171 ひとり親控除', URL.ta1171]])
    });
    add({
      id: 't.kinro', stage: '家族', type: 'choice', regions: ['C.misc'],
      q: '学校に通いながら、自分で働いていますか？',
      sub: '学生で、自分でお給料をもらっている人です。',
      doc: '勤労学生',
      opts: [{ v: 'no', l: 'いいえ' }, { v: 'yes', l: 'はい' }],
      get: function () { return S.tri.kinro; }, set: function (v) { S.tri.kinro = v; },
      help: help('よく分からない', '<p>大学・高校などの学生で、自分で働いている人です。</p><p>所得が89万円以下（お給料だけなら年収163万円以下）などの条件があります。</p>', [['No.1175 勤労学生控除', URL.ta1175]])
    });
    add({
      id: 't.other', stage: '家族', type: 'choice', regions: ['D.all'], q: 'ほかに働いている人がいて、家族をその人のほうに入れる予定はありますか？',
      sub: 'たとえば「子どもは、配偶者のほうに入れる」場合です。',
      doc: '他の所得者が控除を受ける扶養親族等',
      opts: [{ v: 'no', l: 'いいえ・特にない' }, { v: 'yes', l: 'はい、ある' }],
      get: function () { return S.tri.other; }, set: function (v) { S.tri.other = v; if (v === 'yes' && !S.others.length) newOther(); },
      help: help('よく分からない', '<p>同じ家計に働く人が2人以上いるとき、家族をどちらの用紙に書くか分けられます。</p><p>そのときは「D 他の所得者が控除を受ける扶養親族等」に名前などを書きます。</p>', [['令和9年分 様式（裏面）', URL.form]])
    });

    // ---- 本人 ----
    add({ id: 'm.payer', stage: 'あなた', type: 'info', regions: ['tax', 'payer'], q: '会社の名前と、税務署の欄', doc: '給与の支払者・所轄税務署長',
      html: '<p>用紙の左上は、会社の名前・住所、税務署、市区町村の欄です。</p><p>会社が、すでに書いてくれていることもあります。</p><p>会社の番号の欄は、自分では書かなくてよいです。</p>',
      help: help('よく分からない', '<p>勤務先の所在地を管轄する税務署です。会社の人に聞くのが確実です。</p>', [['記載例（令和9年分）', URL.example]]) });
    add({ id: 'm.name', stage: 'あなた', type: 'info', regions: ['name'], q: 'あなたの名前', doc: 'あなたの氏名',
      html: '<p>上の段に<b>フリガナ</b>、下の段に<b>漢字の氏名</b>を書きます。</p><p class="mut">ここでは名前の入力はしません（このサイトは名前を預かりません）。用紙に直接書いてください。</p>' });
    add({ id: 'm.birth', stage: 'あなた', type: 'date', regions: ['birth'], q: 'あなたの生年月日を選んでください', doc: 'あなたの生年月日',
      sub: '昭和・平成・令和の日付に直して、書き方を表示します。',
      get: function () { return S.me.birth; }, set: function (v) { S.me.birth = v; }, min: '1920-01-01', max: '2010-12-31' });
    add({ id: 'm.head', stage: 'あなた', type: 'choice', regions: ['head', 'hrel'], q: '住民票の「世帯主」は、あなたですか？', doc: '世帯主の氏名・あなたとの続柄',
      opts: [{ v: 'yes', l: 'はい、私が世帯主' }, { v: 'no', l: 'いいえ、他の人が世帯主' }],
      get: function () { return S.me.headMe; }, set: function (v) { S.me.headMe = v; },
      help: help('よく分からない', '<p>住民票で「世帯主」とされている人です。一人暮らしなら自分です。実家で親が世帯主なら、親です。</p><p>世帯主があなたなら、「世帯主の氏名」にあなたの氏名を書きます。「あなたとの続柄」には「本人」と書きます。</p>', [['記載例（令和9年分）', URL.example]]) });
    if (S.me.headMe === 'no') add({ id: 'm.headrel', stage: 'あなた', type: 'choice', regions: ['head', 'hrel'], q: '世帯主は、あなたから見てだれですか？', doc: 'あなたとの続柄（世帯主）',
      sub: '「あなたとの続柄」欄に書く内容です。',
      opts: [{ v: '夫', l: '夫' }, { v: '妻', l: '妻' }, { v: '父', l: '父' }, { v: '母', l: '母' }, { v: '子', l: '子' }, { v: 'その他', l: 'その他' }],
      get: function () { return S.me.headRel; }, set: function (v) { S.me.headRel = v; },
      help: help('よく分からない', '<p>国税庁の記載例には、世帯主が本人の場合（「本人」）の例しかありません。</p><p>世帯主が他の人のときの「あなたとの続柄」は、<b>迷ったら会社に確認</b>してください。</p><p>このツールでは「世帯主が、あなたの何にあたるか」と読んで案内します。</p>', [['記載例（令和9年分）', URL.example]]) });
    add({ id: 'm.mynum', stage: 'あなた', type: 'info', regions: ['mynum'], q: 'あなたのマイナンバー（個人番号）', doc: 'あなたの個人番号',
      html: '<p>12けたのマイナンバーを書く欄です。<b>このサイトでは番号を入力しません</b>。用紙に直接書いてください。</p><p>一定の要件のもとでは、記載しなくてよい場合があります。勤務先に確認してください（記載例の注記）。</p>' });
    add({ id: 'm.addr', stage: 'あなた', type: 'info', regions: ['addr'], q: 'あなたの住所', doc: 'あなたの住所又は居所',
      html: '<p>郵便番号と、現在お住まいの住所を書きます。</p>' });
    add({ id: 'm.spflag', stage: 'あなた', type: 'info', regions: ['sp'], q: '配偶者はいますか（用紙の「有・無」）', doc: '配偶者の有無',
      html: '<p>「有・無」のどちらかに○を付けます。あなたの回答では<b>「' + (S.tri.sp === 'yes' ? '有' : '無') + '」</b>です。</p>',
      help: help('迷ったとき', '<p>国税庁の記載例・様式には、この欄の意味が、くわしくは書かれていません。このツールでは「婚姻している配偶者がいれば有」と案内しています。<b>迷ったら勤務先に確認</b>してください。</p>', [['記載例（令和9年分）', URL.example]]) });
    add({ id: 'm.sub', stage: 'あなた', type: 'choice', regions: ['sub'], q: 'ほかの会社にも、同じ紙を出していますか？', doc: '従たる給与についての扶養控除等申告書の提出',
      sub: 'ふつうは「いいえ」です。（副業先に出している人だけ「はい」）',
      opts: [{ v: 'no', l: 'いいえ' }, { v: 'yes', l: 'はい、出している' }],
      get: function () { return S.me.sub; }, set: function (v) { S.me.sub = v; },
      help: help('よく分からない', '<p>給与が2か所以上ある人は、この申告書を<b>1か所にしか出せません</b>。</p><p>もう一方に「従たる給与の申告書」を出しているときだけ、ここに○を付けます。</p>', [['令和9年分 様式（裏面）', URL.form]]) });

    if (S.tri.sp === 'yes' || S.tri.self === 'yes') {
      add({ id: 'm.income', stage: 'あなた', type: 'income', regions: [], q: '令和9年の、1年の収入（税金などを引く前）はだいたいいくら？',
        sub: 'この用紙には書きません。判定にだけ使います。',
        get: function () { return S.me.income; }, set: function (v) { S.me.income = v; }, who: 'me' });
    }

    // ---- 配偶者 ----
    if (S.tri.sp === 'yes') {
      if (!S.sp.rel) add({ id: 's.rel', stage: '配偶者', type: 'choice', regions: ['A.all'], q: '配偶者は、あなたから見て妻ですか、夫ですか？',
        sub: '呼び方を決めるための質問です。用紙の「続柄」マスはななめの線があるので、何も書きません。',
        doc: '源泉控除対象配偶者（続柄のマスは斜線）',
        opts: [{ v: '妻', l: '妻' }, { v: '夫', l: '夫' }], get: function () { return S.sp.rel; }, set: function (v) { S.sp.rel = v; } });
      add({ id: 's.birth', stage: '配偶者', type: 'date', regions: ['A.birth'], q: spouseChip() + '：生年月日', sub: '昭和・平成・令和の日付に直して、書き方を見せます。',
        doc: '生年月日',
        get: function () { return S.sp.birth; }, set: function (v) { S.sp.birth = v; }, min: '1920-01-01', max: '2010-12-31' });
      add({ id: 's.seikei', stage: '配偶者', type: 'choice', regions: ['A.all'], q: spouseChip() + '：生活費をいっしょにしていますか？',
        sub: 'はなれて住んでいても、いつもお金を送っていれば「はい」です。',
        doc: '生計を一にする',
        opts: [{ v: 'yes', l: 'はい' }, { v: 'no', l: 'いいえ' }], get: function () { return S.sp.seikei; }, set: function (v) { S.sp.seikei = v; },
        help: help('よく分からない', '<p>同じ家に住んでいれば、ふつうは「はい」です。</p><p>はなれて住んでいても、生活費をいつも送っていれば「はい」です。</p>', [['年末調整Q&A（令和8年分）問3', URL.seikei], ['No.1180 扶養控除', URL.ta1180]]) });
      if (S.sp.seikei === 'yes') {
        add({ id: 's.res', stage: '配偶者', type: 'choice', regions: ['A.addr', 'A.nonres'], q: spouseChip() + '：この人は、どこに住んでいますか？', doc: '住所又は居所・非居住者である親族',
          opts: [{ v: 'home', l: 'あなたと同居（同じ住所）' }, { v: 'away', l: '別居（日本国内）' }, { v: 'abroad', l: '日本国内に住所がない（海外に住んでいる）' }],
          get: function () { return S.sp.res; }, set: function (v) { S.sp.res = v; },
          help: help('よく分からない', '<p>日本に住んでいない人（非居住者）のときは、「非居住者である親族」に○を付けます。</p><p>親族の書類なども必要です。くわしくは国税庁の案内を見てください。このサイトは、書く場所までを案内します。</p>', [['国税庁 手続案内（添付書類）', URL.page]]) });
        add({ id: 's.inc', stage: '配偶者', type: 'income', regions: ['A.inc'], q: spouseChip(),
          sub: '1年の収入（税金などを引く前）は、だいたいいくら？ パート・アルバイト・年金・事業など、全部合わせた、よそうです。',
          doc: '令和9年中の所得の見積額',
          get: function () { return S.sp.income; }, set: function (v) { S.sp.income = v; }, who: 'spouse', person: S.sp });
        if (inc0(S.sp.income)) add({ id: 's.senju', stage: '配偶者', type: 'choice', regions: ['A.all'], q: spouseChip(), doc: '青色事業専従者・白色事業専従者',
          sub: 'あなたやほかの人の事業を手伝って、お給料をもらっていますか？ ふつうは「いいえ」です。',
          opts: [{ v: 'no', l: 'いいえ' }, { v: 'yes', l: 'はい、事業専従者として給与を受けている' }],
          get: function () { return S.sp.senju; }, set: function (v) { S.sp.senju = v; },
          help: help('よく分からない', '<p>家族が、個人の仕事を手伝ってお給料をもらっている人のことです。</p><p>会社勤めの人の配偶者には、まず関係ありません。</p>', [['令和9年分 様式（裏面）', URL.form]]) });
        var sc = spouseClass();
        if (sc.same && S.sp.senju !== 'yes') add({ id: 's.dis', stage: '配偶者', type: 'choice', regions: ['C.dis'], q: spouseChip(), doc: '障害者（同一生計配偶者）',
          sub: '障害者手帳などを持っていますか？ 所得62万円以下の配偶者が障害者なら、控除の対象です。あなたの収入が多くても同じです。',
          opts: [{ v: 'none', l: '障害者ではない' }, { v: 'gen', l: '障害者（一般）' }, { v: 'spec', l: '特別障害者' }],
          get: function () { return S.sp.dis; }, set: function (v) { S.sp.dis = v; },
          help: help('よく分からない', disHelp(), [['No.1160 障害者控除', URL.ta1160]]) });
      }
      add({ id: 's.result', stage: '配偶者', type: 'result', regions: ['A.all'], q: spouseChip() + '：判定の結果', render: spouseResultHTML });
    }

    // ---- 扶養親族（16歳以上） ----
    buildPersonSteps(add, 'dep', '家族のくわしいこと');

    // ---- 障害者等 ----
    if (S.tri.kinro === 'yes') S.me.kinro = 'yes';
    if (S.tri.self === 'yes') {
      if (S.tri.dis === 'yes') add({ id: 'c.dis', stage: 'あなた', type: 'choice', regions: ['C.dis'], q: '手帳などの区分は、どちらですか？',
        doc: '障害者',
        opts: [{ v: 'gen', l: '障害者（一般）' }, { v: 'spec', l: '特別障害者（重い障害）' }],
        get: function () { return S.me.dis === 'none' ? null : S.me.dis; }, set: function (v) { S.me.dis = v; },
        help: help('よく分からない', disHelp(), [['No.1160 障害者控除', URL.ta1160]]) });
      if (S.tri.kafu === 'yes') add({ id: 'c.kafu', stage: 'あなた', type: 'choice', regions: ['C.misc'], q: '次のどちらに近いですか？',
        sub: '夫（妻）と別れた・亡くなったあと、ひとりで子どもを育てている、などのときです。',
        doc: '寡婦・ひとり親',
        opts: [{ v: 'hitori', l: 'ひとり親' }, { v: 'kafu', l: '寡婦' }],
        get: function () { return (S.me.kafu === 'none' ? null : S.me.kafu); }, set: function (v) { S.me.kafu = v; },
        help: help('よく分からない', '<p><b>ひとり親</b>：いま結婚していなくて、いっしょに生活している子どもがいる人などです。</p><p><b>寡婦</b>：夫と別れた、または亡くなったあと、結婚していない人などです。</p><p>どちらも、1年の所得が500万円以下などの条件があります。</p><p>くわしい当てはまりは、このサイトでは決めません。国税庁の案内（様式の裏面 ⑬⑭）で確認してください。</p>', [['No.1170 寡婦控除', URL.ta1170], ['No.1171 ひとり親控除', URL.ta1171], ['令和9年分 様式（裏面）', URL.form]]) });
      add({ id: 'c.result', stage: 'あなた', type: 'result', regions: ['C.all'], q: '判定の結果', doc: '障害者・寡婦・ひとり親・勤労学生', render: selfResultHTML });
    }

    // ---- 他の所得者 ----
    if (S.tri.other === 'yes') {
      activeOthers().forEach(function (o, i) {
        var lab = '他の所得者が控除を受ける家族 ' + ordinal(i);
        var pre = (i === 0 ? 'D1' : 'D2');
        add({ id: o.id + '.rel', stage: '家族のくわしいこと', type: 'choice', regions: [pre + '.rel'], q: lab + '：あなたから見てだれですか？',
          doc: '他の所得者が控除を受ける扶養親族等',
          opts: REL_DEP.map(function (r) { return { v: r.v, l: r.l }; }).concat([{ v: '配偶者', l: '配偶者' }]),
          help: help('よく分からない', '<p>あなたから見た続柄です。例：子ども、お父さん。</p>'),
          get: function () { return o.rel; }, set: function (v) { o.rel = v; } });
        add({ id: o.id + '.birth', stage: '家族のくわしいこと', type: 'date', regions: [pre + '.birth'], q: lab + '：生年月日',
          get: function () { return o.birth; }, set: function (v) { o.birth = v; }, min: '1920-01-01', max: '2026-12-31' });
        add({ id: o.id + '.who', stage: '家族のくわしいこと', type: 'choice', regions: [pre + '.owner'], q: lab,
          sub: '家族を用紙に書く「ほかの人」は、あなたから見てだれですか？',
          doc: '控除を受ける他の所得者',
          help: help('よく分からない', '<p>その家族を、自分の扶養に入れる人です。例：配偶者、お父さん。</p>'),
          opts: [{ v: '配偶者', l: '配偶者' }, { v: '父', l: '父' }, { v: '母', l: '母' }, { v: '子', l: '子' }, { v: 'その他', l: 'その他' }],
          get: function () { return o.who; }, set: function (v) { o.who = v; } });
        if (i < 1) add({ id: o.id + '.more', stage: '家族のくわしいこと', type: 'choice', regions: ['D.all'], q: 'この欄に書く家族は、ほかにもいますか？', sub: 'この欄は2人分あります。',
          doc: '他の所得者が控除を受ける扶養親族等',
          help: help('よく分からない', '<p>同じように、ほかの人のほうに入れる家族がもう1人いるときです。</p>'),
          opts: [{ v: 'no', l: 'いいえ、以上です' }, { v: 'yes', l: 'はい、もう1人' }],
          get: function () { return o.more; }, set: function (v) { o.more = v; if (v === 'yes' && S.others.length < 2) newOther(); } });
      });
    }

    // ---- 16歳未満 ----
    buildPersonSteps(add, 'kid', '16歳未満');

    add({ id: 'list', stage: '書き写し', type: 'list', regions: [] });
    add({ id: 'print', stage: '印刷', type: 'print', regions: [] });
    return st;
  }

  function disHelp() {
    return '<ul><li><b>障害者（一般）</b>：手帳の等級が、少し軽い人などです。</li><li>例：身体障害者手帳の3〜6級、精神障害者保健福祉手帳の2級・3級。</li><li><b>特別障害者</b>：重度の人です。</li><li>例：身体障害者手帳の1級・2級、精神障害者保健福祉手帳の1級。</li></ul><p class="mut">くわしい区分は、国税庁の様式（裏面 ⑪）で確認してください。</p>';
  }

  function personRegion(kind, p) {
    var arr = activePeople(kind), idx = arr.indexOf(p);
    return kind === 'dep' ? (idx < 4 ? 'B' + (idx + 1) : 'B') : (idx < 2 ? 'K' + (idx + 1) : 'K');
  }

  function buildPersonSteps(add, kind, stage) {
    var arr = activePeople(kind);
    arr.forEach(function (p, i) {
      var pre = personRegion(kind, p);
      var rg = function (c) { return pre.length === 1 ? [pre + '.all'] : [pre + '.' + c]; };
      var lab = personChip(p);
      if (!p.rel) add({ id: p.id + '.rel', stage: stage, type: 'choice', regions: rg('rel'), q: lab + '：あなたから見てだれですか？',
        doc: 'あなたとの続柄',
        opts: kind === 'dep' ? REL_DEP : REL_KID, get: function () { return p.rel; }, set: function (v) { p.rel = v; },
        help: help('よく分からない', '<p>「あなたから見た続柄」です。配偶者のお父さん・お母さんは、そのボタンを選んでください。里子などは「そのほか」です。</p>') });
      add({ id: p.id + '.birth', stage: stage, type: 'date', regions: rg('birth'), q: personChip(p) + '：生年月日', sub: '年齢の区分は、生年月日から自動で判定します。',
        doc: '生年月日',
        get: function () { return p.birth; }, set: function (v) { p.birth = v; convertKind(p); }, min: '1920-01-01', max: '2026-12-31', person: p });
      add({ id: p.id + '.seikei', stage: stage, type: 'choice', regions: [pre + '.all'], q: personChip(p) + '：生活費をいっしょにしていますか？',
        sub: 'はなれて住んでいても、いつもお金を送っていれば「はい」です。',
        doc: '生計を一にする',
        opts: [{ v: 'yes', l: 'はい' }, { v: 'no', l: 'いいえ' }], get: function () { return p.seikei; }, set: function (v) { p.seikei = v; },
        help: help('よく分からない', '<p>同じ家に住んでいれば、ふつうは「はい」です。</p><p>仕事・学校・病気で別居でも、<b>いつも生活費などを送っていれば「はい」</b>です。金額の決まりはありません。</p>', [['年末調整Q&A（令和8年分）問3', URL.seikei], ['No.1180 扶養控除', URL.ta1180]]) });
      if (p.seikei === 'yes') {
        add({ id: p.id + '.res', stage: stage, type: 'choice', regions: rg('addr'), q: personChip(p) + '：この人は、どこに住んでいますか？', doc: '住所又は居所',
          opts: [{ v: 'home', l: 'あなたと同居' }, { v: 'away', l: '別居（日本国内）' }, { v: 'abroad', l: '日本国内に住所がない（海外）' }],
          get: function () { return p.res; }, set: function (v) { p.res = v; },
          help: help('よく分からない', '<p>病気の治療で入院して別居しているときは、同居と考えてよい、とされています。</p><p>ただし<b>老人ホーム等に入所している場合は、同居とはいえません</b>（No.1180 注）。</p><p>海外に住んでいる親族（非居住者）は、年齢などで決まりが変わります。親族関係書類・送金関係書類などが必要です。</p>', [['No.1180 扶養控除', URL.ta1180], ['国税庁 手続案内（添付書類）', URL.page]]) });
        var ba = L.isDate(p.birth) ? L.ageBand(p.birth) : null;
        if (kind === 'dep' && p.res === 'abroad' && ba && ba.n30to70 && !ba.roujin) {
          add({ id: p.id + '.n30', stage: stage, type: 'choice', regions: rg('nonres'), q: personChip(p), doc: '非居住者である親族',
            sub: '海外に住むとき、次のどれかに当てはまりますか？',
            opts: [{ v: 'study', l: '留学で国内に住所・居所がなくなった' }, { v: 'dis', l: '障害者' }, { v: '38', l: 'あなたから年に38万円以上の仕送りを受けている' }, { v: 'none', l: 'どれでもない' }],
            get: function () { return p.nonres30; }, set: function (v) { p.nonres30 = v; },
            help: help('よく分からない', '<p>海外に住む30歳以上70歳未満の人は、条件があります。</p><p>留学・障害者・年38万円以上の仕送り、のどれかがないと、『扶養』に入れません。</p>', [['No.1180 扶養控除', URL.ta1180]]) });
        }
        add({ id: p.id + '.inc', stage: stage, type: 'income', regions: rg('inc'), q: personChip(p),
          sub: '1年の収入（税金などを引く前）は、だいたいいくら？ パート・アルバイト・年金・事業など、全部合わせた、よそうです。', doc: '令和9年中の所得の見積額',
          get: function () { return p.income; }, set: function (v) { p.income = v; }, who: kind, person: p });
        if (inc0(p.income)) add({ id: p.id + '.senju', stage: stage, type: 'choice', regions: [pre + '.all'], q: personChip(p),
          sub: 'あなたやほかの人の事業を手伝って、お給料をもらっていますか？ ふつうは「いいえ」です。', doc: '事業専従者',
          opts: [{ v: 'no', l: 'いいえ' }, { v: 'yes', l: 'はい、事業の専従者としてお給料を受けている' }],
          get: function () { return p.senju; }, set: function (v) { p.senju = v; },
          help: help('よく分からない', '<p>個人事業を手伝ってお給料をもらう家族（事業専従者）のことです。</p><p>会社に勤めている家族には関係ありません。</p>') });
        var c = clsPerson(p);
        var eligDis = (kind === 'dep' && c.cls === 'B' && c.flags.fuyo) || (kind === 'kid' && c.cls === 'kid');
        if (eligDis) add({ id: p.id + '.dis', stage: stage, type: 'choice', regions: ['C.dis'], q: personChip(p) + '：障害者手帳などを持っていますか？', doc: '障害者',
          sub: kind === 'kid' ? '16歳未満でも、障害者控除の対象になります。' : '扶養親族が障害者のときは、障害者控除の対象になります。',
          opts: [{ v: 'none', l: '障害者ではない' }, { v: 'gen', l: '障害者（一般）' }, { v: 'spec', l: '特別障害者' }],
          get: function () { return p.dis; }, set: function (v) { p.dis = v; },
          help: help('よく分からない', disHelp(), [['No.1160 障害者控除', URL.ta1160]]) });
      }
      add({ id: p.id + '.result', stage: stage, type: 'result', regions: kind === 'dep' ? [pre + (pre.length === 1 ? '.all' : '.name')] : rg('name'), q: personChip(p) + '：判定の結果', render: function () { return personResultHTML(p, kind); } });
    });
  }

  // 生年月日と入口（16歳以上／未満）が食い違ったら、正しい欄に移す
  function convertKind(p) {
    if (!L.isDate(p.birth)) return;
    var b = L.ageBand(p.birth);
    if (p.kind === 'dep' && b.u16) { p.kind = 'kid'; S.tri.kid = 'yes'; S.notice = '16歳未満なので、用紙の下のほうに書く人として続けます。'; }
    else if (p.kind === 'kid' && b.adult) { p.kind = 'dep'; S.tri.dep = 'yes'; S.notice = '16歳以上なので、B欄に書く人として続けます。'; }
  }

  // ---------- 結果HTML ----------
  function badge(ok, t) { return '<div class="verdict ' + (ok ? 'ok' : 'ng') + '"><span class="vi">' + (ok ? '✓' : '—') + '</span><b>' + esc(t) + '</b></div>'; }
  function reasonsHTML(arr) { return arr && arr.length ? '<ul class="reasons">' + arr.map(function (r) { return '<li>' + esc(r) + '</li>'; }).join('') + '</ul>' : ''; }

  function spouseResultHTML() {
    var c = spouseClass(), h = '';
    if (c.cls === 'A') {
      h += badge(true, 'A 源泉控除対象配偶者の欄に書きます');
      if (c.same) h += '<p>配偶者の収入が少ないので、「同一生計配偶者」にもなります。障害があるときは、障害者の控除も使えます。</p>';
    } else {
      h += badge(false, 'A 源泉控除対象配偶者の欄は空欄になります');
      if (c.same) h += '<p>ただし配偶者の収入が少ないので「同一生計配偶者」にはなります。あなた自身の収入が多くても、配偶者が障害者なら障害者の控除の対象です。</p>';
    }
    h += reasonsHTML(c.reasons);
    h += '<p class="note">配偶者の控除を受けるときは、別の「配偶者控除等申告書」も出します。<a href="' + URL.shokuji + '" target="_blank" rel="noopener">国税庁の案内 ↗</a></p>';
    h += '<p class="note">夫婦が、相手を「源泉控除対象配偶者」にすることはできません。配偶者の会社に出す用紙も確認してください。</p>';
    return h;
  }
  function personResultHTML(p, kind) {
    var c = clsPerson(p), h = '', a = L.isDate(p.birth) ? L.ageAtYearEnd(p.birth) : null;
    if (a !== null) h += '<p class="mut">令和9年末で ' + a + '歳（' + (kind === 'kid' ? '平成24年1月2日以後生まれ' : '平成24年1月1日以前生まれ') + '）</p>';
    if (c.cls === 'B') {
      var lab = [];
      if (c.flags.tokutei) lab.push(c.flags.tokutei);
      if (c.flags.roujin) lab.push('老人扶養親族（' + (c.flags.doukyo ? '同居老親等' : 'その他') + '）');
      if (!lab.length) lab.push('控除対象扶養親族（一般）');
      h += badge(true, 'B 源泉控除対象親族の欄に書きます：' + lab.join('・'));
    } else if (c.cls === 'kid') {
      h += badge(true, '住民税の「16歳未満の扶養親族」欄に書きます');
    } else h += badge(false, '申告書には書きません');
    h += reasonsHTML(c.reasons);
    if (c.cls === 'B' && c.flags.roujin && !c.flags.doukyo && ANC.indexOf(p.rel) >= 0 && p.res === 'away') h += '<p class="note">直系尊属ですが同居ではないため「その他」の老人扶養親族になります（病気の治療のための入院は同居扱い、老人ホーム入所は同居ではありません）。</p>';
    if (c.cls === 'B' && c.flags.roujin && ANC.indexOf(p.rel) < 0) h += '<p class="note">70歳以上でも、あなたまたは配偶者の父母・祖父母（直系尊属）でない人は「同居老親等」にはならず、「その他」になります。</p>';
    return h;
  }
  function selfResultHTML() {
    var m = S.me, ck = L.checkSelfC(m), h = '', any = false;
    if (m.dis !== 'none') { any = true; h += badge(true, 'あなたは障害者' + (m.dis === 'spec' ? '（特別障害者）' : '（一般）') + 'として書きます'); }
    if (m.kafu === 'kafu' || m.kafu === 'hitori') {
      any = true;
      var nm = m.kafu === 'kafu' ? '寡婦' : 'ひとり親';
      h += badge(ck.kafuOk, nm + (ck.kafuOk ? 'にチェックします' : 'は、収入の条件を超えている可能性があります'));
      if (!ck.kafuOk) h += '<p class="note">所得500万円以下（お給料だけなら約678万円以下）が条件です。超えているので、このまま書くと誤りになるおそれがあります。会社に確認してください。</p>';
    }
    if (m.kinro === 'yes') {
      any = true;
      h += badge(ck.kinroOk, '勤労学生' + (ck.kinroOk ? 'にチェックします' : 'は、収入の条件を超えている可能性があります'));
      if (!ck.kinroOk) h += '<p class="note">所得89万円以下（給与のみなら収入163万円以下）が条件です。</p>';
    }
    if (!any) h += badge(false, 'あなた自身についての記入はありません');
    return h;
  }

  // ---------- 書き写し一覧 ----------

  // ---------- 印刷用：行ごとに「印字するもの」(pr) と「手で書くもの」(hand) をつける ----------
  var PRINT_REL = ['本人', '夫', '妻', '子', '孫', '父', '母', '祖父', '祖母', '義父', '義母', '配偶者'];
  function relOk(v) { return PRINT_REL.indexOf(v) >= 0; }
  function relItems(ctx, v) { return relOk(v) ? [{ k: 'rel', ctx: ctx, text: v }] : []; }
  function dateItems(ctx, date) { var w = L.wareki(date); return w ? [{ k: 'date', ctx: ctx, wareki: w }] : []; }
  function incOk(inc) { return L.shotokuOf(inc) !== null; }
  function incItems(ctx, inc) { var s = L.shotokuOf(inc); return s === null ? [] : [{ k: 'inc', ctx: ctx, yen: s }]; }
  function catItems(k, c) {
    var o = [];
    if (c.flags.roujin) o.push({ k: 'check', id: k + (c.flags.doukyo ? '.dokyo' : '.sonota') });
    if (c.flags.tokutei === '特定扶養親族') o.push({ k: 'check', id: k + '.tokuteiFuyo' });
    else if (c.flags.tokutei === '特定親族') o.push({ k: 'check', id: k + '.tokutei' });
    return o;
  }
  function nonresItems(k, label) {
    var m = { '16歳以上30歳未満又は70歳以上': 'n16', '留学': 'study', '障害者': 'dis', '38万円以上の支払': 'n38' }[label];
    return m ? [{ k: 'check', id: k + '.nr.' + m }] : [];
  }
  function buildRows() {
    sanitizeState();
    var rows = [], me = S.me;
    function row(o) { rows.push(o); return o; }
    var w = L.wareki(me.birth);

    row({ sec: '本人', label: '所轄税務署長等・給与の支払者', region: ['tax', 'payer'], val: '勤務先の名称・所在地／管轄の税務署名／あなたの市区町村名', note: '会社で印字・記入してくれる場合があります。「給与の支払者の法人（個人）番号」は会社が書く欄です。', hand: true });
    row({ sec: '本人', label: 'あなたの氏名', region: ['name'], val: 'フリガナ（上段）と氏名（下段）', note: '用紙に直接記入', hand: true });
    row({ sec: '本人', label: 'あなたの生年月日', region: ['birth'], val: eraWrite(me.birth), note: w ? w.text + '生まれ' : '', pr: dateItems('head', me.birth) });
    row({ sec: '本人', label: '世帯主の氏名', region: ['head'], val: me.headMe === 'no' ? '世帯主の氏名' : 'あなたの氏名（あなたが世帯主）', note: me.headMe === 'no' ? '住民票の世帯主の氏名' : '', hand: true });
    row({ sec: '本人', label: 'あなたの個人番号', region: ['mynum'], val: 'マイナンバー12けた', note: 'このサイトでは入力していません。書かなくてよい場合もあるので、会社に確認', hand: true });
    row({ sec: '本人', label: 'あなたとの続柄（世帯主）', region: ['hrel'], val: me.headMe === 'no' ? (me.headRel || '（続柄）') : '本人', note: me.headMe === 'no' ? '世帯主があなたの何にあたるかを書きます（記載例には「本人」の例のみ。迷ったら会社へ）' : '記載例のとおり「本人」と書きます', pr: relItems('hrel', me.headMe === 'no' ? me.headRel : '本人'), hand: !relOk(me.headMe === 'no' ? me.headRel : '本人') });
    row({ sec: '本人', label: 'あなたの住所又は居所', region: ['addr'], val: '郵便番号と、現在の住所', note: '', hand: true });
    row({ sec: '本人', label: '配偶者の有無', region: ['sp'], val: S.tri.sp === 'yes' ? '「有」に○' : '「無」に○', note: '', pr: [{ k: 'circle', id: S.tri.sp === 'yes' ? 'sp.yes' : 'sp.no' }] });
    row({ sec: '本人', label: '従たる給与についての扶養控除等申告書の提出', region: ['sub'], val: me.sub === 'yes' ? '○を付ける' : '書かない（空欄）', note: me.sub === 'yes' ? '' : '他社に従たる給与の申告書を出していなければ空欄です', hand: me.sub === 'yes' ? '○を付ける（あなたの判断です）' : false });

    // A
    if (S.tri.sp === 'yes') {
      var sc = spouseClass(), sp = S.sp;
      if (sc.cls === 'A') {
        var abroad = sp.res === 'abroad';
        row({ sec: 'A 源泉控除対象配偶者', label: '配偶者の氏名', region: ['A.name'], val: 'フリガナ（上段）と氏名（下段）', note: '用紙に直接記入', hand: true });
        row({ sec: 'A 源泉控除対象配偶者', label: '配偶者の個人番号', region: ['A.num'], val: 'マイナンバー12けた', note: '入力していません。記載不要の場合があるので勤務先に確認', hand: true });
        row({ sec: 'A 源泉控除対象配偶者', label: '配偶者の生年月日', region: ['A.birth'], val: eraWrite(sp.birth), note: (L.wareki(sp.birth) || {}).text || '', pr: dateItems('A', sp.birth) });
        row({ sec: 'A 源泉控除対象配偶者', label: '令和9年中の所得の見積額', region: ['A.inc'], val: incomeText(sp.income) || '（自動計算のそと）', note: incomeNote(sp.income), pr: incItems('A', sp.income), hand: !incOk(sp.income) });
        if (abroad) row({ sec: 'A 源泉控除対象配偶者', label: '非居住者である親族', region: ['A.nonres'], val: '「非居住者である親族」に○', note: '親族関係書類などの添付が必要です。送金額は年末調整のときに記載します。', pr: [{ k: 'circle', id: 'A.nonres' }] });
        row({ sec: 'A 源泉控除対象配偶者', label: '住所又は居所', region: ['A.addr'], val: sp.res === 'home' ? 'あなたと同じ住所を書く' : (abroad ? '海外の住所（現地の表記で）' : '配偶者の住所（別居先）'), note: sp.res === 'home' ? '記載例では住所を書いています' : '', hand: true });
      } else {
        row({ sec: 'A 源泉控除対象配偶者', label: 'A 源泉控除対象配偶者の欄', region: ['A.all'], val: '空欄のまま', note: sc.reasons.join(' ') });
      }
    }

    // B
    var deps = activePeople('dep'), bn = 0, extras = [];
    deps.forEach(function (p) {
      var c = clsPerson(p);
      if (c.cls !== 'B') {
        var rr = ['B.all'];
        row({ sec: 'B 源泉控除対象親族', label: relShort(p.rel) + '（' + ((L.wareki(p.birth) || {}).text || '生年月日未入力') + '生まれ）', region: rr, val: '書きません', note: c.reasons.join(' '), muted: true });
        return;
      }
      bn += 1;
      if (bn > 4) { extras.push(p); return; }
      var k = 'B' + bn, sec = 'B 源泉控除対象親族（' + bn + '人目）';
      row({ sec: sec, label: '氏名', region: [k + '.name'], val: 'フリガナと氏名', note: '用紙に直接記入', hand: true });
      row({ sec: sec, label: '個人番号', region: [k + '.num'], val: 'マイナンバー12けた', note: '入力していません。記載不要の場合があるので勤務先に確認', hand: true });
      row({ sec: sec, label: 'あなたとの続柄', region: [k + '.rel'], val: relWrite(p.rel), note: '', pr: relItems(k, p.rel), hand: !relOk(p.rel) });
      row({ sec: sec, label: '生年月日', region: [k + '.birth'], val: eraWrite(p.birth), note: (L.wareki(p.birth) || {}).text || '', pr: dateItems(k, p.birth) });
      var cats = [];
      if (c.flags.roujin) cats.push('老人扶養親族の「' + (c.flags.doukyo ? '同居老親等' : 'その他') + '」');
      if (c.flags.tokutei) cats.push('「' + c.flags.tokutei + '」');
      if (cats.length) row({ sec: sec, label: '区分（老人・特定）', region: [k + '.cat'], val: cats.join('と') + 'に ✓', note: c.flags.tokutei === '特定親族' ? '所得62万円超100万円以下の19〜22歳。年末調整では「特定親族特別控除申告書」も使います。' : '', pr: catItems(k, c) });
      row({ sec: sec, label: '令和9年中の所得の見積額', region: [k + '.inc'], val: incomeText(p.income) || '（自動計算のそと）', note: incomeNote(p.income), pr: incItems(k, p.income), hand: !incOk(p.income) });
      if (c.flags.nonres) row({ sec: sec, label: '非居住者である親族', region: [k + '.nonres'], val: '「' + c.flags.nonres + '」に ✓', note: '親族関係書類・送金関係書類などの添付が必要です。送金額は年末調整のときに記載します。', pr: nonresItems(k, c.flags.nonres) });
      row({ sec: sec, label: '住所又は居所', region: [k + '.addr'], val: p.res === 'home' ? 'あなたと同じ住所を書く' : (p.res === 'abroad' ? '海外の住所（現地の表記で）' : 'その人の住所（別居先）'), note: p.res === 'home' ? '記載例では住所を書いています' : '', hand: true });
    });
    if (extras.length) {
      var who = extras.map(function (p) { return personNamePlain(p) + (yearOf(p.birth) ? '（' + yearOf(p.birth) + '）' : ''); }).join('、');
      row({ sec: 'B 源泉控除対象親族', label: '用紙に入りきらない人（5人目以降）', region: ['B.all'],
        val: who + 'は、この用紙のマスには入りません',
        note: '同じ項目（氏名・続柄・生年月日など）を、別の用紙に書いて、この申告書に添付します（国税庁の記載例）。',
        hand: '別の用紙に同じ項目を書いて添付（' + who + '）' });
    }

    // C
    var cparts = [], cnt = { gen: 0, spec: 0, specHome: 0 }, ck = L.checkSelfC(me);
    var cdis = [], cdisItems = [], miscItems = [];
    if (S.tri.self === 'yes' && me.dis !== 'none') { cdis.push('本人欄：「' + (me.dis === 'spec' ? '特別障害者' : '一般の障害者') + '」の行の「本人」に ✓'); cdisItems.push({ k: 'check', id: 'C.' + (me.dis === 'spec' ? 'spec' : 'gen') + '.me' }); }
    if (S.tri.sp === 'yes' && spouseClass().same && S.sp.senju !== 'yes' && S.sp.dis !== 'none') {
      var spRow = (S.sp.dis === 'spec' && S.sp.res === 'home') ? '同居特別障害者' : (S.sp.dis === 'spec' ? '特別障害者' : '一般の障害者');
      cdis.push('同一生計配偶者欄：「' + spRow + '」の行の「同一生計配偶者」に ✓');
      cdisItems.push({ k: 'check', id: 'C.' + (spRow === '同居特別障害者' ? 'same' : spRow === '特別障害者' ? 'spec' : 'gen') + '.sp' });
    }
    var disPeople = [];
    S.people.forEach(function (p) {
      if (p.kind === 'dep' && S.tri.dep !== 'yes') return; if (p.kind === 'kid' && S.tri.kid !== 'yes') return;
      var c = clsPerson(p);
      var ok = (p.kind === 'dep' && c.cls === 'B' && c.flags.fuyo) || (p.kind === 'kid' && c.cls === 'kid');
      if (ok && p.dis !== 'none') {
        if (p.dis === 'gen') cnt.gen += 1; else if (p.res === 'home') cnt.specHome += 1; else cnt.spec += 1;
        disPeople.push(p);
      }
    });
    if (cnt.gen) cdis.push('「一般の障害者」の行の扶養親族（　）に ' + cnt.gen + ' 人');
    if (cnt.spec) cdis.push('「特別障害者」の行の扶養親族（　）に ' + cnt.spec + ' 人');
    if (cnt.specHome) cdis.push('「同居特別障害者」の行の扶養親族（　）に ' + cnt.specHome + ' 人（同居している特別障害者）');
    [['gen', cnt.gen], ['spec', cnt.spec], ['same', cnt.specHome]].forEach(function (c) {
      if (c[1]) { cdisItems.push({ k: 'check', id: 'C.' + c[0] + '.dep' }); cdisItems.push({ k: 'count', id: 'C.' + c[0] + '.dep', n: c[1] }); }
    });
    if (cdisItems.length) cdisItems.unshift({ k: 'check', id: 'C.dis' });
    if (cdis.length) row({ sec: 'C 障害者・寡婦・ひとり親・勤労学生', label: '障害者', region: ['C.dis'], val: '「障害者」に ✓ を付け、次のとおり記入', lines: cdis, note: '「同居特別障害者」の行に書きます。', pr: cdisItems });
    var misc = [];
    if (S.tri.self === 'yes') {
      if (me.kafu === 'kafu' && ck.kafuOk) { misc.push('「寡婦」に ✓'); miscItems.push({ k: 'check', id: 'C.kafu' }); }
      if (me.kafu === 'hitori' && ck.kafuOk) { misc.push('「ひとり親」に ✓'); miscItems.push({ k: 'check', id: 'C.hitori' }); }
      if (me.kinro === 'yes' && ck.kinroOk) { misc.push('「勤労学生」に ✓'); miscItems.push({ k: 'check', id: 'C.kinro' }); }
    }
    if (misc.length) row({ sec: 'C 障害者・寡婦・ひとり親・勤労学生', label: '寡婦・ひとり親・勤労学生', region: ['C.misc'], val: misc.join('　'), note: '', pr: miscItems });
    if (cdis.length || (S.tri.self === 'yes' && me.kinro === 'yes' && ck.kinroOk)) {
      var cont = [];
      if (cdis.length) cont.push('障害の状態や、手帳の種類・交付年月日・等級などを書きます。例：「身体障害者手帳 3級 平成○年○月○日交付」。本人以外なら、その人の氏名なども（様式の裏面 ⑼イ）');
      if (S.tri.self === 'yes' && me.kinro === 'yes' && ck.kinroOk) cont.push('勤労学生：学校名、入学年月日、令和9年中の所得の種類と見積額（⑼ロ）。専修学校等の場合は証明書の写しなどを添付');
      row({ sec: 'C 障害者・寡婦・ひとり親・勤労学生', label: '障害者又は勤労学生の内容', region: ['C.content'], val: cont.join('／'), note: '', hand: true });
    }

    // D
    if (S.tri.other === 'yes') {
      activeOthers().forEach(function (o, i) {
        if (i > 1 || !o.rel) return;
        var k = 'D' + (i + 1), sec = 'D 他の所得者が控除を受ける扶養親族等（' + (i + 1) + '人目）';
        row({ sec: sec, label: '氏名', region: [k + '.name'], val: '控除を受ける家族の氏名', note: '用紙に直接記入', hand: true });
        row({ sec: sec, label: 'あなたとの続柄', region: [k + '.rel'], val: o.rel === '配偶者' ? '配偶者' : relWrite(o.rel), note: '', pr: relItems(k, o.rel), hand: !relOk(o.rel) });
        row({ sec: sec, label: '生年月日', region: [k + '.birth'], val: eraWrite(o.birth), note: (L.wareki(o.birth) || {}).text || '', pr: dateItems(k, o.birth) });
        row({ sec: sec, label: '住所又は居所', region: [k + '.addr'], val: 'その人の住所', note: '', hand: true });
        row({ sec: sec, label: '控除を受ける他の所得者（氏名・続柄・住所又は居所）', region: [k + '.owner'], val: '他の所得者の氏名／あなたとの続柄：' + (o.who || '（続柄）') + '／住所又は居所', note: '', hand: true });
      });
    }

    // 16歳未満
    var kids = activePeople('kid'), kn = 0, kex = [];
    kids.forEach(function (p) {
      var c = clsPerson(p);
      if (c.cls !== 'kid') {
        row({ sec: '住民税に関する事項（16歳未満）', label: relShort(p.rel) + '（' + ((L.wareki(p.birth) || {}).text || '生年月日未入力') + '生まれ）', region: ['K.all'], val: '書きません', note: c.reasons.join(' '), muted: true });
        return;
      }
      kn += 1;
      if (kn > 2) { kex.push(p); return; }
      var k = 'K' + kn, sec = '住民税に関する事項：16歳未満の扶養親族（' + kn + '人目）';
      row({ sec: sec, label: '氏名', region: [k + '.name'], val: 'フリガナと氏名', note: '用紙に直接記入', hand: true });
      row({ sec: sec, label: '個人番号', region: [k + '.num'], val: 'マイナンバー12けた', note: '入力していません。記載不要の場合があるので勤務先に確認', hand: true });
      row({ sec: sec, label: 'あなたとの続柄', region: [k + '.rel'], val: relWrite(p.rel), note: '', pr: relItems(k, p.rel), hand: !relOk(p.rel) });
      row({ sec: sec, label: '生年月日', region: [k + '.birth'], val: eraWrite(p.birth), note: (L.wareki(p.birth) || {}).text || '', pr: dateItems(k, p.birth) });
      row({ sec: sec, label: '住所又は居所', region: [k + '.addr'], val: p.res === 'home' ? 'あなたと同じ住所を書く' : (p.res === 'abroad' ? '海外の住所（現地の表記で）' : 'その子の住所（別居先）'), note: p.res === 'home' ? '記載例では住所を書いています' : '', hand: true });
      if (p.res === 'abroad') row({ sec: sec, label: '控除対象外国外扶養親族', region: [k + '.foreign'], val: '○を付ける', note: '親族関係書類・送金関係書類を令和10年3月15日までに市区町村へ出す必要がある場合があります（記載例）。', pr: [{ k: 'circle', id: k + '.foreign' }] });
      row({ sec: sec, label: '令和9年中の所得の見積額（退職所得を除く）', region: [k + '.inc'], val: incomeText(p.income) || '（自動計算のそと）', note: incomeNote(p.income), pr: incItems(k, p.income), hand: !incOk(p.income) });
    });
    if (kex.length) {
      var whoK = kex.map(function (p) { return personNamePlain(p) + (yearOf(p.birth) ? '（' + yearOf(p.birth) + '）' : ''); }).join('、');
      row({ sec: '住民税に関する事項（16歳未満）', label: '用紙に入りきらない人（3人目以降）', region: ['K.all'],
        val: whoK + 'は、この用紙のマスには入りません',
        note: '同じ項目を、別の用紙に書いて、この申告書に添付します。',
        hand: '別の用紙に同じ項目を書いて添付（' + whoK + '）' });
    }

    // 対象外
    row({ sec: 'このツールの対象外', label: '「退職手当等を有する配偶者・扶養親族・特定親族」「寡婦又はひとり親」（住民税欄の下段）', region: ['X.all'], val: '当てはまる人だけ記入', note: '退職手当等（源泉徴収されるもの）を受ける家族がいる場合などです。わからない点は、お住まいの市区町村へ聞いてください。住民税の欄です（様式の裏面⑾）。', muted: true });
    row({ sec: 'このツールの対象外', label: '「異動月日及び事由」', region: ['B1.idou'], val: '令和9年中に変わったときだけ記入', note: '今回は空欄でよいです。', muted: true });

    rows.forEach(function (r, i) { r.key = i + ':' + r.label; });
    var n = 0; rows.forEach(function (r) { if (!r.muted) { n += 1; r.no = n; } });
    return rows;
  }

  // ---------- 画像ペイン ----------
  var paneW = 375, paneH = 200, zoomed = false;
  function unionRect(ids) {
    var xs0 = 1e9, ys0 = 1e9, xs1 = -1, ys1 = -1;
    ids.forEach(function (id) { var r = RG.R[id]; if (!r) return; xs0 = Math.min(xs0, r[0]); ys0 = Math.min(ys0, r[1]); xs1 = Math.max(xs1, r[0] + r[2]); ys1 = Math.max(ys1, r[1] + r[3]); });
    return xs1 < 0 ? null : [xs0, ys0, xs1 - xs0, ys1 - ys0];
  }
  function stageSVG(opts) {
    var hl = opts.hl || [], dones = opts.dones || [], nums = opts.nums || [], h = '';
    h += '<svg class="ov" viewBox="0 0 ' + RG.W + ' ' + RG.H + '" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">';
    if (hl.length) {
      h += '<defs><mask id="m' + (opts.uid || '') + '"><rect width="' + RG.W + '" height="' + RG.H + '" fill="#fff"/>';
      hl.forEach(function (id) { var r = RG.R[id]; if (r) h += '<rect x="' + (r[0] - 2) + '" y="' + (r[1] - 2) + '" width="' + (r[2] + 4) + '" height="' + (r[3] + 4) + '" rx="3" fill="#000"/>'; });
      h += '</mask></defs><rect width="' + RG.W + '" height="' + RG.H + '" fill="rgba(255,255,255,.66)" mask="url(#m' + (opts.uid || '') + ')"/>';
      hl.forEach(function (id) { var r = RG.R[id]; if (r) h += '<rect class="hl" x="' + (r[0] - 2) + '" y="' + (r[1] - 2) + '" width="' + (r[2] + 4) + '" height="' + (r[3] + 4) + '" rx="3"/>'; });
    }
    dones.forEach(function (id) {
      var r = RG.R[id]; if (!r || hl.indexOf(id) >= 0) return;
      var cx = r[0] + r[2] - 7, cy = r[1] + 7;
      h += '<g class="chk"><circle cx="' + cx + '" cy="' + cy + '" r="6.5"/><path d="M' + (cx - 3.2) + ' ' + cy + 'l2.2 2.4 4.4 -4.8"/></g>';
    });
    nums.forEach(function (o) {
      var r = unionRect(o.region); if (!r) return;
      var cx = r[0] + 7, cy = r[1] + 8;
      h += '<g class="num' + (o.sel ? ' sel' : '') + (o.done ? ' dn' : '') + '"><circle cx="' + cx + '" cy="' + cy + '" r="' + (o.sel ? 9 : 7.5) + '"/><text x="' + cx + '" y="' + (cy + 3.4) + '" text-anchor="middle">' + o.no + '</text></g>';
    });
    return h + '</svg>';
  }
  function stageHTML(opts) {
    return '<div class="stage" style="width:' + RG.W + 'px;height:' + RG.H + 'px"><img src="assets/form-r9.webp?v=5b" width="' + RG.W + '" height="' + RG.H + '" alt="令和9年分 給与所得者の扶養控除等（異動）申告書（国税庁の様式）" draggable="false">' + stageSVG(opts) + '</div>';
  }
  var imgState = { hl: [], dones: [], nums: [] };
  function renderImage() {
    var wrap = $('#stageWrap'), pane = $('#imgpane');
    var b = pane.getBoundingClientRect(); paneW = b.width; paneH = b.height;
    wrap.innerHTML = stageHTML({ hl: imgState.hl, dones: imgState.dones, nums: imgState.nums, uid: 'p' });
    var st = wrap.firstChild;
    var u = unionRect(imgState.hl), vx = 0, vy = 0, vw = RG.W;
    if (u) {
      var pad = 28, needW = u[2] + pad * 2, needH = u[3] + pad * 2;
      vw = Math.max(needW, needH * paneW / paneH, 330);
      vw = Math.min(vw, RG.W);
      var vh = vw * paneH / paneW;
      vx = u[0] + u[2] / 2 - vw / 2; vy = u[1] + u[3] / 2 - vh / 2;
      vx = Math.max(0, Math.min(RG.W - vw, vx)); vy = Math.max(0, Math.min(RG.H - vh, vy));
    } else {
      // 全体表示: 幅いっぱいにして中央寄せ
      var vh0 = vw * paneH / paneW; vy = Math.max(0, (RG.H - vh0) / 2);
      if (vh0 > RG.H) { vw = RG.H * paneW / paneH; vx = (RG.W - vw) / 2; vy = 0; }
    }
    var sc = paneW / vw;
    st.style.transformOrigin = '0 0';
    st.style.transform = 'translate(' + (-vx * sc) + 'px,' + (-vy * sc) + 'px) scale(' + sc + ')';
    pane.setAttribute('data-view', [vx.toFixed(0), vy.toFixed(0), vw.toFixed(0)].join(','));
  }
  function openOverlay() {
    var ov = $('#overlay'), sc = $('#ovScroll'), s = 1.7;
    sc.innerHTML = '<div style="width:' + RG.W * s + 'px;height:' + RG.H * s + 'px;position:relative"><div style="transform:scale(' + s + ');transform-origin:0 0;position:absolute;left:0;top:0">' + stageHTML({ hl: imgState.hl, dones: imgState.dones, nums: imgState.nums, uid: 'o' }) + '</div></div>';
    ov.hidden = false; document.body.classList.add('noscroll');
    var u = unionRect(imgState.hl.length ? imgState.hl : []);
    var vw = window.innerWidth, vh = window.innerHeight;
    if (u) { sc.scrollLeft = Math.max(0, (u[0] + u[2] / 2) * s - vw / 2); sc.scrollTop = Math.max(0, (u[1] + u[3] / 2) * s - vh / 2); }
    else { sc.scrollLeft = 0; sc.scrollTop = 0; }
  }
  function closeOverlay() { $('#overlay').hidden = true; document.body.classList.remove('noscroll'); }

  // ---------- 描画 ----------
  var steps = [];
  function stepIndex(id) { for (var i = 0; i < steps.length; i++) if (steps[i].id === id) return i; return -1; }
  function currentStep() { var i = stepIndex(S.stepId); if (i < 0) { S.stepId = steps[0].id; i = 0; } return steps[i]; }

  function renderStages() {
    var seen = [], cur = currentStep().stage;
    steps.forEach(function (s) { if (seen.indexOf(s.stage) < 0) seen.push(s.stage); });
    seen.sort(function (a, b) { return STAGE_ORDER.indexOf(a) - STAGE_ORDER.indexOf(b); });
    var curI = seen.indexOf(cur);
    $('#stages').innerHTML = '<ol>' + seen.map(function (s, i) {
      return '<li class="' + (s === cur ? 'cur' : i < curI ? 'past' : '') + '"' + (s === cur ? ' aria-current="step"' : '') + '>' + esc(s) + '</li>';
    }).join('') + '</ol>';
    var c = $('#stages li.cur'); if (c && c.scrollIntoView) { var nav = $('#stages'); nav.scrollLeft = Math.max(0, c.offsetLeft - nav.clientWidth / 2 + c.clientWidth / 2); }
  }

  function doneRegions() {
    var out = [];
    Object.keys(S.done).forEach(function (id) { var i = stepIndex(id); if (i >= 0 && steps[i].regions.length && steps[i].type !== 'result') { var r = steps[i].regions[0]; if (out.indexOf(r) < 0) out.push(r); } });
    return out;
  }

  function render() {
    steps = buildSteps();
    var st = currentStep(), main = $('#main'), foot = $('#foot');
    if (!st.help && st.type !== 'list' && st.type !== 'intro' && st.type !== 'result' && st.type !== 'income') st.help = defaultHelp(st);
    document.body.setAttribute('data-step', st.id); document.body.setAttribute('data-type', st.type);
    renderStages();
    var idx = stepIndex(st.id);
    var h = '';
    if (S.notice) { h += '<div class="notice" role="status">' + esc(S.notice) + '</div>'; S.notice = ''; }
    foot.innerHTML = ''; foot.className = 'foot';
    imgState = { hl: st.regions || [], dones: doneRegions(), nums: [] };
    var onNext = null, nextLabel = '次へ', nextDisabled = false;

    if (st.type === 'intro') {
      imgState.hl = []; imgState.dones = [];
      h += '<div class="card intro"><h1>扶養控除等申告書の<br>書き方ガイド</h1>' +
        '<p class="lead">紙の申告書を、上から順に、ひとつずつ案内します。</p>' +
        '<div class="box"><h2>用意するもの</h2><ul class="check"><li>家族みんなの<b>生年月日</b></li><li>家族の、<b>令和9年（2027年1月〜12月）の収入の見込み</b>（だいたいでOK）</li><li>手元に印刷した申告書（なくても進められます）</li></ul><p class="time">⏱ 所要時間：約5分（家族の人数で変わります）</p></div>' +
        '<p class="privacy">🔒 答えた内容は、このタブのあいだだけ残ります（タブを閉じると消えます）。インターネットには送りません。マイナンバーの入力もありません。</p>' +
        '<details class="why"><summary>どの年の用紙？</summary><div class="d"><p>これから書くのは、<b>令和9年分</b>の用紙です。令和9年（2027年）のお給料の税金を計算するために使います。</p><p>家族を扶養に入れる収入の上限は、令和7年と令和8年に、2回広がりました。</p><p>所得の上限は、48万円から58万円、いまは62万円です。前に「対象外」と思った人も、入るかもしれません。</p><p>年の途中で家族が増えた人などは、令和8年分の用紙でも手続きが必要なことがあります。くわしくは会社や、下のリンクで確認してください。</p>' + links([['国税庁：扶養控除等の（異動）申告', URL.page], ['令和9年分 様式（PDF）', URL.form], ['令和9年分 記載例（PDF）', URL.example], ['令和8年分 年末調整のしかた（p.8）', URL.shikata]]) + '</div></details>' +
        '<p class="disc">' + DISCLAIMER + '</p></div>';
      nextLabel = 'はじめる';
      onNext = go;
    } else if (st.type === 'roster') {
      h += rosterHTML(st);
      onNext = go;
    } else if (st.type === 'info') {
      h += '<div class="card">' + eyebrow(st) + '<h2 class="q">' + esc(st.q) + '</h2>' + docLine(st.doc) + '<div class="body">' + st.html + '</div>' + helpHTML(st.help) + '</div>';
      onNext = go;
    } else if (st.type === 'choice') {
      h += '<div class="card">' + eyebrow(st) + '<h2 class="q">' + esc(st.q) + '</h2>' + (st.sub ? '<p class="sub">' + esc(st.sub) + '</p>' : '') + docLine(st.doc) + '<div class="opts" role="radiogroup">' +
        st.opts.map(function (o) { return '<button type="button" class="opt' + (st.get() === o.v ? ' sel' : '') + '" role="radio" aria-checked="' + (st.get() === o.v) + '" data-v="' + esc(o.v) + '">' + esc(o.l) + '</button>'; }).join('') + '</div>' + helpHTML(st.help) + '</div>';
      onNext = st.get() ? go : null;
    } else if (st.type === 'date') {
      h += '<div class="card">' + eyebrow(st) + '<h2 class="q">' + esc(st.q) + '</h2>' + (st.sub ? '<p class="sub">' + esc(st.sub) + '</p>' : '') + docLine(st.doc) +
        '<label class="fld"><span class="lbl">生年月日（西暦）</span><input id="dt" type="date" min="' + st.min + '" max="' + st.max + '" value="' + esc(st.get()) + '" inputmode="numeric"></label><div id="dtInfo" class="info-live" aria-live="polite"></div></div>';
      onNext = go; nextDisabled = !L.isDate(st.get());
    } else if (st.type === 'income') {
      h += incomeCard(st);
      nextDisabled = !incomeValid(st.get(), st.who);
      onNext = go;
    } else if (st.type === 'result') {
      h += '<div class="card">' + eyebrow(st) + '<h2 class="q">' + esc(st.q) + '</h2>' + docLine(st.doc) + '<div class="body">' + st.render() + '</div></div>';
      onNext = go;
    } else if (st.type === 'list') {
      var rows = buildRows(); var shown = rows;
      imgState.nums = rows.filter(function (r) { return r.no; }).map(function (r) { return { no: r.no, region: r.region, done: !!S.checked[r.key] }; });
      imgState.dones = []; imgState.hl = [];
      h += listHTML(rows);
    } else if (st.type === 'print') {
      fixPrint();
      imgState.dones = []; imgState.hl = [];
      h += printHTML();
      nextLabel = 'この内容で印刷する'; onNext = doPrint;
    }

    main.innerHTML = h; main.scrollTop = 0;
    renderImage();
    wireCommon(st);

    // フッター
    var f = '';
    if (idx > 0 && st.type !== 'intro') f += '<button type="button" id="bBack" class="btn ghost">← 戻る</button>';
    if (st.type === 'list') { f += '<button type="button" id="bNext" class="btn pri">用紙に印刷する →</button>'; onNext = go; }
    else if (onNext) f += '<button type="button" id="bNext" class="btn pri"' + (nextDisabled ? ' disabled' : '') + '>' + nextLabel + (st.type === 'result' && nextLabel === '次へ' ? ' →' : '') + '</button>';
    foot.innerHTML = f;
    var bb = $('#bBack'); if (bb) bb.onclick = back;
    var bn = $('#bNext'); if (bn) bn.onclick = function () { if (!bn.disabled) onNext(); };
    foot.hidden = false;

    if (st.type === 'roster') wireRoster();
    if (st.type === 'choice') {
      Array.prototype.forEach.call(main.querySelectorAll('.opt'), function (b) {
        b.onclick = function () {
          Array.prototype.forEach.call(main.querySelectorAll('.opt'), function (x) { x.classList.remove('sel'); });
          b.classList.add('sel'); st.set(b.getAttribute('data-v'));
          setTimeout(go, 180);
        };
      });
    }
    if (st.type === 'date') wireDate(st);
    if (st.type === 'income') wireIncome(st);
    if (st.type === 'list') wireList(rows);
    if (st.type === 'print') wirePrint();
    if (window.NMRuby) window.NMRuby.apply(document.getElementById('app'));
    persist();
  }

  function eyebrow(st) {
    var p = (st.id.charAt(0) === 'p' || st.id.charAt(0) === 'o') ? '' : '';
    return '<div class="eyebrow">' + esc(st.stage) + '</div>';
  }
  function helpHTML(hp) {
    if (!hp) return '';
    return '<details class="help"><summary>' + esc(hp.summary) + '</summary><div class="d">' + hp.html + (hp.links.length ? links(hp.links) : '') + '</div></details>';
  }

  var histIgnore = false;
  function snapshot() { return { sid: S.stepId, hist: S.hist.slice() }; }
  function applySnap(st) {
    if (!st || !st.sid) return false;
    S.stepId = st.sid;
    S.hist = (st.hist || []).slice();
    return true;
  }
  function pushHist() {
    histIgnore = true;
    try { history.pushState(snapshot(), '', location.pathname + location.search); } catch (e) {}
    histIgnore = false;
  }
  function replaceHist() {
    histIgnore = true;
    try { history.replaceState(snapshot(), '', location.pathname + location.search); } catch (e) {}
    histIgnore = false;
  }
  function go() {
    var st = currentStep(); S.done[st.id] = true; S.hist.push(st.id);
    steps = buildSteps();
    var i = stepIndex(st.id);
    var nx = steps[Math.min(steps.length - 1, i + 1)];
    S.stepId = nx.id; pushHist(); render(); focusMain();
  }
  function back() {
    var prev = S.hist.pop(); if (!prev) return;
    steps = buildSteps();
    if (stepIndex(prev) < 0) { var j = Math.max(0, stepIndex(S.stepId) - 1); prev = steps[j].id; }
    S.stepId = prev; render(); focusMain();
    histIgnore = true;
    try { history.back(); } catch (e) { histIgnore = false; }
  }
  function onPopState(e) {
    if (histIgnore) { histIgnore = false; return; }
    if (applySnap(e.state)) { steps = buildSteps(); render(); focusMain(); }
  }
  function focusMain() { var m = $('#main'); m.scrollTop = 0; try { m.focus({ preventScroll: true }); } catch (e) { } }

  function wireCommon() {
    $('#zoomBtn').hidden = false;
  }

  // 日付
  function wireDate(st) {
    var inp = $('#dt'), info = $('#dtInfo'), bn = $('#bNext');
    function upd() {
      var v = inp.value, ok = L.isDate(v) && v >= st.min && v <= st.max, t = '';
      if (ok) {
        var w = L.wareki(v), a = L.ageAtYearEnd(v);
        t = '<div class="wa">' + esc(w.text) + '</div>';
        t += '<div class="wr">用紙には：' + esc(eraWrite(v)) + '</div>';
        if (st.id !== 'm.birth' && st.id.indexOf('s.') !== 0 && st.id.charAt(0) !== 'o') {
          var b = L.ageBand(v);
          var tags = [];
          tags.push(b.u16 ? '16歳未満（平成24年1月2日以後生まれ）' : '16歳以上（平成24年1月1日以前生まれ）');
          if (b.tokutei) tags.push('19歳以上23歳未満（特定扶養親族・特定親族の年齢）');
          if (b.roujin) tags.push('70歳以上（老人扶養親族の年齢）');
          t += '<div class="age">令和9年12月31日時点：' + a + '歳<br>' + tags.map(function (x) { return '<span class="tag">' + esc(x) + '</span>'; }).join('') + '</div>';
        }
      } else if (v) t = '<div class="err">' + (L.isDate(v) ? '範囲外の日付です。' : '日付を確認してください。') + '</div>';
      info.innerHTML = t; if (bn) bn.disabled = !ok;
      if (ok) st.set(v);
    }
    inp.addEventListener('input', upd); inp.addEventListener('change', upd); upd();
  }

  // 収入
  function incomeValid(i, who) {
    if (!i) return false;
    if (i.mode === 'none') return true;
    if (i.mode === 'salary') {
      if (i.amount != null && i.amount >= 0) {
        if (i.bracket && BR[i.bracket] && (i.amount < BR[i.bracket].min || i.amount > BR[i.bracket].max)) return false;
        return true;
      }
      return who === 'me' && !!i.bracket;
    }
    if (i.mode === 'other') return L.shotokuOf(i) != null;
    return false;
  }
  var FAMILY_BRACKETS = ['le136', 'gt136_le169', 'gt169_le174', 'gt174_le197', 'gt197'];
  var ME_BRACKETS = ['le163', 'gt163_le677', 'gt677_le1095', 'gt1095_le1110', 'gt1110'];
  function showExact(i) {
    return i && (i.mode === 'other' || (i.mode === 'salary' && (i.exact || i.amount != null || i.bracket)));
  }
  function birthForIncome(st) {
    if (st.person && st.person.birth) return st.person.birth;
    if (st.who === 'spouse') return S.sp.birth;
    if (st.who === 'me') return S.me.birth;
    return '';
  }

  function incomeCard(st) {
    var i = st.get() || { mode: null };
    var modes = [{ v: 'none', l: '収入はない（0円）' }, { v: 'salary', l: 'お給料・パート・アルバイトだけ' }, { v: 'other', l: '年金や事業などの収入もある' }];
    var hp = help('よく分からない',
      '<p>聞くのは、<b>令和9年（2027年1月〜12月）の見込み</b>です。去年の金額ではありません。</p>' +
      '<p>お給料だけのとき、用紙に書く数字は、年収から「給与所得控除」を引いた金額です。年収が74.1万円未満なら 0円です。高い年収も、国税庁の表で計算します。</p>' +
      '<p>年金は、年収から「公的年金等控除」を引いた金額です。</p>' +
      '<p>遺族年金・障害年金は、非課税なので入れません。</p>' +
      '<p>事業は、収入から経費を引いた金額です。青色申告の人は、特別控除（最大65万円）を引いたあとの金額を入れてください。</p>' +
      '<p>お給料と年金の両方があるときは、足したうえで「所得金額調整控除」も引きます。</p>',
      [['令和9年分 様式（裏面）4 扶養親族等の範囲', URL.form], ['No.1410 給与所得控除', URL.ta1410], ['No.1600 公的年金等の課税関係', URL.ta1600], ['No.1411 所得金額調整控除', URL.ta1411], ['No.1180 扶養控除（Q6 非課税の年金）', URL.ta1180], ['No.2072 青色申告特別控除', URL.ta2072], ['記載例（令和9年分）参考表', URL.example]]
    );
    var h = '<div class="card">' + eyebrow(st) + '<h2 class="q">' + esc(st.q) + '</h2>' + (st.sub ? '<p class="sub">' + esc(st.sub) + '</p>' : '') + docLine(st.doc);
    h += '<div class="opts inc" role="radiogroup">' + modes.map(function (o) { return '<button type="button" class="opt' + (i.mode === o.v ? ' sel' : '') + '" role="radio" aria-checked="' + (i.mode === o.v) + '" data-m="' + o.v + '">' + o.l + '</button>'; }).join('') + '</div>';
    if (i.mode === 'salary') {
      var keys = st.who === 'me' ? ME_BRACKETS : FAMILY_BRACKETS;
      h += '<p class="sub">当てはまる金額のボタンを選んでください。</p><div class="opts brackets" role="group">';
      keys.forEach(function (k) {
        var b = BR[k];
        h += '<button type="button" class="opt' + (i.bracket === k ? ' sel' : '') + '" data-br="' + k + '"' + (b.hint ? ' title="' + esc(b.hint) + '"' : '') + '>' + esc(b.label) + '</button>';
      });
      h += '</div>';
      if (!i.bracket && !i.exact) h += '<button type="button" class="opt ghost" id="btnExact">年収を数字で入れる</button>';
      var needAmt = st.who !== 'me' || i.exact || i.amount != null;
      if (i.bracket || i.exact || i.amount != null) {
        var range = '';
        if (i.bracket && BR[i.bracket]) range = '（' + BR[i.bracket].label + '）';
        h += '<div id="incBox" class="incbox"><label class="fld"><span class="lbl" id="incLbl">年収（税金や保険料を引く前）' + esc(range) + '</span><span class="yen"><input id="incAmt" type="text" inputmode="numeric" autocomplete="off" placeholder="例：1,200,000" value="' + (i.amount != null ? fmtNum(i.amount) : '') + '"><b>円</b></span></label></div>';
        if (i.bracket && BR[i.bracket] && BR[i.bracket].hint) h += '<p class="mut">' + esc(BR[i.bracket].hint) + '</p>';
      } else {
        h += '<div id="incBox" class="incbox" hidden><label class="fld"><span class="lbl" id="incLbl">年収（税金や保険料を引く前）</span><span class="yen"><input id="incAmt" type="text" inputmode="numeric" autocomplete="off" placeholder="例：1,200,000" value=""><b>円</b></span></label></div>';
      }
    }
    if (i.mode === 'other') {
      h += '<div class="other-help">' +
        '<p>年金は、年収から「公的年金等控除」を引いた金額です。</p>' +
        '<p>遺族年金・障害年金は、非課税なので入れません。</p>' +
        '<p>事業は、収入から経費を引いた金額を入れてください。</p>' +
        '<p>青色申告の人は、特別控除（最大65万円）を引いたあとの金額です。</p>' +
        '<p>お給料と年金の両方があるときは、足して「所得金額調整控除」も引きます。</p>' + '<p>令和9年から、控除の合計が280万円を超えると、年金の控除が減ることがあります。</p>' +
        '<p><a href="' + URL.ta1600 + '" target="_blank" rel="noopener">国税庁 No.1600 公的年金等の課税関係 ↗</a></p>' +
        '<p><a href="' + URL.ta1411 + '" target="_blank" rel="noopener">国税庁 No.1411 所得金額調整控除 ↗</a></p>' +
        '<p><a href="' + URL.ta1180 + '" target="_blank" rel="noopener">国税庁 No.1180（Q6 非課税の年金） ↗</a></p>' +
        '<p><a href="' + URL.ta2072 + '" target="_blank" rel="noopener">国税庁 No.2072 青色申告特別控除 ↗</a></p></div>';
      var age65 = (i.pension65 != null) ? i.pension65 : (L.isAge65R9(birthForIncome(st)) === true);
      h += '<label class="fld"><span class="lbl">お給料の年収（税金などを引く前）。なければ空欄</span><span class="yen"><input id="incSal" type="text" inputmode="numeric" autocomplete="off" value="' + (i.salary != null ? fmtNum(i.salary) : '') + '"><b>円</b></span></label>';
      h += '<label class="fld"><span class="lbl">公的年金の年収（税金などを引く前）。なければ空欄</span><span class="yen"><input id="incPen" type="text" inputmode="numeric" autocomplete="off" value="' + (i.pension != null ? fmtNum(i.pension) : '') + '"><b>円</b></span></label>';
      h += '<div class="opts age65" role="group" aria-label="65さい"><p class="sub">令和9年の終わりに、65さい以上ですか？（年金があるとき）</p>';
      h += '<button type="button" class="opt nowrap' + (age65 ? ' sel' : '') + '" data-p65="1">はい（65さい以上）</button>';
      h += '<button type="button" class="opt nowrap' + (i.pension != null && !age65 ? ' sel' : '') + '" data-p65="0">いいえ（65さい未満）</button></div>';
      h += '<label class="fld"><span class="lbl">事業などの金額（収入から経費を引いたあと）。なければ空欄</span><span class="yen"><input id="incBiz" type="text" inputmode="numeric" autocomplete="off" value="' + (i.business != null ? fmtNum(i.business) : '') + '"><b>円</b></span></label>';
      h += '<p class="mut">公的年金以外の所得が1,000万円を超える人は、控除の表が異なります。国税庁の案内で確認してください。</p>';
    }
    h += '<div id="incInfo" class="info-live" aria-live="polite"></div>' + helpHTML(hp) + '</div>';
    return h;
  }

  function wireIncome(st) {
    var cur = st.get() || { mode: null }, amt = $('#incAmt'), lbl = $('#incLbl'), info = $('#incInfo'), bn = $('#bNext');
    function verdict(i) {
      var t = '';
      var s = L.shotokuOf(i);
      if (i.mode === 'none') t = '<div class="calc">用紙に書く数字：<b>0円</b></div>';
      else if (i.mode === 'salary') {
        if (i.amount == null) {
          if (i.bracket && BR[i.bracket]) t = '<div class="calc">選んだ区分：<b>' + esc(BR[i.bracket].label) + '</b>' + (st.who === 'me' ? '。判定に使います。' : '。下にだいたいの年収を入れると、書く数字が出ます。') + '</div>';
        } else if (s === 0) t = '<div class="calc">年収 ' + yenMan(i.amount) + ' は 74.1万円未満なので、書く数字は <b>0円</b> です。</div>';
        else if (s === null) t = '<div class="calc">この年収では、自動計算ができません。会社や税務署で確認してください。</div>';
        else {
          t = '<div class="calc">年収 ' + yenMan(i.amount) + '。書く数字は <b>' + yen(s) + '</b> です。</div>';
          if (st.who === 'me' && i.amount >= 10950000) {
            t += '<div class="calc">配偶者の判定の目安は、お給料だけなら年約1,095万円（場合により約1,110万円）です。さいごは会社や税務署へ。</div>';
          }
        }
        if (i.amount != null && i.bracket && BR[i.bracket] && (i.amount < BR[i.bracket].min || i.amount > BR[i.bracket].max)) {
          t += '<div class="err">選んだ区分と、数字がずれています。どちらかを直すまで、次へは進めません。</div>';
        }
      } else if (i.mode === 'other') {
        if (s == null) t = '<p class="mut">当てはまるマスに、だいたいの金額を入れてください。</p>';
        else {
          t = '<div class="calc">用紙に書く数字：<b>' + yen(s) + '</b></div>';
          if (i.salary && i.pension) t += '<p class="mut">お給料と年金の両方があるので、「所得金額調整控除」を引いています。</p>';
          if (i.pension) t += '<p class="mut">年金は、国税庁 No.1600 の表で計算したあとの金額です。遺族年金・障害年金は入れていません。</p>';
          if (st.who === 'me' && s >= 9000000) {
            t += '<div class="calc">配偶者の判定の目安は、所得900万円以下です。お給料だけなら年約1,095万円（場合により約1,110万円）。さいごは会社や税務署へ。</div>';
          }
        }
        if (st.who === 'spouse' && s != null) {
          var okA = L.within(i, T.SPOUSE_GENSEN_INCOME, T.SPOUSE_GENSEN_SALARY), okS = L.within(i, T.SPOUSE_SAME_INCOME, T.SPOUSE_SAME_SALARY);
          t += '<div class="judge ' + (okA ? 'ok' : 'ng') + '">配偶者の欄の目安（所得95万円以下）→ ' + (okA ? 'おさまる' : '超えています') + (okA ? '　／　所得62万円以下：' + (okS ? 'おさまる' : '超えています') : '') + '</div>';
        } else if ((st.who === 'dep' || st.who === 'kid') && s != null) {
          var okD = L.within(i, T.DEP_INCOME, T.DEP_SALARY);
          var extra = '';
          if (!okD && st.person && L.isDate(st.person.birth) && L.ageBand(st.person.birth).tokutei) {
            var okT = L.within(i, T.TOKUTEI_GENSEN_INCOME, T.TOKUTEI_GENSEN_SALARY);
            extra = okT ? ' 19〜22歳なら、特定親族としてB欄に書けます。' : ' 特定親族の目安も超えています。';
          }
          t += '<div class="judge ' + (okD || /特定親族/.test(extra) && extra.indexOf('超え') < 0 ? 'ok' : 'ng') + '">家族の目安（所得62万円以下）→ ' + (okD ? 'おさまる' : '超えています') + extra + '</div>';
        }
      }
      if (i.mode === 'salary' && (i.amount != null || i.mode === 'none')) {
        if (st.who === 'spouse') {
          var okA2 = L.within(i, T.SPOUSE_GENSEN_INCOME, T.SPOUSE_GENSEN_SALARY), okS2 = L.within(i, T.SPOUSE_SAME_INCOME, T.SPOUSE_SAME_SALARY);
          t += '<div class="judge ' + (okA2 ? 'ok' : 'ng') + '">配偶者の欄の目安（所得95万円以下）→ ' + (okA2 ? 'おさまる' : '超えています') + (okA2 ? '　／　所得62万円以下：' + (okS2 ? 'おさまる' : '超えています') : '') + '</div>';
        } else if (st.who === 'dep' || st.who === 'kid') {
          var okD2 = L.within(i, T.DEP_INCOME, T.DEP_SALARY);
          var extra2 = '';
          if (!okD2 && st.person && L.isDate(st.person.birth) && L.ageBand(st.person.birth).tokutei) {
            var okT2 = L.within(i, T.TOKUTEI_GENSEN_INCOME, T.TOKUTEI_GENSEN_SALARY);
            extra2 = okT2 ? ' 19〜22歳なら、特定親族としてB欄に書けます。' : ' 特定親族の目安も超えています。';
          }
          t += '<div class="judge ' + (okD2 || /特定親族/.test(extra2) && extra2.indexOf('超え') < 0 ? 'ok' : 'ng') + '">家族の目安（所得62万円以下）→ ' + (okD2 ? 'おさまる' : '超えています') + extra2 + '</div>';
        } else if (st.who === 'me') {
          t += '<div class="judge ok">判定にだけ使います。</div>';
        }
      }
      return t;
    }
    function packFromInputs() {
      var o = { mode: cur.mode };
      if (cur.bracket) o.bracket = cur.bracket;
      if (cur.exact) o.exact = true;
      if (cur.mode === 'salary' && amt) {
        var r = parseIncome(amt.value);
        if (r.ok) o.amount = r.amount;
        else if (!r.empty) o.error = r.error;
      }
      if (cur.mode === 'other') {
        function read(id, key) {
          var el = $('#' + id); if (!el || !el.value.trim()) return;
          var r = parseIncome(el.value);
          if (r.ok) o[key] = r.amount;
          else if (!r.empty) o.error = r.error;
        }
        read('incSal', 'salary'); read('incPen', 'pension'); read('incBiz', 'business');
        if (cur.pension65 != null) o.pension65 = cur.pension65;
        else {
          var auto = L.isAge65R9(birthForIncome(st));
          if (auto != null) o.pension65 = auto;
        }
      }
      return o;
    }
    function upd() {
      cur = packFromInputs();
      var err = cur.error ? '<div class="err">' + esc(cur.error) + '</div>' : '';
      if (info) { info.innerHTML = err || (cur.mode ? verdict(cur) : ''); if (window.NMRuby) window.NMRuby.apply(info); }
      if (bn) bn.disabled = !incomeValid(cur, st.who);
      if (cur.mode) { var saved = Object.assign({}, cur); delete saved.error; st.set(saved); } else st.set(null);
      persist();
    }
    function saveIncome(obj) { st.set(obj); persist(); render(); }
    Array.prototype.forEach.call(document.querySelectorAll('.opt[data-m]'), function (b) {
      b.onclick = function () {
        var m = b.getAttribute('data-m');
        if (m === 'none') saveIncome({ mode: 'none' });
        else if (m === 'salary') saveIncome({ mode: 'salary' });
        else saveIncome({ mode: 'other', pension65: L.isAge65R9(birthForIncome(st)) === true });
      };
    });
    Array.prototype.forEach.call(document.querySelectorAll('.opt[data-br]'), function (b) {
      b.onclick = function () { saveIncome({ mode: 'salary', bracket: b.getAttribute('data-br') }); };
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-p65]'), function (b) {
      b.onclick = function () {
        cur = packFromInputs();
        cur.pension65 = b.getAttribute('data-p65') === '1';
        saveIncome(cur);
      };
    });
    var bx = $('#btnExact');
    if (bx) bx.onclick = function () { saveIncome({ mode: 'salary', exact: true }); };
    ['incAmt', 'incSal', 'incPen', 'incBiz'].forEach(function (id) {
      var el = $('#' + id);
      if (!el) return;
      el.addEventListener('input', function () {
        var r = parseIncome(el.value);
        if (r.ok) el.value = fmtNum(r.amount);
        upd();
      });
    });
    upd();
    if (amt && showExact(cur) && cur.mode === 'salary' && (cur.exact || cur.bracket)) try { amt.focus({ preventScroll: true }); } catch (e) {}
  }

  // ---------- 一覧 ----------
  function tehonHTML(region, tehon) {
    var id = region && region[0];
    var r = id && RG.R[id];
    if (!r) return '';
    var overlay = '', place = 'on';
    if (tehon && typeof tehon === 'object') { overlay = tehon.text || ''; place = tehon.place || 'on'; }
    else overlay = tehon || '';
    var x = r[0], y = r[1], w = r[2], h = r[3];
    var posX = (w >= RG.W - 0.5) ? 0 : (x / (RG.W - w) * 100);
    var posY = (h >= RG.H - 0.5) ? 0 : (y / (RG.H - h) * 100);
    var size = (RG.W / w * 100).toFixed(2) + '% auto';
    var style = "background-image:url('assets/form-r9.webp?v=5b');background-repeat:no-repeat;background-position:" + posX.toFixed(2) + '% ' + posY.toFixed(2) + '%;background-size:' + size + ';aspect-ratio:' + w + ' / ' + h + ';';
    var beside = place === 'beside' && overlay;
    var ov = (!beside && overlay) ? '<span class="tehon-txt">' + esc(overlay) + '</span>' : '';
    var side = beside ? '<span class="tehon-beside">' + esc(overlay) + '</span>' : '';
    return '<div class="tehon' + (beside ? ' tehon-split' : '') + '" aria-label="お手本"><div class="tehon-crop" style="' + style + '">' + ov + '</div>' + side + '<span class="tehon-cap">お手本</span></div>';
  }
  function autoTehon(o) {
    if (o.tehon) return typeof o.tehon === 'object' ? o.tehon : { text: o.tehon, place: 'on' };
    var v = o.val || '', lab = o.label || '';
    var m = v.match(/「(.)」を○で囲み\s*(\d+)\s*年\s*(\d+)\s*月\s*(\d+)\s*日/);
    if (/生年月日/.test(lab) && m) {
      return { text: m[1] + 'に○、' + Number(m[2]) + '・' + Number(m[3]) + '・' + Number(m[4]) + ' と書く', place: 'beside' };
    }
    if (/続柄/.test(lab) && v && v.indexOf('（続柄）') < 0 && v !== '書きません') {
      return { text: v, place: v.length <= 6 ? 'on' : 'beside' };
    }
    if (/「有」に○/.test(v)) return { text: '「有」に○', place: 'beside' };
    if (/「無」に○/.test(v)) return { text: '「無」に○', place: 'beside' };
    if (/^\d{1,3}(,\d{3})*円$/.test(v)) return { text: v, place: 'on' };
    if (/あなたと同じ住所/.test(v)) return { text: '', place: 'on' };
    if (/区分/.test(lab)) {
      var bits = [];
      if (/同居老親等/.test(v)) bits.push('「同居老親等」');
      else if (/その他/.test(v) && /老人|「その他」/.test(v)) bits.push('「その他」');
      if (/特定親族/.test(v)) bits.push('「特定親族」');
      if (/特定扶養/.test(v) && bits.indexOf('「特定親族」') < 0) bits.push('「特定扶養親族」');
      if (bits.length) return { text: bits.join('と') + 'に○', place: 'beside' };
    }
    if (/寡婦/.test(v) && /勤労学生/.test(v)) return { text: '「寡婦」と「勤労学生」に○', place: 'beside' };
    if (/「寡婦」に ✓/.test(v)) return { text: '「寡婦」に○', place: 'beside' };
    if (/○を付ける/.test(v) && /従たる/.test(lab)) return { text: '提出しているときに○', place: 'beside' };
    return { text: '', place: 'on' };
  }
  function rowHTML(r) {
    var h = '<li class="row' + (r.muted ? ' muted' : '') + (S.checked[r.key] ? ' dn' : '') + '" data-key="' + esc(r.key) + '">';
    h += '<div class="rno">' + (r.no ? '<span class="circ">' + r.no + '</span>' : '<span class="circ off">–</span>') + '</div><div class="rbody">';
    if (!r.muted) h += tehonHTML(r.region, autoTehon(r));
    h += '<div class="rlab">' + esc(r.label) + '</div><div class="rval">' + esc(r.val) + '</div>';
    if (r.lines) h += '<ul class="rlines">' + r.lines.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
    if (r.note) h += '<div class="rnote">' + esc(r.note) + '</div>';
    h += '</div>';
    if (r.no) h += '<label class="wrote"><input type="checkbox" ' + (S.checked[r.key] ? 'checked' : '') + '><span>書いた</span></label>';
    return h + '</li>';
  }
  function listHTML(rows) {
    var h = '<div class="card list"><div class="eyebrow">書き写し</div><h2 class="q">用紙に書き写す内容</h2><p class="sub">上から順に、用紙の欄の順番どおりです。各行の小さな画像は、そのマスの「お手本」です。行をタップすると、上の用紙でその欄が光ります。</p>';
    h += '<p class="prog" id="prog"></p>';
    var secs = [], cur = null;
    rows.forEach(function (r) { if (r.sec !== cur) { secs.push({ sec: r.sec, rows: [] }); cur = r.sec; } secs[secs.length - 1].rows.push(r); });
    secs.forEach(function (s) { h += '<h3 class="sec">' + esc(s.sec) + '</h3><ul class="rows">' + s.rows.map(rowHTML).join('') + '</ul>'; });
    h += '<div class="memo"><h3 class="sec">判定メモ</h3>' + memoHTML() + '</div>';
    h += '<div class="memo"><h3 class="sec">この結果の根拠（国税庁）</h3><ul class="src">' +
      '<li>様式・数値：<a href="' + URL.form + '" target="_blank" rel="noopener">令和9年分 様式（裏面「4 扶養親族等の範囲」）↗</a></li>' +
      '<li>書き方：<a href="' + URL.example + '" target="_blank" rel="noopener">令和9年分 記載例 ↗</a></li>' +
      '<li>給与の収入↔所得・改正点：<a href="' + URL.shikata + '" target="_blank" rel="noopener">令和8年分 年末調整のしかた（p.3〜4）↗</a></li>' +
      '<li>手続案内：<a href="' + URL.page + '" target="_blank" rel="noopener">A2-1 扶養控除等の（異動）申告 ↗</a></li></ul>' +
      '<ul class="src rules"><li>家族の所得の目安：62万円以下（お給料だけなら年収136万円以下）</li><li>配偶者の欄に書く目安：所得95万円以下（お給料だけなら年収169万円以下）。あなたの所得は900万円以下</li><li>19〜22歳の「特定親族」：B欄は所得100万円以下（お給料だけなら年収174万円以下）</li><li>16歳以上：2012年1月1日以前生まれ</li><li>19〜22歳：2005年1月2日〜2009年1月1日生まれ</li><li>70歳以上：1958年1月1日以前生まれ</li></ul></div>';
    h += '<p class="disc">' + DISCLAIMER + 'このサイトは国税庁の公式ツールではありません。答えた内容は、このタブを閉じると消えます。</p>';
    h += '<button type="button" id="bReset" class="btn ghost wide">最初からやり直す</button></div>';
    return h;
  }

  // ---------- 印刷ページ ----------
  var P = window.NMPrint;
  var HAND_FIXED = [
    { sec: 'そのほか', label: '「異動月日及び事由」（令和9年中に変わった人だけ）' },
    { sec: 'そのほか', label: '「退職手当等」と「寡婦又はひとり親」の欄（当てはまる人だけ）' }
  ];
  function printModel() {
    var rows = buildRows(), items = [], hand = [];
    rows.forEach(function (r) {
      if (r.pr) items = items.concat(r.pr);
      if (r.hand) hand.push({ sec: r.sec, label: r.label, text: typeof r.hand === 'string' ? r.hand : '' });
    });
    var res = P.marks(items);
    res.unplaced.forEach(function (u) { hand.push({ sec: 'そのほか', label: '印刷できなかった欄（' + (u.id || u.ctx || '') + '）', text: '' }); });
    return { marks: res.marks, hand: hand.concat(HAND_FIXED), items: items };
  }
  function handListHTML(hand) {
    var secs = [], cur = null;
    hand.forEach(function (x) { if (x.sec !== cur) { secs.push({ sec: x.sec, items: [] }); cur = x.sec; } secs[secs.length - 1].items.push(x); });
    var h = '<ul class="handlist">';
    secs.forEach(function (g) {
      var seen = {}, labs = [];
      g.items.forEach(function (x) {
        var t = x.label.replace(/^あなたの/, '').replace(/^配偶者の/, '') + (x.text ? '（' + x.text + '）' : '');
        if (!seen[t]) { seen[t] = 1; labs.push('<li>' + esc(t) + '</li>'); }
      });
      h += '<li><div class="hsec">' + esc(g.sec) + '</div><ul class="hl2">' + labs.join('') + '</ul></li>';
    });
    return h + '</ul>';
  }
  function printSheet(model, forPrint) {
    var p = S.print, text = p.mode === 'text';
    var dx = text ? p.dx : 0, dy = text ? p.dy : 0;
    var h = '<div class="psheet' + (text ? ' ptext' : ' pfull') + '">';
    if (!text) h += '<img class="ppaper" src="assets/form-r9-print.webp?v=5b" alt="" draggable="false">';
    else if (!forPrint) h += '<img class="ppaper ghost" src="assets/form-r9-print.webp?v=5b" alt="" draggable="false">';
    else if (p.guide) h += '<img class="ppaper guide" src="assets/form-r9-print.webp?v=5b" alt="" draggable="false">';
    h += '<svg class="pmarks" viewBox="0 0 ' + P.W + ' ' + P.H + '" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"' +
      (dx || dy ? ' style="transform:translate(' + (dx / 297 * 100).toFixed(4) + '%,' + (dy / 210 * 100).toFixed(4) + '%)"' : '') + '>' + P.svgInner(model.marks) + '</svg></div>';
    return h;
  }
  function printRootHTML(model) {
    var p = S.print;
    return '<div class="ppage"><div class="prot' + (p.flip ? ' flip' : '') + (p.mode === 'text' ? ' ptextmode' : ' pfullmode') + '">' + printSheet(model, true) + '</div></div>';
  }
  function fillPrintRoot(model) { var r = $('#printRoot'); if (r) r.innerHTML = printRootHTML(model || printModel()); }
  function adjText(p) {
    function d(v, a, b) { return v === 0 ? '' : (v > 0 ? a : b) + ' ' + Math.abs(v).toFixed(1) + 'mm'; }
    var t = [d(p.dx, '右へ', '左へ'), d(p.dy, '下へ', '上へ')].filter(Boolean).join('、');
    return t ? 'いま：' + t : 'いま：ずらしていません';
  }
  function overflowNote(model) {
    var rows = buildRows().filter(function (r) { return r.hand && /入りきらない/.test(r.label); });
    if (!rows.length) return '';
    var h = '<div class="warm overflow" role="status"><p><b>入りきらない人は、手で書いてね。</b></p><ul>';
    rows.forEach(function (r) {
      h += '<li>' + esc(r.val) + '。' + esc(r.note || '別の用紙に書いて、この申告書に添付します。') + '</li>';
    });
    return h + '</ul></div>';
  }
  function printHTML() {
    var p = S.print, model = printModel(), text = p.mode === 'text';
    var h = '<div class="card prt"><div class="eyebrow">印刷</div><h2 class="q">用紙に印刷しよう</h2>' +
      overflowNote(model) +
      '<p class="sub">答えを、国税庁の用紙のマス目に印刷します。</p>' +
      '<div class="pvwrap" id="pvWrap"><div class="pvbox" id="pvBox">' + printSheet(model, false) + '</div></div>' +
      '<p class="pvnote" id="pvNote"></p>' +
      '<button type="button" id="pvBig" class="btn ghost wide">🔍 大きく見る</button>' +
      '<h3 class="sec">印刷のしかたをえらぶ</h3><div class="opts" role="radiogroup" id="pvMode">' +
      '<button type="button" class="opt' + (!text ? ' sel' : '') + '" role="radio" aria-checked="' + (!text) + '" data-mode="paper"><b>用紙ごと印刷</b>（おすすめ）<small>白い紙に、用紙と答えをいっしょに印刷します。</small></button>' +
      '<button type="button" class="opt' + (text ? ' sel' : '') + '" role="radio" aria-checked="' + text + '" data-mode="text"><b>もらった紙に文字だけ印刷</b><small>会社の用紙があるときに。文字だけを同じ場所に印刷します。</small></button></div>' +
      '<p class="warm" id="pvWarm"></p>' +
      '<div id="pvAdj" class="adj"' + (text ? '' : ' hidden') + '>' + adjHTML() + '</div>' +
      '<h3 class="sec">印刷のあとで、手で書くところ</h3>' +
      '<p class="sub">ここは印刷されません。印刷したあとで、ペンで書いてください。</p>' + handListHTML(model.hand) +
      '<p class="note">なまえ・住所・マイナンバーは、このサイトに入れていません。だから、印刷されません。</p>' +
      '<p class="note">自分で決めることが必要な欄も、印刷しません。</p>' +
      '<details class="help"><summary>iPhoneで印刷する・PDFにする</summary><div class="d">' +
      '<p class="stepttl">プリンターで印刷する</p><ol class="steps">' +
      '<li>下の「この内容で印刷する」をおします。</li>' +
      '<li>「プリンタオプション」の画面が出ます。</li>' +
      '<li>プリンターをえらびます。</li>' +
      '<li>用紙は「A4」、部数は「1」にします。</li>' +
      '<li>「プリント」をおします。</li></ol>' +
      '<p class="stepttl">PDFにして保存する</p><ol class="steps">' +
      '<li>同じ画面で、小さなページの絵を、2本の指でひろげます。</li>' +
      '<li>大きな画面になったら、右上の共有ボタンをおします。</li>' +
      '<li>「“ファイル”に保存」をえらびます。</li>' +
      '<li>コンビニのプリントなどで、印刷できます。</li></ol>' +
      '<p class="note">用紙が、よこにたおれて見えます。まちがいではありません。</p>' +
      '<p class="note">画面がちがうときは、Safariの共有ボタンの「プリント」でもできます。</p>' +
      '</div></details>' +
      '<p class="disc">' + DISCLAIMER + 'このサイトは国税庁の公式ツールではありません。印刷した内容は、提出する前に、自分の目で確かめてください。</p></div>';
    return h;
  }
  function adjHTML() {
    var p = S.print;
    return '<h3 class="sec">うまく重ならないときは</h3>' +
      '<p class="sub">うすい線の用紙の絵は、見やすくするためです。印刷されません。</p>' +
      '<div class="adjpad" role="group" aria-label="印字の位置を、0.5ミリずつ動かす">' +
      '<button type="button" class="btn adjb" data-adj="dy:-0.5">↑ 上へ</button>' +
      '<button type="button" class="btn adjb" data-adj="dx:-0.5">← 左へ</button>' +
      '<button type="button" class="btn adjb" data-adj="dx:0.5">右へ →</button>' +
      '<button type="button" class="btn adjb" data-adj="dy:0.5">↓ 下へ</button></div>' +
      '<p class="adjnow" id="adjNow" role="status">' + esc(adjText(p)) + '</p>' +
      '<button type="button" class="btn ghost" id="adjReset">もとにもどす</button>' +
      '<label class="chk"><input type="checkbox" id="adjGuide"' + (p.guide ? ' checked' : '') + '><span>ためし印刷：用紙のわくも、うすく印刷する</span></label>' +
      '<label class="chk"><input type="checkbox" id="adjFlip"' + (p.flip ? ' checked' : '') + '><span>上下が、ぎゃくに出たとき</span></label>' +
      '<ul class="cautions"><li>はじめは、白い紙に「ためし印刷」をします。</li>' +
      '<li>用紙に重ねて、光にすかして、ずれを見ます。</li>' +
      '<li>印刷は「拡大・縮小なし」「実際のサイズ」にします。</li>' +
      '<li>プリンターは、紙のはしに印刷できません。ふつう3〜5mmです。</li>' +
      '<li>iPhoneは、倍率を変えられません。ずれたら、上のボタンで直します。</li></ul>';
  }
  function pvNoteText() {
    var p = S.print;
    return p.mode === 'text' ? '文字だけを印刷します。うすい線は、用紙のわくです。' : '用紙と答えをいっしょに、A4の紙に印刷します。少し小さくなります。';
  }
  function warmText() {
    return S.print.mode === 'text'
      ? '会社の用紙は、大きさや位置がちがうことがあります。ためし印刷をしてください。'
      : '会社に、ひとこと。国税庁のホームページから、用紙をダウンロードして使えます。でも、会社の用紙を使うように言われることもあります。先に、会社の人に聞いてね。';
  }
  function refreshPrint() {
    var p = S.print, model = printModel();
    $('#pvBox').innerHTML = printSheet(model, false);
    $('#pvNote').textContent = pvNoteText();
    $('#pvWarm').textContent = warmText();
    $('#pvAdj').hidden = p.mode !== 'text';
    $('#adjNow').textContent = adjText(p);
    if (window.NMRuby) { ['#pvNote', '#pvWarm', '#adjNow'].forEach(function (q) { window.NMRuby.apply($(q)); }); }
    Array.prototype.forEach.call(document.querySelectorAll('#pvMode .opt'), function (b) {
      var on = b.getAttribute('data-mode') === p.mode; b.classList.toggle('sel', on); b.setAttribute('aria-checked', on);
    });
    fillPrintRoot(model);
    persist();
  }
  function wirePrint() {
    var p = S.print;
    $('#pvNote').textContent = pvNoteText();
    $('#pvWarm').textContent = warmText();
    fillPrintRoot();
    Array.prototype.forEach.call(document.querySelectorAll('#pvMode .opt'), function (b) {
      b.onclick = function () { S.print.mode = b.getAttribute('data-mode'); refreshPrint(); };
    });
    var big = $('#pvBig');
    function toggleBig() {
      var w = $('#pvWrap'), on = !w.classList.contains('big');
      w.classList.toggle('big', on); big.textContent = on ? '🔍 小さくもどす' : '🔍 大きく見る';
      if (window.NMRuby) window.NMRuby.apply(big);
    }
    big.onclick = toggleBig;
    $('#pvWrap').onclick = function (e) { if (!$('#pvWrap').classList.contains('big')) toggleBig(); };
    Array.prototype.forEach.call(document.querySelectorAll('#pvAdj .adjb'), function (b) {
      b.onclick = function () {
        var a = b.getAttribute('data-adj').split(':'), v = S.print[a[0]] + parseFloat(a[1]);
        S.print[a[0]] = Math.max(-15, Math.min(15, Math.round(v * 2) / 2)); refreshPrint();
      };
    });
    $('#adjReset').onclick = function () { S.print.dx = 0; S.print.dy = 0; refreshPrint(); };
    $('#adjGuide').onchange = function () { S.print.guide = this.checked; refreshPrint(); };
    $('#adjFlip').onchange = function () { S.print.flip = this.checked; refreshPrint(); };
  }
  function doPrint() {
    fillPrintRoot();
    var fire = function () { try { window.print(); } catch (e) { } };
    var done = false, go1 = function () { if (!done) { done = true; fire(); } };
    try {
      if (document.fonts && document.fonts.load) { document.fonts.load('12px Tehon', '0123456789子母父祖孫義夫妻本人配偶者').then(go1, go1); setTimeout(go1, 900); }
      else go1();
    } catch (e) { go1(); }
  }
  function memoHTML() {
    var h = '<ul class="reasons">';
    if (S.tri.sp === 'yes') { var sc = spouseClass(); h += '<li>配偶者：' + (sc.cls === 'A' ? '源泉控除対象配偶者の欄に書く' : '源泉控除対象配偶者の欄は空欄') + (sc.reasons.length ? '（' + esc(sc.reasons.join(' ')) + '）' : '') + '</li>'; }
    activePeople('dep').concat(activePeople('kid')).forEach(function (p) {
      var c = clsPerson(p), d = (c.cls === 'B' ? 'B欄に書く' : c.cls === 'kid' ? '16歳未満の欄に書く' : '書かない') + (c.reasons.length ? '（' + c.reasons.join(' ') + '）' : '');
      var a = L.isDate(p.birth) ? '、' + L.ageAtYearEnd(p.birth) + '歳' : '';
      h += '<li>' + esc(relShort(p.rel)) + a + '：' + esc(d) + '</li>';
    });
    if (h === '<ul class="reasons">') h += '<li>家族についての記入はありません。</li>';
    return h + '</ul><p class="note">年齢は令和9年12月31日時点。特定親族特別控除・配偶者控除などを年末調整で受ける場合は、別の申告書が必要です。<a href="' + URL.shokuji + '" target="_blank" rel="noopener">国税庁の案内 ↗</a></p>';
  }
  function wireList(rows) {
    var prog = $('#prog');
    function upd() {
      var t = rows.filter(function (r) { return r.no; }), d = t.filter(function (r) { return S.checked[r.key]; });
      prog.textContent = '書いた：' + d.length + ' / ' + t.length;
    }
    upd();
    var ul = document.querySelectorAll('#main .row');
    Array.prototype.forEach.call(ul, function (li) {
      var key = li.getAttribute('data-key'), r = rows.filter(function (x) { return x.key === key; })[0];
      li.addEventListener('click', function (e) {
        if (e.target.tagName === 'INPUT') return;
        Array.prototype.forEach.call(ul, function (x) { x.classList.remove('sel'); }); li.classList.add('sel');
        imgState.hl = r.region; renderImage(); $('#imgpane').scrollIntoView({ block: 'nearest' });
      });
      var cb = li.querySelector('input');
      if (cb) cb.addEventListener('change', function () {
        S.checked[key] = cb.checked; li.classList.toggle('dn', cb.checked);
        imgState.nums = rows.filter(function (x) { return x.no; }).map(function (x) { return { no: x.no, region: x.region, done: !!S.checked[x.key], sel: x.key === key }; });
        imgState.hl = r.region; renderImage(); upd();
      });
    });
    $('#bReset').onclick = function () { if (confirm('入力した内容を消して、最初からやり直しますか？')) { clearPersisted(); S = fresh(); replaceHist(); render(); } };
  }

  // ---------- 起動 ----------
  function init() {
    S = fresh();
    loadPersisted();
    try { if (document.fonts && document.fonts.load) document.fonts.load('18px Tehon', '0123456789あ子'); } catch (e) { }
    $('#zoomBtn').onclick = openOverlay;
    $('#stageWrap').addEventListener('click', openOverlay);
    $('#closeOv').onclick = closeOverlay;
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeOverlay(); });
    var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { renderImage(); if (window.NMRuby) window.NMRuby.fit(document.getElementById('app')); }, 120); });
    window.addEventListener('beforeprint', function () { });
    window.addEventListener('popstate', onPopState);
    replaceHist();
    render();
    window.__nm = { state: function () { return S; }, setState: function (x) { S = x; sanitizeState(); render(); }, goto: function (id) { S.stepId = id; render(); }, rows: buildRows, steps: function () { return buildSteps(); }, parseIncome: parseIncome, render: render };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
