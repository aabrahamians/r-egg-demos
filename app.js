// R–egg: one experience. Obsidian egg -> name -> cinematic hand-off -> Egg Drop poster.
import { createEgg2D } from './egg2d.js';
import { createDrop } from './drop.js';
const { CONFIG, SFX, say, sequence, monogram } = window.REGG;
const $ = id => document.getElementById(id);
const ease = 'cubic-bezier(.2,.7,.2,1)', easeIO = 'cubic-bezier(.65,0,.25,1)';
const T = window.__regg = { phase: 'egg', kind: null };
const track = (n, p) => { try { window.REGG_A && window.REGG_A.track(n, p); } catch (e) {} };
const vib = p => { if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(p); };

// ---------- poster words (split for shattering) ----------
function split(el) {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach(n => { if (!n.nodeValue.trim()) return; const frag = document.createDocumentFragment();
    n.nodeValue.split(/(\s+)/).forEach(tok => { if (!tok) return; if (/^\s+$/.test(tok)) frag.appendChild(document.createTextNode(tok)); else { const s = document.createElement('span'); s.className = 'w'; s.textContent = tok; frag.appendChild(s); } });
    n.parentNode.replaceChild(frag, n); });
}
document.querySelectorAll('[data-break]').forEach(split);
const words = [...$('page').querySelectorAll('.w')];

// ---------- sound toggles ----------
const syncMute = () => ['mute', 'mute2'].forEach(id => $(id).textContent = SFX.muted ? 'Sound off' : 'Sound on');
['mute', 'mute2'].forEach(id => $(id).addEventListener('click', e => { e.stopPropagation(); SFX.muted = !SFX.muted; syncMute(); track('sound_toggle', { sound_state: SFX.muted ? 'off' : 'on', where: T.phase }); }));

// ---------- snow (and, behind ?exp=1, the blizzard + aurora variant) ----------
const params = new URLSearchParams(location.search);
// Winter-ice (aurora, blizzard, ice-sealed egg) is the default. ?calm=1 shows the calmer winter look; ?exp=1 is kept as an alias of the default.
const ICE = !(params.get('calm') === '1' && params.get('exp') !== '1');
const snow = window.REGG_SNOW ? window.REGG_SNOW.create($('snow'), ICE ? { density: 5.2, wind: 85 } : {}) : { alpha: 1 };
if (ICE && window.REGG_SNOW && window.REGG_SNOW.aurora) { document.body.classList.add('ice'); window.REGG_SNOW.aurora($('aurora')); }

// ---------- the egg (3D if possible, 2D otherwise) ----------
let egg = null; const box = $('eggbox');
const mobile = matchMedia('(pointer:coarse)').matches || innerWidth < 700;
function webglOK() { try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; } }
async function initEgg() {
  if (!params.has('2d') && webglOK()) {
    try { const m = await Promise.race([import('./egg3d.js'), new Promise((_, rej) => setTimeout(() => rej(new Error('three.js load timeout')), 12000))]); egg = await m.createEgg3D(box, { mobile, ice: ICE }); }
    catch (err) { console.warn('[r-egg] 3D egg unavailable, using 2D:', err && err.message); box.innerHTML = ''; egg = null; }
  }
  if (!egg) egg = createEgg2D(box, { ice: ICE });
  T.kind = egg.kind; track('renderer', { renderer: egg.kind === '3d' || egg.kind === 'webgl' ? '3d' : '2d', html_in_canvas: !!(window.CanvasRenderingContext2D && (CanvasRenderingContext2D.prototype.drawElementImage || 'layoutSubtree' in HTMLCanvasElement.prototype)), is_mobile: mobile, forced_2d: params.has('2d') }); $('loading').style.opacity = 0; placeBubble();
}
const bubble = $('bubble'); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => placeBubble());
function placeBubble() { if (!egg) return; const r = egg.rect(); const bh = bubble.offsetHeight || 170; let top = r.top - bh - 26; top = Math.max(innerWidth < 700 ? 58 : 70, top); bubble.style.top = top + 'px'; }
addEventListener('resize', () => setTimeout(placeBubble, 60));

