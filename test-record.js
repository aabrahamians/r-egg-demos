const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  for (const [label, opts] of [['desktop', { viewport: { width: 1100, height: 900 } }], ['phone', { ...devices['iPhone 13'] }]]) {
    const c = await b.newContext({ ...opts, permissions: ['microphone'], acceptDownloads: true }); const p = await c.newPage(); const errs = [];
    p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
    await p.goto('http://127.0.0.1:47613/record.html', { waitUntil: 'networkidle' });
    await p.screenshot({ path: `shots/v3/record-${label}-00-start.png` });
    for (let i = 0; i < 3; i++) {
      await p.locator('.recbtn').nth(i).click();
      await p.waitForTimeout(1500); if (i === 0) await p.screenshot({ path: `shots/v3/record-${label}-01-countdown.png` });
      await p.waitForTimeout(2200); if (i === 0) await p.screenshot({ path: `shots/v3/record-${label}-02-recording.png` });
      await p.locator('.recbtn').nth(i).click();
      await p.waitForSelector(`.take:nth-child(${i + 1}).done`, { timeout: 8000 });
    }
    await p.waitForTimeout(600);
    await p.screenshot({ path: `shots/v3/record-${label}-03-done.png`, fullPage: true });
    const [d] = await Promise.all([p.waitForEvent('download'), p.locator('#zip').click()]);
    const path = `/tmp/regg-${label}.zip`; await d.saveAs(path);
    const [d2] = await Promise.all([p.waitForEvent('download'), p.locator('.dl').nth(1).click()]);
    console.log(label, 'zip', d.suggestedFilename(), 'single', d2.suggestedFilename(), errs.length ? 'ERRORS:\n' + errs.join('\n') : 'no console errors');
    await c.close();
  }
  await b.close();
})();
