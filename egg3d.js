// Hyper-real porcelain egg in cold moonlight, with creeping frost and icy fractures (three.js). Same API as egg2d.js:
//   hitTest(x,y) -> hit|null, crack(hit, stage), hatch(hit), rect() -> {cx,top,bottom,h}, fade(o), stop()
import * as THREE from 'three';

const H = 1, R = 0.37, K = 0.11, T = 0.014; // height, radius, egg-ness, shell thickness
function prof(n) { const p = []; for (let i = 0; i <= n; i++) { const t = i / n * Math.PI; const y = -Math.cos(t) * H / 2; let r = R * Math.sin(t) * (1 + K * Math.cos(t)); if (i === 0 || i === n) r = 1e-4; p.push(new THREE.Vector2(r, y)); } return p; }
// arc-length tables for walking cracks in true surface units
const FINE = prof(400); const CUM = [0]; for (let i = 1; i < FINE.length; i++) CUM.push(CUM[i - 1] + FINE[i].distanceTo(FINE[i - 1]));
const LEN = CUM[CUM.length - 1];
function atL(l) { l = Math.max(0, Math.min(LEN, l)); let lo = 0, hi = CUM.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (CUM[m] < l) lo = m; else hi = m; } const f = (l - CUM[lo]) / ((CUM[hi] - CUM[lo]) || 1); const p = FINE[lo].clone().lerp(FINE[hi], f); return { r: p.x, y: p.y, v: (lo + f) / (FINE.length - 1) }; }
function lAtV(v) { const i = Math.max(0, Math.min(FINE.length - 1, v * (FINE.length - 1))); const a = Math.floor(i), b = Math.min(FINE.length - 1, a + 1); return CUM[a] + (CUM[b] - CUM[a]) * (i - a); }

