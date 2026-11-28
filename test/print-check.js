/* 印刷ページを PDF にして画像にする（目での確認用）。
 * 使い方: node test/print-check.js [出力フォルダ]  （python3 -m http.server 8770 を起動しておく）
 * 出力: <dir>/<名前>.pdf と <名前>.png（よこ向きに回して見やすくしたもの） */
const puppeteer = require(process.env.PUPPETEER_PATH || '/home/box/.local/lib/node_modules/puppeteer-core');
const { execFileSync } = require('child_process');
const fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:8770/';
const OUT = process.argv[2] || '/workspace/nenmatsu-shots/v5/print';
const states = require('./print-states.js');
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  const names = Object.keys(states);
  for (const name of names) {
    const st = states[name]();
    const page = await browser.newPage();
    await page.setViewport({ width: 375, height: 667, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    page.on('pageerror', e => console.error('pageerror', e.message));
    await page.goto(BASE, { waitUntil: 'networkidle0' });
    await page.evaluate(s => { sessionStorage.setItem('nenmatsu-draft-v1', JSON.stringify(s)); }, Object.assign({}, st, { stepId: 'print' }));
    await page.goto(BASE, { waitUntil: 'networkidle0' });
    await page.evaluate(() => document.fonts.ready);
    await new Promise(r => setTimeout(r, 600));
    await page.screenshot({ path: `${OUT}/${name}-screen.png`, fullPage: false });
    await page.emulateMediaType('print');
    await page.pdf({ path: `${OUT}/${name}.pdf`, preferCSSPageSize: true, printBackground: true });
    await page.close();
    execFileSync('pdftoppm', ['-r', '200', '-png', '-singlefile', `${OUT}/${name}.pdf`, `${OUT}/${name}-portrait`]);
    const info = execFileSync('pdfinfo', [`${OUT}/${name}.pdf`]).toString();
    console.log(name, (info.match(/Pages:\s+(\d+)/) || [])[1] + ' page(s)', (info.match(/Page size:.*/) || [])[0]);
  }
  await browser.close();
})();
