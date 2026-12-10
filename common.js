/* r-egg.com prototypes v2 — shared: config, noir sound design, voice clips, monogram */
(function () {
  // ---- Edit me. The name is the only content. ----
  const CONFIG = {
    name: 'Areg',
    syllables: ['ah', 'REG'],      // shown on screen (caps = stressed)
    say: 'ah-REG',
    // speechSynthesis fallback spellings (used only when no audio/*.wav is present)
    speak: { ah: 'ah', reg: 'regg', areg: 'ah-regg' },
    // Drop recordings from record.html into /audio with exactly these names.
    audio: { ah: 'audio/ah.wav', reg: 'audio/reg.wav', areg: 'audio/areg.wav' },
  };

  // atmosphere: ground mist, frost creeping in at the edges, vignette, fine grain
  function atmosphere() {
    const mk = (c, html) => { const d = document.createElement('div'); d.className = c; d.setAttribute('aria-hidden', 'true'); if (html) d.innerHTML = html; document.body.appendChild(d); };
    mk('mist', '<i></i><i></i>'); mk('frost'); mk('vignette'); mk('grain');
  }
  if (document.body) atmosphere(); else document.addEventListener('DOMContentLoaded', atmosphere);

  // ---- Sound: low, dark, reverberant. Silent until the first gesture. ----
  let ac = null, master = null, rev = null, muted = false, droneOn = false, droneNodes = null;
  function impulse(sec, decay) {
    const n = ac.sampleRate * sec, b = ac.createBuffer(2, n, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay); }
    return b;
  }
  function ensureAudio() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
      ac = new AC();
      const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
      master = ac.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(comp); comp.connect(ac.destination);
      rev = ac.createConvolver(); rev.buffer = impulse(3.2, 2.6); const rg = ac.createGain(); rg.gain.value = 0.55; rev.connect(rg); rg.connect(master);
      decodeClips();
    }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }
  ['pointerdown', 'touchstart', 'keydown'].forEach(ev => window.addEventListener(ev, ensureAudio, { passive: true }));
  const noiseBuf = (dur) => { const b = ac.createBuffer(1, Math.max(1, ac.sampleRate * dur), ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; };
  function env(g, t, a, peak, dcy) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dcy); }
  function route(node, wet = 0.4) { node.connect(master); if (wet > 0) { const s = ac.createGain(); s.gain.value = wet; node.connect(s); s.connect(rev); } }
  const ok = () => ensureAudio() && !muted;

  const SFX = {
    get muted() { return muted; },
    set muted(v) { muted = v; if (master) master.gain.setTargetAtTime(v ? 0 : 0.8, ac.currentTime, 0.05); },
    drone(on = true) {
      if (!ensureAudio()) return;
      if (on && !droneOn) {
        droneOn = true; const t = ac.currentTime; const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.07, t + 4);
        const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 180; f.Q.value = 5;
        const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 70; lfo.connect(lg); lg.connect(f.frequency);
        const os = [[55, 'sawtooth'], [55.4, 'sawtooth'], [82.4, 'sine'], [27.5, 'sine']].map(([fr, ty]) => { const o = ac.createOscillator(); o.type = ty; o.frequency.value = fr; o.connect(f); o.start(); return o; });
        lfo.start(); f.connect(g); route(g, 0.3); droneNodes = { g, os, lfo };
      } else if (!on && droneOn) { droneOn = false; const { g, os, lfo } = droneNodes; g.gain.setTargetAtTime(0.0001, ac.currentTime, 0.6); setTimeout(() => { os.forEach(o => o.stop()); lfo.stop(); }, 2500); }
    },
    thud(v = 1) {
      if (!ok()) return; const t = ac.currentTime; const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine';
      o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.35); env(g, t, 0.004, 0.7 * v, 0.45); o.connect(g); route(g, 0.25); o.start(t); o.stop(t + 0.6);
      const s = ac.createBufferSource(); s.buffer = noiseBuf(0.12); const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500; const g2 = ac.createGain(); env(g2, t, 0.002, 0.5 * v, 0.1); s.connect(f); f.connect(g2); route(g2, 0.2); s.start(t);
    },
    tick(p = 1) {
      if (!ok()) return; const t = ac.currentTime; const s = ac.createBufferSource(); s.buffer = noiseBuf(0.03);
      const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = (1800 + Math.random() * 1400) * p; f.Q.value = 5; const g = ac.createGain(); env(g, t, 0.001, 0.22, 0.03); s.connect(f); f.connect(g); route(g, 0.35); s.start(t);
    },
    crack(big = 1) {
      if (!ok()) return; const t = ac.currentTime; const n = 5 + Math.round(7 * big);
      for (let i = 0; i < n; i++) { const tt = t + i * (0.01 + Math.random() * 0.03); const s = ac.createBufferSource(); s.buffer = noiseBuf(0.05);
        const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900 + Math.random() * 3800; f.Q.value = 3 + Math.random() * 5; const g = ac.createGain(); env(g, tt, 0.001, 0.2 + 0.25 * Math.random(), 0.04 + Math.random() * 0.07); s.connect(f); f.connect(g); route(g, 0.5); s.start(tt); }
      this.thud(0.7 * big);
    },
    gong(f = 98, v = 1) {
      if (!ok()) return; const t = ac.currentTime;
      [[1, 1], [2.76, .55], [5.4, .32], [8.93, .18], [1.5, .3]].forEach(([r, a], i) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = f * r * (1 + (Math.random() - .5) * .004);
        env(g, t, 0.01 + i * 0.004, 0.16 * a * v, 3.2 - i * 0.35); o.connect(g); route(g, 0.7); o.start(t); o.stop(t + 3.6); });
    },
    swell(dur = 1.2, up = true) {
      if (!ok()) return; const t = ac.currentTime; const s = ac.createBufferSource(); s.buffer = noiseBuf(dur + .3);
      const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.4; f.frequency.setValueAtTime(up ? 200 : 3000, t); f.frequency.exponentialRampToValueAtTime(up ? 3200 : 180, t + dur);
      const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + dur * (up ? .95 : .15)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + .25); s.connect(f); f.connect(g); route(g, 0.5); s.start(t);
    },
    boom() {
      if (!ok()) return; const t = ac.currentTime; const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(27, t + 1.4);
      env(g, t, 0.01, 0.95, 1.6); o.connect(g); route(g, 0.4); o.start(t); o.stop(t + 2); this.crack(1.6); this.gong(73, 1.2);
    },
    shimmer(notes = [0, 7, 12, 19]) { // glints
      if (!ok()) return; const t = ac.currentTime;
      notes.forEach((n, i) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = 880 * Math.pow(2, n / 12); env(g, t + i * 0.16, 0.01, 0.07, 2.2); o.connect(g); route(g, 0.9); o.start(t + i * 0.16); o.stop(t + i * 0.16 + 2.4); });
    },
    clink(p = 1) { // coin
      if (!ok()) return; const t = ac.currentTime;
      [[3140, 1], [4720, .6], [6310, .35]].forEach(([fr, a]) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = fr * p * (1 + (Math.random() - .5) * .02); env(g, t, 0.001, 0.07 * a, 0.35); o.connect(g); route(g, 0.5); o.start(t); o.stop(t + 0.5); });
    },
    splat() {
      if (!ok()) return; const t = ac.currentTime; this.thud(1.1);
      const s = ac.createBufferSource(); s.buffer = noiseBuf(0.4); const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(2200, t); f.frequency.exponentialRampToValueAtTime(160, t + 0.3);
      const g = ac.createGain(); env(g, t, 0.003, 0.45, 0.3); s.connect(f); f.connect(g); route(g, 0.45); s.start(t); this.crack(.5);
    },
    fall() { this.swell(0.55, false); },
    blip(n = 0) { if (!ok()) return; const t = ac.currentTime; const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = 220 * Math.pow(2, n / 12); env(g, t, 0.004, 0.1, 0.5); o.connect(g); route(g, 0.6); o.start(t); o.stop(t + 0.7); },
  };

  // ---- Voice: audio/ah.wav, reg.wav, areg.wav if present, else speechSynthesis ----
  const clips = { raw: {}, buf: {}, decoded: false, probed: false, found: [] };
  let probeDone, decodeDone; const probeP = new Promise(r => probeDone = r); const decodeP = new Promise(r => decodeDone = r);
  (async function probe() {
    try {
      const r = await fetch(CONFIG.audio.areg, { cache: 'no-cache' }); // one probe: if the full name is missing we assume the folder is empty (one 404 at most)
      if (r.ok && !/text\/html/.test(r.headers.get('content-type') || '')) {
        clips.raw.areg = await r.arrayBuffer();
        await Promise.all(['ah', 'reg'].map(async k => { try { const x = await fetch(CONFIG.audio[k], { cache: 'no-cache' }); if (x.ok && !/text\/html/.test(x.headers.get('content-type') || '')) clips.raw[k] = await x.arrayBuffer(); } catch (e) {} }));
      }
    } catch (e) {}
    clips.probed = true; probeDone(); if (ac) decodeClips();
  })();
  function decodeClips() {
    if (!ac || !clips.probed || clips.decoded) return; clips.decoded = true;
    Promise.all(Object.keys(clips.raw).map(k => new Promise(res => { const ab = clips.raw[k].slice(0);
      try { const p = ac.decodeAudioData(ab, b => { clips.buf[k] = b; clips.found.push(k); res(); }, () => res()); if (p && p.catch) p.catch(() => res()); } catch (e) { res(); } }))).then(decodeDone);
  }
  async function clipsReady() { ensureAudio(); await probeP; decodeClips(); if (Object.keys(clips.raw).length) await Promise.race([decodeP, new Promise(r => setTimeout(r, 1500))]); }
  let voiceSyn = null;
  function pickVoice() { if (!('speechSynthesis' in window)) return; const vs = speechSynthesis.getVoices(); voiceSyn = vs.find(v => /en[-_](GB|US)/i.test(v.lang) && /Daniel|Alex|Google UK English Male|Arthur|Guy|Ryan|Fred/i.test(v.name)) || vs.find(v => /^en/i.test(v.lang)) || null; }
  if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
  function speakSyn(key, onend) {
    if (!('speechSynthesis' in window)) { onend && setTimeout(onend, 500); return; }
    try { const u = new SpeechSynthesisUtterance(CONFIG.speak[key] || key); if (voiceSyn) u.voice = voiceSyn; u.rate = 0.75; u.pitch = 0.75; if (onend) { u.onend = onend; u.onerror = onend; } speechSynthesis.speak(u); } catch (e) { onend && onend(); }
  }
  // Polyphonic voice playback. Many can overlap (chorus); oldest is faded out past MAX_VOICES.
  const live = []; const MAX_VOICES = 7;
  function voice(key, { rate = 1, pan = 0, gain = 1, when = 0, wet = 0.18, fallback = false } = {}) {
    if (muted || !ensureAudio()) return null;
    const b = clips.buf[key];
    if (!b) { if (fallback) { try { speechSynthesis.cancel(); } catch (e) {} speakSyn(key); } return null; }
    const s = ac.createBufferSource(); s.buffer = b; s.playbackRate.value = rate;
    const g = ac.createGain(); g.gain.value = gain; s.connect(g); let out = g;
    if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); out = p; }
    route(out, wet); const t = ac.currentTime + Math.max(0, when); s.start(t);
    const v = { s, g, end: t + b.duration / rate }; live.push(v);
    s.onended = () => { const i = live.indexOf(v); if (i >= 0) live.splice(i, 1); };
    while (live.length > MAX_VOICES) { const o = live.shift(); try { o.g.gain.setTargetAtTime(0.0001, ac.currentTime, 0.025); o.s.stop(ac.currentTime + 0.12); } catch (e) {} }
    return v;
  }
  function say(key) { return voice(key, { fallback: true }); }
  // Play clips strictly one after another (scheduled on the audio clock, after the context is running).
  let seqToken = 0, seqVoices = [];
  async function sequence(keys, { gap = 0.3, onStep } = {}) {
    const my = ++seqToken; seqVoices.forEach(v => { try { v.g.gain.setTargetAtTime(0.0001, ac.currentTime, 0.02); v.s.stop(ac.currentTime + 0.08); } catch (e) {} }); seqVoices = [];
    if (!ensureAudio()) return;
    if (ac.state !== 'running') { try { await ac.resume(); } catch (e) {} }
    await clipsReady(); if (my !== seqToken) return;
    if (keys.every(k => clips.buf[k]) && !muted) {
      let t = ac.currentTime + 0.06;
      keys.forEach((k, i) => { const b = clips.buf[k]; const v = voice(k, { when: t - ac.currentTime }); if (v) seqVoices.push(v); const at = (t - ac.currentTime) * 1000; setTimeout(() => { if (my === seqToken) onStep && onStep(i, k); }, at); t += b.duration + gap; });
      await new Promise(r => setTimeout(r, (t - ac.currentTime) * 1000));
    } else if (!muted) {
      try { speechSynthesis.cancel(); } catch (e) {}
      for (let i = 0; i < keys.length; i++) { if (my !== seqToken) return; onStep && onStep(i, keys[i]); await new Promise(r => speakSyn(keys[i], r)); await new Promise(r => setTimeout(r, gap * 1000)); }
    }
    if (my === seqToken) onStep && onStep(-1, null);
  }

  // ---- Springs ----
  class Spring {
    constructor(v = 0, { k = 170, c = 14 } = {}) { this.x = v; this.v = 0; this.t = v; this.k = k; this.c = c; }
    step(dt) { const a = -this.k * (this.x - this.t) - this.c * this.v; this.v += a * dt; this.x += this.v * dt; return this.x; }
  }

  // ---- Pewter roundel monogram (the R): a silver bezel with fine tick marks ----
  let mid = 0;
  function monogram({ size = 64 } = {}) {
    const id = 'm' + (mid++);
    let ticks = ''; for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2, r0 = i % 4 === 0 ? 38.2 : 40, r1 = 43.2; ticks += `<line x1="${50 + Math.cos(a) * r0}" y1="${50 + Math.sin(a) * r0}" x2="${50 + Math.cos(a) * r1}" y2="${50 + Math.sin(a) * r1}" stroke="url(#${id}g)" stroke-width="${i % 4 === 0 ? .9 : .5}" opacity=".85"/>`; }
    return `<svg class="monogram" viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true">
      <defs>
        <linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".35" stop-color="#BBD3EA"/><stop offset=".65" stop-color="#6F88A3"/><stop offset="1" stop-color="#DCEBF8"/></linearGradient>
        <radialGradient id="${id}f" cx="38%" cy="30%" r="85%"><stop offset="0" stop-color="#1D3556"/><stop offset=".6" stop-color="#0B1830"/><stop offset="1" stop-color="#040A16"/></radialGradient>
      </defs>
      <circle cx="50" cy="50" r="48.5" fill="url(#${id}f)" stroke="url(#${id}g)" stroke-width="2.2"/>
      <circle cx="50" cy="50" r="45.2" fill="none" stroke="url(#${id}g)" stroke-width=".5" opacity=".8"/>
      ${ticks}
      <text x="50.8" y="67.6" text-anchor="middle" font-family="'Jost','Avenir Next',Futura,'Century Gothic',sans-serif" font-weight="400" font-size="46" fill="#000" opacity=".6">R</text>
      <text x="50" y="66.8" text-anchor="middle" font-family="'Jost','Avenir Next',Futura,'Century Gothic',sans-serif" font-weight="400" font-size="46" fill="url(#${id}g)">R</text>
    </svg>`;
  }

  window.REGG = { CONFIG, SFX, say, voice, sequence, clipsReady, Spring, monogram, ensureAudio, clips, get ac() { return ac; } };
})();
