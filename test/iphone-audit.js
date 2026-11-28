/* iPhone相当（WebKit）で全画面を回し、文字のずれになりそうな所を数える。
 * 使い方: PLAYWRIGHT_DIR=/workspace/pw-webkit PLAYWRIGHT_BROWSERS_PATH=/workspace/pw-webkit/browsers \
 *         node test/iphone-audit.js [--shots]    （サーバー: python3 -m http.server 8770）
 * 見ること: 横スクロール / 文字のはみ出し / ふりがなが前の行にかぶる / ふりがなが枠の外に切れる / フォント読み込み前後の高さの変化 */
const path = require('path');
const fs = require('fs');
const { webkit } = require(path.join(process.env.PLAYWRIGHT_DIR || '/workspace/pw-webkit', 'node_modules/playwright'));
const richState = require('./rich-state.js');
const BASE = process.env.BASE || 'http://127.0.0.1:8770/';
const OUT = process.env.OUT || '/workspace/nenmatsu-shots/v5/phone-audit';
const SHOTS = process.argv.includes('--shots');
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const VPS = [
  { name: 'se-375x667', w: 375, h: 667 },
  { name: 'i15-393x852', w: 393, h: 852 },
  { name: 'w320x568', w: 320, h: 568 },
  { name: 'w375x812', w: 375, h: 812 }
];