// ---------- trainer ----------
const N = CONFIG.syllables.length, KEYS = ['ah', 'reg', 'areg'];
const pipsEl = $('pips'); pipsEl.innerHTML = CONFIG.syllables.map(s => `<span class="pip">${s}</span>`).join('') + `<span class="pip">${CONFIG.say}</span>`; const pips = [...pipsEl.children];
$('mono').innerHTML = monogram({ size: 64 });
$('nm').innerHTML = CONFIG.name.split('').map(c => `<span class="ice-text">${c}</span>`).join('');
let stage = 0, hatched = false, tapCount = 0;
function reveal(text, sub, stress) {
  bubble.innerHTML = `<b class="ice-text">${text}</b><small>${sub}</small>`; placeBubble();
  bubble.animate([{ opacity: 0, filter: 'blur(18px)', transform: 'translateY(14px)' }, { opacity: 1, filter: 'blur(0)', transform: 'none' }], { duration: 1500, easing: ease, fill: 'forwards' });
  bubble.querySelector('b').animate([{ letterSpacing: '.5em' }, { letterSpacing: stress ? '-.02em' : '.0em' }], { duration: 1700, easing: ease, fill: 'forwards' });
}
function syllable(i) {
  pips.forEach((p, k) => p.classList.toggle('lit', k <= i));
  reveal(i < N ? CONFIG.syllables[i] : CONFIG.say, i === 0 ? 'the first breath' : i === 1 ? 'the weight lands here' : 'the name', i === 1);
  setTimeout(() => say(KEYS[i]), 260); track('syllable_play', { syllable: KEYS[i], via: 'egg' });
  if (i === 0) SFX.gong(92, .8); if (i === 1) SFX.gong(110, 1); if (i === 2) { SFX.gong(82, 1.1); setTimeout(() => SFX.shimmer(), 500); }
}
let iceTaps = 0;
function tap(x, y) {
  if (T.phase !== 'egg' || !egg || hatched) return; SFX.drone(true);
  const hit = egg.hitTest(x, y);
  if (!hit) { egg.nudge(); SFX.tick(.6); return; }
  $('hint').style.opacity = 0;
  if (egg.hasIce && egg.hasIce()) { // ?exp=1: the egg is sealed in ice; three taps to break it (does not count as a trainer tap)
    iceTaps++; track('ice_crack', { stage: iceTaps }); vib(18 + iceTaps * 8);
    if (iceTaps < 3) { egg.crackIce(hit, iceTaps); SFX.tick(.9 + iceTaps * .1); SFX.crack(.35 + iceTaps * .15); } else { egg.shatterIce(hit); SFX.boom(); setTimeout(() => SFX.shimmer([0, 7, 12, 19]), 200); }
    return;
  }
  vib(14 + stage * 10); tapCount++; track('trainer_egg_click', { tap_count: tapCount });
  if (stage < N + 1) { track('egg_crack', { stage: stage + 1 }); egg.crack(hit, stage + 1); SFX.crack(.6 + stage * .3); syllable(stage); stage++;
    if (stage === N + 1) setTimeout(() => { if (hatched) return; $('hintp').textContent = 'Once more.'; $('hint').style.opacity = 1; $('mic').style.display = 'none'; }, 1800); }
  else hatch(hit);
}
function hatch(hit) {
  hatched = true; T.phase = 'hatch'; track('egg_hatch', { tap_count: tapCount }); egg.hatch(hit); SFX.boom(); setTimeout(() => SFX.shimmer([0, 5, 12, 17, 24]), 300); say('areg'); vib([30, 50, 40]);
  pipsEl.style.opacity = 0; $('hint').style.opacity = 0; $('cone').style.opacity = .2;
  bubble.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, fill: 'forwards' });
  setTimeout(showHome, 2000);
}
box.addEventListener('pointerdown', e => tap(e.clientX, e.clientY));
box.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); const r = egg && egg.rect(); if (r) tap(r.cx, (r.top + r.bottom) / 2); } });

