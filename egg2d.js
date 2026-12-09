// 2D canvas fallback egg (used when WebGL / three.js is unavailable). Same API as egg3d.js.
export function createEgg2D(container) {
  const cv = document.createElement('canvas'); cv.className = 'egg2d'; container.appendChild(cv); const ctx = cv.getContext('2d');
  let W, Hh, DPR, EH, EW, ECX, ECY, img, poly = [];
  const UNIT = []; for (let i = 0; i < 72; i++) { const t = i / 72 * Math.PI * 2; UNIT.push([.37 * Math.sin(t) * (1 - .1 * Math.cos(t)), -.5 * Math.cos(t)]); }
  const path = g => { g.beginPath(); poly.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); };
  function paint() {
    const pad = 24, c = document.createElement('canvas'); c.width = (EW + pad * 2) * DPR; c.height = (EH + pad * 2) * DPR; const g = c.getContext('2d'); g.scale(DPR, DPR); g.translate(EW / 2 + pad, EH / 2 + pad);
    path(g); g.save(); g.clip();
    // porcelain-white shell lit from the upper left by a warm key, sinking into shadow on the lower right
    let gr = g.createRadialGradient(-EW * .2, -EH * .26, EH * .01, -EW * .02, -EH * .02, EH * .78); gr.addColorStop(0, '#FFFBF2'); gr.addColorStop(.28, '#F1E9DA'); gr.addColorStop(.5, '#E4D9C6'); gr.addColorStop(.74, '#BCAA91'); gr.addColorStop(.9, '#8A7560'); gr.addColorStop(1, '#5A4636'); g.fillStyle = gr; g.fillRect(-EW, -EH, EW * 2, EH * 2);
    // soft subsurface-like warmth in the shadow side
    gr = g.createRadialGradient(EW * .15, EH * .3, EH * .05, EW * .1, EH * .2, EH * .6); gr.addColorStop(0, 'rgba(236,176,118,.16)'); gr.addColorStop(1, 'rgba(236,176,118,0)'); g.fillStyle = gr; g.fillRect(-EW, -EH, EW * 2, EH * 2);
    // oxblood rim on the right edge (noir rim light) and brass kicker on the left
    gr = g.createLinearGradient(EW * .2, 0, EW * .5, 0); gr.addColorStop(0, 'rgba(179,34,44,0)'); gr.addColorStop(1, 'rgba(179,34,44,.55)'); g.fillStyle = gr; g.fillRect(-EW, -EH, EW * 2, EH * 2);
    gr = g.createLinearGradient(-EW * .5, 0, -EW * .36, 0); gr.addColorStop(0, 'rgba(201,162,75,.35)'); gr.addColorStop(1, 'rgba(201,162,75,0)'); g.fillStyle = gr; g.fillRect(-EW, -EH, EW * 2, EH * 2);
    // speckles and pores
    const n = Math.round(EW * EH / 90); for (let i = 0; i < n; i++) { const x = (Math.random() - .5) * EW, y = (Math.random() - .5) * EH, r = .4 + Math.random() * 1.4 * DPR * .8; const t = Math.random();
      g.fillStyle = t < .6 ? `rgba(150,112,72,${.14 + Math.random() * .2})` : t < .9 ? `rgba(186,150,104,${.08 + Math.random() * .12})` : `rgba(96,66,42,${.08 + Math.random() * .1})`;
      g.beginPath(); g.ellipse(x, y, r, r * (.6 + Math.random() * .5), Math.random() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < n * .6; i++) { g.fillStyle = `rgba(110,92,70,${Math.random() * .1})`; g.beginPath(); g.arc((Math.random() - .5) * EW, (Math.random() - .5) * EH, .3 + Math.random() * .6, 0, 7); g.fill(); }
    // soft specular highlight
    gr = g.createRadialGradient(-EW * .18, -EH * .27, 0, -EW * .18, -EH * .27, EW * .16); gr.addColorStop(0, 'rgba(255,255,250,.75)'); gr.addColorStop(.35, 'rgba(255,252,244,.28)'); gr.addColorStop(1, 'rgba(255,252,244,0)'); g.fillStyle = gr; g.fillRect(-EW, -EH, EW * 2, EH * 2);
    const mr = EW * .15, mg = g.createLinearGradient(-mr, -mr, mr, mr); mg.addColorStop(0, '#FFF1C4'); mg.addColorStop(.4, '#D9B259'); mg.addColorStop(.7, '#8E6A24'); mg.addColorStop(1, '#E9CB80');
    g.lineWidth = 1.6; g.strokeStyle = mg; g.beginPath(); g.arc(0, -EH * .02, mr, 0, 7); g.stroke();
    g.fillStyle = mg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${mr * 1.3}px "Bodoni Moda", Didot, Georgia, serif`; g.fillText('R', 0, -EH * .02 + mr * .1);
    g.restore(); img = { c, pad };
  }
  function layout() { DPR = Math.min(2, devicePixelRatio || 1); W = container.clientWidth || innerWidth; Hh = container.clientHeight || innerHeight; cv.width = W * DPR; cv.height = Hh * DPR; cv.style.width = W + 'px'; cv.style.height = Hh + 'px'; ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    EH = Math.min(Hh * .42, W * .82 / .74); EW = EH * .74; ECX = W / 2; ECY = Hh * .56; poly = UNIT.map(([x, y]) => [x * EH, y * EH]); paint(); }
  layout(); addEventListener('resize', layout);
  const cracks = []; let glow = 0, glowT = 0, wob = 0, wv = 0, hatched = false, shards = [], flash = 0;
  function grow(x0, y0, n, len, born, w) { for (let b = 0; b < n; b++) { let a = Math.random() * 6.283, x = x0, y = y0; const pts = [[x, y]]; const segs = 6 + (Math.random() * 6 | 0); for (let s = 0; s < segs; s++) { a += (Math.random() - .5) * 1.1; const L = len / segs * (.6 + Math.random() * .8); x += Math.cos(a) * L; y += Math.sin(a) * L; pts.push([x, y]); } cracks.push({ pts, born, w }); } }
  function clipHalf(p, a, b) { const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, nx = b[0] - a[0], ny = b[1] - a[1]; const out = []; const sd = q => (q[0] - mx) * nx + (q[1] - my) * ny; for (let i = 0; i < p.length; i++) { const P = p[i], Q = p[(i + 1) % p.length], sp = sd(P), sq = sd(Q); if (sp <= 0) out.push(P); if ((sp < 0 && sq > 0) || (sp > 0 && sq < 0)) { const t = sp / (sp - sq); out.push([P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t]); } } return out; }
  let last = performance.now(), running = true;
  function frame(now) { if (!running) return; requestAnimationFrame(frame); const dt = Math.min(1 / 30, (now - last) / 1000); last = now; ctx.clearRect(0, 0, W, Hh);
    wv += (-200 * wob - 9 * wv) * dt; wob += wv * dt; glow += (glowT - glow) * Math.min(1, dt * 2);
    if (!hatched) { ctx.save(); ctx.translate(ECX, ECY + EH * .5); ctx.rotate(wob * .02); ctx.translate(0, -EH * .5);
      ctx.drawImage(img.c, -EW / 2 - img.pad, -EH / 2 - img.pad, EW + img.pad * 2, EH + img.pad * 2);
      ctx.save(); path(ctx); ctx.clip(); ctx.lineCap = 'round';
      for (const c of cracks) { const p = Math.min(1, (now - c.born) / 220); const n = Math.max(2, Math.ceil(c.pts.length * p)); ctx.beginPath(); for (let i = 0; i < n; i++) { const [x, y] = c.pts[i]; i ? ctx.lineTo(x * EH, y * EH) : ctx.moveTo(x * EH, y * EH); }
        // warm light bleeding out of the fissure (under), then the dark cut, then a thin amber core
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = `rgba(255,150,50,${.18 + .25 * glow})`; ctx.lineWidth = c.w * EH / 70; ctx.shadowColor = 'rgba(255,150,40,.7)'; ctx.shadowBlur = 12; ctx.stroke(); ctx.shadowBlur = 0;
    ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = 'rgba(46,25,12,.92)'; ctx.lineWidth = c.w * EH / 300; ctx.stroke();
    ctx.strokeStyle = `rgba(255,176,70,${.55 + .35 * glow})`; ctx.lineWidth = Math.max(.8, c.w * EH / 900); ctx.stroke(); }
      ctx.restore(); ctx.restore(); }
    else { for (const s of shards) { s.vy += 2000 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.a += s.va * dt; ctx.save(); ctx.translate(ECX + s.mx + s.x, ECY + s.my + s.y); ctx.rotate(s.a); ctx.translate(-s.mx, -s.my); ctx.beginPath(); s.poly.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.save(); ctx.clip(); ctx.drawImage(img.c, -EW / 2 - img.pad, -EH / 2 - img.pad, EW + img.pad * 2, EH + img.pad * 2); ctx.restore(); ctx.strokeStyle = 'rgba(241,216,152,.85)'; ctx.lineWidth = 1.3; ctx.stroke(); ctx.restore(); }
      if (flash > 0) { ctx.fillStyle = `rgba(255,220,150,${flash * .6})`; ctx.fillRect(0, 0, W, Hh); flash -= dt * 1.3; } } }
  requestAnimationFrame(frame);
  return {
    kind: '2d', canvas: cv,
    hitTest(x, y) { const lx = (x - ECX) / EH, ly = (y - ECY) / EH; if ((lx * lx) / (.37 * .37 * 1.1) + (ly * ly) / .25 > 1.15) return null; return { lx: Math.max(-.28, Math.min(.28, lx)), ly: Math.max(-.4, Math.min(.4, ly)), side: Math.sign(lx) || 1 }; },
    crack(h, stage) { grow(h.lx, h.ly, 2 + stage, .13 + stage * .06, performance.now(), 1.4 + stage * .4); glowT = stage / 3; wv += -h.side * (6 + stage * 2); },
    hatch(h) { hatched = true; const cx = (h ? h.lx : 0) * EH, cy = (h ? h.ly : 0) * EH, seeds = []; for (let i = 0; i < 34; i++) { const r = Math.pow(Math.random(), 1.7) * EH * .55, a = Math.random() * 6.283; seeds.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
      shards = seeds.map((s, i) => { let p = poly.slice(); for (let j = 0; j < seeds.length; j++) { if (j !== i) p = clipHalf(p, s, seeds[j]); if (p.length < 3) break; } if (p.length < 3) return null; let mx = 0, my = 0; p.forEach(q => { mx += q[0]; my += q[1]; }); mx /= p.length; my /= p.length; const dx = mx - cx, dy = my - cy, d = Math.hypot(dx, dy) + 1, sp = 380 + Math.random() * 600; return { poly: p, mx, my, x: 0, y: 0, vx: dx / d * sp, vy: dy / d * sp - 400, a: 0, va: (Math.random() - .5) * 8 }; }).filter(Boolean); flash = .7; },
    rect() { return { cx: ECX, top: ECY - EH / 2, bottom: ECY + EH / 2, h: EH }; },
    nudge() { wv += 4; },
    stop() { running = false; removeEventListener('resize', layout); },
  };
}
