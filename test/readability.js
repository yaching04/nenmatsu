/* 読みやすさチェック: 実際に描画された画面の文字を見る。
 * 使い方:
 *   サーバーを起動したうえで
 *   node test/readability.js
 *   node test/readability.js --before   （95ce428 の画面と比べる）
 */
const fs = require('fs');
const path = require('path');
const { execSync, spawn } = require('child_process');
const puppeteer = require(process.env.PUPPETEER_PATH || '/home/box/.local/lib/node_modules/puppeteer-core');

const ROOT = path.join(__dirname, '..');
const KYOIKU = new Set(fs.readFileSync(path.join(__dirname, 'kyoiku.txt'), 'utf8').replace(/\s+/g, '').split(''));
const KANJI = /[\u4e00-\u9fff々〆ヵヶ]/g;

function startServer(dir, port) {
  const ps = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], {
    cwd: dir, stdio: 'ignore', detached: true
  });
  ps.unref();
  return ps;
}

async function waitOk(url, n) {
  for (let i = 0; i < (n || 30); i++) {
    try {
      const r = await fetch(url);
      if (r.ok) return;
    } catch (e) {}
    await new Promise(r => setTimeout(r, 150));
  }
  throw new Error('server not up: ' + url);
}

function richState() {
  return {
    stepId: 'intro', hist: [], done: {}, checked: {}, notice: '', seq: 4,
    tri: { sp: 'yes', dep: 'yes', kid: 'yes', other: 'yes', dis: 'yes', kafu: 'yes', kinro: 'yes', self: 'yes' },
    me: { headMe: 'no', headRel: '父', sub: 'no', birth: '1985-05-05', income: { mode: 'salary', amount: 5000000, bracket: 'gt163_le677' }, dis: 'gen', kafu: 'kafu', kinro: 'yes' },
    sp: { rel: '妻', birth: '1990-04-02', seikei: 'yes', res: 'home', income: { mode: 'salary', amount: 1300000, bracket: 'le136' }, senju: 'no', dis: 'none' },
    people: [
      { id: 'p1', kind: 'dep', rel: '父', birth: '1952-08-20', seikei: 'yes', res: 'home', income: { mode: 'other', salary: 1000000, pension: 1500000, pension65: true }, senju: 'no', dis: 'none' },
      { id: 'p2', kind: 'dep', rel: '義母', birth: '1960-01-01', seikei: 'yes', res: 'abroad', nonres30: 'ryu', income: { mode: 'salary', amount: 0, }, senju: 'no', dis: 'none' },
      { id: 'p3', kind: 'kid', rel: '子', birth: '2006-05-05', seikei: 'yes', res: 'home', income: { mode: 'salary', amount: 1500000, bracket: 'gt136_le169' }, senju: 'no', dis: 'none' },
      { id: 'p4', kind: 'kid', rel: '孫', birth: '2018-09-01', seikei: 'yes', res: 'home', income: { mode: 'none' }, senju: 'no', dis: 'none' }
    ],
    others: [
      { id: 'o1', rel: '子', birth: '2010-01-01', who: '配偶者', more: 'yes' },
      { id: 'o2', rel: '母', birth: '1955-01-01', who: '配偶者', more: 'no' }
    ],
    rosterSub: null
  };
}

function analyzeHtml(html) {
  const unrubyTokens = [];
  const kinds = new Set();
  const unmarked = html.replace(/<ruby>[\s\S]*?<\/ruby>/gi, '');
  const plainUnmarked = unmarked.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, '');
  const ms = plainUnmarked.match(KANJI) || [];
  ms.forEach(ch => { if (!KYOIKU.has(ch)) { unrubyTokens.push(ch); kinds.add(ch); } });
  const blocked = html
    .replace(/<rt>[^<]*<\/rt>/gi, '')
    .replace(/<rp>[^<]*<\/rp>/gi, '')
    .replace(/<br\s*\/?>/gi, '。')
    .replace(/<\/(p|li|div|h1|h2|h3|h4|dt|dd|tr|td|th|button|label|option|section|article|header|footer|summary)>/gi, '。');
  const visible = blocked.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ');
  const sentences = [];
  visible.split(/[。！？\n]+/).forEach(x => {
    const t = x.replace(/\s+/g, '').trim();
    if (t.length >= 2 && !/^[0-9]+$/.test(t) && !/^\d{8,}/.test(t)) sentences.push(t);
  });
  return {
    unrubyTokens: unrubyTokens.length,
    unrubyKinds: kinds.size,
    kindsList: [...kinds].join(''),
    sentences,
    longest: sentences.slice().sort((a, b) => b.length - a.length).slice(0, 8).map(x => x.length + '字:' + x.slice(0, 70))
  };
}