function pageChecks() {
  const out = [];
  const root = document.querySelector('#app');
  const vw = document.documentElement.clientWidth;
  if (document.scrollingElement.scrollWidth > vw + 1) out.push({ k: '横スクロール', d: document.scrollingElement.scrollWidth + '>' + vw });
  // 1) 文字のはみ出し（ボタン・選択肢・ラベルなど）
  root.querySelectorAll('button,.opt,.btn,.tag,.circ,.fam-chip,.verdict,.judge,.calc,.rlab,.rval,.eyebrow,#stages li,.wrote,summary,.time,.zoom-btn,.tehon-beside,.tehon-txt').forEach(el => {
    if (el.offsetParent === null && getComputedStyle(el).position !== 'fixed') return;
    if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX !== 'auto' && getComputedStyle(el).overflowX !== 'scroll') {
      if (el.closest('#stages')) return;
      out.push({ k: '横にはみ出し', d: (el.className || el.tagName) + ' ' + el.scrollWidth + '>' + el.clientWidth + ' 「' + el.textContent.trim().slice(0, 24) + '」' });
    }
    const cs = getComputedStyle(el);
    if (cs.overflowY !== 'visible' && el.scrollHeight > el.clientHeight + 1 && cs.overflowY !== 'auto' && cs.overflowY !== 'scroll') out.push({ k: '縦にはみ出し', d: (el.className || el.tagName) + ' ' + el.scrollHeight + '>' + el.clientHeight + ' 「' + el.textContent.trim().slice(0, 24) + '」' });
  });
  // 2) ふりがなの当たり
  const rts = Array.from(root.querySelectorAll('rt')).filter(rt => rt.getClientRects().length);
  const textRects = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = walker.nextNode())) {
    if (!n.nodeValue.trim()) continue;
    const par = n.parentElement;
    if (!par || par.closest('rt,rp,script,style')) continue;
    if (par.offsetParent === null && getComputedStyle(par).position !== 'fixed') continue;
    const r = document.createRange(); r.selectNodeContents(n);
    Array.from(r.getClientRects()).forEach(b => { if (b.width > 0 && b.height > 0) textRects.push({ b, t: n.nodeValue.trim().slice(0, 10), node: n }); });
  }
  const CONT = '#main,#stages,.topbar,.foot,#overlay,#imgpane';
  const visIn = (el, b) => { // その要素が、はいっているスクロール枠の見えている範囲にあるか
    const c = el.closest(CONT); if (!c) return true;
    const cb = c.getBoundingClientRect();
    return b.bottom > cb.top + 1 && b.top < cb.bottom - 1 && b.right > cb.left && b.left < cb.right;
  };
  const inter = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2.5;
  rts.forEach(rt => {
    const rb = rt.getBoundingClientRect();
    const ruby = rt.closest('ruby');
    if (rt.closest('#stages')) return;
    if (!visIn(rt, rb)) return;
    // 前の行の文字と重なる
    textRects.forEach(tr => {
      if (ruby && ruby.contains(tr.node)) return;
      if (tr.node.parentElement.closest(CONT) !== rt.closest(CONT)) return;
      if (!visIn(tr.node.parentElement, tr.b)) return;
      if (inter(rb, tr.b)) out.push({ k: 'ふりがなが他の文字に重なる', d: '「' + rt.textContent + '」と「' + tr.t + '」' });
    });
    // 枠の外に切れる
    let el = ruby && ruby.parentElement;
    while (el && el !== document.body) {
      const cs = getComputedStyle(el);
      if (/(hidden|clip)/.test(cs.overflowY) || /(hidden|clip)/.test(cs.overflowX)) {
        const eb = el.getBoundingClientRect();
        if (rb.top < eb.top - 0.5 || rb.left < eb.left - 0.5 || rb.right > eb.right + 0.5) out.push({ k: 'ふりがなが枠で切れる', d: '「' + rt.textContent + '」 in ' + (el.className || el.tagName) });
        break;
      }
      el = el.parentElement;
    }
    // 左右の画面外
    if (rt.closest('#stages')) return;
    if (rb.left < -0.5 || rb.right > vw + 0.5) out.push({ k: 'ふりがなが画面の外', d: '「' + rt.textContent + '」' });
  });
  // 2b) ふりがなの幅が元の文字より長くて、漢字のあいだや前後が空く
  root.querySelectorAll('ruby').forEach(ru => {
    if (ru.getClientRects().length === 0 || ru.closest('#stages')) return;
    const rt = ru.querySelector('rt'); if (!rt) return;
    const r = document.createRange();
    const nodes = Array.from(ru.childNodes).filter(x => x !== rt && x.nodeName !== 'RP');
    if (!nodes.length) return;
    r.setStartBefore(nodes[0]); r.setEndAfter(nodes[nodes.length - 1]);
    const bw = r.getBoundingClientRect().width, rw = ru.getBoundingClientRect().width;
    if (rw - bw > 3) out.push({ k: '字間が空く(ふりがなが長い)', d: '「' + ru.textContent.replace(rt.textContent, '') + '」+' + (rw - bw).toFixed(1) + 'px' });
  });
  // 2c) ふりがなの親が flex / grid だと、ことばが別々の箱になって、行がバラバラにくずれる
  root.querySelectorAll('ruby').forEach(ru => {
    if (ru.getClientRects().length === 0 || ru.closest('#stages')) return;
    const par = ru.parentElement, d = getComputedStyle(par).display;
    if (/flex|grid/.test(d)) out.push({ k: 'ふりがなの親がflex/grid(文がバラバラになる)', d: (par.className || par.tagName) + ' ' + d });
  });
  // 3) 行の高さがつぶれる（ふりがな付きなのに行間が小さい）
  root.querySelectorAll('ruby').forEach(ru => {
    if (ru.getClientRects().length === 0 || ru.closest('#stages')) return;
    const par = ru.parentElement; const lh = parseFloat(getComputedStyle(par).lineHeight);
    const fs = parseFloat(getComputedStyle(par).fontSize);
    if (!isNaN(lh) && lh < fs * 1.35 && !ru.closest('.tehon')) out.push({ k: '行間がせまい(ふりがな付き)', d: (par.className || par.tagName) + ' lh=' + lh + ' fs=' + fs });
  });
  // 4) 要素どうしの重なり: 下のバーの下に隠れた見出し等は対象外
  return out;
}

