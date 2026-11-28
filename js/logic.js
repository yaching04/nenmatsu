/* 年末調整ガイド — 判定ロジック（純粋関数）
 * 数値はすべて国税庁「令和9年分 給与所得者の扶養控除等（異動）申告書」裏面・記載例による。
 * 出典は RESEARCH.md を参照。 */
(function (root) {
  'use strict';

  // ---- NTA の数値（令和9年分様式） ----
  var T = {
    FORM_YEAR: 9,               // 令和9年分
    DEP_INCOME: 620000,         // ④扶養親族: 所得 62万円以下
    DEP_SALARY: 1360000,        //   給与のみ: 収入 136万円以下 (①同一生計配偶者の記載)
    SPOUSE_SAME_INCOME: 620000, // ①同一生計配偶者
    SPOUSE_SAME_SALARY: 1360000,
    SPOUSE_GENSEN_INCOME: 950000,  // ③源泉控除対象配偶者: 配偶者の所得 95万円以下
    SPOUSE_GENSEN_SALARY: 1690000, //   給与のみ: 収入 169万円以下
    ME_FOR_SPOUSE_INCOME: 9000000, // ③ 本人の所得 900万円以下
    ME_FOR_SPOUSE_SALARY_NOADJ: 10950000, // 記載例の参考表: 調整控除を受けない場合
    ME_FOR_SPOUSE_SALARY_ADJ: 11100000,   //   調整控除を受ける場合
    TOKUTEI_GENSEN_INCOME: 1000000, // ⑨ 特定親族で源泉控除対象親族 = 所得100万円以下
    TOKUTEI_GENSEN_SALARY: 1740000, //   給与のみ 174万円以下
    TOKUTEI_MAX_INCOME: 1230000,    // ⑧特定親族 62万円超123万円以下
    TOKUTEI_MAX_SALARY: 1970000,    //   給与のみ 197万円以下
    KAFU_HITORI_INCOME: 5000000,    // ⑬⑭ 所得 500万円以下
    KAFU_SALARY: 6777778,           // ⑬ 寡婦 給与のみ 6,777,778円以下
    KINRO_INCOME: 890000,           // ⑮勤労学生 所得 89万円以下
    KINRO_SALARY: 1630000,          //   給与のみ 163万円以下
    // 給与所得控除（令和8・9年分）。出典: 国税庁 No.1410
    // https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1410.htm
    SAL_DEDUCT: 740000,
    SAL_NO_INCOME_UNDER: 741000,
    SAL_NOTE2_A: 2191000,  // 注2: 219.1万以上 219.3万未満 → 所得 145.1万
    SAL_NOTE2_B: 2193000,
    SAL_NOTE2_C: 2196000,
    SAL_NOTE2_END: 2200000,
    SAL_BAND2_END: 3600000,
    SAL_BAND3_END: 6600000,
    SAL_BAND4_END: 8500000,
    SAL_DEDUCT_CAP: 1950000,
    ADJ_CAP: 100000,         // 所得金額調整控除（給与+年金）の上限 10万円。No.1411
    DEDUCT_SUM_CAP: 2800000  // 令和9年分以後、給与所得控除+公的年金等控除の合計上限（財務省・所得税法35条5項）
  };

  // ---- 生年月日の区切り（NTA記載のとおり。文字列比較できる YYYY-MM-DD） ----
  var B = {
    SIXTEEN_OR_OVER_MAX: '2012-01-01',   // 16歳以上 = 平成24年1月1日以前生
    UNDER16_MIN: '2012-01-02',           // 16歳未満 = 平成24年1月2日以後生
    TOKUTEI_MIN: '2005-01-02',           // 19歳以上23歳未満 = 平成17年1月2日〜
    TOKUTEI_MAX: '2009-01-01',           //                   〜 平成21年1月1日生
    ROUJIN_MAX: '1958-01-01',            // 70歳以上 = 昭和33年1月1日以前生
    NONRES_16_30_MIN: '1998-01-02',      // 非居住者 16歳以上30歳未満 = 平成10年1月2日〜平成24年1月1日
    NONRES_30_70_MIN: '1958-01-02'       // 30歳以上70歳未満 = 昭和33年1月2日〜平成10年1月1日
  };

  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function isDate(s) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s || '')) return false;
    var y = +s.slice(0, 4), m = +s.slice(5, 7), d = +s.slice(8, 10);
    var dt = new Date(y, m - 1, d);
    return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
  }

  // 和暦（西暦の日付文字列から）
  function wareki(s) {
    if (!isDate(s)) return null;
    var y = +s.slice(0, 4), m = +s.slice(5, 7), d = +s.slice(8, 10);
    var era, name, ey;
    if (s >= '2019-05-01') { era = '令'; name = '令和'; ey = y - 2018; }
    else if (s >= '1989-01-08') { era = '平'; name = '平成'; ey = y - 1988; }
    else if (s >= '1926-12-25') { era = '昭'; name = '昭和'; ey = y - 1925; }
    else if (s >= '1912-07-30') { era = '大'; name = '大正'; ey = y - 1911; }
    else { era = '明'; name = '明治'; ey = y - 1867; }
    return { era: era, name: name, y: ey, m: m, d: d,
      text: name + (ey === 1 ? '元' : ey) + '年' + m + '月' + d + '日' };
  }

  // 令和9年12月31日時点の年齢（誕生日の前日に年をとる法律上の数え方）
  function ageAtYearEnd(s) {
    if (!isDate(s)) return null;
    var y = +s.slice(0, 4), m = +s.slice(5, 7), d = +s.slice(8, 10);
    var a = 2027 - y;
    if (m === 1 && d === 1) a += 1;
    return a;
  }

  function ageBand(s) {
    // NTA の「〜年〜月〜日以前生」をそのまま使う
    return {
      u16: s >= B.UNDER16_MIN,
      adult: s <= B.SIXTEEN_OR_OVER_MAX,
      tokutei: s >= B.TOKUTEI_MIN && s <= B.TOKUTEI_MAX,
      roujin: s <= B.ROUJIN_MAX,
      n16to30: s >= B.NONRES_16_30_MIN && s <= B.SIXTEEN_OR_OVER_MAX,
      n30to70: s >= B.NONRES_30_70_MIN && s < B.NONRES_16_30_MIN
    };
  }

  // ---- 収入・所得 ----
  // inc = {mode:'none'|'salary'|'other', amount:number(円)}
  // 給与の年収区分。境目は国税庁の数値そのもの（136/169/174/197万、勤労学生163万、寡婦6,777,778円、本人1,095万/1,110万）。
  var BR = {
    none:           { min: 0, max: 0, label: '収入はない' },
    le136:          { min: 0, max: 1360000, label: '136万円まで' },
    gt136_le169:    { min: 1360001, max: 1690000, label: '136万より上〜169万まで' },
    gt169_le174:    { min: 1690001, max: 1740000, label: '169万より上〜174万まで' },
    gt174_le197:    { min: 1740001, max: 1970000, label: '174万より上〜197万まで' },
    gt197:          { min: 1970001, max: 1e15, label: '197万より上' },
    le163:          { min: 0, max: 1630000, label: '163万円まで' },
    gt163_le677:    { min: 1630001, max: 6777778, label: '163万より上〜約678万まで', hint: 'きりのいい数字ではないのは、ひとり親などの上限のためです。' },
    gt677_le1095:   { min: 6777779, max: 10950000, label: '約678万より上〜1,095万まで', hint: '下の境は、ひとり親などの上限（約678万円）です。' },
    gt1095_le1110:  { min: 10950001, max: 11100000, label: '1,095万より上〜1,110万まで', hint: '1,095万円と1,110万円のあいだは、所得金額調整控除を受けるかどうかで決まりが変わります。会社に確認してください。' },
    gt1110:         { min: 11100001, max: 1e15, label: '1,110万より上' }
  };

  function salaryRange(inc) {
    if (!inc || inc.mode === 'none') return { min: 0, max: 0, kind: 'salary' };
    if (inc.mode === 'other') {
      var sk = shotokuOf(inc);
      if (sk === null || isNaN(sk)) return null;
      return { min: sk, max: sk, kind: 'shotoku' };
    }
    if (inc.amount != null && !isNaN(inc.amount)) return { min: +inc.amount, max: +inc.amount, kind: 'salary' };
    var b = inc.bracket && BR[inc.bracket];
    if (!b) return null;
    return { min: b.min, max: b.max, kind: 'salary' };
  }

  // 給与所得。出典: 国税庁 No.1410（令和8・9年分の表および注2・注3）
  // https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1410.htm
  // 69.1万以上220万未満は注2が優先。
  // 220万以上660万未満は、年末調整では所得税法別表第五による（No.1410 注3）。
  // 別表第五（令和8年分 114.pdf）は、収入を 4,000円刻みに切り捨てた額 B に速算式を当てた値と全行一致する。
  //   220万以上360万以下: 所得 = B × 70% − 8万円
  //   360万超〜660万未満: 所得 = B × 80% − 44万円
  // （B×2.8÷4−8万 / B×3.2÷4−44万 と同じ。floor(収入/4000)×1000 に 2.8倍する方法とも同じ。）
  // 660万以上は速算表（収入×10%+110万、850万超は控除195万）。
  function salaryShotoku(a) {
    a = +a;
    if (isNaN(a) || a < 0) return null;
    if (a < T.SAL_NO_INCOME_UNDER) return 0;
    if (a < T.SAL_NOTE2_A) return a - T.SAL_DEDUCT;
    if (a < T.SAL_NOTE2_B) return 1451000;
    if (a < T.SAL_NOTE2_C) return 1453000;
    if (a < T.SAL_NOTE2_END) return 1456000;
    if (a < 6600000) {
      var b = Math.floor(a / 4000) * 4000;
      if (a <= 3600000) return b * 7 / 10 - 80000;
      return b * 8 / 10 - 440000;
    }
    if (a <= T.SAL_BAND4_END) return Math.floor(a - (a * 0.1 + 1100000));
    return a - T.SAL_DEDUCT_CAP;
  }
  function salaryDeduct(a) {
    a = +a;
    if (isNaN(a) || a <= 0) return 0;
    var sk = salaryShotoku(a);
    if (sk == null) return 0;
    return a - sk;
  }
  // 所得金額調整控除（給与所得と公的年金等に係る雑所得の両方がある場合）。
  // 控除額 = min(給与所得, 10万) + min(公的年金等の雑所得, 10万) − 10万（0円未満は0）。
  // 出典: 国税庁 No.1411 https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1411.htm
  // この計算に使う「公的年金等の雑所得」は、令和9年分の280万規則を適用する前の金額
  // （財務省「公的年金等控除制度の概要」）。
  function shotokuChoseiSP(salSk, penSkRaw) {
    salSk = +salSk || 0; penSkRaw = +penSkRaw || 0;
    if (salSk <= 0 || penSkRaw <= 0) return 0;
    return Math.max(0, Math.min(salSk, T.ADJ_CAP) + Math.min(penSkRaw, T.ADJ_CAP) - T.ADJ_CAP);
  }

  // 公的年金等控除のあと所得。
  // 出典: 国税庁 No.1600（令和2年分以後の速算表）
  // https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1600.htm
  // 表は「公的年金等以外の合計所得金額が1,000万円以下」の欄。
  // 65歳以上＝その年12月31日の年齢（令和9年分は昭和38年1月1日以前生）。
  // 令和9年分以後、給与と年金の両方があるときは、
  // 給与所得控除と公的年金等控除の合計が280万円を超える部分を年金の控除から引く
  // （財務省「公的年金等控除制度の概要」令和8年度改正）。
  function pensionShotoku(revenue, age65) {
    var a = +revenue;
    if (isNaN(a) || a < 0) return null;
    var d = pensionDeduct(a, age65);
    return Math.max(0, Math.floor(a - d));
  }
  function pensionDeduct(a, age65) {
    a = +a;
    if (age65) {
      if (a <= 3300000) return Math.min(a, 1100000);
      if (a <= 4100000) return a * 0.25 + 275000;
      if (a <= 7700000) return a * 0.15 + 685000;
      if (a <= 10000000) return a * 0.05 + 1455000;
      return 1955000;
    }
    if (a <= 1300000) return Math.min(a, 600000);
    if (a <= 4100000) return a * 0.25 + 275000;
    if (a <= 7700000) return a * 0.15 + 685000;
    if (a <= 10000000) return a * 0.05 + 1455000;
    return 1955000;
  }
  function isAge65R9(birth) {
    if (!isDate(birth)) return null;
    return ageAtYearEnd(birth) >= 65;
  }

  function shotokuOf(inc) {
    if (!inc || inc.mode === 'none') return 0;
    if (inc.mode === 'other') {
      var has = (inc.salary != null && inc.salary !== '') || (inc.pension != null && inc.pension !== '') || (inc.business != null && inc.business !== '');
      if (!has) return inc.amount == null ? null : +inc.amount;
      var sal = +inc.salary || 0, pen = +inc.pension || 0, biz = +inc.business || 0;
      var salSk = sal ? salaryShotoku(sal) : 0;
      if (sal && salSk === null) return null;
      var penSkRaw = 0, penSk = 0;
      if (pen) {
        var pd0 = pensionDeduct(pen, !!inc.pension65);
        penSkRaw = Math.max(0, Math.floor(pen - pd0));
        var pd = pd0;
        var sd = sal ? salaryDeduct(sal) : 0;
        if (sal && pen && sd != null && pd + sd > T.DEDUCT_SUM_CAP) pd = Math.max(0, pd - (pd + sd - T.DEDUCT_SUM_CAP));
        penSk = Math.max(0, Math.floor(pen - pd));
      }
      var adj = shotokuChoseiSP(salSk, penSkRaw);
      return (salSk || 0) + penSk + biz - adj;
    }
    if (inc.amount == null || isNaN(inc.amount)) return null;
    return salaryShotoku(inc.amount);
  }
  // 「所得が X 円以下」判定。給与のみの場合は NTA 記載の収入基準で判定。区分選択時は、その区分の上限で判定する。
  function within(inc, shotokuLimit, salaryLimit) {
    var r = salaryRange(inc);
    if (!r) return false;
    if (r.kind === 'salary') return r.max <= salaryLimit;
    return r.max <= shotokuLimit;
  }
  function yen(n) {
    if (n === null || n === undefined || isNaN(n)) return '—';
    return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '円';
  }
  // 整数の円。カンマは3桁区切りだけ認める（「1,2,3」は不可）。
  var YEN_MAX = 999999999;
  function parseYen(s) {
    var raw = String(s == null ? '' : s).replace(/[０-９．，－―ー]/g, function (c) {
      if (c === '．' || c === '.') return '.';
      if (c === '，') return ',';
      if (c === '－' || c === '―' || c === 'ー') return '-';
      return String.fromCharCode(c.charCodeAt(0) - 65248);
    }).trim();
    if (!raw) return { ok: false, empty: true };
    if (/-/.test(raw)) return { ok: false, error: 'マイナスの金額は入れられません。' };
    if (/[.]/.test(raw)) return { ok: false, error: '小数点は使えません。整数の円で入れてください。' };
    if (/[^\d,]/.test(raw)) return { ok: false, error: '数字で入れてください。' };
    if (/,/.test(raw) && !/^\d{1,3}(,\d{3})+$/.test(raw)) {
      return { ok: false, error: 'カンマは3けたごとの区切りだけ使えます。例：1,200,000' };
    }
    var d = raw.replace(/,/g, '');
    if (!d) return { ok: false, empty: true };
    if (d.length > 9 || Number(d) > YEN_MAX) return { ok: false, error: '金額が大きすぎます。9けたまでの円で入れてください。' };
    return { ok: true, amount: parseInt(d, 10) };
  }

  // ---- 配偶者 ----
  // me: {income}, sp: {...}
  function classifySpouse(me, sp) {
    var r = { cls: 'none', reasons: [], same: false };
    if (sp.seikei !== 'yes') { r.reasons.push('生活費をいっしょにしていないので、この欄には書きません。'); return r; }
    if (sp.senju === 'yes') { r.reasons.push('事業を手伝ってお給料をもらっている人は、この欄の対象外です。'); return r; }
    var meOk = null;
    var mi = me.income;
    if (!mi || mi.mode === 'none') meOk = true;
    else if (mi.mode === 'other') {
      var meSk = shotokuOf(mi);
      meOk = (meSk === null) ? 'maybe' : meSk <= T.ME_FOR_SPOUSE_INCOME;
    }
    else {
      var rng = salaryRange(mi);
      if (!rng) meOk = true;
      else if (rng.max <= T.ME_FOR_SPOUSE_SALARY_NOADJ) meOk = true;
      else if (rng.min > T.ME_FOR_SPOUSE_SALARY_ADJ) meOk = false;
      else meOk = 'maybe';
    }
    // 同一生計配偶者は配偶者の所得だけが要件（本人の所得900万円超でも可）
    r.same = within(sp.income, T.SPOUSE_SAME_INCOME, T.SPOUSE_SAME_SALARY);
    if (meOk === false) {
      r.reasons.push('あなたの収入が多いので、この欄は空欄にします。お給料だけなら、年1,095万円（場合により1,110万円）より上が目安です。');
      return r;
    }
    if (within(sp.income, T.SPOUSE_GENSEN_INCOME, T.SPOUSE_GENSEN_SALARY)) {
      r.cls = 'A';
      if (meOk === 'maybe') r.reasons.push('あなたの年収は1,095万円より上、1,110万円以下です。書き方は会社に確認してください。');
    } else {
      r.reasons.push('配偶者の1年の収入が多くなりそうなので、この欄は空欄にします。（お給料だけなら年169万円までが目安）');
    }
    return r;
  }

  // ---- 親族（16歳以上 / 16歳未満） ----
  // p: {birth, seikei, res:'home|away|abroad', nonres30:'', senju, income, dis:'none|gen|spec'}
  function classifyRelative(p) {
    var r = { cls: 'none', reasons: [], flags: {} };
    if (!isDate(p.birth)) { r.reasons.push('生年月日が未入力です。'); return r; }
    var b = ageBand(p.birth);
    if (p.seikei !== 'yes') { r.reasons.push('生活費をいっしょにしていないので、書きません。'); return r; }
    if (p.senju === 'yes') { r.reasons.push('事業を手伝ってお給料をもらっている人は、『扶養』に入りません。'); return r; }
    var abroad = p.res === 'abroad';
    if (b.u16) {
      if (!within(p.income, T.DEP_INCOME, T.DEP_SALARY)) {
        r.reasons.push('1年の収入が多くなりそうなので、この人は『扶養』に入りません。（お給料だけなら年136万円までが目安）'); return r;
      }
      r.cls = 'kid'; r.flags.foreign = abroad; return r;
    }
    // 16歳以上
    if (abroad) {
      if (b.n16to30) r.flags.nonres = '16歳以上30歳未満又は70歳以上';
      else if (b.roujin) r.flags.nonres = '16歳以上30歳未満又は70歳以上';
      else {
        var m = p.nonres30;
        if (m === 'study') r.flags.nonres = '留学';
        else if (m === 'dis') r.flags.nonres = '障害者';
        else if (m === '38') r.flags.nonres = '38万円以上の支払';
        else {
          r.reasons.push('海外に住む30歳以上70歳未満の人は、条件があります。'); r.reasons.push('留学・障害者・年38万円以上の仕送り、のどれかがないと、『扶養』に入れません。'); return r;
        }
      }
    }
    var ok62 = within(p.income, T.DEP_INCOME, T.DEP_SALARY);
    if (ok62) {
      if (b.tokutei) { r.cls = 'B'; r.flags.tokutei = '特定扶養親族'; }
      else r.cls = 'B';
      if (b.roujin) {
        r.flags.roujin = true;
        // 同居老親等: 直系尊属 かつ 本人又は配偶者と同居を常況
        r.flags.doukyo = (p.ancestor === true && p.res === 'home');
      }
      r.flags.fuyo = true; // 扶養親族（障害者控除の対象になり得る）
      return r;
    }
    if (b.tokutei) {
      if (within(p.income, T.TOKUTEI_GENSEN_INCOME, T.TOKUTEI_GENSEN_SALARY)) {
        r.cls = 'B'; r.flags.tokutei = '特定親族';
        if (abroad && !r.flags.nonres) r.flags.nonres = '16歳以上30歳未満又は70歳以上';
        r.reasons.push('19歳〜22歳で、収入が少し多い人は「特定親族」のマスに書きます。別の用紙も使うことがあります。');
        return r;
      }
      if (within(p.income, T.TOKUTEI_MAX_INCOME, T.TOKUTEI_MAX_SALARY)) {
        r.reasons.push('1年の収入が多く、この用紙のB欄には書きません。（お給料だけなら年174万円までがB欄の目安。197万円までなら、別の用紙で控除できることがあります）');
        r.flags.tokuBetsu = true; return r;
      }
    }
    r.reasons.push('1年の収入が多くなりそうなので、この人は『扶養』に入りません。（お給料だけなら年136万円までが目安）');
    return r;
  }

  // ---- 本人 C欄 ----
  function checkSelfC(me) {
    var out = { kafuOk: true, hitoriOk: true, kinroOk: true };
    var i = me.income;
    if (me.kafu === 'kafu' || me.kafu === 'hitori') {
      // 寡婦: 給与のみ収入 6,777,778円以下（NTA記載）。ひとり親も所得500万円以下で同水準。
      var ok = true;
      if (i && (i.mode === 'salary' || i.mode === 'other' || i.mode === 'none'))
        ok = within(i, T.KAFU_HITORI_INCOME, T.KAFU_SALARY);
      out.kafuOk = ok;
    }
    if (me.kinro === 'yes') {
      out.kinroOk = within(i, T.KINRO_INCOME, T.KINRO_SALARY);
    }
    return out;
  }

  var api = { T: T, B: B, BR: BR, isDate: isDate, wareki: wareki, ageAtYearEnd: ageAtYearEnd, ageBand: ageBand,
    shotokuOf: shotokuOf, salaryShotoku: salaryShotoku, salaryDeduct: salaryDeduct, shotokuChoseiSP: shotokuChoseiSP, pensionShotoku: pensionShotoku, pensionDeduct: pensionDeduct, isAge65R9: isAge65R9, within: within, salaryRange: salaryRange, yen: yen, parseYen: parseYen, classifySpouse: classifySpouse,
    classifyRelative: classifyRelative, checkSelfC: checkSelfC };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.NMLogic = api;
})(typeof window !== 'undefined' ? window : this);
