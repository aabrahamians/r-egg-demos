// Egg Drop engine: real text -> ash, shaded falling eggs, glossy splats, voice chorus.
const { SFX, voice, Spring, monogram } = window.REGG;

// ---------- shaded egg sprites (per-pixel ray-marched, Blinn-Phong + clearcoat, cold moon + blue rim) ----------
const R0 = .37, K0 = .11, EXT = .56;
const F = (x, y, z) => { const yy = y / .5, rr = R0 * (1 - K0 * yy); return (x * x + z * z) / (rr * rr) + yy * yy - 1; };
const nrm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const ALB = [.84, .89, .95], KEY = [.9, .96, 1], RIM = [.36, .6, 1], AMB = [.05, .08, .15];
const L1 = nrm([-.45, .55, .72]), L2 = nrm([.7, -.45, .35]), H1 = nrm([L1[0], L1[1], L1[2] + 1]), H2 = nrm([L2[0], L2[1], L2[2] + 1]);
function eggFrame(phi, S) {
  const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); const id = g.createImageData(S, S), d = id.data;
  const cp = Math.cos(phi), sp = Math.sin(phi); const Fv = (X, Y, Z) => F(X, Y * cp + Z * sp, -Y * sp + Z * cp);
  for (let py = 0; py < S; py++) for (let px = 0; px < S; px++) {
    const X = (px + .5) / S * 2 * EXT - EXT, Y = -((py + .5) / S * 2 * EXT - EXT); if (X * X + Y * Y > .52 * .52) continue;
    let z = .5, hit = false; const st = 1 / 14;
    for (let k = 0; k < 14; k++) { const z1 = z - st; if (Fv(X, Y, z1) < 0) { let a = z, b = z1; for (let j = 0; j < 6; j++) { const m = (a + b) / 2; if (Fv(X, Y, m) < 0) b = m; else a = m; } z = (a + b) / 2; hit = true; break; } z = z1; }
    if (!hit) continue;
    const e = .0025; let n = nrm([Fv(X + e, Y, z) - Fv(X - e, Y, z), Fv(X, Y + e, z) - Fv(X, Y - e, z), Fv(X, Y, z + e) - Fv(X, Y, z - e)]);
    n = nrm([n[0] + (Math.random() - .5) * .05, n[1] + (Math.random() - .5) * .05, n[2]]); // eggshell pores
    const dot = (a, b) => Math.max(0, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]);
    const d1 = dot(n, L1), d2 = dot(n, L2), s1 = Math.pow(dot(n, H1), 70), s1c = Math.pow(dot(n, H1), 420), sh = Math.pow(dot(n, H1), 9), s2 = Math.pow(dot(n, H2), 30), fr = Math.pow(1 - Math.max(0, n[2]), 4);
    // white porcelain in cold moonlight, rimed with frost on the underside
    const oy = Y * cp + z * sp, oz = -Y * sp + z * cp;
    const fn = Math.sin(X * 47 + oy * 31) * Math.sin(oy * 53 - oz * 37) + .7 * Math.sin(oz * 61 + X * 23), fm = Math.max(0, Math.min(1, .5 + fn * .3 - oy * 1.1 + (X < 0 ? .15 : 0) - .15)), fm2 = fm * fm * (3 - 2 * fm), spk = Math.random() < .05 * fm2 ? .5 : 0;
    const ch = (c) => { const v = ALB[c] * (KEY[c] * d1 * .86 + RIM[c] * d2 * .55 + AMB[c]) + (s1 * .8 + s1c * 1.3 + sh * .05) * KEY[c] + s2 * .5 * RIM[c] + fr * .3 * RIM[c]; return v * (1 - fm2 * .4) + fm2 * .4 * (.62 + .25 * d1) * KEY[c] + spk; };
    const r = ch(0), gg = ch(1), b = ch(2);
    const i = (py * S + px) * 4; d[i] = 255 * Math.min(1, Math.pow(r, 1 / 2.2)); d[i + 1] = 255 * Math.min(1, Math.pow(gg, 1 / 2.2)); d[i + 2] = 255 * Math.min(1, Math.pow(b, 1 / 2.2)); d[i + 3] = 255;
  }
  g.putImageData(id, 0, 0);
  const o = document.createElement('canvas'); o.width = o.height = Math.round(S / 1.5); const og = o.getContext('2d'); og.imageSmoothingQuality = 'high'; og.drawImage(c, 0, 0, o.width, o.height); return o;
}

