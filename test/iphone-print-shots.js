/* 印刷ページを iPhone相当（WebKit）で、上から下まで少しずつ撮る。
 * 使い方: PLAYWRIGHT_DIR=/workspace/pw-webkit PLAYWRIGHT_BROWSERS_PATH=/workspace/pw-webkit/browsers node test/iphone-print-shots.js [出力フォルダ] */
const path = require('path'), fs = require('fs');
const { webkit } = require(path.join(process.env.PLAYWRIGHT_DIR || '/workspace/pw-webkit', 'node_modules/playwright'));
const states = require('./print-states.js');
const BASE = process.env.BASE || 'http://127.0.0.1:8770/';
const OUT = process.argv[2] || '/workspace/nenmatsu-shots/v5/phone-print';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const VPS = [{ n: '375x667', w: 375, h: 667 }, { n: '393x852', w: 393, h: 852 }, { n: '320x568', w: 320, h: 568 }];
(async () => {
  const b = await webkit.launch();
  for (const vp of VPS) {
    const dir = path.join(OUT, vp.n); fs.mkdirSync(dir, { recursive: true });
    for (const mode of ['paper', 'text']) {
      const ctx = await b.newContext({ viewport: { width: vp.w, height: vp.h }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: UA, locale: 'ja-JP' });
      const page = await ctx.newPage();
      await page.goto(BASE, { waitUntil: 'networkidle' });
      const st = states.full(); st.print.mode = mode; st.print.dx = mode === 'text' ? 1 : 0;
      await page.evaluate(s => sessionStorage.setItem('nenmatsu-draft-v1', JSON.stringify(s)), st);
      await page.goto(BASE, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(400);
      if (mode === 'paper') { // 3つ目の「大きく見る」
        await page.screenshot({ path: path.join(dir, 'p-01-top.png') });
        await page.click('#pvBig'); await page.waitForTimeout(250);
        await page.screenshot({ path: path.join(dir, 'p-02-big.png') });
        await page.click('#pvBig'); await page.waitForTimeout(150);
      }
      const total = await page.$eval('#main', e => e.scrollHeight), vh = await page.$eval('#main', e => e.clientHeight);
      let i = 0;
      for (let y = 0; y < total; y += Math.round(vh * 0.85)) {
        await page.$eval('#main', (e, yy) => { e.scrollTop = yy; }, y); await page.waitForTimeout(80);
        await page.screenshot({ path: path.join(dir, `${mode}-${String(++i).padStart(2, '0')}.png`) });
      }
      if (mode === 'paper') {
        await page.$eval('details.help', e => { e.open = true; e.scrollIntoView(); }); await page.waitForTimeout(150);
        await page.screenshot({ path: path.join(dir, 'paper-steps-open.png') });
      }
      await ctx.close();
    }
  }
  await b.close();
})();
