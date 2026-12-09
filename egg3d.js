// Hyper-real obsidian egg (three.js). Same API as egg2d.js:
//   hitTest(x,y) -> hit|null, crack(hit, stage), hatch(hit), rect() -> {cx,top,bottom,h}, fade(o), stop()
import * as THREE from 'three';

const H = 1, R = 0.37, K = 0.11, T = 0.014; // height, radius, egg-ness, shell thickness
function prof(n) { const p = []; for (let i = 0; i <= n; i++) { const t = i / n * Math.PI; const y = -Math.cos(t) * H / 2; let r = R * Math.sin(t) * (1 + K * Math.cos(t)); if (i === 0 || i === n) r = 1e-4; p.push(new THREE.Vector2(r, y)); } return p; }
// arc-length tables for walking cracks in true surface units
const FINE = prof(400); const CUM = [0]; for (let i = 1; i < FINE.length; i++) CUM.push(CUM[i - 1] + FINE[i].distanceTo(FINE[i - 1]));
const LEN = CUM[CUM.length - 1];
function atL(l) { l = Math.max(0, Math.min(LEN, l)); let lo = 0, hi = CUM.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (CUM[m] < l) lo = m; else hi = m; } const f = (l - CUM[lo]) / ((CUM[hi] - CUM[lo]) || 1); const p = FINE[lo].clone().lerp(FINE[hi], f); return { r: p.x, y: p.y, v: (lo + f) / (FINE.length - 1) }; }
function lAtV(v) { const i = Math.max(0, Math.min(FINE.length - 1, v * (FINE.length - 1))); const a = Math.floor(i), b = Math.min(FINE.length - 1, a + 1); return CUM[a] + (CUM[b] - CUM[a]) * (i - a); }

