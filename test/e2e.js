/* ヘッドレス Chrome で 3 シナリオを通しで実行し、375px幅のスクリーンショットを保存する。
 * 使い方: node test/e2e.js  （別ターミナルで python3 -m http.server 8770 を起動しておく） */
const puppeteer = require(process.env.PUPPETEER_PATH || '/home/box/.local/lib/node_modules/puppeteer-core');
const fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:8770/';
const OUT = process.env.OUT || '/workspace/nenmatsu-shots';
fs.mkdirSync(OUT, { recursive: true });
let fails = 0;
function ok(c, m) { if (!c) { fails++; console.error('  ✗ ' + m); } else console.log('  ✓ ' + m); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function backTo(page, id) {
  for (let i = 0; i < 40; i++) {
    if (await stepId(page) === id) return;
    if (!(await page.$('#bBack'))) throw new Error('no back button, at ' + await stepId(page) + ' looking for ' + id);
    await page.click('#bBack');
    await sleep(300);
  }
  throw new Error('did not reach ' + id + ' (now ' + await stepId(page) + ')');
}

async function newPage(browser) {
  const page = await browser.newPage();
  await page.setViewport({ width: 375, height: 667, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  page.on('pageerror', e => { fails++; console.error('  pageerror', e.message); });
  page.on('console', m => { if (m.type() === 'error') { fails++; console.error('  console.error', m.text()); } });
  const reqs = [];
  page.on('request', r => reqs.push(r.url()));
  page._reqs = reqs;
  await page.goto(BASE, { waitUntil: 'networkidle0' });
  return page;
}
async function stepId(page) { return page.$eval('body', b => b.getAttribute('data-step')); }
async function shot(page, dir, name) { await sleep(450); fs.mkdirSync(`${OUT}/${dir}`, { recursive: true }); await page.screenshot({ path: `${OUT}/${dir}/${name}.png` }); }
function bare(el) {
  const c = el.cloneNode(true);
  c.querySelectorAll('rt, rp').forEach(n => n.remove());
  return (c.textContent || '').replace(/\u2060/g, '');
}
async function txt(page, sel) {
  return page.$eval(sel, el => { const c = el.cloneNode(true); c.querySelectorAll('rt, rp').forEach(n => n.remove()); return (c.textContent || '').replace(/\u2060/g, ''); });
}
async function chooseOpt(page, text) {
  const ok_ = await page.evaluate(t => {
    const bare = el => { const c = el.cloneNode(true); c.querySelectorAll('rt, rp').forEach(n => n.remove()); return (c.textContent || '').replace(/\u2060/g, ''); };
    const b = [...document.querySelectorAll('.opt')].find(x => bare(x).includes(t));
    if (!b) return false; b.click(); return true;
  }, text);
  if (!ok_) throw new Error('option not found: ' + text);
  await sleep(450);
}
async function next(page) { await page.click('#bNext'); await sleep(250); }
async function setDate(page, v) {
  await page.$eval('#dt', (el, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); }, v); await sleep(150);
}
async function setIncome(page, mode, amount) {
  await page.evaluate(m => document.querySelector('.opt[data-m="' + m + '"]').click(), mode);
  await sleep(250);
  if (mode === 'none') { await sleep(150); return; }
  if (mode === 'other') {
    const biz = await page.$('#incBiz');
    if (!biz) throw new Error('incBiz missing');
    await page.$eval('#incBiz', (el, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); }, String(amount));
    await sleep(200);
    return;
  }
  if (mode === 'salary') {
    const exact = await page.$('#btnExact');
    if (exact) { await exact.click(); await sleep(250); }
  }
  await page.$eval('#incAmt', (el, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); }, String(amount));
  await sleep(200);
}
async function noSelfSpecial(page) {
  await chooseOpt(page, 'いいえ');
  await chooseOpt(page, 'いいえ');
  await chooseOpt(page, 'いいえ');
}
async function finishRoster(page) { await next(page); }
async function addSpouse(page, rel) {
  await page.click('[data-add="spouse"]'); await sleep(250);
  if (rel) {
    const sel = '[data-spref="' + rel + '"]';
    const el = await page.$(sel);
    if (!el) throw new Error('spouse rel button missing: ' + rel);
    await el.click(); await sleep(250);
  }
}
async function addParent(page, label) {
  await page.click('[data-add="parent"]'); await sleep(250);
  const map = { 'お父さん': '父', 'お母さん': '母', '配偶者のお父さん': '義父', '配偶者のお母さん': '義母' };
  const v = map[label] || label;
  const el = await page.$('[data-relpick="' + v + '"]');
  if (!el) throw new Error('parent rel missing: ' + label);
  await el.click(); await sleep(250);
}
async function addChild(page, label) {
  await page.click('[data-add="child"]'); await sleep(250);
  const v = (label === '孫') ? '孫' : '子';
  const el = await page.$('[data-relpick="' + v + '"]');
  if (!el) throw new Error('child rel missing: ' + label);
  await el.click(); await sleep(250);
}
async function rows(page) {
  return page.evaluate(() => {
    const bare = el => { if (!el) return ''; const c = el.cloneNode(true); c.querySelectorAll('rt, rp').forEach(n => n.remove()); return (c.textContent || '').replace(/\u2060/g, ''); };
    return [...document.querySelectorAll('#main .row')].map(r => ({ no: bare(r.querySelector('.circ')), lab: bare(r.querySelector('.rlab')), val: bare(r.querySelector('.rval')), note: bare(r.querySelector('.rnote')), lines: [...r.querySelectorAll('.rlines li')].map(l => bare(l)) }));
  });
}
async function noOverflow(page, tag) {
  const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  ok(o.sw <= o.cw + 1, `横スクロールなし(${tag}) ${o.sw}<=${o.cw}`);
}