let autoT = 0, playing = false;
function fade(el, delay, dur = 1400) { return el.animate([{ opacity: 0, transform: 'translateY(10px)', filter: 'blur(8px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }], { duration: dur, delay, easing: ease, fill: 'forwards' }); }
function showHome() {
  T.phase = 'reveal'; const home = $('home'); home.classList.add('on'); box.style.opacity = .55;
  fade($('mono'), 0); $('nm').style.opacity = 1;
  [...document.querySelectorAll('#nm span')].forEach((s, i) => { s.animate([{ opacity: 0, filter: 'blur(16px)', transform: 'translateY(24px) scale(1.15)' }, { opacity: 1, filter: 'blur(0)', transform: 'none' }], { duration: 1500, delay: 350 + i * 260, easing: ease, fill: 'forwards' }); setTimeout(() => SFX.blip(i * 3 - 12), 350 + i * 260); });
  [...home.querySelectorAll('.rule,.say,.alias')].forEach((el, i) => fade(el, 1700 + i * 350));
  setTimeout(() => { $('skip').classList.add('on'); armAuto(); }, 3600);
}
function armAuto(ms = 2600) { clearTimeout(autoT); if (params.has('hold')) return; autoT = setTimeout(() => { if (!playing) toDrop(); else armAuto(1200); }, ms); }

// play buttons: ah ... REG ... areg, one at a time, highlighting as each sounds
async function playName(map, btn) {
  const all = [...new Set(Object.values(map).flat())]; playing = true; btn && btn.classList.add('playing');
  T.seqLog = []; await sequence(KEYS, { gap: .34, onStep: (i, k) => { T.seqLog.push([Math.round(performance.now()), k]); if (i >= 0) track('syllable_play', { syllable: k, via: btn === sayBtn ? 'say_button' : 'play_button' }); all.forEach(e => e.classList.remove('on')); if (i >= 0) map[k].forEach(e => e.classList.add('on')); } });
  playing = false; btn && btn.classList.remove('playing');
}
const sayBtn = $('sayBtn'), sEm = sayBtn.querySelector('em'), sSt = sayBtn.querySelector('strong');
sayBtn.addEventListener('click', e => { e.stopPropagation(); clearTimeout(autoT); playName({ ah: [sEm], reg: [sSt], areg: [sEm, sSt] }, sayBtn).then(() => { if (T.phase === 'reveal') armAuto(1800); }); });
$('home').addEventListener('pointerdown', e => { if (T.phase === 'reveal' && !e.target.closest('button') && $('skip').classList.contains('on')) toDrop(); });
$('skip').addEventListener('click', () => toDrop());

// ---------- the hand-off ----------
let drop = null;
function toDrop() {
  if (T.phase !== 'reveal') return; T.phase = 'transition'; clearTimeout(autoT); $('skip').classList.remove('on');
  const page = $('page'); page.classList.add('on');
  const home = $('home'), nm = $('nm'), eqW = [...$('eq').querySelectorAll('.w')], target = eqW[eqW.length - 1];
  SFX.swell(1.6, false); setTimeout(() => SFX.gong(73, .7), 1250);
  box.classList.add('out'); $('cone').style.opacity = 0; $('hdr').style.opacity = 0; $('hdr').style.pointerEvents = 'none';
  $('bgDrop').style.opacity = 1; $('bgEgg').style.opacity = 0; snow.alpha = .85;
  [...home.querySelectorAll('.mono,.rule,.say,.alias')].forEach(el => el.animate([{ opacity: 1, filter: 'blur(0)' }, { opacity: 0, filter: 'blur(10px)', transform: 'translateY(-8px)' }], { duration: 700, easing: ease, fill: 'forwards' }));
  // FLIP the name into the poster's "= Areg"
  const a = nm.getBoundingClientRect(), b = target.getBoundingClientRect(); const s = b.height / a.height * 1.0;
  const dx = b.left - a.left - (b.width - a.width * s) * 0 , dy = b.top - a.top;
  nm.animate([{ transform: 'none', filter: 'blur(0)' }, { transform: `translate(${dx}px,${dy}px) scale(${s})`, filter: 'blur(.4px)' }], { duration: 1500, delay: 450, easing: easeIO, fill: 'forwards' });
  setTimeout(() => {
    // crossfade frost -> ice blue
    $('eq').style.opacity = 1;
    $('eq').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, easing: ease, fill: 'forwards' });
    nm.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 700, easing: ease, fill: 'forwards' });
    posterIn();
  }, 1900);
}
function posterIn() {
  const nav = $('navtop');
  nav.style.setProperty('--rule', 0); let st = performance.now(); (function rl(now) { const k = Math.min(1, (now - st) / 1100); nav.style.setProperty('--rule', (1 - Math.pow(1 - k, 3)).toFixed(3)); if (k < 1) requestAnimationFrame(rl); })(st);
  const items = [...$('page').querySelectorAll('[data-in]')].filter(el => el.id !== 'eq');
  items.forEach((el, i) => { const strip = el.classList.contains('strip'); const dir = strip ? (i % 2 ? 60 : -60) : 0;
    el.animate([{ opacity: 0, filter: 'blur(14px)', transform: `translate(${dir}px,${strip ? 0 : 18}px)` }, { opacity: 1, filter: 'blur(0)', transform: 'none' }], { duration: strip ? 1600 : 1300, delay: 120 + i * 140, easing: ease, fill: 'forwards' })
      .finished.then(() => { el.style.opacity = 1; el.getAnimations().forEach(x => x.cancel()); }).catch(() => {}); });
  setTimeout(() => {
    $('eq').getAnimations().forEach(x => x.cancel()); $('eq').style.opacity = 1;
    $('home').style.display = 'none'; box.style.display = 'none'; if (egg) egg.stop();
    drop = createDrop({ canvas: $('fx'), words, page: $('page'), onEgg }); drop.start(); track('egg_drop_start', { tap_count: tapCount });
    T.phase = 'drop'; document.body.classList.add('dropping'); $('bar').classList.add('on'); $('page').style.pointerEvents = 'none';
    const h = $('hello'); h.style.opacity = 1; setTimeout(() => { if (!touched) h.style.opacity = .55; }, 6000);
  }, 120 + items.length * 140 + 900);
}