export async function createEgg3D(container, { mobile = false, ice = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  if (!renderer.getContext()) throw new Error('no webgl');
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.6 : 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.14;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const cv = renderer.domElement; cv.className = 'egg3d'; container.appendChild(cv);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 0.05, 50);

  // ---- moonlit winter environment for reflections ----
  const pm = new THREE.PMREMGenerator(renderer);
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.SphereGeometry(10, 24, 12), new THREE.MeshBasicMaterial({ color: 0x03060c, side: THREE.BackSide })));
  const panel = (w, h, col, k, pos) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(...pos); m.lookAt(0, 0, 0); env.add(m); };
  panel(5, 1.6, '#dcecff', 4.5, [0, 6, 2]);      // overhead moon softbox
  panel(1.0, 6, '#6fa9ff', 3.2, [5, 0.6, -3]);    // cold blue rim strip
  panel(0.8, 4, '#c3d4e8', 1.6, [-5, 1, 1.5]);    // silver kicker
  panel(3, 0.5, '#ffffff', 0.5, [0, 0.6, 6]);     // faint front catch-light
  scene.environment = pm.fromScene(env, 0.035).texture;

  // ---- lights ----
  const key = new THREE.SpotLight(0xd4e6ff, 40, 0, 0.44, 0.78, 2); key.position.set(0.9, 3.4, 2.1); key.target.position.set(0, -0.1, 0);
  key.castShadow = true; key.shadow.mapSize.set(mobile ? 768 : 1024, mobile ? 768 : 1024); key.shadow.bias = -0.0004; key.shadow.radius = 4; scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(0x74b0ff, 3.0); rim.position.set(2.2, 1.2, -3); scene.add(rim);
  const kick = new THREE.DirectionalLight(0xb4c8e4, 0.55); kick.position.set(-3, 0.6, 1); scene.add(kick);
  scene.add(new THREE.HemisphereLight(0x1f3358, 0x040a16, 0.34));
  const crackLight = new THREE.PointLight(0x8fd0ff, 0, 1.6, 2); scene.add(crackLight);
  const coreLight = new THREE.PointLight(0xbfe3ff, 0, 4, 2); scene.add(coreLight);

  // floor: shadow catcher + soft contact shadow
  const floorY = -H / 2;
  const padC = document.createElement('canvas'); padC.width = padC.height = 512; const padA = document.createElement('canvas'); padA.width = padA.height = 512;
  { const g = padC.getContext('2d'); g.fillStyle = '#4f6685'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2600; i++) { const b = Math.random(); g.fillStyle = b < .55 ? `rgba(255,255,255,${Math.random() * .22})` : `rgba(70,100,150,${Math.random() * .14})`; g.beginPath(); g.arc(Math.random() * 512, Math.random() * 512, .6 + Math.random() * 3.2, 0, 7); g.fill(); }
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(255,255,255,${.35 + Math.random() * .5})`; g.fillRect(Math.random() * 512, Math.random() * 512, 1.4, 1.4); }
    const a = padA.getContext('2d'); const id = a.createImageData(512, 512), d = id.data;
    for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) { const r = Math.hypot(x - 256, y - 256) / 256, k = Math.max(0, 1 - r), v = Math.pow(k, 1.9) * 255 + (Math.random() - .5) * 7, o = (y * 512 + x) * 4; d[o] = d[o + 1] = d[o + 2] = Math.max(0, Math.min(255, v)); d[o + 3] = 255; }
    a.putImageData(id, 0, 0); }
  const padT = new THREE.CanvasTexture(padC); padT.colorSpace = THREE.SRGBColorSpace; padT.anisotropy = 4;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 3.0), new THREE.MeshStandardMaterial({ map: padT, alphaMap: new THREE.CanvasTexture(padA), transparent: true, roughness: 0.9, metalness: 0, emissive: 0x0a1830, emissiveIntensity: 0.15, depthWrite: false })); floor.rotation.x = -Math.PI / 2; floor.position.y = floorY - 0.001; floor.receiveShadow = true; scene.add(floor);
  // wind-sculpted powder snow around the egg: one heightfield of long, low drifts (not blobs), with a granular surface and sparkle
  const snowT = (() => { const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#c3d2e4'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 9000; i++) { const b = Math.random(); g.fillStyle = b < .5 ? `rgba(255,255,255,${Math.random() * .35})` : `rgba(120,150,190,${Math.random() * .16})`; g.beginPath(); g.arc(Math.random() * 512, Math.random() * 512, .4 + Math.random() * 1.6, 0, 7); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); t.anisotropy = 4; return t; })();
  const snowMat = new THREE.MeshStandardMaterial({ map: snowT, color: 0xffffff, roughness: 1, metalness: 0, transparent: true, depthWrite: false, emissive: 0x0b1a33, emissiveIntensity: 0.25 });
  const driftG = new THREE.Group(); driftG.position.y = floorY; scene.add(driftG);
  {
    const SEG = mobile ? 72 : 110, SIZE = 3.6, geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG); geo.rotateX(-Math.PI / 2);
    const P = geo.attributes.position, N = P.count, col = new Float32Array(N * 4);
    // drift crests: long low ridges, gently curving, wind-aligned (mostly left-to-right), banked up against the egg
    const ridges = [
      { cx: -.46, cz: .36, ang: .5, len: .42, wid: .1, h: .062 },
      { cx: .5, cz: .34, ang: -.4, len: .4, wid: .095, h: .055 },
      { cx: -.72, cz: -.16, ang: -.7, len: .38, wid: .1, h: .058 },
      { cx: .74, cz: -.14, ang: .7, len: .36, wid: .09, h: .05 },
      { cx: -.34, cz: -.6, ang: .15, len: .5, wid: .12, h: .07 },
      { cx: .4, cz: -.62, ang: -.2, len: .46, wid: .11, h: .06 },
      { cx: .02, cz: .58, ang: .1, len: .34, wid: .08, h: .04 },
      { cx: -1.0, cz: .18, ang: 1.3, len: .34, wid: .09, h: .045 },
      { cx: 1.05, cz: .12, ang: -1.2, len: .34, wid: .09, h: .042 },
    ];
    const nz = (x, z) => Math.sin(x * 5.3 + 1.1) * Math.sin(z * 4.1 - .7) * .5 + Math.sin(x * 11.7 - z * 9.3 + 2.2) * .3 + Math.sin(x * 23.1 + z * 19.7) * .2;
    for (let k = 0; k < N; k++) {
      const x = P.getX(k), z = P.getZ(k); let h = 0;
      for (const r of ridges) {
        const c = Math.cos(r.ang), s_ = Math.sin(r.ang), u = (x - r.cx) * c + (z - r.cz) * s_, v = -(x - r.cx) * s_ + (z - r.cz) * c;
        const along = Math.max(0, 1 - Math.pow(Math.abs(u) / r.len, 2.2));                     // taper at the ends of the ridge
        const bend = v + .09 * Math.sin(u * 3.2 + r.cx * 5);                                     // gentle curve
        const side = bend >= 0 ? 1 : 1.9;                                                       // windward side steeper, lee side drawn out
        h += r.h * along * Math.exp(-Math.pow(bend * side / r.wid, 2));
      }
      const d = Math.hypot(x, z);
      const collar = .014 * Math.exp(-Math.pow((d - .5) / .2, 2));                              // a low bank of snow gathered at the foot of the egg
      h += collar + .009 * nz(x, z) * Math.exp(-d * d * .8);
      h = Math.max(0, h) * Math.max(0, Math.min(1, (1.7 - d) / .5));                             // fade out toward the edges of the patch
      if (d < .26) h *= Math.max(0, (d - .2) / .06);                                              // stays clear of the egg itself
      P.setY(k, h);
      // alpha fades at the rim; colour: brighter on crests, cooler blue in hollows
      const edge = Math.max(0, Math.min(1, (SIZE / 2 - Math.max(Math.abs(x), Math.abs(z))) / .55));
      const crest = Math.min(1, h / .07);
      col[k * 4] = .86 + .12 * crest; col[k * 4 + 1] = .9 + .09 * crest; col[k * 4 + 2] = .97; col[k * 4 + 3] = edge * edge * (3 - 2 * edge) * Math.min(1, Math.max(0, (h - .004) / .022));
      // a soft, slightly darker pool of shadow on the lee side of each drift is painted by the lighting; tint hollows a touch cooler
      const hollow = Math.max(0, 1 - h / .03); col[k * 4] -= .1 * hollow; col[k * 4 + 1] -= .07 * hollow; col[k * 4 + 2] -= .02 * hollow;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 4)); geo.computeVertexNormals();
    snowMat.vertexColors = true;
    snowMat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', '#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )\n\tdiffuseColor *= vColor;\n#endif'); };
    const m = new THREE.Mesh(geo, snowMat); m.receiveShadow = true; driftG.add(m);
  }
  const cs = document.createElement('canvas'); cs.width = cs.height = 128; { const g = cs.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(0,0,0,.85)'); gr.addColorStop(.45, 'rgba(0,0,0,.4)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cs), transparent: true, depthWrite: false })); contact.rotation.x = -Math.PI / 2; contact.position.y = floorY + 0.002; scene.add(contact);

  // ---- surface textures (painted in lathe UV space) ----
  const TW = mobile ? 1536 : 2048, TH = TW / 2;
  const mk = () => { const c = document.createElement('canvas'); c.width = TW; c.height = TH; return [c, c.getContext('2d')]; };
  const [colC, colG] = mk(), [bumpC, bumpG] = mk(), [emC, emG] = mk(), [metC, metG] = mk(), [rouC, rouG] = mk();
  // crack lines are painted on their own layer, composited over the shell in the shader (a fissure stays dark
  // even when the light inside glows, which washed out on the white shell when cracks were painted into the albedo)
  const [crkC, crkG] = mk(); crkG.fillStyle = '#000'; crkG.fillRect(0, 0, TW, TH);
  // base colour: porcelain-white shell, cool in the moonlight, with soft mottling and faint slate speckles
  colG.fillStyle = '#EEF3F8'; colG.fillRect(0, 0, TW, TH);
  for (let i = 0; i < 260; i++) { const warm = Math.random() < .6; colG.fillStyle = warm ? `rgba(168,192,222,${Math.random() * 0.08})` : `rgba(255,255,255,${Math.random() * 0.25})`; colG.beginPath(); colG.ellipse(Math.random() * TW, Math.random() * TH, 20 + Math.random() * 120, 10 + Math.random() * 60, Math.random() * 3, 0, 7); colG.fill(); }
  // speckles: small pigment flecks, slate and blue-grey, a few darker
  const speckles = Math.round(TW * TH / 900);
  for (let i = 0; i < speckles; i++) { const x = Math.random() * TW, y = Math.random() * TH, r = (0.6 + Math.random() * 2.2) * TW / 2048 * 2.2; const t = Math.random();
    colG.fillStyle = t < .55 ? `rgba(120,142,172,${.09 + Math.random() * .14})` : t < .9 ? `rgba(150,170,198,${.09 + Math.random() * .12})` : `rgba(78,96,124,${.07 + Math.random() * .1})`;
    colG.beginPath(); colG.ellipse(x, y, r, r * (.6 + Math.random() * .5), Math.random() * 3, 0, 7); colG.fill(); }
  // eggshell pores: fine grain plus pits, shared with the colour so pits read as slightly darker
  { const id = bumpG.createImageData(TW, TH), d = id.data; for (let i = 0; i < d.length; i += 4) { const n = 128 + (Math.random() - 0.5) * 30 + (Math.random() < 0.014 ? -70 : 0); d[i] = d[i + 1] = d[i + 2] = n; d[i + 3] = 255; } bumpG.putImageData(id, 0, 0); bumpG.filter = 'blur(0.7px)'; bumpG.drawImage(bumpC, 0, 0); bumpG.filter = 'none'; }
  colG.save(); colG.globalAlpha = .10; colG.globalCompositeOperation = 'multiply'; colG.drawImage(bumpC, 0, 0); colG.restore();
  // chalky satin shell: fairly matte
  rouG.fillStyle = 'rgb(140,140,140)'; rouG.fillRect(0, 0, TW, TH);
  for (let i = 0; i < 500; i++) { rouG.fillStyle = `rgba(${Math.random() < .5 ? '255,255,255' : '0,0,0'},${Math.random() * 0.06})`; rouG.beginPath(); rouG.arc(Math.random() * TW, Math.random() * TH, 10 + Math.random() * 70, 0, 7); rouG.fill(); }
  metG.fillStyle = '#000'; metG.fillRect(0, 0, TW, TH); emG.fillStyle = '#000'; emG.fillRect(0, 0, TW, TH);
  // engraved pewter medallion with an R, facing the camera (u = 0 / 1)
  function medallion() {
    const lm = atL(LEN * 0.5), pxU = TW / (2 * Math.PI * lm.r), pxV = TH / LEN, rr = 0.075, cy = (1 - lm.v) * TH;
    [0, TW].forEach(cx => {
      [[colG, null], [metG, '#fff'], [rouG, 'rgb(60,60,60)'], [bumpG, null]].forEach(([g, solid]) => {
        g.save(); g.translate(cx, cy); g.scale(pxU, pxV);
        const gold = solid || (() => { const gr = g.createLinearGradient(-rr, -rr, rr, rr); gr.addColorStop(0, '#f4faff'); gr.addColorStop(.45, '#a9c0d8'); gr.addColorStop(.75, '#5d748d'); gr.addColorStop(1, '#d3e3f3'); return gr; })();
        if (g === bumpG) { g.strokeStyle = 'rgb(60,60,60)'; g.fillStyle = 'rgb(70,70,70)'; } else { g.strokeStyle = gold; g.fillStyle = gold; }
        g.lineWidth = 0.004; g.beginPath(); g.arc(0, 0, rr, 0, 7); g.stroke(); g.lineWidth = 0.0016; g.beginPath(); g.arc(0, 0, rr * 0.86, 0, 7); g.stroke();
        g.restore();
        if (g !== bumpG) { // the R is set in real pixel sizes (tiny unit-space font sizes get their advances rounded, which pushed it off-centre)
          g.save(); g.translate(cx, cy); g.scale(pxU / pxV, 1); const fs = rr * pxV * 1.15, hh = rr * pxV;
          if (solid) g.fillStyle = solid; else { const gr = g.createLinearGradient(-hh, -hh, hh, hh); gr.addColorStop(0, '#f4faff'); gr.addColorStop(.45, '#a9c0d8'); gr.addColorStop(.75, '#5d748d'); gr.addColorStop(1, '#d3e3f3'); g.fillStyle = gr; }
          g.font = `500 ${fs}px "Jost", "Avenir Next", Futura, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const m = g.measureText('R'); g.fillText('R', 0, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2); g.restore();
        } else { g.save(); g.translate(cx, cy); g.scale(pxU / pxV, 1); g.fillStyle = 'rgb(70,70,70)'; g.font = `500 ${rr * pxV * 1.15}px "Jost", "Avenir Next", Futura, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const m = g.measureText('R'); g.fillText('R', 0, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2); g.restore(); }
      });
    });
  }
  // creeping frost: fern-like rime crystals, hoar speckle and a cold haze, thickest low on the shell and spreading up one side
  function frostShell() {
    const cx0 = 0.925 * TW, wrapD = x => { let d = Math.abs(x - cx0); return Math.min(d, TW - d); };
    const hz = (x, y) => Math.sin(x / TW * 17 + 1.3) * .5 + Math.sin(x / TW * 41 + y / TH * 9) * .3 + Math.sin(y / TH * 23 - x / TW * 11) * .2;
    const cover = (x, y) => {
      const side = Math.exp(-Math.pow(wrapD(x) / (TW * 0.15), 2)), v = y / TH;           // v: 0 = tip of the egg, 1 = base
      const edge = 0.9 - 0.5 * side + hz(x, y) * 0.07;                                  // frost line: climbs higher on the creeping side
      return Math.max(0, Math.min(1, (v - edge) / 0.14)) * (0.12 + 0.88 * side);
    };
    const lm = atL(LEN * 0.5), pxU = TW / (2 * Math.PI * lm.r), pxV = TH / LEN, medY = (1 - lm.v) * TH;
    const nearMed = (x, y) => { const dx = Math.min(Math.abs(x), Math.abs(x - TW)) / pxU, dy = (y - medY) / pxV; return dx * dx + dy * dy < 0.115 * 0.115; };
    const lines = [];
    const fern = (p, x, y, ang, len, depth) => {
      const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len; p.moveTo(x, y); p.lineTo(x2, y2);
      if (depth <= 0) return;
      const n = 3;
      for (let k = 1; k <= n; k++) { const t = k / (n + 1), bx = x + (x2 - x) * t, by = y + (y2 - y) * t, bl = len * 0.46 * (1 - t * 0.5); fern(p, bx, by, ang + 0.9, bl, depth - 1); fern(p, bx, by, ang - 0.9, bl, depth - 1); }
    };
    const N = mobile ? 170 : 260;
    for (let i = 0, tries = 0; i < N && tries < N * 30; tries++) {
      const x = Math.random() * TW, y = TH * (0.3 + Math.random() * 0.7); if (Math.random() > cover(x, y) * 1.25 || nearMed(x, y)) continue; i++;
      const len = (0.014 + Math.random() * 0.05) * TH * (0.6 + cover(x, y) * 0.7) * 1.9;
      const ang = -Math.PI / 2 + (Math.random() - 0.5) * 1.5 + (Math.random() < .25 ? Math.PI : 0), p = new Path2D(), px = x, py = y;
      const L = len * 3.2; fern(p, px, py, ang, L * 0.5, 2); lines.push([p, x, y]);
    }
    const stroke = (g, col, w) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; lines.forEach(([p, x]) => { [0, TW, -TW].forEach(o => { if (o && Math.abs(x + o - TW / 2) > TW / 2 + 160) return; g.save(); g.translate(o, 0); g.stroke(p); g.restore(); }); }); };
    // haze first (soft, cold, translucent)
    for (let i = 0; i < 200; i++) { const x = Math.random() * TW, y = TH * (0.35 + Math.random() * 0.65), c = cover(x, y); if (Math.random() > c || nearMed(x, y)) continue; const r = 30 + Math.random() * 110;
      [0, TW, -TW].forEach(o => { const gr = colG.createRadialGradient(x + o, y, 0, x + o, y, r); gr.addColorStop(0, `rgba(226,240,255,${0.42 * c})`); gr.addColorStop(1, 'rgba(226,240,255,0)'); colG.fillStyle = gr; colG.fillRect(x + o - r, y - r, r * 2, r * 2); }); }
    // hoar speckle
    const M = Math.round(TW * TH / 400);
    for (let i = 0; i < M; i++) { const x = Math.random() * TW, y = TH * (0.3 + Math.random() * 0.7), c = cover(x, y); if (Math.random() > c * c * 0.9 || nearMed(x, y)) continue; const r = 0.5 + Math.random() * 1.6 * TW / 2048, a = 0.25 + Math.random() * 0.6;
      colG.fillStyle = `rgba(240,248,255,${a})`; colG.fillRect(x, y, r, r); bumpG.fillStyle = 'rgba(190,190,190,.3)'; bumpG.fillRect(x, y, r, r); }
    // crystals: bright core line over a wider pale halo; raised in the bump map, glossy in roughness
    stroke(colG, 'rgba(210,230,252,.34)', 4.4 * TW / 2048); stroke(colG, 'rgba(250,253,255,.96)', 1.7 * TW / 2048);
    stroke(bumpG, 'rgba(190,190,190,.55)', 1.6 * TW / 2048); stroke(rouG, 'rgb(96,96,96)', 1.6 * TW / 2048);
  }
  try { await document.fonts.load('500 40px "Jost"'); } catch (e) {}
  medallion();
  frostShell();
  const tex = (c, srgb) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return t; };
  const crkT = tex(crkC, false);
  const colT = tex(colC, true), bumpT = tex(bumpC), emT = tex(emC, true), metT = tex(metC), rouT = tex(rouC);
  const shellMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: colT, metalness: 1, metalnessMap: metT, roughness: 1, roughnessMap: rouT, bumpMap: bumpT, bumpScale: 1.1,
    clearcoat: 0.32, clearcoatRoughness: 0.38,   // faint satin sheen, not a mirror
    sheen: 0.6, sheenColor: new THREE.Color('#BCDBFF'), sheenRoughness: 0.65,   // soft cold bloom at grazing angles
    emissive: new THREE.Color(0.5, 0.78, 1.0), emissiveMap: emT, emissiveIntensity: 0, envMapIntensity: 0.85 });
  shellMat.onBeforeCompile = (shader) => {
    shader.uniforms.crackLineMap = { value: crkT };
    shader.uniforms.crackGlow = crackGlowU = { value: 0 };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <map_pars_fragment>', '#include <map_pars_fragment>\nuniform sampler2D crackLineMap;\nuniform float crackGlow;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float crackLine = smoothstep(0.12, 0.55, texture2D(crackLineMap, vMapUv).r);
        // fissure: a deep blue-black cut in the porcelain with a cold blue-white glow bleeding out of it, like a fracture in frozen glass
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.02, 0.045, 0.085), crackLine);
        totalEmissiveRadiance = mix(totalEmissiveRadiance, vec3(0.55, 0.82, 1.0) * (0.06 + 0.26 * crackGlow), crackLine * 0.9);`)
  };
  const innerMat = new THREE.MeshStandardMaterial({ color: 0xd9e9f7, roughness: 0.42, metalness: 0, emissive: 0x7fbcf0, emissiveIntensity: 0.22, side: THREE.DoubleSide });

  // ---- the egg ----
  const pivot = new THREE.Group(); pivot.position.y = floorY; scene.add(pivot);
  const egg = new THREE.Mesh(new THREE.LatheGeometry(prof(mobile ? 90 : 128), mobile ? 96 : 128), shellMat);
  egg.position.y = H / 2; egg.castShadow = true; pivot.add(egg);

  // ---- layout ----
  let W = 1, Hh = 1;
  function layout() {
    W = container.clientWidth || innerWidth; Hh = container.clientHeight || innerHeight; renderer.setSize(W, Hh, false); cv.style.width = W + 'px'; cv.style.height = Hh + 'px';
    camera.aspect = W / Hh; const needH = Math.max(H / 0.42, (0.9 / 0.66) / camera.aspect); const dist = (needH / 2) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    camera.position.set(0, 0.42, dist); camera.lookAt(0, -0.05 + (W < 700 ? 0.06 : 0), 0); camera.updateProjectionMatrix(); driftG.scale.setScalar(W < 700 ? 0.7 : 1);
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
    while (d < len) { ang += (Math.random() < 0.24 ? (Math.random() - 0.5) * 1.6 : (Math.random() - 0.5) * jitter * 0.25); const s = step * (0.8 + Math.random() * 0.6); const r = Math.max(0.02, atL(l).r);
      th += Math.cos(ang) * s / r; l += Math.sin(ang) * s; if (l < 0.03 || l > LEN - 0.03) break; d += s; pts.push([th, l]);
      if (depth < 1 && Math.random() < branches) walk(th, l, ang + (Math.random() < 0.5 ? 1 : -1) * (0.5 + Math.random() * 0.7), len * (0.25 + Math.random() * 0.35), step, jitter, branches * 0.5, out, depth + 1); }
    out.push({ pts, w: depth ? 0.6 : 1 }); return pts;
  }
  function drawCracks(list, crush) {
    for (const c of list) { const poly = path(c.pts);
      strokeAll(colG, poly, 'rgba(228,242,255,0.30)', 9 * c.w, 0); strokeAll(emG, poly, 'rgba(110,185,255,0.08)', 9 * c.w, 0); strokeAll(emG, poly, 'rgba(150,212,255,0.26)', 4 * c.w, 4, 'rgba(140,205,255,1)'); strokeAll(emG, poly, 'rgba(228,246,255,0.4)', 1.2 * c.w, 0);
      strokeAll(bumpG, poly, 'rgb(20,20,20)', 3 * c.w, 0); strokeAll(rouG, poly, 'rgb(230,230,230)', 3 * c.w, 0);
      strokeAll(crkG, poly, 'rgba(255,255,255,0.3)', 7 * c.w, 0); strokeAll(crkG, poly, '#fff', 3.6 * c.w, 0); }
    if (crush) { const [th, l, rr] = crush; const poly = path(Array.from({ length: 13 }, (_, i) => { const a = i / 12 * Math.PI * 2, rad = rr * (0.7 + Math.random() * 0.6), r = Math.max(0.05, atL(l).r); return [th + Math.cos(a) * rad / r, l + Math.sin(a) * rad]; }));
      strokeAll(colG, poly, 'rgba(228,242,255,0.4)', 6, 0); strokeAll(emG, poly, 'rgba(200,236,255,0.75)', 1.6, 6, 'rgba(140,205,255,1)'); strokeAll(bumpG, poly, 'rgb(30,30,30)', 2.4, 0); strokeAll(crkG, poly, 'rgba(255,255,255,0.6)', 3.4, 0); strokeAll(crkG, poly, '#fff', 1.8, 0); }
    [emT, bumpT, colT, rouT, crkT].forEach(t => t.needsUpdate = true);
  }
  let lastHit = null;
  function crack(hit, stage) { // stage 1..N
    lastHit = hit; const th = hit.uv.x * 2 * Math.PI, l = lAtV(hit.uv.y); const list = [];
    const n = 2 + stage; for (let i = 0; i < n; i++) walk(th, l, (i / n) * Math.PI * 2 + Math.random() * 0.8, 0.13 + stage * 0.05 + Math.random() * 0.07, 0.03, 0.3, 0.11, list);
    drawCracks(list, stage >= 2 ? [th, l, 0.02 + stage * 0.012] : null);
    emTarget = 0.8 + stage * 0.9; crackTarget = 0.35 + stage * 0.45;
    const p = hit.point.clone(); const nrm = p.clone().setY(p.y * 0.6).normalize(); crackLight.position.copy(egg.localToWorld(p.add(nrm.multiplyScalar(0.22))));
    wob.vz += -hit.side * (1.4 + stage * 0.5); wob.vx += 0.6;
  }

  // ---- particles: a glittering burst of ice dust ----
  let burst = null;
  const dotC = document.createElement('canvas'); dotC.width = dotC.height = 64; { const g = dotC.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.35, 'rgba(210,235,255,.6)'); gr.addColorStop(1, 'rgba(180,220,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }
  const dotT = new THREE.CanvasTexture(dotC);
  function spawnBurst(origin, n, speed) {
    if (burst) { scene.remove(burst); burst.geometry.dispose(); }
    const pos = new Float32Array(n * 3), vel = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { pos[i * 3] = origin.x; pos[i * 3 + 1] = origin.y; pos[i * 3 + 2] = origin.z;
      const a = Math.random() * Math.PI * 2, b = Math.acos(2 * Math.random() - 1), sp = speed * (0.25 + Math.random() * 0.85);
      vel[i * 3] = Math.sin(b) * Math.cos(a) * sp; vel[i * 3 + 1] = Math.abs(Math.cos(b)) * sp * 0.9 + 0.3; vel[i * 3 + 2] = Math.sin(b) * Math.sin(a) * sp; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    burst = new THREE.Points(geo, new THREE.PointsMaterial({ map: dotT, size: 0.05, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xd2e8ff, sizeAttenuation: true }));
    burst.userData = { vel, t: 0 }; burst.frustumCulled = false; scene.add(burst);
  }
  function stepBurst(dt) {
    if (!burst) return; const u = burst.userData, p = burst.geometry.attributes.position; u.t += dt;
    for (let i = 0; i < p.count; i++) { u.vel[i * 3 + 1] -= 1.1 * dt; for (let k = 0; k < 3; k++) { p.array[i * 3 + k] += u.vel[i * 3 + k] * dt; u.vel[i * 3 + k] *= 1 - dt * 0.9; } }
    p.needsUpdate = true; burst.material.opacity = Math.max(0, 1 - u.t * 0.6); if (u.t > 1.8) { scene.remove(burst); burst.geometry.dispose(); burst = null; }
  }

  // ---- experimental (?exp=1): the egg is sealed in ice, and you have to break it first ----
  let iceMesh = null, iceG = null, iceT = null; const iceFrags = [];
  if (ice) {
    const [iceC, g] = mk(); iceG = g; g.clearRect(0, 0, TW, TH);
    g.fillStyle = 'rgba(170,210,250,.26)'; g.fillRect(0, 0, TW, TH);
    for (let i = 0; i < 420; i++) { const y = TH * (0.2 + Math.random() * 0.8), r = 14 + Math.random() * 90; g.fillStyle = `rgba(235,245,255,${Math.random() * 0.10})`; g.beginPath(); g.ellipse(Math.random() * TW, y, r * 1.6, r, 0, 0, 7); g.fill(); }
    for (let i = 0; i < 1500; i++) { g.strokeStyle = `rgba(255,255,255,${0.08 + Math.random() * 0.22})`; g.lineWidth = 1; g.beginPath(); g.arc(Math.random() * TW, Math.random() * TH, 1 + Math.random() * 3.5, 0, 7); g.stroke(); }
    iceT = new THREE.CanvasTexture(iceC); iceT.colorSpace = THREE.SRGBColorSpace; iceT.anisotropy = 4;
    const bC = document.createElement('canvas'); bC.width = 256; bC.height = 128; { const bg = bC.getContext('2d'); const id = bg.createImageData(256, 128); for (let i = 0; i < id.data.length; i += 4) { const n = 128 + (Math.random() - .5) * 90; id.data[i] = id.data[i + 1] = id.data[i + 2] = n; id.data[i + 3] = 255; } bg.putImageData(id, 0, 0); }
    const bT = new THREE.CanvasTexture(bC); bT.wrapS = bT.wrapT = THREE.RepeatWrapping; bT.repeat.set(6, 4);
    iceMesh = new THREE.Mesh(new THREE.LatheGeometry(prof(mobile ? 70 : 100), mobile ? 72 : 100), new THREE.MeshPhysicalMaterial({ color: 0xcfe6ff, map: iceT, transparent: true, roughness: 0.07, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04, bumpMap: bT, bumpScale: 0.7, envMapIntensity: 2.6, depthWrite: false, side: THREE.DoubleSide, emissive: 0x2c5f98, emissiveIntensity: 0.35 }));
    iceMesh.scale.setScalar(1.13); iceMesh.renderOrder = 2; egg.add(iceMesh);
  }
  function crackIce(hit, stage) {
    if (!iceMesh) return; const th = hit.uv.x * 2 * Math.PI, l = lAtV(hit.uv.y), list = [];
    const n = 4 + stage * 2; for (let i = 0; i < n; i++) walk(th, l, (i / n) * Math.PI * 2 + Math.random() * 0.6, 0.16 + stage * 0.1 + Math.random() * 0.08, 0.034, 0.3, 0.16, list);
    for (const c of list) { const poly = path(c.pts); strokeAll(iceG, poly, 'rgba(225,242,255,.38)', 26 * c.w, 0); strokeAll(iceG, poly, 'rgba(190,225,255,.55)', 11 * c.w, 0); strokeAll(iceG, poly, 'rgba(255,255,255,1)', 4.6 * c.w, 0); }
    iceT.needsUpdate = true; wob.vz += -hit.side * (1.2 + stage * 0.6); wob.vx += 0.5;
    const w = egg.localToWorld(hit.point.clone()); spawnBurst(w, 26, 0.9);
  }
  function shatterIce(hit) {
    if (!iceMesh) return; const wp = new THREE.Vector3(), q0 = egg.getWorldQuaternion(new THREE.Quaternion()), P = prof(20);
    egg.remove(iceMesh); iceMesh.geometry.dispose(); iceMesh = null;
    const mat = new THREE.MeshPhysicalMaterial({ color: 0xd4eaff, roughness: 0.08, metalness: 0, clearcoat: 1, transparent: true, opacity: 0.62, envMapIntensity: 2.4, emissive: 0x2c5f98, emissiveIntensity: 0.3 });
    const geo = new THREE.IcosahedronGeometry(1, 0);
    for (let i = 0; i < (mobile ? 30 : 46); i++) {
      const a = Math.random() * Math.PI * 2, pp = P[1 + ((Math.random() * (P.length - 2)) | 0)], sz = 0.025 + Math.random() * 0.075;
      const m = new THREE.Mesh(geo, mat); m.scale.set(sz * (1.0 + Math.random() * 0.9), sz * (0.22 + Math.random() * 0.25), sz * (0.55 + Math.random() * 0.5));
      wp.set(Math.cos(a) * pp.x * 1.13, pp.y * 1.13 + H / 2, Math.sin(a) * pp.x * 1.13).applyQuaternion(q0); m.position.copy(wp).add(pivot.position); m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); m.castShadow = true; scene.add(m);
      const out = new THREE.Vector3(wp.x, wp.y - 0.1, wp.z).normalize(), sp = 0.7 + Math.random() * 1.6;
      iceFrags.push({ m, vel: new THREE.Vector3(out.x * sp, 0.9 + Math.random() * 1.5, out.z * sp), w: new THREE.Vector3((Math.random() - .5) * 12, (Math.random() - .5) * 12, (Math.random() - .5) * 12), r: sz, rest: false }); }
    spawnBurst(new THREE.Vector3(0, floorY + H * 0.5, 0), 140, 2.2); wob.vz += 2.2; contact.material.opacity = 1;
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
    const fc = document.createElement('canvas'); fc.width = fc.height = 256; const fg = fc.getContext('2d'); const gr = fg.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, 'rgba(240,250,255,1)'); gr.addColorStop(.25, 'rgba(150,205,255,.55)'); gr.addColorStop(1, 'rgba(90,160,240,0)'); fg.fillStyle = gr; fg.fillRect(0, 0, 256, 256);
    flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(fc), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); flash.position.set(0, 0, 0); flash.scale.setScalar(0.3); scene.add(flash);
    coreLight.position.set(0, 0, 0); coreLight.intensity = 30; crackLight.intensity = 0;
    spawnBurst(new THREE.Vector3(0, floorY + H * 0.45, 0), 90, 1.6);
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
    stepBurst(dt);
    for (const f of iceFrags) { if (f.rest) continue; f.vel.y -= 5.2 * dt; f.m.position.addScaledVector(f.vel, dt); q.setFromEuler(e3.set(f.w.x * dt, f.w.y * dt, f.w.z * dt)); f.m.quaternion.premultiply(q);
      const lim = floorY + Math.max(0.006, f.r * 0.5); if (f.m.position.y < lim) { f.m.position.y = lim; f.vel.y *= -0.3; f.vel.x *= 0.7; f.vel.z *= 0.7; f.w.multiplyScalar(0.5); if (Math.abs(f.vel.y) < 0.12 && f.vel.length() < 0.15) f.rest = true; } }
    renderer.render(scene, camera);
  }
  raf = requestAnimationFrame(frame);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(raf); } else if (running) { last = performance.now(); raf = requestAnimationFrame(frame); } });

  return {
    kind: '3d', hitTest, crack, hatch, crackIce, shatterIce, hasIce: () => !!iceMesh,
    rect() { const p = new THREE.Vector3(); const pr = (x, y, z) => { p.set(x, y, z).project(camera); return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * Hh]; }; const [cx, top] = pr(0, floorY + H, 0), [, bot] = pr(0, floorY, 0); return { cx, top, bottom: bot, h: bot - top }; },
    nudge() { wob.vz += (Math.random() < .5 ? -1 : 1) * 0.8; },
    stop() { running = false; cancelAnimationFrame(raf); removeEventListener('resize', layout); renderer.dispose(); pm.dispose(); },
    canvas: cv,
  };
}
