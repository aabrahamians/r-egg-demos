const { chromium, devices } = require('playwright');
const only = process.argv[2] || 'all', q = process.argv[3] || '';
(async () => {
  const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  for (const [label, ctxOpts] of [['desktop', { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 }], ['phone', { ...devices['iPhone 13'] }]]) {
    if (only !== 'all' && only !== label) continue;
    const c = await b.newContext(ctxOpts); const p = await c.newPage(); const errs = [], logs = [];
    p.on('console', m => { if (m.type() === 'error') errs.push(m.text() + ' @' + m.location().url); else if (m.type() === 'warning' || m.type() === 'log') logs.push(m.type() + ': ' + m.text()); });
    p.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
    const tag = label + (q ? '-2d' : '');
    const shot = n => p.screenshot({ path: `shots/v3/${tag}-${n}.png` });
    const t0 = Date.now();
    await p.goto('http://127.0.0.1:47613/?hold' + q, { waitUntil: 'networkidle' });
    await p.waitForFunction(() => window.__regg && window.__regg.kind, null, { timeout: 30000 });
    console.log(label, 'kind', await p.evaluate(() => __regg.kind), 'ready in', Date.now() - t0, 'ms');
    await p.waitForTimeout(1500); await shot('1-egg');
    const tapEgg = async () => { const r = await p.evaluate(() => { const r = window.__regg; return null; }); await p.evaluate(() => __regg.tap()); };
    await tapEgg(); await p.waitForTimeout(1600); await shot('2-crack1');
    await tapEgg(); await p.waitForTimeout(1600);
    await tapEgg(); await p.waitForTimeout(2200); await shot('3-crack3');
    await tapEgg(); await p.waitForTimeout(220); await shot('4-hatch'); await p.waitForTimeout(700); await shot('4b-hatch');
    await p.waitForTimeout(3600); await shot('5-reveal');
    // play button sequencing check
    await p.click('#sayBtn'); const seen = [];
    for (let i = 0; i < 16; i++) { await p.waitForTimeout(150); seen.push(await p.evaluate(() => [...document.querySelectorAll('#sayBtn .on')].map(e => e.textContent).join('+') || '-')); if (i === 2) await shot('5b-play'); }
    await p.waitForTimeout(2500); console.log('play highlight timeline:', seen.join(' '), JSON.stringify(await p.evaluate(() => __regg.seqLog)));
    await p.evaluate(() => __regg.toDrop()); await p.waitForTimeout(1300); await shot('6-transition'); await p.waitForTimeout(1200); await shot('6b-transition');
    await p.waitForFunction(() => __regg.phase === 'drop', null, { timeout: 15000 }); await p.waitForTimeout(1200); await shot('7-poster');
    const vp = p.viewportSize();
    await p.mouse.click(vp.width * .32, vp.height * .42); await p.waitForTimeout(300); await p.evaluate(() => __regg.freeze(true)); await shot('8-falling'); await p.evaluate(() => __regg.freeze(false)); await p.waitForTimeout(900); await shot('9-splat');
    await p.click('#storm'); await p.waitForTimeout(1250); await p.evaluate(() => __regg.freeze(true)); await shot('10-storm'); await p.evaluate(() => __regg.freeze(false)); await p.waitForTimeout(1600); await shot('11-after-storm');
    await p.click('#storm'); await p.waitForTimeout(600); const fps = await p.evaluate(() => new Promise(r => { let n = 0; const s = performance.now(); (function f() { n++; if (performance.now() - s < 1000) requestAnimationFrame(f); else r(n); })(); }));
    console.log('fps after storm', fps, await p.evaluate(() => JSON.stringify(__regg.state())));
    await p.click('#fix'); await p.waitForTimeout(2600); await shot('12-rebuilt');
    console.log(label, errs.length ? 'ERRORS:\n' + errs.join('\n') : 'no console errors'); if (logs.length) console.log(logs.slice(0, 8).join('\n'));
    await c.close();
  }
  await b.close();
})();