// ---------- egg drop interactions ----------
let touched = false, eggTotal = 0, stormSeen = false; const EGG_MARKS = [1, 10, 25, 50, 100, 250, 500, 1000];
function onEgg() { eggTotal++; if (EGG_MARKS.includes(eggTotal)) track('egg_count_milestone', { egg_total: eggTotal }); }
function doStorm(via) { if (!drop) return; if (!stormSeen) { stormSeen = true; track('storm_reached', { via, egg_total: eggTotal }); } drop.storm(); }
addEventListener('pointerdown', e => {
  if (T.phase !== 'drop' || e.target.closest('button,a,.bar')) return;
  touched = true; $('hello').style.opacity = 0; drop.dropAt(e.clientX, e.clientY);
});
const phMap = () => { const w = [...$('ph').querySelectorAll('.w')], eq = [...$('eq').querySelectorAll('.w')]; return { ah: [w[0]], reg: [w[2]], areg: [w[0], w[1], w[2], eq[eq.length - 1]] }; };
$('phPlay').addEventListener('click', e => { e.stopPropagation(); playName(phMap(), $('phPlay')); });
$('storm').addEventListener('click', e => { e.stopPropagation(); touched = true; $('hello').style.opacity = 0; doStorm('button'); });
$('fix').addEventListener('click', e => { e.stopPropagation(); track('rebuild', { via: 'button' }); drop && drop.rebuild(); });
addEventListener('keydown', e => { if (T.phase !== 'drop') return; if (e.key === 'r' || e.key === 'R') { track('rebuild', { via: 'key' }); drop.rebuild(); } if (e.key === ' ') { e.preventDefault(); doStorm('key'); } });
let lastShake = 0;
addEventListener('devicemotion', e => { if (T.phase !== 'drop') return; const a = e.accelerationIncludingGravity || e.acceleration; if (!a) return; const m = Math.hypot(a.x || 0, a.y || 0, a.z || 0); if (m > 28 && performance.now() - lastShake > 2500) { lastShake = performance.now(); doStorm('shake'); } });

// ---------- optional: say it aloud ----------
const SR = window.SpeechRecognition || window.webkitSpeechRecognition, micBtn = $('mic');
if (SR) { micBtn.classList.add('ok'); micBtn.onclick = e => { e.stopPropagation(); track('say_it_aloud_click', { tap_count: tapCount });
  const r = new SR(); r.lang = 'en-US'; r.interimResults = true; r.maxAlternatives = 5; micBtn.classList.add('listening'); micBtn.textContent = 'Listening…';
  const good = s => /\b(a ?reg+|ah ?reg+|uh ?reg+|areg|aareg|arag|a rag|ah rag|a regg|our egg|are egg|r egg)\b/i.test(s);
  r.onresult = ev => { const txt = [...ev.results].map(x => [...x].map(a => a.transcript).join(' ')).join(' '); micBtn.textContent = '“' + txt.trim() + '”';
    if (good(txt)) { r.stop(); const go = () => { if (hatched) return; const rc = egg.rect(); tap(rc.cx + (Math.random() - .5) * rc.h * .2, rc.top + rc.h * (.35 + Math.random() * .3)); setTimeout(go, 1300); }; go(); } };
  r.onerror = () => { micBtn.classList.remove('listening'); micBtn.textContent = 'Mic unavailable'; };
  r.onend = () => { micBtn.classList.remove('listening'); if (!hatched) setTimeout(() => { micBtn.textContent = 'Or say it aloud'; }, 1600); };
  try { r.start(); } catch (err) {}
}; }

// ---------- test hooks ----------
Object.assign(T, {
  tap() { const r = egg.rect(); tap(r.cx + (Math.random() - .5) * r.h * .15, r.top + r.h * (.4 + Math.random() * .2)); },
  toDrop: () => toDrop(), freeze: (on) => { if (drop) drop.timeScale = on ? 0 : 1; }, drop: (x, y) => drop && drop.dropAt(x, y), storm: () => drop && drop.storm(), rebuild: () => drop && drop.rebuild(),
  state: () => ({ phase: T.phase, stage, hatched, kind: T.kind, eggs: drop ? drop.busy : 0, spritesReady: drop ? drop.ready() : false }),
});
initEgg();