function merge(stats) {
  const kinds = new Set();
  const uniq = new Set();
  stats.forEach(s => {
    (s.kindsList || '').split('').forEach(ch => { if (ch) kinds.add(ch); });
    (s.sentences || []).forEach(t => uniq.add(t));
  });
  const sentences = [...uniq];
  const byId = {};
  stats.forEach(st => { if (st.id) byId[st.id] = st; });
  let unrubyTokens = 0;
  Object.values(byId).forEach(st => { unrubyTokens += st.unrubyTokens; });
  const out = {
    screens: Object.keys(byId).length || stats.length,
    unrubyTokens,
    kinds,
    unrubyKinds: kinds.size,
    kindsList: [...kinds].join(''),
    sentences: sentences.length,
    over40: sentences.filter(x => x.length > 40).length,
    over60: sentences.filter(x => x.length > 60).length,
    over80: sentences.filter(x => x.length > 80).length,
    longest: sentences.slice().sort((a, b) => b.length - a.length).slice(0, 6).map(x => x.length + '字:' + x.slice(0, 70))
  };
  return out;
}

async function tour(base) {
  const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-gpu'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 375, height: 667, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await page.goto(base, { waitUntil: 'networkidle0' });
  const per = [];
  async function snap() {
    const html = await page.$eval('#app', el => el.innerHTML);
    const id = await page.$eval('body', b => b.getAttribute('data-step') || '');
    const st = analyzeHtml(html);
    st.id = id;
    per.push(st);
  }
  await snap();
  const why = await page.$('details.why summary');
  if (why) { await why.click(); await snap(); }
  const hasDebug = await page.evaluate(() => !!(window.__nm && window.__nm.setState && window.__nm.goto));
  if (hasDebug) {
    const st = richState();
    await page.evaluate(st => window.__nm.setState(st), st);
    const ids = await page.evaluate(() => window.__nm.steps().map(s => s.id));
    for (const id of ids) {
      await page.evaluate(id => window.__nm.goto(id), id);
      await new Promise(r => setTimeout(r, 20));
      await snap();
      const help = await page.$('details.help summary');
      if (help) {
        await help.click().catch(() => {});
        await snap();
      }
    }
  } else {
    // 95ce428 also has window.__nm (without setState). Try steps + assign via state()
    const hasOld = await page.evaluate(() => !!(window.__nm && window.__nm.state));
    if (hasOld) {
      await page.evaluate(st => {
        const S = window.__nm.state();
        Object.keys(st).forEach(k => { S[k] = st[k]; });
        try { sessionStorage.setItem('nenmatsu-draft-v1', JSON.stringify(S)); } catch (e) {}
      }, richState());
      await page.reload({ waitUntil: 'networkidle0' });
      const ids = await page.evaluate(() => window.__nm.steps().map(s => s.id));
      for (const id of ids) {
        await page.evaluate(id => {
          const S = window.__nm.state();
          S.stepId = id;
          try { sessionStorage.setItem('nenmatsu-draft-v1', JSON.stringify(S)); } catch (e) {}
        }, id);
        await page.reload({ waitUntil: 'networkidle0' });
        await snap();
      }
    }
  }
  await browser.close();
  return { per, total: merge(per) };
}

function report(label, t) {
  console.log('== ' + label + ' ==');
  console.log('画面数: ' + t.screens + ' / 文: ' + t.sentences);
  console.log('40字超: ' + t.over40 + ' / 60字超: ' + t.over60 + ' / 80字超: ' + t.over80);
  console.log('ふりがななし・教育漢字外の漢字: ' + t.unrubyTokens + ' 個（種類 ' + t.unrubyKinds + '）');
  if (t.kindsList) console.log('  種類: ' + t.kindsList);
  console.log('長い文の例:');
  (t.longest || []).forEach(x => console.log('  ' + x));
}

(async () => {
  const doBefore = process.argv.includes('--before');
  const curPort = process.env.PORT || 8770;
  const curBase = process.env.BASE || ('http://127.0.0.1:' + curPort + '/');
  try { await waitOk(curBase, 10); } catch (e) {
    startServer(ROOT, curPort);
    await waitOk(curBase);
  }
  let before = null;
  let beforeProc = null;
  let tmp = null;
  if (doBefore) {
    tmp = '/tmp/nenmatsu-r4-before';
    execSync('rm -rf ' + tmp + ' && mkdir -p ' + tmp + ' && git archive 95ce428 | tar -x -C ' + tmp, { cwd: ROOT });
    startServer(tmp, 8774);
    beforeProc = true;
    await waitOk('http://127.0.0.1:8774/');
    const b = await tour('http://127.0.0.1:8774/');
    before = b.total;
    report('変更前（95ce428・描画した画面）', before);
  }
  const afterT = await tour(curBase);
  report('変更後（描画した画面）', afterT.total);
  if (before) {
    console.log('== 差分（描画） ==');
    console.log('40字超: ' + before.over40 + ' → ' + afterT.total.over40);
    console.log('ふりがななし教育漢字外: ' + before.unrubyTokens + ' → ' + afterT.total.unrubyTokens + '（種類 ' + before.unrubyKinds + ' → ' + afterT.total.unrubyKinds + '）');
  }
  if (afterT.total.unrubyTokens > 0) {
    const bad = afterT.per.filter(x => x.unrubyTokens).slice(0, 12);
    console.log('未ルビの画面例:');
    bad.forEach(x => console.log('  ' + x.id + ' ' + x.unrubyTokens + ' ' + x.kindsList));
  }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