(async () => {
  const browser = await webkit.launch();
  const report = [];
  let totalIssues = 0;
  const summary = {};
  for (const vp of VPS) {
    const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: UA, locale: 'ja-JP' });
    const page = await ctx.newPage();
    const dir = path.join(OUT, vp.name);
    if (SHOTS) fs.mkdirSync(dir, { recursive: true });
    await page.goto(BASE, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(st => window.__nm.setState(st), richState());
    const ids = await page.evaluate(() => window.__nm.steps().map(s => s.id));
    let i = 0;
    for (const id of ids) {
      await page.evaluate(id => window.__nm.goto(id), id);
      await page.waitForTimeout(60);
      for (const mode of ['', 'help']) {
        if (mode === 'help') {
          const sm = await page.$('details.help summary, details.why summary');
          if (!sm) continue;
          await sm.click(); await page.waitForTimeout(40);
        }
        const issues = await page.evaluate(pageChecks);
        const seen = new Set();
        issues.forEach(x => { const key = x.k + '|' + x.d; if (seen.has(key)) return; seen.add(key); report.push({ vp: vp.name, step: id + (mode ? '+help' : ''), ...x }); totalIssues++; summary[x.k] = (summary[x.k] || 0) + 1; });
        if (SHOTS) await page.screenshot({ path: path.join(dir, String(++i).padStart(2, '0') + '-' + id.replace(/\W/g, '_') + (mode ? '-help' : '') + '.png') });
      }
    }
    await ctx.close();
  }
  // フォント読み込み前後のずれ: お手本の書体（woff）の読み込みをわざと遅らせて、前と後で枠の位置・大きさがかわらないか見る
  const shifts = [];
  for (const sid of ['list', 'print']) {
    const ctx = await browser.newContext({ viewport: { width: 375, height: 667 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: UA, locale: 'ja-JP' });
    await ctx.route('**/*.woff', async route => { await new Promise(r => setTimeout(r, 1800)); route.continue(); });
    const page = await ctx.newPage();
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    await page.evaluate(st => { sessionStorage.setItem('nenmatsu-draft-v1', JSON.stringify(Object.assign(st, { stepId: 'list' }))); }, richState());
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#main .card');
    await page.evaluate(id => window.__nm.goto(id), sid);
    await page.waitForTimeout(250);
    const grab = () => page.evaluate(() => ({ loaded: document.fonts.check('16px Tehon', 'あ'), h: document.querySelector('#main').scrollHeight, r: [...document.querySelectorAll('#main .tehon-crop,#main .tehon-txt,#main .pvbox,#main .row,#main .rval,#main h2.q')].slice(0, 60).map(e => { const b = e.getBoundingClientRect(); return [b.left, b.top - document.querySelector('#main').getBoundingClientRect().top, b.width, b.height]; }) }));
    const a = await grab();
    await page.evaluate(() => document.fonts.load('16px Tehon', 'あ'));
    await page.waitForTimeout(300);
    const b = await grab();
    let max = 0;
    a.r.forEach((x, i) => { const y = b.r[i]; if (y) x.forEach((v, j) => { max = Math.max(max, Math.abs(v - y[j])); }); });
    shifts.push({ case: '書体の読み込みを1.8秒おくらせた最悪の場合', step: sid, fontLoadedBefore: a.loaded, fontLoadedAfter: b.loaded, mainHeight: a.h + '→' + b.h, maxRectShiftPx: +max.toFixed(2) });
    if (SHOTS && sid === 'list') await page.screenshot({ path: path.join(OUT, 'font-after-load-list.png') });
    await ctx.close();
  }
  {
    // ふつうの流れ: 最初のページでフォントを読みはじめ、一覧に来る前に読み終わっている
    const ctx = await browser.newContext({ viewport: { width: 375, height: 667 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: UA, locale: 'ja-JP' });
    const page = await ctx.newPage();
    await page.goto(BASE, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    await page.evaluate(st => window.__nm.setState(st), richState());
    await page.evaluate(() => window.__nm.goto('list'));
    const loaded = await page.evaluate(() => document.fonts.check('16px Tehon', 'あ'));
    shifts.push({ case: 'ふつうの流れ（最初のページを開いて、あとで一覧へ）', step: 'list', fontLoadedBeforeFirstRender: loaded, maxRectShiftPx: loaded ? 0 : 99 });
    await ctx.close();
  }
  await browser.close();
  console.log('フォント読み込み前後のずれ:'); shifts.forEach(x => console.log('  ' + JSON.stringify(x)));
  if (shifts.filter(x => x.case.indexOf('ふつう') === 0).some(x => x.maxRectShiftPx > 0.5)) totalIssues++;
  console.log('チェックした画面サイズ: ' + VPS.map(v => v.name).join(', '));
  console.log('指摘: ' + totalIssues + ' 件');
  Object.keys(summary).forEach(k => console.log('  ' + k + ': ' + summary[k]));
  const brief = {};
  report.forEach(r => { const k = r.k + ' | ' + r.d; (brief[k] = brief[k] || new Set()).add(r.vp + ':' + r.step); });
  Object.keys(brief).slice(0, 80).forEach(k => console.log(' - ' + k + '  [' + Array.from(brief[k]).slice(0, 3).join(', ') + (brief[k].size > 3 ? ' …' + brief[k].size : '') + ']'));
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
  process.exit(process.argv.includes('--strict') && totalIssues ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
