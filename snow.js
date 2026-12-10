/* R–egg winter atmosphere: slow, sparse, realistic snowfall.
   Three depth layers (distant specks, mid flakes, near out-of-focus bokeh) drawn from pre-rendered sprites,
   gentle wind + per-flake sway, pointer/tilt parallax, adaptive count (backs off if the device struggles),
   frozen to a still frame under prefers-reduced-motion, paused when the tab is hidden. */
(function () {
  function sprite(size, draw) { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); return c; }
  const SOFT = sprite(64, (g, s) => { const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.35, 'rgba(236,246,255,.85)'); r.addColorStop(.7, 'rgba(200,226,252,.22)'); r.addColorStop(1, 'rgba(190,220,250,0)'); g.fillStyle = r; g.fillRect(0, 0, s, s); });
  const BOKEH = sprite(96, (g, s) => { const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); r.addColorStop(0, 'rgba(225,240,255,.55)'); r.addColorStop(.72, 'rgba(215,235,255,.62)'); r.addColorStop(.9, 'rgba(235,246,255,.95)'); r.addColorStop(1, 'rgba(235,246,255,0)'); g.fillStyle = r; g.fillRect(0, 0, s, s); });
  const CRYSTAL = sprite(48, (g, s) => { g.translate(s / 2, s / 2); g.strokeStyle = 'rgba(240,248,255,.95)'; g.lineWidth = 1.6; g.lineCap = 'round'; for (let i = 0; i < 6; i++) { g.save(); g.rotate(i * Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -s * .42); g.moveTo(0, -s * .24); g.lineTo(s * .1, -s * .34); g.moveTo(0, -s * .24); g.lineTo(-s * .1, -s * .34); g.stroke(); g.restore(); } });

  function create(canvas, opts) {
    opts = opts || {};
    const ctx = canvas.getContext('2d'), mq = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
    const mobile = (window.matchMedia && matchMedia('(pointer:coarse)').matches) || innerWidth < 700;
    const api = { alpha: 1, wind: opts.wind != null ? opts.wind : 7, density: opts.density || 1, reduced: mq.matches };
    const BASE = Math.min(Math.round((mobile ? 52 : 96) * api.density), mobile ? 300 : 620);   // hard cap so a heavy blizzard never floods a slow phone
    let W = 1, H = 1, flakes = [], active = BASE, t = 0, last = performance.now(), px = 0, py = 0, tx = 0, ty = 0, raf = 0, slow = 0, fast = 0, running = true, gust = 0;
    const rnd = (a, b) => a + Math.random() * (b - a);
    function mk(layer, anywhere) {
      const f = { layer, x: Math.random(), y: anywhere ? Math.random() : -0.05 - Math.random() * .1, ph: Math.random() * 6.28, fr: rnd(.25, .9) };
      if (layer === 0) { f.s = rnd(.9, 1.9); f.v = rnd(14, 26); f.a = rnd(.28, .6); f.sw = rnd(6, 14); f.z = .25; }
      else if (layer === 1) { f.s = rnd(2, 4); f.v = rnd(26, 52); f.a = rnd(.5, .85); f.sw = rnd(10, 26); f.z = .6; f.crystal = Math.random() < .12; }
      else { f.s = rnd(10, 26); f.v = rnd(70, 125); f.a = rnd(.05, .14); f.sw = rnd(18, 40); f.z = 1.2; }
      return f;
    }
    function fill() { flakes = []; const n0 = Math.round(BASE * .62), n1 = Math.round(BASE * .3), n2 = Math.max(3, Math.round(BASE * .075)); for (let i = 0; i < n0; i++) { const f = mk(0, true); f.k = i / n0; flakes.push(f); } for (let i = 0; i < n1; i++) flakes.push(mk(1, true)); for (let i = 0; i < n2; i++) flakes.push(mk(2, true)); }
    function resize() { W = innerWidth; H = innerHeight; canvas.width = W; canvas.height = H; if (api.reduced) draw(); }
    function draw() {
      ctx.clearRect(0, 0, W, H);
      const share = active / BASE;
      for (let i = 0; i < flakes.length; i++) { const f = flakes[i]; if (f.layer === 0 && f.k > share) continue;
        const x = ((f.x * W + Math.sin(t * f.fr + f.ph) * f.sw + px * f.z * 26) % (W + 60) + W + 60) % (W + 60) - 30, y = f.y * H + py * f.z * 14;
        const edge = Math.min(1, Math.max(0, y / (H * .08)), Math.max(0, (H - y) / (H * .1))); const a = f.a * api.alpha * (f.layer === 2 ? 1 : .35 + .65 * edge); if (a <= .01) continue;
        ctx.globalAlpha = a; const s = f.s * (f.layer === 2 ? 1 : 2.2), img = f.layer === 2 ? BOKEH : (f.crystal ? CRYSTAL : SOFT);
        if (f.crystal) { ctx.save(); ctx.translate(x, y); ctx.rotate(f.ph + t * .15); const d = f.s * 3.2; ctx.drawImage(img, -d / 2, -d / 2, d, d); ctx.restore(); } else ctx.drawImage(img, x - s / 2, y - s / 2, s, s); }
      ctx.globalAlpha = 1;
    }
    function frame(now) {
      if (!running) return; raf = requestAnimationFrame(frame);
      const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt;
      // adaptive quality: if frames run long for ~1.5 s, shed distant specks; if comfortably fast, bring them back
      if (dt > .026) { slow++; fast = 0; } else if (dt < .0185) { fast++; slow = Math.max(0, slow - 1); } else { slow = Math.max(0, slow - 1); }
      if (slow > 90) { active = Math.max(Math.round(BASE * .35), Math.round(active * .8)); slow = 0; } else if (fast > 400 && active < BASE) { active = Math.min(BASE, Math.round(active * 1.15) + 1); fast = 0; }
      gust += (Math.sin(t * .13) * .5 + Math.sin(t * .047 + 1) * .5 - gust) * Math.min(1, dt * .5);
      px += (tx - px) * Math.min(1, dt * 2); py += (ty - py) * Math.min(1, dt * 2);
      const wind = api.wind * (1 + gust * .8);
      for (const f of flakes) { f.y += f.v * dt / H * (f.layer === 2 ? .9 : 1); f.x += wind * f.z * dt / W * (f.layer === 2 ? 1.6 : 1);
        if (f.y > 1.05) { f.y = -0.05 - Math.random() * .08; f.x = Math.random(); } if (f.x > 1.05) f.x -= 1.1; if (f.x < -.05) f.x += 1.1; }
      draw();
    }
    fill(); resize(); addEventListener('resize', resize);
    addEventListener('pointermove', e => { tx = (e.clientX / W - .5) * -1; ty = (e.clientY / H - .5) * -1; }, { passive: true });
    addEventListener('deviceorientation', e => { if (e.gamma != null) { tx = Math.max(-.5, Math.min(.5, e.gamma / -60)); ty = Math.max(-.5, Math.min(.5, ((e.beta || 45) - 45) / -90)); } }, { passive: true });
    document.addEventListener('visibilitychange', () => { if (document.hidden) cancelAnimationFrame(raf); else if (running && !api.reduced) { last = performance.now(); raf = requestAnimationFrame(frame); } });
    if (mq.addEventListener) mq.addEventListener('change', e => { api.reduced = e.matches; cancelAnimationFrame(raf); if (e.matches) draw(); else { last = performance.now(); raf = requestAnimationFrame(frame); } });
    if (api.reduced) draw(); else raf = requestAnimationFrame(frame);
    api.stop = () => { running = false; cancelAnimationFrame(raf); };
    api.count = () => active; api.base = BASE;
    return api;
  }

  // ?exp=1 only: slow curtains of aurora behind the storm (drawn small, scaled up so it reads as soft light)
  function aurora(canvas) {
    const dpr = 1 / 5, ctx = canvas.getContext('2d'); let W = 0, H = 0, raf = 0, t0 = performance.now(), last = 0;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const bands = [{ hue: [96, 244, 214], y: .2, a: .55, f: 1.0, s: .045 }, { hue: [110, 168, 255], y: .27, a: .5, f: .7, s: .03 }, { hue: [168, 150, 255], y: .15, a: .32, f: 1.5, s: .06 }];
    function resize() { W = canvas.width = Math.max(64, Math.round(innerWidth * dpr)); H = canvas.height = Math.max(64, Math.round(innerHeight * dpr)); }
    function draw(t) {
      ctx.clearRect(0, 0, W, H); ctx.globalCompositeOperation = 'lighter';
      for (const b of bands) {
        const step = 2;
        for (let x = 0; x < W; x += step) {
          const u = x / W, ph = u * 5 * b.f + t * b.s * 6;
          const top = H * (b.y + .06 * Math.sin(ph) + .035 * Math.sin(ph * 2.3 + 1.7 + t * .1));
          const len = H * (.22 + .17 * (.5 + .5 * Math.sin(u * 7 * b.f - t * .08 * b.f + b.y * 9)) + .05 * Math.sin(ph * 3.1));
          const fade = Math.sin(Math.PI * Math.min(1, Math.max(0, u * 1.0))) ** .7;
          const g = ctx.createLinearGradient(0, top, 0, top + len), c = b.hue, k = b.a * fade * (.55 + .45 * Math.sin(u * 23 + t * .5 + b.y * 40));
          g.addColorStop(0, `rgba(${c[0]},${c[1]},${c[2]},0)`); g.addColorStop(.12, `rgba(${c[0]},${c[1]},${c[2]},${k * .75})`); g.addColorStop(.4, `rgba(${c[0]},${c[1]},${c[2]},${k * .28})`); g.addColorStop(1, `rgba(${c[0]},${c[1]},${c[2]},0)`);
          ctx.fillStyle = g; ctx.fillRect(x, top, step, len);
        }
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    function frame(now) { raf = requestAnimationFrame(frame); if (now - last < 50) return; last = now; draw((now - t0) / 1000); }
    resize(); addEventListener('resize', resize); canvas.style.opacity = '.9';
    if (reduce) draw(4); else raf = requestAnimationFrame(frame);
    document.addEventListener('visibilitychange', () => { if (document.hidden) cancelAnimationFrame(raf); else if (!reduce) raf = requestAnimationFrame(frame); });
  }
  window.REGG_SNOW = { create, aurora };
})();