export function createDrop({ canvas, words, page, onEgg }) {
  const ctx = canvas.getContext('2d'); let W, H, DPR, EL;
  const BIN = 3; let pile = new Float32Array(1);
  function resize() { DPR = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; canvas.width = W * DPR; canvas.height = H * DPR; ctx.setTransform(DPR, 0, 0, DPR, 0, 0); pile = new Float32Array(Math.ceil(W / BIN) + 1); EL = Math.max(36, Math.min(62, W * .055)); }
  const stain = document.createElement('canvas'), sctx = stain.getContext('2d'); let stainA = 1;
  const pileC = document.createElement('canvas'), pctx = pileC.getContext('2d');
  function resizeStain() { stain.width = pileC.width = W * DPR; stain.height = pileC.height = H * DPR; sctx.setTransform(DPR, 0, 0, DPR, 0, 0); pctx.setTransform(DPR, 0, 0, DPR, 0, 0); parts.forEach(p => p.baked = false); }
  resize(); addEventListener('resize', () => { resizeStain(); splats.forEach(s => s.baked = false); });
  // sprites, generated progressively
  const FRAMES = 12, frames = []; let genI = 0;
  function genStep() { if (genI >= FRAMES) return; const S = Math.ceil(EL * 1.12 * DPR * 1.5); frames[genI] = eggFrame(genI / FRAMES * Math.PI * 2, S); genI++; setTimeout(genStep, 16); }
  genStep();
  const fallbackEgg = (s) => { const g = ctx.createRadialGradient(-s * .12, -s * .16, 1, 0, 0, s * .5); g.addColorStop(0, '#fbfdff'); g.addColorStop(.3, '#c6d8ee'); g.addColorStop(1, '#3a5a86'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, s * .35, s * .47, 0, 0, 7); ctx.fill(); };

  // ---------- text -> particles ----------
  const parts = [], MAXP = 30000;
  function shatterWord(span, ix, iy) {
    const r = span.getBoundingClientRect(); if (r.width < 1 || r.right < 0 || r.left > W || r.top > H) return;
    const cs = getComputedStyle(span), fs = parseFloat(cs.fontSize), pad = Math.ceil(fs * .4), ow = Math.ceil(r.width + pad * 2), oh = Math.ceil(r.height + pad * 2);
    const oc = document.createElement('canvas'); oc.width = ow; oc.height = oh; const o = oc.getContext('2d');
    o.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; o.fillStyle = cs.color; o.textBaseline = 'alphabetic';
    const node = span.firstChild, txt = node.nodeValue, rg = document.createRange(), asc = o.measureText('Hg').fontBoundingBoxAscent ?? fs * .8;
    for (let i = 0; i < txt.length; i++) { rg.setStart(node, i); rg.setEnd(node, i + 1); const cr = rg.getClientRects()[0]; if (cr) o.fillText(txt[i], cr.left - r.left + pad, cr.top - r.top + pad + asc); }
    const d = o.getImageData(0, 0, ow, oh).data, step = fs > 90 ? 4 : fs > 40 ? 3 : 2;
    for (let y = 0; y < oh; y += step) for (let x = 0; x < ow; x += step) { const i = (y * ow + x) * 4; if (d[i + 3] > 110 && parts.length < MAXP) {
      const hx = r.left - pad + x, hy = r.top - pad + y, dx = hx - ix, dy = hy - iy, dist = Math.hypot(dx, dy) + 8, f = (240 + Math.random() * 420) / Math.sqrt(dist / 22);
      parts.push({ x: hx, y: hy, hx, hy, vx: dx / dist * f + (Math.random() - .5) * 80, vy: dy / dist * f - 160 - Math.random() * 240, c: `rgb(${d[i]},${d[i + 1]},${d[i + 2]})`, s: step, rest: false, home: false, delay: 0 }); } }
    span.classList.add('gone');
  }

  // ---------- eggs, splats, shell, coins ----------
  const eggs = [], splats = [], shells = [], coins = [];
  let storms = 0, stormLeft = 0; resizeStain();
  const pan = x => ((x / W) * 2 - 1) * .85;
  function dropAt(tx, ty, storm = false) {
    if (eggs.length > 30) return;
    const rate = .9 + Math.random() * .2;
    eggs.push({ tx, ty, t: 0, T: .62 + Math.random() * .1, spin: Math.random() * 6.28, vs: (Math.random() - .5) * 7, phi: Math.random() * 6.28, vp: (Math.random() < .5 ? -1 : 1) * (5 + Math.random() * 6), rate, storm, impact: -1 });
    if (onEgg) { try { onEgg(storm); } catch (e) {} } voice('ah', { rate, pan: pan(tx), gain: .95 }); if (!storm || Math.random() < .35) SFX.fall();
  }
  function blob(n, rough) { const a = []; for (let i = 0; i < n; i++) a.push(1 + (Math.random() - .5) * rough + (i % 4 === 0 ? Math.random() * .3 : 0)); for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) a[i] = (a[i] + a[(i + 1) % n] + a[(i + n - 1) % n]) / 3; return a; }
  function splat(e) {
    const x = e.tx, y = e.ty, R = Math.min(118, Math.max(62, W * .085));
    SFX.splat(); voice('reg', { rate: e.rate, pan: pan(x), gain: 1 });
    if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(16);
    const sp = { x, y, R, rot: Math.random() * 6.28, white: blob(40, .6), yolk: blob(24, .14), s: new Spring(.15, { k: 55, c: 8 }), ys: new Spring(.4, { k: 260, c: 9 }), born: performance.now(),
      yo: [(Math.random() - .5) * R * .18, (Math.random() - .5) * R * .18], drops: Array.from({ length: 8 }, () => ({ a: Math.random() * 6.28, d: 1.05 + Math.random() * .8, r: .03 + Math.random() * .06 })),
      // winter: a puff of powder snow thrown up by the impact, and a few ice shards left behind
      puff: Array.from({ length: 34 }, () => ({ a: Math.random() * 6.28, d: .5 + Math.random() * 1.5, r: .012 + Math.random() * .045, o: .25 + Math.random() * .6, rise: 6 + Math.random() * 26 })),
      shards: Array.from({ length: 9 }, () => ({ a: Math.random() * 6.28, d: .85 + Math.random() * .75, l: .1 + Math.random() * .22, w: .02 + Math.random() * .035, rot: (Math.random() - .5) * 1.1 })) };
    sp.s.t = 1; sp.ys.t = 1; splats.push(sp); if (splats.length > 60) splats.shift();
    for (const w of words) { if (w.classList.contains('gone')) continue; const r = w.getBoundingClientRect(); const cx = Math.max(r.left, Math.min(x, r.right)), cy = Math.max(r.top, Math.min(y, r.bottom)); if (Math.hypot(cx - x, cy - y) < R * 1.05) shatterWord(w, x, y); }
    const n = 9 + (Math.random() * 5 | 0);
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = 90 + Math.random() * 260, k = 4 + (Math.random() * 2 | 0), sz = EL * (.08 + Math.random() * .1);
      const pts = Array.from({ length: k }, (_, j) => { const aa = j / k * 6.28 + (Math.random() - .5) * .9; return [Math.cos(aa) * sz * (.6 + Math.random() * .6), Math.sin(aa) * sz * (.6 + Math.random() * .6)]; });
      shells.push({ x, y, z: 6, vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: 120 + Math.random() * 260, rot: Math.random() * 6.28, vr: (Math.random() - .5) * 14, flip: Math.random() * 6.28, vf: (Math.random() - .5) * 18, pts, born: performance.now() }); }
    if (shells.length > 260) shells.splice(0, shells.length - 260);
    if (Math.random() < .55) spawnCoin(x, y);
    if (e.storm) { stormLeft--; if (stormLeft === 0) setTimeout(() => { voice('areg', { gain: 1.1, wet: .3 }); SFX.gong(98, .6); }, 700); }
  }
  function spawnCoin(x, y) {
    const el = document.createElement('div'); el.className = 'r-roll'; const size = W < 600 ? 40 : 52; el.innerHTML = monogram({ size }); document.body.appendChild(el);
    const parked = coins.filter(r => !r.leaving); if (parked.length >= 9) { const o = parked[0]; o.leaving = true; o.rest = false; o.vy = -520; o.vx = (o.x < W / 2 ? -1 : 1) * 300; }
    coins.push({ el, x, y, vx: (Math.random() < .5 ? -1 : 1) * (120 + Math.random() * 160), vy: -440 - Math.random() * 200, a: 0, size, rest: false, hop: 0, flip: 0 });
  }
  function storm() { const alive = words.filter(w => !w.classList.contains('gone')); const n = 10; storms++; stormLeft += n;
    for (let i = 0; i < n; i++) setTimeout(() => { const w = alive[(Math.random() * alive.length) | 0]; let x, y; if (w) { const r = w.getBoundingClientRect(); x = r.left + r.width * Math.random(); y = r.top + r.height / 2; } else { x = Math.random() * W; y = H * (.2 + Math.random() * .5); } dropAt(x, y, true); }, i * 150 + Math.random() * 60); }
  let rebuilding = false;
  function rebuild() {
    if (rebuilding) return; rebuilding = true; SFX.swell(1.3, true);
    pctx.clearRect(0, 0, W, H); parts.forEach(p => { p.home = true; p.rest = false; p.baked = false; p.delay = performance.now() + Math.random() * 400; p.sx = new Spring(p.x, { k: 60 + Math.random() * 40, c: 11 }); p.sy = new Spring(p.y, { k: 60 + Math.random() * 40, c: 11 }); p.sx.t = p.hx; p.sy.t = p.hy; p.sy.v = -300 - Math.random() * 400; });
    splats.forEach(s => { s.s.t = 0; s.s.k = 90; s.ys.t = 0; }); const sb = performance.now(); (function fadeStain(n) { stainA = Math.max(0, 1 - (n - sb) / 900); if (stainA > 0) requestAnimationFrame(fadeStain); })(sb); splats.forEach(s => { s.baked = false; }); shells.forEach(s => { s.fade = performance.now(); });
    coins.forEach(r => { r.leaving = true; r.vy = -500 - Math.random() * 200; r.vx = (r.x < W / 2 ? -1 : 1) * 300; r.rest = false; }); pile.fill(0);
    setTimeout(() => { words.forEach(w => w.classList.remove('gone')); parts.length = 0; splats.length = 0; shells.length = 0; rebuilding = false; sctx.clearRect(0, 0, W, H); stainA = 1; SFX.gong(98, .8); setTimeout(() => voice('areg', { gain: 1.1, wet: .3, fallback: true }), 350); }, 1600);
  }

  // ---------- rendering ----------
  function smoothPath(rad, R, k, yScale = .88) { const n = rad.length, p = new Path2D(); const pt = i => { const a = i / n * 6.283, r = R * k * rad[(i + n) % n]; return [Math.cos(a) * r, Math.sin(a) * r * yScale]; };
    let [x0, y0] = pt(0), [x1, y1] = pt(1); p.moveTo((x0 + x1) / 2, (y0 + y1) / 2); for (let i = 1; i <= n; i++) { const [a, b] = pt(i), [c, d] = pt(i + 1); p.quadraticCurveTo(a, b, (a + c) / 2, (b + d) / 2); } p.closePath(); return p; }
  function drawSplat(s, now, ctx) {
    const age = (now - s.born) / 1000, creep = 1 + .06 * Math.min(1, age / 2.4); const k = Math.max(0, s.s.step(dt_)) * creep, yk = Math.max(0, s.ys.step(dt_)); if (k < .02) return;
    const R = s.R; ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.rot);
    const lx = Math.cos(-s.rot - 2.3), ly = Math.sin(-s.rot - 2.3); // light direction (upper-left) in splat space
    const alb = smoothPath(s.white, R, k);
    // thin albumen: nearly clear, a whisper of milk, a contact shadow on the far side
    ctx.save(); ctx.translate(-lx * 3, -ly * 3); ctx.fillStyle = 'rgba(190,215,245,.10)'; ctx.fill(alb); ctx.restore();
    let g = ctx.createRadialGradient(0, 0, R * .2 * k, 0, 0, R * 1.15 * k); g.addColorStop(0, 'rgba(238,247,255,.36)'); g.addColorStop(1, 'rgba(206,226,248,.2)'); ctx.fillStyle = g; ctx.fill(alb);
    // meniscus: bright on the lit side, dark on the shadow side
    const lg = ctx.createLinearGradient(lx * R, ly * R, -lx * R, -ly * R); lg.addColorStop(0, 'rgba(240,248,255,.85)'); lg.addColorStop(.45, 'rgba(228,240,255,.18)'); lg.addColorStop(1, 'rgba(228,240,255,.05)');
    ctx.lineWidth = 1.4; ctx.strokeStyle = lg; ctx.stroke(alb);
    ctx.save(); ctx.clip(alb); const inner = smoothPath(s.white, R, k * .93); ctx.lineWidth = 4; const lg2 = ctx.createLinearGradient(-lx * R, -ly * R, lx * R, ly * R); lg2.addColorStop(0, 'rgba(240,248,255,.22)'); lg2.addColorStop(.5, 'rgba(240,248,255,0)'); ctx.strokeStyle = lg2; ctx.stroke(inner); ctx.restore();
    // thick albumen around the yolk
    const thick = smoothPath(s.white, R, k * .5, .9);
    g = ctx.createRadialGradient(s.yo[0], s.yo[1], R * .1, s.yo[0], s.yo[1], R * .62 * k); g.addColorStop(0, 'rgba(238,246,255,.2)'); g.addColorStop(1, 'rgba(238,246,255,.07)'); ctx.fillStyle = g; ctx.fill(thick);
    ctx.lineWidth = 1; ctx.strokeStyle = lg; ctx.globalAlpha = .55; ctx.stroke(thick); ctx.globalAlpha = 1;
    s.drops.forEach(d => { const x = Math.cos(d.a) * R * d.d * k, y = Math.sin(d.a) * R * d.d * k * .88, r = R * d.r * k; ctx.beginPath(); ctx.ellipse(x, y, r, r * .8, d.a, 0, 7); ctx.fillStyle = 'rgba(232,242,255,.07)'; ctx.fill(); ctx.beginPath(); ctx.arc(x + lx * r * .45, y + ly * r * .45, r * .32, 0, 7); ctx.fillStyle = 'rgba(245,250,255,.7)'; ctx.fill(); });
    // specular streaks on the albumen
    ctx.globalCompositeOperation = 'lighter';
    ctx.beginPath(); ctx.ellipse(lx * R * .55 * k, ly * R * .48 * k, R * .2 * k, R * .035 * k, Math.atan2(ly, lx) + Math.PI / 2, 0, 7); ctx.fillStyle = 'rgba(240,248,255,.22)'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(lx * R * .7 * k, ly * R * .62 * k, R * .06 * k, R * .015 * k, Math.atan2(ly, lx) + Math.PI / 2, 0, 7); ctx.fillStyle = 'rgba(245,250,255,.6)'; ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    // yolk: glossy dome
    const yr = R * .3 * Math.min(1, k * 1.6) * yk, [ox, oy] = s.yo; if (yr > 1) {
      ctx.save(); ctx.translate(ox, oy);
      g = ctx.createRadialGradient(0, 0, yr * .8, 0, 0, yr * 2.1); g.addColorStop(0, 'rgba(150,200,255,.16)'); g.addColorStop(1, 'rgba(150,200,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, yr * 2.1, 0, 7); ctx.fill(); // cold bounce off the snow
      g = ctx.createRadialGradient(-lx * yr * .3, -ly * yr * .3, yr * .6, -lx * yr * .25, -ly * yr * .25, yr * 1.45); g.addColorStop(0, 'rgba(10,25,50,.32)'); g.addColorStop(1, 'rgba(10,25,50,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(-lx * yr * .25, -ly * yr * .25, yr * 1.45, 0, 7); ctx.fill(); // contact shadow
      const yp = smoothPath(s.yolk, yr, 1, .96);
      g = ctx.createRadialGradient(lx * yr * .4, ly * yr * .4, yr * .05, 0, 0, yr * 1.05); g.addColorStop(0, '#FFFDF3'); g.addColorStop(.32, '#FDF2CF'); g.addColorStop(.72, '#F6E6B4'); g.addColorStop(1, '#E3CE99'); ctx.fillStyle = g; ctx.fill(yp);
      ctx.save(); ctx.clip(yp); g = ctx.createRadialGradient(-lx * yr * .8, -ly * yr * .8, 0, -lx * yr * .8, -ly * yr * .8, yr); g.addColorStop(0, 'rgba(160,140,95,.14)'); g.addColorStop(1, 'rgba(150,110,40,0)'); ctx.fillStyle = g; ctx.fillRect(-yr, -yr, yr * 2, yr * 2); ctx.restore();
      ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,238,200,.3)'; ctx.stroke(yp);
      const ha = Math.atan2(ly, lx) + Math.PI / 2;
      ctx.beginPath(); ctx.ellipse(lx * yr * .42, ly * yr * .42, yr * .34, yr * .15, ha, 0, 7); ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fill();
      ctx.beginPath(); ctx.ellipse(lx * yr * .48, ly * yr * .48, yr * .12, yr * .055, ha, 0, 7); ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.fill();
      ctx.beginPath(); ctx.arc(-lx * yr * .55, -ly * yr * .55, yr * .05, 0, 7); ctx.fillStyle = 'rgba(235,245,255,.55)'; ctx.fill();
      ctx.restore(); }
    // ice shards: thin, glassy, lit from the same side as the albumen
    s.shards.forEach(h => { const a = h.a, d = R * h.d * k, L = R * h.l * Math.min(1, k * 1.4), Wd = R * h.w; ctx.save(); ctx.translate(Math.cos(a) * d, Math.sin(a) * d * .88); ctx.rotate(a + h.rot);
      ctx.beginPath(); ctx.moveTo(L, 0); ctx.lineTo(-L * .25, Wd); ctx.lineTo(-L * .45, -Wd * .4); ctx.closePath(); const sg = ctx.createLinearGradient(-L * .4, -Wd, L, Wd); sg.addColorStop(0, 'rgba(150,200,250,.45)'); sg.addColorStop(.6, 'rgba(226,242,255,.85)'); sg.addColorStop(1, 'rgba(255,255,255,.95)'); ctx.fillStyle = sg; ctx.fill(); ctx.lineWidth = .7; ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.stroke(); ctx.restore(); });
    // powder snow: a puff that rises and settles into a faint dusting
    const pf = Math.max(0, 1 - age / 2.2), dust = .32;
    s.puff.forEach(p => { const dd = R * p.d * Math.min(1, k * 1.25), x = Math.cos(p.a) * dd, y = Math.sin(p.a) * dd * .88 - p.rise * Math.min(1, age * 1.6) * pf, r = R * p.r * (1 + age * .4 * pf);
      ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = `rgba(240,248,255,${p.o * (pf * .8 + dust)})`; ctx.fill(); });
    ctx.restore();
    return age > 2.6 && !rebuilding && Math.abs(s.s.v) < .01;
  }
  function drawShell(s, now) {
    const fade = s.fade ? Math.max(0, 1 - (now - s.fade) / 900) : 1; if (fade <= 0) return;
    ctx.save(); ctx.globalAlpha = fade;
    // shadow
    ctx.save(); ctx.translate(s.x + s.z * .35, s.y + s.z * .45); ctx.rotate(s.rot); ctx.beginPath(); s.pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.fillStyle = `rgba(0,8,22,${.28 - Math.min(.2, s.z / 400)})`; ctx.fill(); ctx.restore();
    ctx.translate(s.x, s.y - s.z * .15); ctx.rotate(s.rot); const c = Math.cos(s.flip); ctx.scale(1, Math.max(.15, Math.abs(c)));
    const poly = () => { ctx.beginPath(); s.pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); };
    ctx.save(); ctx.translate(0, 1.6); poly(); ctx.fillStyle = '#c3d4e8'; ctx.fill(); ctx.restore(); // shell thickness / membrane edge
    poly(); if (c > 0) { const g = ctx.createLinearGradient(-6, -6, 6, 6); g.addColorStop(0, '#ffffff'); g.addColorStop(.4, '#dbe8f6'); g.addColorStop(1, '#9db4d0'); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = 'rgba(210,230,250,.7)'; }
    else { const g = ctx.createLinearGradient(-6, -6, 6, 6); g.addColorStop(0, '#fbfdff'); g.addColorStop(1, '#cfdff0'); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = 'rgba(150,180,215,.6)'; }
    ctx.lineWidth = .8; ctx.stroke(); ctx.restore();
  }
  let dt_ = .016, last = performance.now(), running = false;
  function frame(now) {
    if (!running) return; requestAnimationFrame(frame);
    const dt = dt_ = Math.min(1 / 30, (now - last) / 1000) * api.timeScale; last = now; ctx.clearRect(0, 0, W, H);
    if (stainA > 0) { if (stainA < 1) ctx.globalAlpha = stainA; ctx.drawImage(stain, 0, 0, W, H); ctx.globalAlpha = 1; }
    for (const s of splats) { if (s.baked) continue; if (drawSplat(s, now, ctx)) { drawSplat(s, now, sctx); s.baked = true; } }
    const fy = H - 4;
    ctx.drawImage(pileC, 0, 0, W, H);
    for (const p of parts) {
      if (p.rest && !p.home) { if (!p.baked) { pctx.fillStyle = p.c; pctx.fillRect(p.x, p.y, p.s, p.s); p.baked = true; } continue; }
      if (p.home) { if (now >= p.delay) { p.x = p.sx.step(dt); p.y = p.sy.step(dt); } }
      else if (!p.rest) { p.vy += 1500 * dt; p.vx *= Math.pow(.6, dt); p.x += p.vx * dt; p.y += p.vy * dt; if (p.x < 0) { p.x = 0; p.vx *= -.5; } if (p.x > W - 1) { p.x = W - 1; p.vx *= -.5; }
        const b = Math.max(0, Math.min(pile.length - 1, (p.x / BIN) | 0)), top = fy - pile[b];
        if (p.y >= top) { const l = pile[Math.max(0, b - 1)], r = pile[Math.min(pile.length - 1, b + 1)]; if (pile[b] - l > p.s * 1.5) { p.x -= BIN; p.y = top - 1; continue; } if (pile[b] - r > p.s * 1.5) { p.x += BIN; p.y = top - 1; continue; } p.y = top; p.rest = true; pile[b] += p.s * p.s / BIN * .9; } }
      ctx.fillStyle = p.c; ctx.fillRect(p.x, p.y, p.s, p.s);
    }
    for (const s of shells) { if (!s.fade) { s.vz -= 900 * dt; s.z += s.vz * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.rot += s.vr * dt; s.flip += s.vf * dt;
        if (s.z <= 0) { s.z = 0; if (Math.abs(s.vz) > 60) { s.vz *= -.3; s.vf *= .5; } else { s.vz = 0; s.vf = 0; s.flip = Math.cos(s.flip) > 0 ? 0 : Math.PI; } s.vx *= Math.pow(.02, dt); s.vy *= Math.pow(.02, dt); s.vr *= Math.pow(.05, dt); } }
      drawShell(s, now); }
    // falling eggs: perspective (scale + projection away from centre), shadow converging, tumble + spin
    for (let i = eggs.length - 1; i >= 0; i--) { const e = eggs[i]; e.t += dt; const u = Math.min(1, e.t / e.T), h = 1 - u * u, sc = 1 / (1 - .62 * h);
      const cx = W / 2, cy = H * .42, x = cx + (e.tx - cx) * sc, y = cy + (e.ty - cy) * sc; e.spin += e.vs * dt; e.phi += e.vp * dt;
      // shadow on the page
      const so = h * EL * 1.4, sr = EL * (.36 + h * .9); const sg = ctx.createRadialGradient(e.tx + so * .55, e.ty + so * .7, 0, e.tx + so * .55, e.ty + so * .7, sr); sg.addColorStop(0, `rgba(0,0,0,${.75 - h * .55})`); sg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sg; ctx.beginPath(); ctx.ellipse(e.tx + so * .55, e.ty + so * .7, sr, sr * .8, 0, 0, 7); ctx.fill();
      if (u >= 1) { if (e.impact < 0) { e.impact = now; SFX.tick(1.3); } const it = (now - e.impact) / 1000;
        ctx.save(); ctx.translate(e.tx, e.ty); ctx.rotate(e.spin); ctx.scale(1 + it * 2.4, 1 - it * 2.2); const sz = EL * 1.12; const f = frames[((Math.round(e.phi / 6.283 * FRAMES) % FRAMES) + FRAMES) % FRAMES]; if (f) ctx.drawImage(f, -sz / 2, -sz / 2, sz, sz); else fallbackEgg(EL);
        ctx.strokeStyle = 'rgba(214,236,255,.95)'; ctx.lineWidth = 1; for (let k = 0; k < 6; k++) { const a = k / 6 * 6.28 + e.spin; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * EL * .22, Math.sin(a) * EL * .3); ctx.lineTo(Math.cos(a + .3) * EL * .36, Math.sin(a + .3) * EL * .42); ctx.stroke(); } ctx.restore();
        if (it > .07) { eggs.splice(i, 1); splat(e); } continue; }
      ctx.save(); ctx.translate(x, y); ctx.rotate(e.spin); const sz = EL * 1.12 * sc; ctx.globalAlpha = Math.min(1, e.t / .08);
      const f = frames[((Math.round(e.phi / 6.283 * FRAMES) % FRAMES) + FRAMES) % FRAMES]; if (f) ctx.drawImage(f, -sz / 2, -sz / 2, sz, sz); else fallbackEgg(EL * sc); ctx.restore(); }
    // coins
    for (let i = coins.length - 1; i >= 0; i--) { const r = coins[i], hh = r.size;
      if (!r.rest) { r.vy += 1700 * dt; r.x += r.vx * dt; r.y += r.vy * dt; r.a += r.vx * dt / (r.size * .5) * 57.3; const b = Math.max(0, Math.min(pile.length - 1, (r.x / BIN) | 0)), ground = fy - hh * .5 - Math.min(pile[b], 40);
        if (!r.leaving) { if (r.x < r.size * .5) { r.x = r.size * .5; r.vx = Math.abs(r.vx) * .6; } if (r.x > W - r.size * .5) { r.x = W - r.size * .5; r.vx = -Math.abs(r.vx) * .6; } }
        if (!r.leaving && r.y > ground) { r.y = ground; if (Math.abs(r.vy) > 220) { r.vy *= -.42; SFX.clink(.8 + Math.random() * .5); } else { r.vy = 0; r.vx *= Math.pow(.25, dt); if (Math.abs(r.vx) < 8) r.rest = true; } }
        if (r.leaving && r.y > H + 100) { r.el.remove(); coins.splice(i, 1); continue; } }
      else { r.hop += dt; if (r.hop > 3 + Math.random() * 4) { r.hop = 0; r.vy = -300 - Math.random() * 120; r.rest = false; r.vx = (Math.random() - .5) * 60; } }
      const air = !r.rest && Math.abs(r.vy) > 60; r.flip += dt * (air ? 9 : 0); const sx = air ? Math.max(.12, Math.abs(Math.cos(r.flip))) : 1;
      r.el.style.transform = `translate(${r.x - r.size / 2}px,${r.y - hh / 2}px) rotate(${r.rest ? 0 : r.a * .15}deg) scaleX(${sx})`; }
  }
  const api = {
    timeScale: 1,
    start() { if (running) return; running = true; last = performance.now(); requestAnimationFrame(frame); },
    dropAt, storm, rebuild, get busy() { return eggs.length; }, ready: () => genI >= FRAMES,
  };
  return api;
}