(async () => {
  const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-gpu'] });
  try {
    // ===== シナリオ1: 単身・家族なし =====
    console.log('シナリオ1: 単身・扶養家族なし');
    let page = await newPage(browser), d = '1-single', n = 0;
    const S = async (name) => shot(page, d, String(++n).padStart(2, '0') + '-' + name);
    await S('intro'); await noOverflow(page, 'intro');
    ok((await page.$eval('#main', e => e.innerText)).includes('タブを閉じると消えます'), '導入文に sessionStorage（タブだけ）の説明');
    await next(page);
    await S('roster'); await finishRoster(page);
    await noSelfSpecial(page);
    await S('q-other'); await chooseOpt(page, 'いいえ・特にない');
    ok(await stepId(page) === 'm.payer', '本人の最初の欄（会社・税務署）に進む');
    await S('payer'); await next(page);
    await S('name'); await next(page);
    ok(await stepId(page) === 'm.birth', '生年月日');
    await setDate(page, '1995-06-15'); await S('birth');
    ok((await txt(page, '#dtInfo')).includes('平成7年6月15日'), '和暦 平成7年6月15日');
    await next(page);
    await S('head'); await chooseOpt(page, 'はい、私が世帯主');
    await S('mynum'); await next(page);
    await next(page); // addr
    await S('spflag'); await next(page);
    await S('sub'); await chooseOpt(page, 'いいえ');
    ok(await stepId(page) === 'list', '一覧へ');
    await S('list-top');
    let r = await rows(page);
    ok(r.some(x => x.lab === '配偶者の有無' && x.val.includes('無')), '配偶者の有無=無');
    ok(r.some(x => x.lab === 'あなたとの続柄（世帯主）' && x.val === '本人'), '続柄=本人');
    const labs = r.map(x => x.lab);
    const iHead = labs.indexOf('世帯主の氏名'), iNum = labs.indexOf('あなたの個人番号'), iRel = labs.indexOf('あなたとの続柄（世帯主）');
    ok(iHead >= 0 && iHead < iNum && iNum < iRel, '本人欄の順：世帯主の氏名→個人番号→続柄');
    const tehon = await page.$eval('.tehon-crop', el => ({ style: el.getAttribute('style') || '', bg: getComputedStyle(el).backgroundImage, ar: getComputedStyle(el).aspectRatio }));
    ok(/form-r9\.webp/.test(tehon.style) && /background-position:\s*[\d.]+%\s+[\d.]+%/.test(tehon.style), 'お手本の style が引用符で切れず、位置がある: ' + tehon.style.slice(0, 180));
    ok(tehon.bg && tehon.bg !== 'none' && /form-r9/.test(tehon.bg), 'お手本の背景画像が描画される');
    ok(/aspect-ratio/.test(tehon.style) || (tehon.ar && tehon.ar !== 'auto'), 'お手本に縦横比がある');

    ok(!r.some(x => x.lab.startsWith('配偶者の氏名')), '配偶者欄は出ない');
    ok(r.some(x => x.val.includes('「平」を○で囲み') && x.val.includes('7 年') ), '生年月日 平 7年6月15日');
    await page.evaluate(() => document.querySelector('#main').scrollTo(0, 99999)); await S('list-bottom');
    // 印刷ビュー確認
    await page.emulateMediaType('print'); await sleep(200); await page.screenshot({ path: `${OUT}/${d}/${String(++n).padStart(2, '0')}-print.png`, fullPage: true }); await page.emulateMediaType('screen');
    ok(!page._reqs.some(u => !u.startsWith(BASE) && !u.startsWith('data:')), '外部への通信なし(シナリオ1)');
    await page.close();

    // ===== シナリオ2: 配偶者あり =====
    console.log('シナリオ2: 配偶者あり（パート・年収130万円）');
    page = await newPage(browser); d = '2-spouse'; n = 0;
    await next(page);
    await addSpouse(page, '妻'); await finishRoster(page);
    await noSelfSpecial(page); await chooseOpt(page, 'いいえ・特にない');
    await next(page); await next(page);
    await setDate(page, '1990-04-02'); await next(page);
    await chooseOpt(page, 'はい、私が世帯主'); await next(page); await next(page); await next(page);
    await chooseOpt(page, 'いいえ');
    ok(await stepId(page) === 'm.income', '本人の収入（配偶者判定用）');
    await S('my-income'); await setIncome(page, 'salary', '5,000,000'); await next(page);
    ok(await stepId(page) === 's.birth', '配偶者ステージ（続柄は斜線のため質問なし）');
    await setDate(page, '1992-03-10'); await S('sp-birth'); await next(page);
    await S('sp-seikei'); await chooseOpt(page, 'はい');
    await S('sp-res'); await chooseOpt(page, 'あなたと同居');
    await setIncome(page, 'salary', '1,300,000'); await S('sp-income');
    ok((await txt(page, '#incInfo')).includes('560,000円'), '所得見積 560,000円');
    await next(page);
    await S('sp-senju'); await chooseOpt(page, 'いいえ');
    await S('sp-dis'); await chooseOpt(page, '障害者ではない');
    await S('sp-result');
    ok((await txt(page, '.verdict')).includes('源泉控除対象配偶者の欄に書きます'), '源泉控除対象配偶者に該当');
    await next(page);
    ok(await stepId(page) === 'list', '一覧へ');
    await S('list-top');
    r = await rows(page);
    ok(!r.some(x => x.lab === 'あなたとの続柄' && (x.val === '妻' || x.val === '夫')), 'A 続柄は出さない（用紙は斜線）');
    ok(r.some(x => x.lab === '令和9年中の所得の見積額' && x.val === '560,000円'), 'A 所得=560,000円');
    ok(r.some(x => x.lab === '配偶者の有無' && x.val.includes('有')), '配偶者の有無=有');
    await page.evaluate(() => document.querySelectorAll('#main .row')[10].click()); await sleep(300);
    await page.evaluate(() => document.querySelector('#main').scrollTo(0, 500)); await S('list-row-tap');
    // チェックボックス
    await page.evaluate(() => { const c = document.querySelector('#main .row input'); c.click(); }); await sleep(200);
    ok((await page.$eval('#prog', e => e.textContent)).includes('1 /'), '書いたチェックで進捗が増える');
    // 拡大
    await page.click('#zoomBtn'); await sleep(400); await S('overlay'); 
    ok(await page.$eval('#overlay', e => !e.hidden), '画像拡大オーバーレイ'); await page.click('#closeOv'); await sleep(200);
    ok(!page._reqs.some(u => !u.startsWith(BASE) && !u.startsWith('data:')), '外部への通信なし(シナリオ2)');
    await page.close();

    // ===== シナリオ3: 70歳以上の親と同居 =====
    console.log('シナリオ3: 同居の親（70歳以上・年金）');
    page = await newPage(browser); d = '3-parent'; n = 0;
    await next(page);
    await addParent(page, 'お父さん'); await finishRoster(page);
    await noSelfSpecial(page); await chooseOpt(page, 'いいえ・特にない');
    await next(page); await next(page);
    await setDate(page, '1978-11-03'); await next(page);
    await chooseOpt(page, 'いいえ、他の人が世帯主'); await S('head-no');
    await chooseOpt(page, '父'); 
    await next(page); await next(page); await next(page); await chooseOpt(page, 'いいえ');
    ok((await stepId(page)).endsWith('.birth'), '親の生年月日（続柄は名簿で選択済み）');
    await S('dep-birth-start');
    await setDate(page, '1952-08-20'); await S('dep-birth');
    ok((await txt(page, '#dtInfo')).includes('70歳以上'), '70歳以上と判定');
    await next(page);
    await S('dep-seikei'); await chooseOpt(page, 'はい');
    await S('dep-res'); await chooseOpt(page, 'あなたと同居');
    await setIncome(page, 'other', '500,000'); await S('dep-income'); await next(page);
    await S('dep-senju'); await chooseOpt(page, 'いいえ');
    await S('dep-dis'); await chooseOpt(page, '障害者ではない');
    await S('dep-result');
    const vt = await txt(page, '.verdict');
    ok(vt.includes('同居老親等'), '同居老親等と判定: ' + vt);
    await next(page);
    ok(await stepId(page) === 'list', '一覧へ');
    await S('list-top');
    r = await rows(page);
    ok(r.some(x => x.lab === '区分（老人・特定）' && x.val.includes('同居老親等')), '区分=同居老親等 に ✓');
    ok(r.some(x => x.lab === 'あなたとの続柄' && x.val === '父'), '続柄=父');
    ok(r.some(x => x.lab === '令和9年中の所得の見積額' && x.val === '500,000円'), '所得=500,000円');
    ok(r.some(x => x.lab === '生年月日' && x.val.includes('「昭」を○で囲み') && x.val.includes('27 年')), '生年月日 昭和27年8月20日');
    await page.evaluate(() => document.querySelector('#main').scrollTo(0, 700)); await S('list-mid');
    ok(!page._reqs.some(u => !u.startsWith(BASE) && !u.startsWith('data:')), '外部への通信なし(シナリオ3)');
    await page.close();

    // ===== 追加: 境界ケース（特定親族・16歳未満への自動振り分け）=====
    console.log('追加: 19〜22歳の特定親族 / 16歳未満の自動振り分け');
    page = await newPage(browser); d = '4-extra'; n = 0;
    await next(page);
    await addChild(page, '子ども'); await addChild(page, '子ども'); await finishRoster(page);
    await noSelfSpecial(page); await chooseOpt(page, 'いいえ・特にない');
    await next(page); await next(page); await setDate(page, '1978-11-03'); await next(page);
    await chooseOpt(page, 'はい、私が世帯主'); await next(page); await next(page); await next(page); await chooseOpt(page, 'いいえ');
    ok((await stepId(page)).endsWith('.birth'), '1人目の生年月日');
    await setDate(page, '2006-05-05'); await next(page);
    ok((await txt(page, '.notice')).includes('16歳以上'), '16歳以上へ自動で振り分け');
    await chooseOpt(page, 'はい'); await chooseOpt(page, 'あなたと同居');
    await setIncome(page, 'salary', '1,500,000'); await S('tokutei-income');
    ok((await txt(page, '#incInfo')).includes('特定親族'), '特定親族の案内が出る');
    await next(page); await chooseOpt(page, 'いいえ'); // 専従者
    ok((await txt(page, '.verdict')).includes('特定親族'), '特定親族として判定');
    await next(page);
    ok((await stepId(page)).endsWith('.birth'), '2人目の生年月日');
    await setDate(page, '2018-09-01'); await next(page);
    await chooseOpt(page, 'はい'); await chooseOpt(page, 'あなたと同居'); await setIncome(page, 'none'); await next(page);
    await chooseOpt(page, '障害者ではない'); await next(page);
    ok(await stepId(page) === 'list', '一覧へ');
    r = await rows(page);
    ok(r.some(x => x.lab === '区分（老人・特定）' && x.val.includes('「特定親族」')), '区分=特定親族');
    ok(r.some(x => x.lab === '令和9年中の所得の見積額（退職所得を除く）' && x.val === '0円'), '16歳未満の所得 0円');
    await S('list'); await page.evaluate(() => document.querySelector('#main').scrollTo(0, 600)); await S('list-mid');
    await page.close();

    // ===== QA修正の回帰 =====
    console.log('QA: 本人900万超でも同一生計配偶者の障害者質問 / 同居特別障害者');
    page = await newPage(browser); d = '5-qa-bugs'; n = 0;
    await next(page);
    await addSpouse(page, '妻'); await finishRoster(page);
    await noSelfSpecial(page); await chooseOpt(page, 'いいえ・特にない');
    await next(page); await next(page);
    await setDate(page, '1980-01-15'); await next(page);
    await chooseOpt(page, 'はい、私が世帯主'); await next(page); await next(page); await next(page);
    await chooseOpt(page, 'いいえ');
    await setIncome(page, 'salary', '12,000,000'); await S('me-12m');
    const meInc = await txt(page, '#incInfo');
    ok(meInc.includes('1,095') && meInc.includes('1,110'), '本人高収入の注記に1,095万と1,110万');
    // 小数・マイナス・桁過多・カンマ
    await setIncome(page, 'salary', '1,000.5');
    ok((await txt(page, '#incInfo')).includes('小数'), '小数はエラー');
    ok(await page.$eval('#bNext', e => e.disabled), '小数では次へ不能');
    await page.$eval('#incAmt', el => { el.value = '-5'; el.dispatchEvent(new Event('input', { bubbles: true })); }); await sleep(150);
    ok((await txt(page, '#incInfo')).includes('マイナス'), 'マイナスはエラー');
    await page.$eval('#incAmt', el => { el.value = '9'.repeat(20); el.dispatchEvent(new Event('input', { bubbles: true })); }); await sleep(150);
    ok((await txt(page, '#incInfo')).includes('大きすぎ'), '20桁はエラー');
    await page.$eval('#incAmt', el => { el.value = '1,2,3'; el.dispatchEvent(new Event('input', { bubbles: true })); }); await sleep(150);
    ok((await txt(page, '#incInfo')).includes('カンマ'), '「1,2,3」はエラー');
    ok(await page.$eval('#bNext', e => e.disabled), '「1,2,3」では次へ不能');
    await setIncome(page, 'salary', '12,000,000'); await next(page);
    ok(await stepId(page) === 's.birth', '配偶者は生年月日から（続柄質問なし）');
    await setDate(page, '1982-06-01'); await next(page);
    await chooseOpt(page, 'はい'); await chooseOpt(page, 'あなたと同居');
    await setIncome(page, 'none'); await next(page);
    ok(await stepId(page) === 's.dis', '本人900万超でも配偶者の障害者を聞く');
    await S('sp-dis-over9m');
    await chooseOpt(page, '特別障害者');
    const res9 = await txt(page, '#main');
    ok(res9.includes('空欄になります') && res9.includes('同一生計配偶者'), 'A欄は空欄・同一生計配偶者にはなる');
    await S('sp-result-over9m'); await next(page);
    ok(await stepId(page) === 'list', '一覧へ');
    r = await rows(page);
    const cLine = r.filter(x => x.lab === '障害者').map(x => (x.lines || []).join(' ') + x.val + x.note).join(' | ');
    ok(/同居特別障害者/.test(cLine), 'C欄は同居特別障害者（同一生計配偶者列）: ' + cLine);
    ok(!r.some(x => /同一生計配偶者欄：「特別障害者」/.test((x.lines || []).join(' '))), '「特別障害者」行とは案内しない');
    ok(r.some(x => x.val.includes('空欄')), 'A欄は空欄のまま');
    await page.evaluate(() => { const el = [...document.querySelectorAll('#main .row')].find(x => x.textContent.includes('障害者')); if (el) el.scrollIntoView(); });
    await S('list-C-doukyo');
    await page.close();

    console.log('QA: 枝を閉じると寡婦・勤労学生の行が消える / ブラウザ戻る / 問3 / 市区町村');
    page = await newPage(browser); d = '6-qa-stale-history'; n = 0;
    await next(page);
    await finishRoster(page);
    await chooseOpt(page, 'いいえ'); await chooseOpt(page, 'はい'); await chooseOpt(page, 'はい');
    await chooseOpt(page, 'いいえ・特にない');
    await next(page); await next(page);
    await setDate(page, '1985-05-05'); await next(page);
    await chooseOpt(page, 'はい、私が世帯主'); await next(page); await next(page); await next(page);
    await chooseOpt(page, 'いいえ');
    await setIncome(page, 'salary', '1,000,000'); await next(page);
    await chooseOpt(page, '寡婦');
    await next(page); // result
    ok(await stepId(page) === 'list', '一覧へ（寡婦・勤労学生あり）');
    r = await rows(page);
    ok(r.some(x => x.lab.includes('寡婦') && x.val.includes('寡婦') && x.val.includes('勤労学生')), '一覧に寡婦・勤労学生の行');
    await S('list-with-kafu');
    await backTo(page, 't.dis');
    ok((await page.$('#bNext')) !== null, '選択済みの枝分け画面に「次へ」がある');
    await S('back-to-tself');
    await noSelfSpecial(page);
    // t.other 以降は既に回答済み。次へで一覧まで進む（障害者等の枝は飛ばす）
    for (let i = 0; i < 40 && (await stepId(page)) !== 'list'; i++) {
      const bn = await page.$('#bNext');
      if (!bn) throw new Error('no next at ' + await stepId(page));
      if (await page.$eval('#bNext', e => e.disabled)) throw new Error('next disabled at ' + await stepId(page));
      await page.click('#bNext');
      await sleep(250);
    }
    ok(await stepId(page) === 'list', '本人の3つの質問をいいえにしたら障害者等の枝を飛ばして一覧へ');
    r = await rows(page);
    ok(!r.some(x => x.lab === '寡婦・ひとり親・勤労学生' || /「寡婦」/.test(x.val || '') || /「勤労学生」/.test(x.val || '')), '古い寡婦・勤労学生の行が消える');
    await S('list-stale-cleared');
    const retireNote = r.filter(x => /退職手当/.test(x.lab) || /退職手当/.test(x.val)).map(x => x.note + x.val).join();
    ok(retireNote.includes('市区町村') && !retireNote.includes('勤務先'), '退職手当等は市区町村へ確認: ' + retireNote);
    // ブラウザの戻る
    const sid = await stepId(page);
    await page.goBack(); await sleep(400);
    ok(await stepId(page) !== sid, 'ブラウザ戻るで前の質問に戻る（今: ' + await stepId(page) + '）');
    await S('browser-back');
    await page.close();

    console.log('QA: 320x568 で選択肢が見える / よく分からない44px / C.misc矩形 / 導入文');
    page = await newPage(browser); d = '7-qa-layout'; n = 0;
    await page.setViewport({ width: 320, height: 568, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await page.goto(BASE, { waitUntil: 'networkidle0' });
    const introTxt = await page.$eval('#main', e => e.innerText);
    ok(!introTxt.includes('令和8年11月'), '導入文に「令和8年11月」を固定しない');
    ok(introTxt.includes('タブを閉じると消えます'), '導入文にタブのみ保存の説明');
    // details は閉じているので開いて確認
    const why = await page.$('details.why summary');
    if (why) { await why.click(); await sleep(200); }
    const whyTxt = await page.$eval('details.why', e => e.innerText);
    ok(whyTxt.includes('令和7年') && whyTxt.includes('令和8年') && whyTxt.includes('62万円'), 'どの年の用紙？に、令和7年と令和8年の広がりがある');
    ok(!whyTxt.includes('令和8年11月'), '開いた詳細にも11月固定なし');
    await S('intro-320');
    await next(page);
    const lay = await page.evaluate(() => {
      const main = document.querySelector('#main');
      const mr = main.getBoundingClientRect();
      const opts = [...document.querySelectorAll('.opt')];
      const vis = opts.filter(o => { const r = o.getBoundingClientRect(); return r.bottom > mr.top + 4 && r.top < mr.bottom - 4; });
      const help = document.querySelector('details.help summary');
      const hr = help ? help.getBoundingClientRect() : { height: 0 };
      return {
        vis: vis.length, total: opts.length,
        firstTop: opts[0] ? Math.round(opts[0].getBoundingClientRect().top) : -1,
        mainBottom: Math.round(mr.bottom),
        helpH: Math.round(hr.height),
        overflow: document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
        q3: (document.body.innerText || '').includes('問3')
      };
    });
    ok(lay.vis >= 1 && lay.firstTop < lay.mainBottom, '320x568で先頭の選択肢が見える vis=' + lay.vis + '/' + lay.total);
    ok(lay.helpH >= 44, 'よく分からないの高さ ' + lay.helpH + ' >= 44');
    const zh = await page.$eval('#zoomBtn', e => Math.round(e.getBoundingClientRect().height));
    ok(zh >= 44, '拡大ボタンの高さ ' + zh + ' >= 44');
    ok(lay.overflow, '横スクロールなし');
    ok(await page.$eval('#main', e => e.innerHTML.includes('問3')), '出典は問3');
    await S('roster-320');
    const imgH = await page.evaluate(() => Math.round(document.querySelector('#imgpane').getBoundingClientRect().height));
    ok(imgH <= Math.round(568 * 0.28) + 2, '320pxで画像は画面の約25% imgH=' + imgH);
    // C.misc 矩形
    const cm = await page.evaluate(() => window.NMRegions.R['C.misc']);
    ok(cm[1] <= 436, 'C.misc 上端が寡婦を含む y=' + cm[1]);
    ok(cm[1] + cm[3] >= 510, 'C.misc 下端が勤労学生を含む h=' + cm[3]);
    await page.close();

    // ===== シナリオ4: 印刷ページ（用紙ごと／文字だけ） =====
    console.log('シナリオ4: 印刷ページ');
    {
      const { execFileSync } = require('child_process');
      const states = require('./print-states.js');
      page = await newPage(browser); d = '4-print'; n = 0;
      const S4 = async (name) => shot(page, d, String(++n).padStart(2, '0') + '-' + name);
      await page.evaluate(s => sessionStorage.setItem('nenmatsu-draft-v1', JSON.stringify(s)), Object.assign(states.full(), { stepId: 'list' }));
      await page.goto(BASE, { waitUntil: 'networkidle0' });
      ok(await stepId(page) === 'list', '一覧ページ');
      ok(!(await page.$('#bPrint')), '一覧に、あいまいな「印刷する」ボタンはない');
      const nb = await txt(page, '#bNext');
      ok(nb.includes('用紙に印刷'), '一覧の次のボタン：' + nb);
      await S4('list-bottom'); await next(page);
      ok(await stepId(page) === 'print', '印刷ページに進む');
      await S4('print-top'); await noOverflow(page, 'print');
      const info = await page.evaluate(() => { const bare = el => { const c = el.cloneNode(true); c.querySelectorAll('rt,rp').forEach(n => n.remove()); return (c.textContent || '').replace(/\u2060/g, ''); }; return ({
        svgMarks: document.querySelectorAll('#pvBox .pmarks > *').length,
        img: (document.querySelector('#pvBox .ppaper') || {}).getAttribute && document.querySelector('#pvBox .ppaper').getAttribute('src'),
        mainBtn: bare(document.querySelector('#bNext')),
        btns: [...document.querySelectorAll('#foot .btn')].map(b => bare(b).replace(/\s+/g, '')),
        hand: [...document.querySelectorAll('.handlist li li')].map(l => l.textContent),
        warm: document.querySelector('#pvWarm').textContent,
        adjHidden: document.querySelector('#pvAdj').hidden,
        rootDisplay: getComputedStyle(document.querySelector('#printRoot')).display,
        rootPages: document.querySelectorAll('#printRoot .ppage').length,
        steps: [...document.querySelectorAll('.steps li')].length
      }); });
      ok(info.svgMarks >= 60, '印字プレビューに印字がある（' + info.svgMarks + ' 個）');
      ok(/form-r9-print\.webp/.test(info.img || ''), '用紙ごと：白紙の様式の画像を使う');
      ok(info.mainBtn.includes('この内容で印刷する') && info.btns.filter(t => t.includes('印刷')).length === 1, '印刷ボタンは「この内容で印刷する」ひとつ');
      ok(info.adjHidden, '用紙ごとのときは、位置の調整は出ない');
      ok(/会社/.test(info.warm) && /ダウンロード/.test(info.warm), '会社に確認してね（国税庁のダウンロード）の案内');
      ok(info.hand.some(t => t.includes('個人番号')) && info.hand.some(t => t.includes('氏名')) && info.hand.some(t => t.includes('住所')), '手で書く欄の一覧に 氏名・個人番号・住所');
      ok(info.rootDisplay === 'none' && info.rootPages === 1, '画面では印刷用の領域は見えない（1枚）');
      ok(info.steps >= 9, 'iPhoneの印刷・PDF保存の手順がある');
      ok(!/マイナンバー.*入力してください/.test(await txt(page, '#main')), 'マイナンバーを入力させない');
      // 文字だけ
      await page.click('#pvMode [data-mode="text"]'); await sleep(250);
      ok(!(await page.$eval('#pvAdj', e => e.hidden)), '文字だけ：位置の調整が出る');
      ok(await page.$eval('#pvBox .ppaper', e => e.classList.contains('ghost')), '文字だけ：画面ではうすい用紙の絵（印刷されない）');
      await page.click('#pvAdj [data-adj="dx:0.5"]'); await page.click('#pvAdj [data-adj="dx:0.5"]'); await page.click('#pvAdj [data-adj="dy:-0.5"]');
      await sleep(150);
      const adj = await page.evaluate(() => ({ now: document.querySelector('#adjNow').textContent, tr: document.querySelector('#pvBox .pmarks').getAttribute('style'), st: JSON.parse(sessionStorage.getItem('nenmatsu-draft-v1')).print }));
      ok(adj.st.dx === 1 && adj.st.dy === -0.5 && /translate\(0\.3367%,-0\.2381%\)/.test(adj.tr), '0.5mmずつ動く：右1.0mm・上0.5mm ' + adj.tr);
      ok(/右へ 1\.0mm/.test(adj.now) && /上へ 0\.5mm/.test(adj.now), '現在のずれを文字で表示：' + adj.now);
      await S4('print-text-mode');
      await page.evaluate(() => document.querySelector('#pvAdj').scrollIntoView());
      await S4('print-adjust');
      // 印刷用の見た目（用紙なし／文字だけ）
      await page.emulateMediaType('print'); await sleep(200);
      const pv = await page.evaluate(() => ({ app: getComputedStyle(document.querySelector('#app')).display, root: getComputedStyle(document.querySelector('#printRoot')).display, img: document.querySelectorAll('#printRoot .ppaper').length, tr: document.querySelector('#printRoot .pmarks').getAttribute('style') }));
      ok(pv.app === 'none' && pv.root === 'block', '印刷時：画面のUIを隠して印刷用領域だけ出す');
      ok(pv.img === 0 && /translate/.test(pv.tr), '文字だけ印刷：様式の画像なし・位置ずらしあり');
      fs.mkdirSync(`${OUT}/${d}`, { recursive: true });
      await page.pdf({ path: `${OUT}/${d}/text-only.pdf`, preferCSSPageSize: true, printBackground: true });
      await page.emulateMediaType('screen');
      let pi = execFileSync('pdfinfo', [`${OUT}/${d}/text-only.pdf`]).toString();
      ok(/Pages:\s+1\b/.test(pi) && /A4/.test(pi) && /59[45]\.\d+ x 84[12]\.\d+/.test(pi), '文字だけ：A4たて・1ページ');
      let tx = execFileSync('pdftotext', ['-layout', `${OUT}/${d}/text-only.pdf`, '-']).toString();
      ok(!/給与所得者の扶養控除等/.test(tx), '文字だけのPDFに、様式の文字は入っていない');
      // 用紙ごと
      await page.click('#pvMode [data-mode="paper"]'); await sleep(200);
      await page.emulateMediaType('print'); await sleep(200);
      ok(await page.evaluate(() => document.querySelectorAll('#printRoot .ppaper').length === 1 && !document.querySelector('#printRoot .pmarks').getAttribute('style')), '用紙ごと：画像あり・位置ずらしなし');
      await page.pdf({ path: `${OUT}/${d}/paper.pdf`, preferCSSPageSize: true, printBackground: true });
      await page.emulateMediaType('screen');
      pi = execFileSync('pdfinfo', [`${OUT}/${d}/paper.pdf`]).toString();
      ok(/Pages:\s+1\b/.test(pi) && /A4/.test(pi), '用紙ごと：A4たて・1ページ');
      // ボタンで window.print
      await page.evaluate(() => { window.__pc = 0; window.print = () => { window.__pc++; }; });
      await page.click('#bNext'); await sleep(1200);
      ok(await page.evaluate(() => window.__pc) === 1, '「この内容で印刷する」で印刷が1回呼ばれる');
      // 保存と復元（タブの中だけ）
      await page.click('#pvMode [data-mode="text"]'); await sleep(150);
      await page.reload({ waitUntil: 'networkidle0' });
      ok(await stepId(page) === 'print' && await page.$eval('#pvMode [data-mode="text"]', e => e.classList.contains('sel')), 'リロードしても、印刷の設定が残る（sessionStorage）');
      ok(!page._reqs.some(u => !u.startsWith(BASE) && !u.startsWith('data:')), '外部への通信なし(シナリオ4)');
      // 一覧を紙に印刷した場合は、これまでどおり一覧が出る
      await backTo(page, 'list');
      await page.emulateMediaType('print'); await sleep(150);
      ok(await page.evaluate(() => getComputedStyle(document.querySelector('#app')).display !== 'none' && getComputedStyle(document.querySelector('#printRoot')).display === 'none'), '一覧ページは、そのまま一覧を印刷できる');
      await page.emulateMediaType('screen');
      // 家族なし（最小）でも印刷ページが動く
      await page.evaluate(s => sessionStorage.setItem('nenmatsu-draft-v1', JSON.stringify(s)), states.simple());
      await page.reload({ waitUntil: 'networkidle0' });
      ok(await stepId(page) === 'print' && (await page.$$('#pvBox .pmarks > *')).length >= 4, '家族なしでも印刷ページが出る（生年月日・続柄・配偶者の有無）');
      await S4('print-simple');
      // 5人目以降・16歳未満の3人目以降は、黙って消さず手書き案内に出す
      await page.evaluate(s => sessionStorage.setItem('nenmatsu-draft-v1', JSON.stringify(s)), states.overflow());
      await page.reload({ waitUntil: 'networkidle0' });
      const ov = await page.evaluate(() => {
        const bare = el => { if (!el) return ''; const c = el.cloneNode(true); c.querySelectorAll('rt,rp').forEach(n => n.remove()); return (c.textContent || '').replace(/\u2060/g, '').replace(/\s+/g, ''); };
        return { note: bare(document.querySelector('.overflow')), hand: bare(document.querySelector('.handlist')) };
      });
      ok(/入りきらない人は、手で書いてね/.test(ov.note) && /おじいちゃん/.test(ov.note) && /2018年|2022年|子ども/.test(ov.note), '入りきらない人の案内に、誰かが書いてある: ' + ov.note.slice(0, 80));
      ok(/別の用紙に同じ項目を書いて添付/.test(ov.hand) && /おじいちゃん/.test(ov.hand), '手書き欄の一覧にも、入りきらない人が出る');
      await page.evaluate(() => document.querySelector('.overflow') && document.querySelector('.overflow').scrollIntoView());
      await S4('print-overflow');
      await page.close();
    }
  } finally { await browser.close(); }
  console.log(fails ? `\n失敗 ${fails} 件` : '\nすべて成功');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
