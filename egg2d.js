// 2D canvas fallback egg (used when WebGL / three.js is unavailable). Same API as egg3d.js.
export function createEgg2D(container, { ice = false } = {}) {
  const cv = document.createElement('canvas'); cv.className = 'egg2d'; container.appendChild(cv); const ctx = cv.getContext('2d');
  let W, Hh, DPR, EH, EW, ECX, ECY, img, poly = [];
  const UNIT = []; for (let i = 0; i < 72; i++) { const t = i / 72 * Math.PI * 2; UNIT.push([.37 * Math.sin(t) * (1 - .1 * Math.cos(t)), -.5 * Math.cos(t)]); }
  const path = g => { g.beginPath(); poly.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); };
  function paint() {
    const pad = 24, c = document.createElement('canvas'); c.width = (EW + pad * 2) * DPR; c.height = (EH + pad * 2) * DPR; const g = c.getContext('2d'); g.scale(DPR, DPR); g.translate(EW / 2 + pad, EH / 2 + pad);
    path(g); g.save(); g.clip();
    // porcelain-white shell lit from the upper left by cold moonlight, sinking into blue shadow on the lower right
    let gr = g.createRadialGradient(-EW * .2, -EH * .26, EH * .01, -EW * .02, -EH * .02, EH * .78); gr.addColorStop(0, '#FBFDFF'); gr.addColorStop(.28, '#E8F0F9'); gr.addColorStop(.5, '#D2DFEE'); gr.addColorStop(.74, '#9CB0CB'); gr.addColorStop(.9, '#5F7799'); gr.addColorStop(1, '#2F4466'); g.fillStyle = gr; g.fillRect(-EW, -EH, EW * 2, EH * 2);
    // a little cold bloom in the shadow side
    gr = g.createRadialGradient(EW * .15, EH * .3, EH * .05, EW * .1, EH * .2, EH * .6); gr.addColorStop(0, 'rgba(120,175,240,.16)'); gr.addColorStop(1, 'rgba(120,175,240,0)'); g.fillStyle = gr; g.fillRect(-EW, -EH, EW * 2, EH * 2);
    // blue rim light on the right edge and a silver kicker on the left
    gr = g.createLinearGradient(EW * .2, 0, EW * .5, 0); gr.addColorStop(0, 'rgba(110,170,255,0)'); gr.addColorStop(1, 'rgba(110,170,255,.55)'); g.fillStyle = gr; g.fillRect(-EW, -EH, EW * 2, EH * 2);
    gr = g.createLinearGradient(-EW * .5, 0, -EW * .36, 0); gr.addColorStop(0, 'rgba(200,216,236,.35)'); gr.addColorStop(1, 'rgba(200,216,236,0)'); g.fillStyle = gr; g.fillRect(-EW, -EH, EW * 2, EH * 2);
    // speckles and pores
    const n = Math.round(EW * EH / 90); for (let i = 0; i < n; i++) { const x = (Math.random() - .5) * EW, y = (Math.random() - .5) * EH, r = .4 + Math.random() * 1.4 * DPR * .8; const t = Math.random();
      g.fillStyle = t < .6 ? `rgba(110,134,166,${.12 + Math.random() * .18})` : t < .9 ? `rgba(150,170,198,${.08 + Math.random() * .12})` : `rgba(70,90,120,${.08 + Math.random() * .1})`;
      g.beginPath(); g.ellipse(x, y, r, r * (.6 + Math.random() * .5), Math.random() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < n * .6; i++) { g.fillStyle = `rgba(90,106,130,${Math.random() * .1})`; g.beginPath(); g.arc((Math.random() - .5) * EW, (Math.random() - .5) * EH, .3 + Math.random() * .6, 0, 7); g.fill(); }
    // soft specular highlight
    gr = g.createRadialGradient(-EW * .18, -EH * .27, 0, -EW * .18, -EH * .27, EW * .16); gr.addColorStop(0, 'rgba(250,253,255,.78)'); gr.addColorStop(.35, 'rgba(240,248,255,.28)'); gr.addColorStop(1, 'rgba(240,248,255,0)'); g.fillStyle = gr; g.fillRect(-EW, -EH, EW * 2, EH * 2);
    // creeping frost: fern crystals low on the left of the shell
    { const fern = (x, y, a, L, d, lw) => { const x2 = x + Math.cos(a) * L, y2 = y + Math.sin(a) * L; g.lineWidth = lw; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke(); if (d <= 0) return; for (let k = 1; k <= 3; k++) { const t = k / 4, bx = x + (x2 - x) * t, by = y + (y2 - y) * t, bl = L * .46 * (1 - t * .5); fern(bx, by, a + .9, bl, d - 1, lw * .75); fern(bx, by, a - .9, bl, d - 1, lw * .75); } };
      const cov = (x, y) => { const v = (y / EH) + .5, u = (x / EW) + .5; return Math.max(0, Math.min(1, (v - (.88 - .5 * Math.exp(-Math.pow((u - .3) / .2, 2)))) / .14)) * (.12 + .88 * Math.exp(-Math.pow((u - .3) / .22, 2))); };
      g.lineCap = 'round';
      for (let i = 0, t = 0; i < 64 && t < 4000; t++) { const x = (Math.random() - .5) * EW, y = (Math.random() - .5) * EH; if (Math.random() > cov(x, y) * 1.25) continue; i++; const L = EH * (.01 + Math.random() * .026), a = -Math.PI / 2 + (Math.random() - .5) * 1.7;
        g.strokeStyle = 'rgba(210,230,252,.3)'; fern(x, y, a, L, 2, 1.8); g.strokeStyle = 'rgba(250,253,255,.92)'; fern(x, y, a, L, 2, .75); }
      for (let i = 0; i < EW * EH / 220; i++) { const x = (Math.random() - .5) * EW, y = (Math.random() - .5) * EH, c = cov(x, y); if (Math.random() > c * c) continue; g.fillStyle = `rgba(244,250,255,${.25 + Math.random() * .55})`; g.fillRect(x, y, 1 + Math.random() * 1.3, 1 + Math.random() * 1.3); } }
    const mr = EW * .15, mg = g.createLinearGradient(-mr, -mr, mr, mr); mg.addColorStop(0, '#2c4468'); mg.addColorStop(.5, '#16294a'); mg.addColorStop(1, '#27406a');
    g.lineWidth = 1.6; g.strokeStyle = mg; g.beginPath(); g.arc(0, -EH * .02, mr, 0, 7); g.stroke();
    g.fillStyle = mg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `500 ${mr * 1.2}px "Jost", "Avenir Next", Futura, sans-serif`; g.fillText('R', 0, -EH * .02 + mr * .1);
    g.restore(); img = { c, pad };
  }
  function layout() { DPR = Math.min(2, devicePixelRatio || 1); W = container.clientWidth || innerWidth; Hh = container.clientHeight || innerHeight; cv.width = W * DPR; cv.height = Hh * DPR; cv.style.width = W + 'px'; cv.style.height = Hh + 'px'; ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    EH = Math.min(Hh * .42, W * .82 / .74); EW = EH * .74; ECX = W / 2; ECY = Hh * .56; poly = UNIT.map(([x, y]) => [x * EH, y * EH]); paint(); }
  layout(); addEventListener('resize', layout);
  const cracks = []; let glow = 0, glowT = 0, wob = 0, wv = 0, hatched = false, shards = [], flash = 0;
  function grow(x0, y0, n, len, born, w) { for (let b = 0; b < n; b++) { let a = Math.random() * 6.283, x = x0, y = y0; const pts = [[x, y]]; const segs = 6 + (Math.random() * 6 | 0); for (let s = 0; s < segs; s++) { a += (Math.random() - .5) * 1.1; const L = len / segs * (.6 + Math.random() * .8); x += Math.cos(a) * L; y += Math.sin(a) * L; pts.push([x, y]); } cracks.push({ pts, born, w }); } }
  function clipHalf(p, a, b) { const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, nx = b[0] - a[0], ny = b[1] - a[1]; const out = []; const sd = q => (q[0] - mx) * nx + (q[1] - my) * ny; for (let i = 0; i < p.length; i++) { const P = p[i], Q = p[(i + 1) % p.length], sp = sd(P), sq = sd(Q); if (sp <= 0) out.push(P); if ((sp < 0 && sq > 0) || (sp > 0 && sq < 0)) { const t = sp / (sp - sq); out.push([P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t]); } } return out; }
  // ---- ice casing (the default "winter-ice" look): a glassy shell around the egg that cracks, then shatters after three taps ----
  let iceOn = ice; const iceCracks = []; const iceShards = [], iceDust = [];
  const iceBub = Array.from({ length: 70 }, () => { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * .42; return { x: Math.cos(a) * r, y: Math.sin(a) * r * 1.25, r: .6 + Math.random() * 2.2, o: .12 + Math.random() * .25 }; });
  const icePoly = (g, k) => { g.beginPath(); UNIT.forEach(([x, y], i) => { const px = x * EH * k, py = y * EH * k; i ? g.lineTo(px, py) : g.moveTo(px, py); }); g.closePath(); };
  function drawIceShell() {
    ctx.save(); icePoly(ctx, 1.13);
    // body of the ice: pale blue, lighter toward the lit upper left, a touch brighter at the rim
    const g = ctx.createRadialGradient(-EW * .22, -EH * .3, EH * .05, 0, 0, EH * .66); g.addColorStop(0, 'rgba(226,242,255,.34)'); g.addColorStop(.55, 'rgba(150,196,240,.26)'); g.addColorStop(1, 'rgba(80,130,190,.36)'); ctx.fillStyle = g; ctx.fill();
    ctx.save(); icePoly(ctx, 1.13); ctx.clip();
    // frozen bubbles
    for (const b of iceBub) { ctx.beginPath(); ctx.arc(b.x * EH, b.y * EH, b.r, 0, 7); ctx.strokeStyle = `rgba(255,255,255,${b.o})`; ctx.lineWidth = .8; ctx.stroke(); }
    // cracks in the ice
    ctx.lineCap = 'round';
    for (const c of iceCracks) { ctx.beginPath(); c.pts.forEach(([x, y], i) => i ? ctx.lineTo(x * EH, y * EH) : ctx.moveTo(x * EH, y * EH));
      ctx.strokeStyle = 'rgba(210,235,255,.5)'; ctx.lineWidth = 4.2; ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 1.3; ctx.stroke(); }
    ctx.restore();
    // rim: bright outer edge + inner edge so it reads as a shell of ice
    icePoly(ctx, 1.13); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(226,244,255,.85)'; ctx.stroke();
    icePoly(ctx, 1.0); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.stroke();
    // specular streak
    ctx.beginPath(); ctx.ellipse(-EW * .26, -EH * .3, EW * .06, EH * .16, .45, 0, 7); ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fill();
    ctx.restore();
  }
  function iceBurst(n) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = EH * (.25 + Math.random() * .35), sp = 60 + Math.random() * 260; iceDust.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, t: 0, s: .8 + Math.random() * 2 }); } }
  let last = performance.now(), running = true;
  function frame(now) { if (!running) return; requestAnimationFrame(frame); const dt = Math.min(1 / 30, (now - last) / 1000); last = now; ctx.clearRect(0, 0, W, Hh);
    wv += (-200 * wob - 9 * wv) * dt; wob += wv * dt; glow += (glowT - glow) * Math.min(1, dt * 2);
    if (!hatched) { ctx.save(); ctx.translate(ECX, ECY + EH * .5); ctx.rotate(wob * .02); ctx.translate(0, -EH * .5);
      ctx.drawImage(img.c, -EW / 2 - img.pad, -EH / 2 - img.pad, EW + img.pad * 2, EH + img.pad * 2);
      ctx.save(); path(ctx); ctx.clip(); ctx.lineCap = 'round';
      for (const c of cracks) { const p = Math.min(1, (now - c.born) / 220); const n = Math.max(2, Math.ceil(c.pts.length * p)); ctx.beginPath(); for (let i = 0; i < n; i++) { const [x, y] = c.pts[i]; i ? ctx.lineTo(x * EH, y * EH) : ctx.moveTo(x * EH, y * EH); }
        // cold light bleeding out of the fracture (under), then the dark cut, then a thin white-blue core
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = `rgba(120,190,255,${.18 + .25 * glow})`; ctx.lineWidth = c.w * EH / 70; ctx.shadowColor = 'rgba(130,200,255,.7)'; ctx.shadowBlur = 12; ctx.stroke(); ctx.shadowBlur = 0;
    ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = 'rgba(8,18,38,.92)'; ctx.lineWidth = c.w * EH / 300; ctx.stroke();
    ctx.strokeStyle = `rgba(214,238,255,${.55 + .35 * glow})`; ctx.lineWidth = Math.max(.8, c.w * EH / 900); ctx.stroke(); }
      ctx.restore();
      if (iceOn) drawIceShell();
      ctx.restore(); }
    else { for (const s of shards) { s.vy += 2000 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.a += s.va * dt; ctx.save(); ctx.translate(ECX + s.mx + s.x, ECY + s.my + s.y); ctx.rotate(s.a); ctx.translate(-s.mx, -s.my); ctx.beginPath(); s.poly.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.save(); ctx.clip(); ctx.drawImage(img.c, -EW / 2 - img.pad, -EH / 2 - img.pad, EW + img.pad * 2, EH + img.pad * 2); ctx.restore(); ctx.strokeStyle = 'rgba(200,226,252,.85)'; ctx.lineWidth = 1.3; ctx.stroke(); ctx.restore(); }
      if (flash > 0) { ctx.fillStyle = `rgba(190,225,255,${flash * .6})`; ctx.fillRect(0, 0, W, Hh); flash -= dt * 1.3; } }
    for (let i = iceShards.length - 1; i >= 0; i--) { const q = iceShards[i]; q.vy += 1250 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.a += q.va * dt;
      if (q.y > EH * .56) { q.y = EH * .56; if (Math.abs(q.vy) > 90) { q.vy *= -.28; q.vx *= .6; } else { q.vy = 0; q.vx *= .5; } }
      ctx.save(); ctx.translate(ECX + q.x, ECY + q.y); ctx.rotate(q.a); ctx.beginPath(); q.pts.forEach(([x, y], k) => k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath();
      const gg = ctx.createLinearGradient(-q.r, -q.r, q.r, q.r); gg.addColorStop(0, 'rgba(240,250,255,.85)'); gg.addColorStop(.6, 'rgba(170,210,245,.6)'); gg.addColorStop(1, 'rgba(90,140,200,.55)'); ctx.fillStyle = gg; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(235,248,255,.9)'; ctx.stroke(); ctx.restore(); }
    for (let i = iceDust.length - 1; i >= 0; i--) { const q = iceDust[i]; q.t += dt; if (q.t > 1.6) { iceDust.splice(i, 1); continue; } q.vy += 220 * dt; q.x += q.vx * dt; q.y += q.vy * dt; ctx.beginPath(); ctx.arc(ECX + q.x, ECY + q.y, q.s, 0, 7); ctx.fillStyle = `rgba(226,242,255,${.85 * (1 - q.t / 1.6)})`; ctx.fill(); }
  }
  requestAnimationFrame(frame);
  return {
    kind: '2d',
    hasIce: () => iceOn,
    crackIce(h, stage) { const x0 = h.lx, y0 = h.ly; for (let b = 0; b < 3 + stage * 2; b++) { let a = Math.random() * 6.283, x = x0, y = y0; const pts = [[x, y]]; for (let s = 0; s < 5; s++) { a += (Math.random() - .5) * .9; const L = (.03 + Math.random() * .05) * (1 + stage * .35); x += Math.cos(a) * L; y += Math.sin(a) * L; pts.push([x, y]); } iceCracks.push({ pts }); } iceBurst(22); wv += -h.side * 3; },
    shatterIce() { if (!iceOn) return; iceOn = false; const N = 30;
      for (let i = 0; i < N; i++) { const a = i / N * 6.283 + (Math.random() - .5) * .15, k = 1.13, p0 = [Math.cos(a) * EW * .5 * k * 1.0, Math.sin(a) * EH * .5 * k];
        const idx = (a / 6.283 * 72 + 72) % 72, u = UNIT[Math.floor(idx)] || UNIT[0]; const bx = u[0] * EH * 1.06, by = u[1] * EH * 1.06;
        const a0 = (i / N) * 6.283, a1 = ((i + 1) / N) * 6.283, pt = a => [Math.sin(a) * .37 * (1 - .1 * Math.cos(a)) * EH * 1.13, -Math.cos(a) * .5 * EH * 1.13];
        const pts = [pt(a0), pt((a0 + a1) / 2), pt(a1), [pt(a1)[0] * .84, pt(a1)[1] * .84], [pt((a0 + a1) / 2)[0] * .82, pt((a0 + a1) / 2)[1] * .82], [pt(a0)[0] * .84, pt(a0)[1] * .84]]; let mx = 0, my = 0; pts.forEach(p => { mx += p[0] / 4; my += p[1] / 4; }); pts.forEach(p => { p[0] -= mx; p[1] -= my; });
        const d = Math.hypot(mx, my) || 1; iceShards.push({ x: mx, y: my, vx: mx / d * (90 + Math.random() * 200), vy: my / d * 60 - (40 + Math.random() * 140), a: 0, va: (Math.random() - .5) * 9, pts, r: EH * .05 }); }
iceBurst(90); wv += 6; }, canvas: cv,
    hitTest(x, y) { const lx = (x - ECX) / EH, ly = (y - ECY) / EH; if ((lx * lx) / (.37 * .37 * 1.1) + (ly * ly) / .25 > 1.15) return null; return { lx: Math.max(-.28, Math.min(.28, lx)), ly: Math.max(-.4, Math.min(.4, ly)), side: Math.sign(lx) || 1 }; },
    crack(h, stage) { grow(h.lx, h.ly, 2 + stage, .13 + stage * .06, performance.now(), 1.4 + stage * .4); glowT = stage / 3; wv += -h.side * (6 + stage * 2); },
    hatch(h) { hatched = true; const cx = (h ? h.lx : 0) * EH, cy = (h ? h.ly : 0) * EH, seeds = []; for (let i = 0; i < 34; i++) { const r = Math.pow(Math.random(), 1.7) * EH * .55, a = Math.random() * 6.283; seeds.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
      shards = seeds.map((s, i) => { let p = poly.slice(); for (let j = 0; j < seeds.length; j++) { if (j !== i) p = clipHalf(p, s, seeds[j]); if (p.length < 3) break; } if (p.length < 3) return null; let mx = 0, my = 0; p.forEach(q => { mx += q[0]; my += q[1]; }); mx /= p.length; my /= p.length; const dx = mx - cx, dy = my - cy, d = Math.hypot(dx, dy) + 1, sp = 380 + Math.random() * 600; return { poly: p, mx, my, x: 0, y: 0, vx: dx / d * sp, vy: dy / d * sp - 400, a: 0, va: (Math.random() - .5) * 8 }; }).filter(Boolean); flash = .7; },
    rect() { return { cx: ECX, top: ECY - EH / 2, bottom: ECY + EH / 2, h: EH }; },
    nudge() { wv += 4; },
    stop() { running = false; removeEventListener('resize', layout); },
  };
}