export async function createEgg3D(container, { mobile = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  if (!renderer.getContext()) throw new Error('no webgl');
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.6 : 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const cv = renderer.domElement; cv.className = 'egg3d'; container.appendChild(cv);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 0.05, 50);

  // ---- noir studio environment for reflections ----
  const pm = new THREE.PMREMGenerator(renderer);
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.SphereGeometry(10, 24, 12), new THREE.MeshBasicMaterial({ color: 0x040203, side: THREE.BackSide })));
  const panel = (w, h, col, k, pos) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(...pos); m.lookAt(0, 0, 0); env.add(m); };
  panel(5, 1.6, '#ffd9a8', 4.5, [0, 6, 2]);      // overhead softbox
  panel(1.0, 6, '#b3222c', 3.2, [5, 0.6, -3]);    // oxblood rim strip
  panel(0.8, 4, '#c9a24b', 1.6, [-5, 1, 1.5]);    // brass kicker
  panel(3, 0.5, '#ffffff', 0.5, [0, 0.6, 6]);     // faint front catch-light
  scene.environment = pm.fromScene(env, 0.035).texture;

  // ---- lights ----
  const key = new THREE.SpotLight(0xffdcb0, 38, 0, 0.42, 0.75, 2); key.position.set(0.9, 3.4, 2.1); key.target.position.set(0, -0.1, 0);
  key.castShadow = true; key.shadow.mapSize.set(mobile ? 768 : 1024, mobile ? 768 : 1024); key.shadow.bias = -0.0004; key.shadow.radius = 4; scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(0xb3222c, 2.4); rim.position.set(2.2, 1.2, -3); scene.add(rim);
  const kick = new THREE.DirectionalLight(0xc9a24b, 0.5); kick.position.set(-3, 0.6, 1); scene.add(kick);
  scene.add(new THREE.HemisphereLight(0x2a1810, 0x050203, 0.25));
  const crackLight = new THREE.PointLight(0xffb050, 0, 1.6, 2); scene.add(crackLight);
  const coreLight = new THREE.PointLight(0xffc070, 0, 4, 2); scene.add(coreLight);

  // floor: shadow catcher + soft contact shadow
  const floorY = -H / 2;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.ShadowMaterial({ opacity: 0.75 })); floor.rotation.x = -Math.PI / 2; floor.position.y = floorY; floor.receiveShadow = true; scene.add(floor);
  const cs = document.createElement('canvas'); cs.width = cs.height = 128; { const g = cs.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(0,0,0,.85)'); gr.addColorStop(.45, 'rgba(0,0,0,.4)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cs), transparent: true, depthWrite: false })); contact.rotation.x = -Math.PI / 2; contact.position.y = floorY + 0.002; scene.add(contact);

  // ---- surface textures (painted in lathe UV space) ----
  const TW = mobile ? 1536 : 2048, TH = TW / 2;
  const mk = () => { const c = document.createElement('canvas'); c.width = TW; c.height = TH; return [c, c.getContext('2d')]; };
  const [colC, colG] = mk(), [bumpC, bumpG] = mk(), [emC, emG] = mk(), [metC, metG] = mk(), [rouC, rouG] = mk();
  // crack lines are painted on their own layer, composited over the shell in the shader (a fissure stays dark
  // even when the gold light inside glows, which washed out on the white shell when cracks were painted into the albedo)
  const [crkC, crkG] = mk(); crkG.fillStyle = '#000'; crkG.fillRect(0, 0, TW, TH);
  // base colour: porcelain-white shell with soft mottling and subtle warm speckles
  colG.fillStyle = '#F1EBDF'; colG.fillRect(0, 0, TW, TH);
  for (let i = 0; i < 260; i++) { const warm = Math.random() < .6; colG.fillStyle = warm ? `rgba(214,188,150,${Math.random() * 0.07})` : `rgba(255,255,252,${Math.random() * 0.25})`; colG.beginPath(); colG.ellipse(Math.random() * TW, Math.random() * TH, 20 + Math.random() * 120, 10 + Math.random() * 60, Math.random() * 3, 0, 7); colG.fill(); }
  // speckles: small pigment flecks, warm brown/tan, a few darker
  const speckles = Math.round(TW * TH / 900);
  for (let i = 0; i < speckles; i++) { const x = Math.random() * TW, y = Math.random() * TH, r = (0.6 + Math.random() * 2.2) * TW / 2048 * 2.2; const t = Math.random();
    colG.fillStyle = t < .55 ? `rgba(170,130,86,${.10 + Math.random() * .16})` : t < .9 ? `rgba(196,162,116,${.10 + Math.random() * .14})` : `rgba(120,86,56,${.08 + Math.random() * .12})`;
    colG.beginPath(); colG.ellipse(x, y, r, r * (.6 + Math.random() * .5), Math.random() * 3, 0, 7); colG.fill(); }
  // eggshell pores: fine grain plus pits, shared with the colour so pits read as slightly darker
  { const id = bumpG.createImageData(TW, TH), d = id.data; for (let i = 0; i < d.length; i += 4) { const n = 128 + (Math.random() - 0.5) * 30 + (Math.random() < 0.014 ? -70 : 0); d[i] = d[i + 1] = d[i + 2] = n; d[i + 3] = 255; } bumpG.putImageData(id, 0, 0); bumpG.filter = 'blur(0.7px)'; bumpG.drawImage(bumpC, 0, 0); bumpG.filter = 'none'; }
  colG.save(); colG.globalAlpha = .10; colG.globalCompositeOperation = 'multiply'; colG.drawImage(bumpC, 0, 0); colG.restore();
  // chalky satin shell: fairly matte
  rouG.fillStyle = 'rgb(140,140,140)'; rouG.fillRect(0, 0, TW, TH);
  for (let i = 0; i < 500; i++) { rouG.fillStyle = `rgba(${Math.random() < .5 ? '255,255,255' : '0,0,0'},${Math.random() * 0.06})`; rouG.beginPath(); rouG.arc(Math.random() * TW, Math.random() * TH, 10 + Math.random() * 70, 0, 7); rouG.fill(); }
  metG.fillStyle = '#000'; metG.fillRect(0, 0, TW, TH); emG.fillStyle = '#000'; emG.fillRect(0, 0, TW, TH);
  // engraved brass medallion with an R, facing the camera (u = 0 / 1)
  function medallion() {
    const lm = atL(LEN * 0.5), pxU = TW / (2 * Math.PI * lm.r), pxV = TH / LEN, rr = 0.075, cy = (1 - lm.v) * TH;
    [0, TW].forEach(cx => {
      [[colG, null], [metG, '#fff'], [rouG, 'rgb(60,60,60)'], [bumpG, null]].forEach(([g, solid]) => {
        g.save(); g.translate(cx, cy); g.scale(pxU, pxV);
        const gold = solid || (() => { const gr = g.createLinearGradient(-rr, -rr, rr, rr); gr.addColorStop(0, '#f6dfa0'); gr.addColorStop(.45, '#c9a24b'); gr.addColorStop(.75, '#7c5e22'); gr.addColorStop(1, '#e2c27a'); return gr; })();
        if (g === bumpG) { g.strokeStyle = 'rgb(60,60,60)'; g.fillStyle = 'rgb(70,70,70)'; } else { g.strokeStyle = gold; g.fillStyle = gold; }
        g.lineWidth = 0.004; g.beginPath(); g.arc(0, 0, rr, 0, 7); g.stroke(); g.lineWidth = 0.0016; g.beginPath(); g.arc(0, 0, rr * 0.86, 0, 7); g.stroke();
        g.font = `900 ${rr * 1.25}px "Bodoni Moda", Didot, Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('R', 0, rr * 0.08);
        g.restore();
      });
    });
  }
  try { await document.fonts.load('900 40px "Bodoni Moda"'); } catch (e) {}
  medallion();
  const tex = (c, srgb) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return t; };
  const crkT = tex(crkC, false);
  const colT = tex(colC, true), bumpT = tex(bumpC), emT = tex(emC, true), metT = tex(metC), rouT = tex(rouC);
  const shellMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: colT, metalness: 1, metalnessMap: metT, roughness: 1, roughnessMap: rouT, bumpMap: bumpT, bumpScale: 1.1,
    clearcoat: 0.32, clearcoatRoughness: 0.38,   // faint satin sheen, not a mirror
    sheen: 0.55, sheenColor: new THREE.Color('#FFDDB8'), sheenRoughness: 0.7,   // soft subsurface-like warmth at grazing angles
    emissive: new THREE.Color(1, 0.72, 0.38), emissiveMap: emT, emissiveIntensity: 0, envMapIntensity: 0.85 });
  shellMat.onBeforeCompile = (shader) => {
    shader.uniforms.crackLineMap = { value: crkT };
    shader.uniforms.crackGlow = crackGlowU = { value: 0 };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <map_pars_fragment>', '#include <map_pars_fragment>\nuniform sampler2D crackLineMap;\nuniform float crackGlow;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float crackLine = smoothstep(0.12, 0.55, texture2D(crackLineMap, vMapUv).r);
        // fissure: dark umber cut in the porcelain, lit by the gold inside so the line reads warm amber
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.07, 0.035, 0.018), crackLine);
        totalEmissiveRadiance = mix(totalEmissiveRadiance, vec3(1.0, 0.42, 0.08) * (0.05 + 0.16 * crackGlow), crackLine * 0.9);`)
  };
  const innerMat = new THREE.MeshStandardMaterial({ color: 0xe6d8bd, roughness: 0.75, metalness: 0, emissive: 0xffa850, emissiveIntensity: 0.18, side: THREE.DoubleSide });

  // ---- the egg ----
  const pivot = new THREE.Group(); pivot.position.y = floorY; scene.add(pivot);
  const egg = new THREE.Mesh(new THREE.LatheGeometry(prof(mobile ? 90 : 128), mobile ? 96 : 128), shellMat);
  egg.position.y = H / 2; egg.castShadow = true; pivot.add(egg);

  // ---- layout ----
  let W = 1, Hh = 1;
  function layout() {
    W = container.clientWidth || innerWidth; Hh = container.clientHeight || innerHeight; renderer.setSize(W, Hh, false); cv.style.width = W + 'px'; cv.style.height = Hh + 'px';
    camera.aspect = W / Hh; const needH = Math.max(H / 0.42, (0.9 / 0.66) / camera.aspect); const dist = (needH / 2) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    camera.position.set(0, 0.42, dist); camera.lookAt(0, -0.05 + (W < 700 ? 0.06 : 0), 0); camera.updateProjectionMatrix();
  }
  layout(); addEventListener('resize', layout);

  // ---- motion ----
  const rot = { x: 0, y: 0, tx: 0, ty: 0 }; const wob = { z: 0, vz: 0, x: 0, vx: 0 }; let idle = 0;
  container.addEventListener('pointermove', e => { rot.ty = ((e.clientX / W) - 0.5) * 0.7; rot.tx = ((e.clientY / Hh) - 0.5) * 0.25; });
  let tiltOn = false; const onTilt = e => { if (e.gamma == null) return; rot.ty = Math.max(-0.6, Math.min(0.6, e.gamma / 40)); rot.tx = Math.max(-0.25, Math.min(0.25, (e.beta - 45) / 120)); };
  function enableTilt() { if (tiltOn) return; tiltOn = true; try { if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') DeviceOrientationEvent.requestPermission().then(s => { if (s === 'granted') addEventListener('deviceorientation', onTilt); }).catch(() => {}); else addEventListener('deviceorientation', onTilt); } catch (e) {} }

  // ---- cracks painted into the textures, in surface units ----
  let emTarget = 0, crackTarget = 0, crackGlowU = null; const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function hitTest(x, y) {
    enableTilt(); const r = cv.getBoundingClientRect(); ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera); const hit = ray.intersectObject(egg, false)[0]; if (!hit) return null;
    return { uv: hit.uv.clone(), point: egg.worldToLocal(hit.point.clone()), side: Math.sign(ndc.x) || 1 };
  }
  function toPx(th, l) { const a = atL(l); return [((th / (2 * Math.PI)) % 1 + 1) % 1 * TW, (1 - a.v) * TH, a.r]; }
  function path(pts) { // pts in (theta, l); returns pixel polyline unwrapped near the start
    const out = []; let px0 = null; for (const [th, l] of pts) { let [x, y] = toPx(th, l); if (px0 !== null) { while (x - px0 > TW / 2) x -= TW; while (px0 - x > TW / 2) x += TW; } px0 = x; out.push([x, y]); } return out; }
  function strokeAll(g, poly, style, w, blur, col) { [-TW, 0, TW].forEach(o => { g.save(); g.translate(o, 0); g.beginPath(); poly.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.lineJoin = 'miter'; g.lineCap = 'round'; g.strokeStyle = style; g.lineWidth = w; if (blur) { g.shadowColor = col; g.shadowBlur = blur; } g.stroke(); g.restore(); }); }
  function walk(th, l, ang, len, step, jitter, branches, out, depth = 0) {
    const pts = [[th, l]]; let d = 0;
    while (d < len) { ang += (Math.random() - 0.5) * jitter + (Math.random() < 0.08 ? (Math.random() - 0.5) * 1.2 : 0); const s = step * (0.6 + Math.random() * 0.8); const r = Math.max(0.02, atL(l).r);
      th += Math.cos(ang) * s / r; l += Math.sin(ang) * s; if (l < 0.03 || l > LEN - 0.03) break; d += s; pts.push([th, l]);
      if (depth < 1 && Math.random() < branches) walk(th, l, ang + (Math.random() < 0.5 ? 1 : -1) * (0.5 + Math.random() * 0.7), len * (0.25 + Math.random() * 0.35), step, jitter, branches * 0.5, out, depth + 1); }
    out.push({ pts, w: depth ? 0.6 : 1 }); return pts;
  }
  function drawCracks(list, crush) {
    for (const c of list) { const poly = path(c.pts);
      strokeAll(emG, poly, 'rgba(255,140,40,0.07)', 9 * c.w, 0); strokeAll(emG, poly, 'rgba(255,175,70,0.25)', 4 * c.w, 4, 'rgba(255,160,60,1)'); strokeAll(emG, poly, 'rgba(255,200,120,0.35)', 1.2 * c.w, 0);
      strokeAll(bumpG, poly, 'rgb(20,20,20)', 3 * c.w, 0); strokeAll(rouG, poly, 'rgb(230,230,230)', 3 * c.w, 0);
      strokeAll(crkG, poly, 'rgba(255,255,255,0.3)', 7 * c.w, 0); strokeAll(crkG, poly, '#fff', 3.6 * c.w, 0); }
    if (crush) { const [th, l, rr] = crush; const poly = path(Array.from({ length: 13 }, (_, i) => { const a = i / 12 * Math.PI * 2, rad = rr * (0.7 + Math.random() * 0.6), r = Math.max(0.05, atL(l).r); return [th + Math.cos(a) * rad / r, l + Math.sin(a) * rad]; }));
      strokeAll(emG, poly, 'rgba(255,200,110,0.75)', 1.6, 6, 'rgba(255,170,60,1)'); strokeAll(bumpG, poly, 'rgb(30,30,30)', 2.4, 0); strokeAll(crkG, poly, 'rgba(255,255,255,0.6)', 3.4, 0); strokeAll(crkG, poly, '#fff', 1.8, 0); }
    [emT, bumpT, colT, rouT, crkT].forEach(t => t.needsUpdate = true);
  }
  let lastHit = null;
  function crack(hit, stage) { // stage 1..N
    lastHit = hit; const th = hit.uv.x * 2 * Math.PI, l = lAtV(hit.uv.y); const list = [];
    const n = 2 + stage; for (let i = 0; i < n; i++) walk(th, l, (i / n) * Math.PI * 2 + Math.random() * 0.8, 0.13 + stage * 0.05 + Math.random() * 0.07, 0.024, 0.42, 0.1, list);
    drawCracks(list, stage >= 2 ? [th, l, 0.02 + stage * 0.012] : null);
    emTarget = 0.8 + stage * 0.9; crackTarget = 0.35 + stage * 0.45;
    const p = hit.point.clone(); const nrm = p.clone().setY(p.y * 0.6).normalize(); crackLight.position.copy(egg.localToWorld(p.add(nrm.multiplyScalar(0.22))));
    wob.vz += -hit.side * (1.4 + stage * 0.5); wob.vx += 0.6;
  }

  // ---- hatch: Voronoi shell fragments with real thickness ----
  const frags = []; let hatched = false, hatchT = 0; let flash = null;
  function hatch(hit) {
    hatched = true; hatchT = 0; egg.updateMatrixWorld(true);
    const g = new THREE.LatheGeometry(prof(84), 112), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, I = g.index.array;
    const imp = (hit && hit.point) ? hit.point : new THREE.Vector3(0, 0.1, R);
    const v = new THREE.Vector3(), seeds = [];
    while (seeds.length < 22) { const i = (Math.random() * P.count) | 0; v.fromBufferAttribute(P, i); if (Math.random() < Math.exp(-v.distanceTo(imp) / 0.16)) seeds.push(v.clone()); }
    while (seeds.length < 40) { const i = (Math.random() * P.count) | 0; seeds.push(v.fromBufferAttribute(P, i).clone()); }
    const groups = new Map(); const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (let t = 0; t < I.length; t += 3) { a.fromBufferAttribute(P, I[t]); b.fromBufferAttribute(P, I[t + 1]); c.fromBufferAttribute(P, I[t + 2]);
      if (a.distanceTo(b) < 1e-6 || b.distanceTo(c) < 1e-6 || a.distanceTo(c) < 1e-6) continue;
      const m = a.clone().add(b).add(c).divideScalar(3); let best = 0, bd = 1e9; seeds.forEach((s, k) => { const d = s.distanceToSquared(m); if (d < bd) { bd = d; best = k; } });
      if (!groups.has(best)) groups.set(best, []); groups.get(best).push(I[t], I[t + 1], I[t + 2]); }
    const keyOf = (i) => { v.fromBufferAttribute(P, i); return `${v.x.toFixed(4)},${v.y.toFixed(4)},${v.z.toFixed(4)}`; };
    for (const [, tris] of groups) {
      const pos = [], nor = [], uv = [], outer = [], inner = [];
      const push = (arr, x) => arr.push(...x);
      const vp = i => [P.getX(i), P.getY(i), P.getZ(i)], vn = i => [N.getX(i), N.getY(i), N.getZ(i)];
      const inn = i => { const p = vp(i), n = vn(i); return [p[0] - n[0] * T, p[1] - n[1] * T, p[2] - n[2] * T]; };
      const edges = new Map();
      for (let t = 0; t < tris.length; t += 3) { const [i0, i1, i2] = [tris[t], tris[t + 1], tris[t + 2]];
        [i0, i1, i2].forEach(i => { push(pos, vp(i)); push(nor, vn(i)); uv.push(U.getX(i), U.getY(i)); });
        [[i0, i1], [i1, i2], [i2, i0]].forEach(([p, q]) => { const kp = keyOf(p), kq = keyOf(q); const k = kp < kq ? kp + '|' + kq : kq + '|' + kp; const e = edges.get(k); if (e) e.n++; else edges.set(k, { n: 1, p, q }); }); }
      const outerCount = pos.length / 3;
      for (let t = 0; t < tris.length; t += 3) { const [i0, i1, i2] = [tris[t], tris[t + 1], tris[t + 2]]; [i0, i2, i1].forEach(i => { push(pos, inn(i)); const n = vn(i); nor.push(-n[0], -n[1], -n[2]); uv.push(0, 0); }); }
      for (const e of edges.values()) { if (e.n !== 1) continue; const A = vp(e.p), B = vp(e.q), Ai = inn(e.p), Bi = inn(e.q);
        const ab = new THREE.Vector3(B[0] - A[0], B[1] - A[1], B[2] - A[2]), nn = new THREE.Vector3(...vn(e.p)); const sn = ab.clone().cross(nn).normalize().negate();
        [A, Bi, B, A, Ai, Bi].forEach(p => { push(pos, p); nor.push(sn.x, sn.y, sn.z); uv.push(0, 0); }); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.addGroup(0, outerCount, 0); geo.addGroup(outerCount, pos.length / 3 - outerCount, 1);
      geo.computeBoundingBox(); const ctr = new THREE.Vector3(); geo.boundingBox.getCenter(ctr); geo.translate(-ctr.x, -ctr.y, -ctr.z); geo.computeBoundingSphere();
      const m = new THREE.Mesh(geo, [shellMat, innerMat]); m.castShadow = true; m.receiveShadow = true;
      const wpos = egg.localToWorld(ctr.clone()); m.position.copy(wpos); m.quaternion.copy(egg.getWorldQuaternion(new THREE.Quaternion())); scene.add(m);
      const out = ctr.clone().sub(imp.clone().multiplyScalar(0.35)).normalize(); const sp = 0.9 + Math.random() * 1.5;
      const vel = new THREE.Vector3(out.x * sp, Math.abs(out.y) * sp * 0.6 + 1.1 + Math.random() * 1.2, out.z * sp).applyQuaternion(egg.getWorldQuaternion(new THREE.Quaternion()));
      frags.push({ m, vel, w: new THREE.Vector3((Math.random() - .5) * 14, (Math.random() - .5) * 14, (Math.random() - .5) * 14), r: geo.boundingSphere.radius, rest: false });
    }
    egg.visible = false; contact.material.opacity = 0.5;
    // light burst
    const fc = document.createElement('canvas'); fc.width = fc.height = 256; const fg = fc.getContext('2d'); const gr = fg.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, 'rgba(255,240,200,1)'); gr.addColorStop(.25, 'rgba(255,190,90,.55)'); gr.addColorStop(1, 'rgba(255,140,40,0)'); fg.fillStyle = gr; fg.fillRect(0, 0, 256, 256);
    flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(fc), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); flash.position.set(0, 0, 0); flash.scale.setScalar(0.3); scene.add(flash);
    coreLight.position.set(0, 0, 0); coreLight.intensity = 30; crackLight.intensity = 0;
  }

  // ---- loop ----
  let last = performance.now(), running = true, raf = 0; const q = new THREE.Quaternion(), e3 = new THREE.Euler();
  function frame(now) {
    if (!running) return; raf = requestAnimationFrame(frame);
    const dt = Math.min(1 / 30, (now - last) / 1000); last = now; idle += dt;
    rot.x += (rot.tx - rot.x) * Math.min(1, dt * 3); rot.y += (rot.ty - rot.y) * Math.min(1, dt * 3);
    wob.vz += (-260 * wob.z - 9 * wob.vz) * dt; wob.z += wob.vz * dt; wob.vx += (-200 * wob.x - 9 * wob.vx) * dt; wob.x += wob.vx * dt;
    pivot.rotation.set(rot.x * 0.5 + wob.x * 0.05, rot.y + Math.sin(idle * 0.4) * 0.12, wob.z * 0.06);
    shellMat.emissiveIntensity += (emTarget - shellMat.emissiveIntensity) * Math.min(1, dt * 2.2) * (1 + 0.03 * Math.sin(now / 90));
    if (crackGlowU) crackGlowU.value = Math.min(1, shellMat.emissiveIntensity / 3.5);
    crackLight.intensity += (crackTarget - crackLight.intensity) * Math.min(1, dt * 2);
    if (hatched) { hatchT += dt; const ts = hatchT < 0.35 ? 0.22 : Math.min(1, 0.22 + (hatchT - 0.35) * 1.6); const d = dt * ts;
      for (const f of frags) { if (f.rest) continue; f.vel.y -= 5.2 * d; f.m.position.addScaledVector(f.vel, d);
        q.setFromEuler(e3.set(f.w.x * d, f.w.y * d, f.w.z * d)); f.m.quaternion.premultiply(q);
        const lim = floorY + Math.max(0.006, f.r * 0.22); if (f.m.position.y < lim) { f.m.position.y = lim; f.vel.y *= -0.32; f.vel.x *= 0.7; f.vel.z *= 0.7; f.w.multiplyScalar(0.55);
          if (Math.abs(f.vel.y) < 0.12 && f.vel.length() < 0.15) { f.rest = true; } } }
      if (flash) { const k = hatchT; flash.scale.setScalar(0.3 + k * 6); flash.material.opacity = Math.max(0, 1 - k * 1.1); }
      coreLight.intensity = Math.max(0.6, 30 * Math.exp(-hatchT * 2.2));
    }
    renderer.render(scene, camera);
  }
  raf = requestAnimationFrame(frame);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(raf); } else if (running) { last = performance.now(); raf = requestAnimationFrame(frame); } });

  return {
    kind: '3d', hitTest, crack, hatch,
    rect() { const p = new THREE.Vector3(); const pr = (x, y, z) => { p.set(x, y, z).project(camera); return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * Hh]; }; const [cx, top] = pr(0, floorY + H, 0), [, bot] = pr(0, floorY, 0); return { cx, top, bottom: bot, h: bot - top }; },
    nudge() { wob.vz += (Math.random() < .5 ? -1 : 1) * 0.8; },
    stop() { running = false; cancelAnimationFrame(raf); removeEventListener('resize', layout); renderer.dispose(); pm.dispose(); },
    canvas: cv,
  };
}
