// All sound and music of New Dawn. No files: every sound is calculated, in a worker beside the game (cook.js), so the picture never waits for it.
// How it hangs together: cook.js knows the recipes -> it sends finished sounds here -> play() only passes a short note to the mixing desk, which runs beside the game too.
import { SR, rnd, pick, clamp, called, SPEAKS, SAYS } from './names.js';
const KEY = 'new-dawn-sound', has = typeof window !== 'undefined', AC = has && (window.AudioContext || window.webkitAudioContext);

// ---- Ordering sounds from the kitchen
const ready = {}, jobs = [], out = new Map(), asked = new Set(); // ready: name -> list of finished sounds; jobs: still to be ordered; out: ordered, not back yet
let menu = null, loops = [], early = [], kitchen = null, here = null, now = null, busy = false, orders = 0, alarm = 0; // here: the kitchen in this page itself, only when a worker does not work
const open = (m) => { if (menu) return; menu = m.sounds; loops = m.loops; const all = Object.keys(menu).filter((n) => !menu[n].late); // one of everything first, then the variations
  for (const name of all) jobs.push({ name }); for (const name of loops) jobs.push({ name, loop: true }); for (let v = 1; v < 6; v++) for (const name of all) if (v < menu[name].count) jobs.push({ name, v }); for (const f of early.splice(0)) f(); };
const come = (name, snd) => { (ready[name] ??= []).push(snd); if (desk && !loops.includes(name)) hand(snd); };
const order = () => { while (kitchen && menu && jobs.length && out.size < 6) { const job = jobs.shift(); job.id = ++orders; out.set(job.id, job); kitchen.postMessage(job); } }; // a few at a time, so what is needed now can still go first
const need = (name) => { if (!menu) return early.push(() => need(name)); if (asked.has(name)) return; asked.add(name); for (let v = 0; v < menu[name].count; v++) jobs.push({ name, v, late: true }); light(); }; // cook this one after all, once
const hurry = (name) => { if (!menu) return early.push(() => hurry(name)); const i = jobs.findIndex((j) => j.name === name); if (i > 0) jobs.unshift(...jobs.splice(i, 1)); };
const light = () => { if (kitchen) order(); else if (here && !busy) { busy = true; setTimeout(work, 12); } };
async function home() { // no worker, or it broke: do the rest here, a little at a time between the pictures
  if (here) return; clearTimeout(alarm); kitchen?.terminate(); kitchen = null; jobs.unshift(...out.values()); out.clear(); here = {}; try { const { cook, MENU } = await import('./cook.js'); here.cook = cook; open(MENU); light(); } catch { /* then the game stays silent */ }
}
function work() {
  const stop = performance.now() + ((now ?? jobs[0])?.late ? 1.2 : 2.5); // what is cooked during the game goes in smaller bites
  do { now ??= jobs.shift(); if (!now) { busy = false; return; } try { now.g ??= here.cook(now); const r = now.g.next(); if (r.done) { come(now.name, r.value); now = null; } } catch { now = null; } } while (performance.now() < stop);
  setTimeout(work, 12);
}
if (AC) try {
  kitchen = new Worker(new URL('./cook.js', import.meta.url), { type: 'module' }); alarm = setTimeout(() => { alarm = setTimeout(home, 3000); }, 9000); kitchen.onerror = (e) => { e.preventDefault?.(); home(); }; kitchen.onmessageerror = home;
  kitchen.onmessage = ({ data: d }) => { if (d.menu) { clearTimeout(alarm); open(d.menu); } else { const job = out.get(d.job); if (!job) return; out.delete(d.job); if (d.snd) come(job.name, d.snd); } order(); };
} catch { home(); }

// ---- Playing. The voices are made once and used again and again.
// The mixing desk runs beside the game, on the browser's own sound thread. Playing a sound is then only a short note to the desk, so the picture never has to wait for the sound.
const DESK = `registerProcessor('desk', class extends AudioWorkletProcessor {
  constructor() { super(); this.b = []; this.v = []; this.port.onmessage = ({ data: d }) => { if (d.x) this.b[d.id] = d.x.subarray(0, d.n); else for (const [id, out, gain, pan, cut, rate, at] of d) { const a = (pan + 1) * Math.PI / 4; this.v.push({ x: this.b[id], out, l: gain * Math.cos(a), r: gain * Math.sin(a), c: cut > 14000 ? 1 : 1 - Math.exp(-6.283 * cut / sampleRate), s: rate * ${SR} / sampleRate, at, i: 0, p: 0, q: 0 }); } }; }
  process(_, outs) { let k = 0; for (const v of this.v) { const wait = Math.max(0, Math.round((v.at - currentTime) * sampleRate)), x = v.x, n = x.length - 1, [L, R] = outs[v.out], c = v.c; if (!v.i || wait < 128) for (let j = v.i ? 0 : wait; j < 128 && v.i < n; j++) { const i = v.i | 0, u = v.i - i, a = i ? x[i - 1] : 0, b = x[i], d = x[i + 1], e = i + 2 <= n ? x[i + 2] : 0; let y = b + 0.5 * u * (d - a + u * (2 * a - 5 * b + 4 * d - e + u * (3 * (b - d) + e - a))); v.p += c * (y - v.p); v.q += c * (v.p - v.q); y = v.q; L[j] += y * v.l; R[j] += y * v.r; v.i += v.s; } if (v.i < n) this.v[k++] = v; } this.v.length = k; return true; }
});`;
let desk = null, ids = 0, mail = []; // mail: all notes of one moment go to the desk together
// no desk (old browser, or a page without https)? then the voices below do the work
async function setDesk() { const url = URL.createObjectURL(new Blob([DESK], { type: 'text/javascript' })); try { await ctx.audioWorklet.addModule(url); const d = new AudioWorkletNode(ctx, 'desk', { numberOfInputs: 0, numberOfOutputs: 2, outputChannelCount: [2, 2] }); d.connect(bus.effects, 0); d.connect(bus.duck, 1); d.onprocessorerror = () => { desk = null; }; desk = d; } catch { /* the voices it is */ } URL.revokeObjectURL(url); }
const vol = { effects: 0.8, music: 0.6 }; try { const s = JSON.parse(localStorage.getItem(KEY)); for (const k in vol) if (Number.isFinite(s?.[k])) vol[k] = clamp(s[k], 0, 1); } catch { /* nothing remembered */ }
const FIRST = new Set(['click', 'select', 'order', 'no', 'horn', 'machines', 'page', 'theft', 'gift', 'book_taken', 'book_lost', 'won', 'lost', 'dusk', 'dawn', 'rocket_ready', 'rocket_launch']); // these may use the last voices
const HUSH = { horn: 3, machines: 3.5, page: 4, theft: 2, book_taken: 4, book_lost: 4, won: 7, lost: 8, dusk: 6, dawn: 6, rocket_launch: 8 }; // the music steps back for these (seconds)
let ctx = null, main, bus = {}, fx = [], band = [], more = [], beds = null, paused = false, still = false, sleepT = 0, last = {}, burstT = 0, burst = 0, hushT = 0, awoke = false, naps = 0;
const pool = (n, to) => [...Array(n)].map(() => { const g = ctx.createGain(), l = ctx.createBiquadFilter(), p = ctx.createStereoPanner?.(); l.type = 'lowpass'; l.Q.value = 0.3; g.connect(l); p ? (l.connect(p), p.connect(to)) : l.connect(to); return { g: g.gain, in: g, l: l.frequency, p: p?.pan, till: 0 }; });
const hand = (snd) => { if (snd.id) return; const { x, n } = snd; snd.id = ++ids; snd.x = null; desk.port.postMessage({ id: snd.id, x, n }, [x.buffer]); }; // gives a finished sound to the desk, once and without copying
const plain = (snd) => { if (!snd.buf && snd.x) { snd.buf = new AudioBuffer({ length: snd.n, sampleRate: SR * (snd.slow ?? 1), numberOfChannels: 1 }); snd.buf.copyToChannel(snd.unit ? Float32Array.from(snd.x, (v) => v * snd.unit) : snd.x.subarray(0, snd.n), 0); } return snd.buf; };
function voice(list, most, snd, gain, { pan = 0, cut = 15000, rate = 1, at = 0 } = {}) {
  const t = ctx.currentTime, when = Math.max(t, at); let v = null; for (let i = 0; i < most; i++) if (list[i].till <= t) { v = list[i]; break; } if (!v) return false;
  if (desk) { hand(snd); if (!mail.length) queueMicrotask(() => { desk?.port.postMessage(mail); mail = []; }); mail.push([snd.id, list === fx ? 0 : 1, gain * (snd.unit ?? 1), pan, cut, rate * (snd.slow ?? 1), when]); v.till = when + snd.duration / rate + 0.06; return true; }
  if (!plain(snd)) return false; v.g.value = gain; if (v.cut !== cut) v.l.value = v.cut = cut; if (v.p && v.pan !== pan) v.p.value = v.pan = pan; const s = ctx.createBufferSource(); s.buffer = snd.buf; s.playbackRate.value = rate; s.connect(v.in); s.start(when); v.till = when + snd.duration / rate + 0.06; return true;
}
const glide = (p, v, s) => p.setTargetAtTime(v, ctx.currentTime, s);
const setVol = (s = 0.05) => { glide(bus.effects.gain, vol.effects ** 2 * 1.5, s); glide(bus.music.gain, vol.music ** 2 * 1.6, s); };
function build() {
  ctx = new AC(); const press = ctx.createDynamicsCompressor(), soft = ctx.createWaveShaper(); main = ctx.createGain(); main.gain.value = 0;
  press.threshold.value = -16; press.ratio.value = 5; press.knee.value = 14; press.attack.value = 0.004; press.release.value = 0.22;
  const post = ctx.createGain(); post.gain.value = 0.42; // takes back what the compressor adds, and keeps clear of the top
  const curve = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = i / 512 - 1, a = Math.abs(x) * 2; curve[i] = Math.sign(x) * (a < 0.6 ? a : 0.6 + 0.32 * Math.tanh((a - 0.6) / 0.32)); } soft.curve = curve; // the last guard: never above 0.92
  // duck: steps back for a big sound; calm: the silence before an attack
  for (const k of ['effects', 'music', 'duck', 'calm']) { bus[k] = ctx.createGain(); bus[k].gain.value = k === 'duck' || k === 'calm' ? 1 : 0; } bus.effects.connect(press); bus.duck.connect(bus.calm); bus.calm.connect(bus.music); bus.music.connect(press); press.connect(post); post.connect(soft); soft.connect(main); main.connect(ctx.destination);
  fx = pool(24, bus.effects); band = pool(16, bus.duck); more = pool(20, bus.duck); setVol(0.01); glide(main.gain, 1, 0.3); if (ctx.audioWorklet) setDesk();
  document.addEventListener('visibilitychange', rest); setInterval(breathe, 250);
}
function rest() { // quiet when the game is paused or the page is out of sight; after the fade the sound engine sleeps
  if (!ctx) return; const q = paused || document.hidden; if (q === still) return; still = q; clearTimeout(sleepT);
  if (q) { glide(main.gain, 0, 0.25); sleepT = setTimeout(() => still && ctx.suspend().catch(() => {}), 1600); } else { ctx.resume().catch(() => {}); glide(main.gain, 1, 0.35); }
}

// ---- The music. It never repeats: short slow phrases that walk up and down an old scale, then a long silence.
const want = { night: 0, danger: 0, book: false, storm: 0, age: 0 }, is = { night: 0, danger: 0, storm: 0 }, WARM = [[0, 2, 4, 7, 9], [0, 2, 4, 6, 9, 11], [0, 2, 5, 7, 9]], COLD = [[0, 2, 3, 7, 10], [0, 1, 5, 7, 8], [0, 3, 5, 7, 10]];
const lay = [0, 0, 0, 0]; let mode = WARM[0], beat = 0, round = 0, resting = false, stringT = 0, chordT = 0, calmT = 0, talkT = 0, songT = 0; const said = {}; // lay: how far the layer of each age has come up
let notes = [], phraseT = 0, beatT = 0, birdT = 0, owlT = 0, gustT = 0, gust = 0.5; const crickets = [-0.7, 0.15, 0.75].map((pan, i) => ({ pan, rate: 0.9 + i * 0.09, t: 0, rest: 0 }));
function phrase(t) {
  const cold = rnd() < is.night, scale = pick(cold ? COLD : WARM), L = scale.length, inst = pick(cold ? ['_glass', '_metal', '_breath', '_metal'] : ['_pluck', '_kalimba', '_pluck', '_breath']), slow = rnd(1.15, 0.6) * (cold ? 1.35 : 1), loud = 1 - 0.65 * is.danger, start = t; mode = scale;
  const semi = (i) => scale[((i % L) + L) % L] + 12 * Math.floor(i / L), add = (t, name, s, v, pan = rnd(0.5, -0.5)) => notes.push({ t, name, rate: Math.pow(2, s / 12), v: v * loud, pan }); let i = rnd(L + 2) | 0; const first = [];
  for (let c = 3 + (rnd(4) | 0); c--;) { const s = semi(c ? i : pick([0, scale.indexOf(7) < 0 ? 0 : scale.indexOf(7)])) - (inst === '_glass' ? 12 : 0); add(t + rnd(0.05), inst, s, rnd(1, 0.55)); if (first.length < 3) first.push([t - start, s]); t += slow * pick([1, 1, 1.5, 2, 3]); i = clamp(i + pick([-2, -1, -1, 1, 1, 2, 3]), -2, L + 3); }
  if (rnd() < 0.5) { add(start, '_pad', 0, 0.8, -0.3); add(start + rnd(1.5, 0.4), '_pad', cold ? pick([3, 7, 8]) - 12 : pick([7, 4]), 0.6, 0.3); }
  if (rnd() < 0.3) { t += rnd(2, 1); for (const [d, s] of first) add(t + d * 1.2, '_glass', inst === '_glass' ? s + 5 : s, 0.35); t += 3; } // a far answer
  if (want.book && rnd() < 0.55) { add(t, '_glass', 7, 0.35, -0.4); add(t + 0.25, '_glass', 14, 0.25, 0.4); } // the Book is home: a little light at the end
  return t;
}
const bed = (name, pan, cut) => { const s = ctx.createBufferSource(), g = ctx.createGain(), l = ctx.createBiquadFilter(), p = ctx.createStereoPanner?.(); s.buffer = plain(ready[name][0]); s.loop = true; l.type = 'lowpass'; l.frequency.value = cut; l.Q.value = 0.4; g.gain.value = 0; s.connect(l); l.connect(g); if (p) { p.pan.value = pan; g.connect(p); } (p ?? g).connect(bus.duck); s.start(0, rnd(s.buffer.duration)); return { g: g.gain, l: l.frequency }; };
const LAYERS = [[], ['_drum', '_finger', '_cello'], ['_pulse'], ['_shimmer']], FIFTH = 2 ** (7 / 12);
function breathe() { // four times a second: move slowly to the wanted mood and set out the notes for the next moment
  if (still) return; if (ctx.state !== 'running') { if (awoke && ctx.state !== 'closed' && !(++naps % 6)) ctx.resume().catch(() => {}); return; } awoke = true; const t = ctx.currentTime, // the computer sometimes drops the sound; ask for it again every second and a half
    soon = t + 0.7;
  if (desk) for (const k in ready) { const s = !loops.includes(k) && ready[k].find((s) => !s.id); if (s) { hand(s); break; } } // hand them over one by one, before they are needed
  is.night += (want.night - is.night) * 0.06; is.danger += (want.danger - is.danger) * (want.danger > is.danger ? 0.12 : 0.04); const { night: N, danger: K } = is;
  if (!beds) { if (!ready.wind || !ready.cicada || !ready.drone) return; for (const k of loops) if (!ready[k][0].buf) return void plain(ready[k][0]); /* one copy at a time */ beds = { w1: bed('wind', -0.7, 500), w2: bed('wind', 0.7, 500), c1: bed('cicada', -0.6, 7000), c2: bed('cicada', 0.6, 6000), dr: bed('drone', 0, 700) }; for (const k of loops) ready[k][0].x = null; /* the players have their own copy now */ phraseT = t + 4; birdT = t + 3; owlT = t + 20; }
  is.storm += (want.storm - is.storm) * 0.12; if (is.storm > 0.02) { gustT = Math.min(gustT, t + 1); for (const [i, w] of [beds.w1, beds.w2].entries()) { glide(w.g, 0.6 + is.storm * (2.1 + 0.7 * Math.sin(t * 0.9 + i * 2)), 0.5); glide(w.l, 500 + is.storm * (1500 + 800 * Math.sin(t * 0.53 + i)), 0.5); } } // a storm howls
  else if (t > gustT) { gustT = t + rnd(8, 3); gust = rnd(1, 0.25); const heat = (1 - N) ** 2 * (1 - 0.6 * K); // wind comes and goes, insects swell and drop
    for (const w of [beds.w1, beds.w2]) { glide(w.g, gust * rnd(1.1, 0.8) * (0.75 - 0.3 * N), 2.4); glide(w.l, 260 + gust * 650 * (1 - 0.5 * N), 2.4); } glide(beds.c1.g, heat * rnd(0.42, 0.06), 2.6); glide(beds.c2.g, heat * rnd(0.42, 0.06), 2.6); glide(beds.dr.g, (0.62 * N + 0.3 * K) * rnd(1, 0.7), 3); glide(beds.dr.l, 320 + 420 * rnd() + 300 * K, 3); }
  const sing = (name, gain, o) => { const l = ready[name]; if (l) voice(band, 16, pick(l), gain, o); };
  if (t > phraseT) phraseT = phrase(t + 0.3) + rnd(24, 9) * (1 + 0.5 * K);
  notes = notes.filter((n) => { if (n.t > soon) return true; if (n.t > t - 0.5) sing(n.name, n.v, { at: n.t, rate: n.rate, pan: n.pan }); return false; });
  if (t > birdT) { birdT = t + rnd(17, 5); if (rnd() > N * 1.3 + K * 0.5) sing('_bird', rnd(0.7, 0.2), { pan: rnd(0.9, -0.9), cut: rnd(6000, 2500), rate: rnd(1.15, 0.85) }); }
  if (t > owlT) { owlT = t + rnd(75, 30); if (N > 0.6 && K < 0.5) sing('_owl', 0.5, { pan: rnd(0.9, -0.9), cut: 1500, rate: rnd(1.05, 0.9) }); }
  if (N > 0.25) for (const c of crickets) if (t > c.t) { if (t > c.rest) { c.quiet = !c.quiet && rnd() < 0.5; c.rest = t + rnd(16, 5); } c.t = t + rnd(1.5, 0.75); if (!c.quiet) sing('_cricket', (N - 0.25) * rnd(0.75, 0.4) * (1 - 0.7 * K), { pan: c.pan, rate: c.rate, cut: 7000 }); }
  const grow = (name, gain, o) => { const l = ready[name]; if (l) voice(more, 20, pick(l), gain, o); }, calm = 1 - 0.55 * K; // the layers of the later ages have their own voices, so they never take one from the rest
  for (let i = 1; i < 4; i++) { lay[i] += ((want.age >= i ? 1 : 0) - lay[i]) * 0.015; if (want.age >= i) LAYERS[i].forEach(need); } // about half a minute to come up
  if (lay[1] > 0.03 && t > stringT) { stringT = t + rnd(14, 7); grow('_cello', lay[1] * rnd(1, 0.65) * calm, { rate: pick([1, 1, FIFTH]), pan: rnd(0.35, -0.35) }); }
  if (lay[3] > 0.03 && t > chordT && phraseT - t > 7) { chordT = t + rnd(17, 9); const third = mode.find((n) => n > 2); for (const [n, pan] of [[-5, -0.9], [0, 0.9], [third, -0.5], [mode.includes(2) ? 14 : 12, 0.5]]) grow('_shimmer', lay[3] * rnd(0.8, 0.5) * calm, { at: t + rnd(0.6), rate: 2 ** (n / 12), pan, cut: 9000 - 4500 * N }); }
  if (lay[1] > 0.03) { if (beatT < t) beatT = t + 0.1; for (let b = beatT; b < soon; b += 1.3 - 0.45 * K) { // the same beat as the heart, so the two never fight
    const P = 1.3 - 0.45 * K, hit = (name, u, v, o) => grow(name, v, { at: b + u * P + rnd(0.012), ...o }); if (--round < 0) { resting = !resting; round = resting ? 4 + (rnd(7) | 0) : 12 + (rnd(17) | 0); }
    if (!resting) { const v = lay[1] * (0.85 - 0.25 * N); if (!(beat % 2)) hit('_drum', 0, v * rnd(0.9, 0.7), { pan: -0.15 }); else if (rnd() < 0.6) hit('_drum', 0.5, v * rnd(0.55, 0.35), { pan: -0.15, rate: 1.12 }); for (const u of [0.25, 0.5, 0.75]) if (rnd() < 0.38) hit('_finger', u, v * rnd(0.8, 0.3), { pan: 0.25, rate: rnd(1.06, 0.94) }); }
    if (lay[2] > 0.03) for (const u of [0, 0.25, 0.5, 0.75]) hit('_pulse', u, lay[2] * (u ? 0.5 : 0.8) * (0.6 + 0.4 * Math.sin((beat + u) * 0.39)), { rate: beat % 8 > 5 ? FIFTH / 2 : 1, pan: u % 0.5 ? 0.3 : -0.3, cut: 700 + 900 * (0.5 + 0.5 * Math.sin((beat + u) * 0.23)) + 900 * K });
    beat++; if (K <= 0.06) beatT = b + P; } }
  if (K > 0.06) { if (beatT < t) beatT = t + 0.1; while (beatT < soon) { const v = K ** 1.2; sing('_heart', v, { at: beatT }); sing('_heart', v * 0.55, { at: beatT + 0.24, rate: 0.9 }); if (K > 0.5 && rnd() < 0.4) sing('_wood', (K - 0.4) * rnd(0.8, 0.4), { at: beatT + pick([0.5, 0.62, 0.74]), pan: rnd(0.6, -0.6), rate: pick([0.75, 1, 1.12]) }); beatT += 1.3 - 0.45 * K; } }
}

// ---- What the game uses.
export const sound = {
  start() { if (!AC || (has && !window.AudioBuffer)) return; try { if (!ctx) build(); if (paused || document.hidden) return rest(); if (ctx.state !== 'running' && ctx.state !== 'closed') ctx.resume().catch(() => {}); } catch { /* no sound on this machine */ } },
  play(name, { pan = 0, far = 0, n = 1 } = {}) {
    if (!ctx || still || name[0] === '_' || !menu || !Object.hasOwn(menu, name)) return; const r = menu[name], ms = performance.now(); if (ms - (last[name] ?? -1e9) < r.gap) return; const l = ready[name]; if (!l) return hurry(name);
    if (ctx.state !== 'running' && fx[1].till > 0) return; // the engine is still waking up: only the first one or two
    if (ms - burstT > 14) { burstT = ms; burst = 0; } if (burst >= 6 && !FIRST.has(name)) return; burst++; // more than six at the same moment is only noise
    far = clamp(far, 0, 1); const gain = (0.05 + 0.95 * (1 - far) ** 1.6) * Math.min(1.5, 1 + 0.2 * Math.log2(Math.max(1, +n || 1)));
    if (!voice(fx, FIRST.has(name) ? 24 : 20, pick(l), gain, { pan: clamp(pan, -1, 1) * 0.8, cut: 15000 * 0.08 ** far, rate: r.fixed ? 1 : rnd(1.04, 0.96) })) return; last[name] = ms;
    if (HUSH[name] && far < 0.7 && ctx.currentTime + HUSH[name] > hushT + 1) { const g = bus.duck.gain, t = ctx.currentTime; hushT = t + HUSH[name]; g.cancelScheduledValues(t); g.setTargetAtTime(0.3, t, 0.25); g.setTargetAtTime(1, t + HUSH[name], 1.5); }
  },
  // Somebody answers in the language of the clan. what: yes, go, fight, hello, angry or song (humming around the fire). Tells whether it is really heard: false = somebody is still speaking, or this voice is not cooked yet.
  speak(clan, what, { pan = 0, far = 0, high = false } = {}) {
    if (!ctx || still || ctx.state !== 'running' || !SPEAKS.includes(clan)) return false; const song = what === 'song'; if (!song && !SAYS.includes(what)) return false;
    if (song) need(called(clan, 'song')); else for (const w of SAYS) need(called(clan, w, high)); const t = ctx.currentTime, name = called(clan, what, high); if (t < talkT || (song && t < songT)) return false;
    const l = ready[name]?.filter((s) => s !== said[name]); if (!l?.length) { hurry(name); return false; } far = clamp(far, 0, 1); const snd = pick(l), rate = song ? 1 : rnd(1.03, 0.97);
    if (!voice(song ? more : fx, song ? 20 : 24, snd, 0.05 + 0.95 * (1 - far) ** 1.6, { pan: clamp(pan, -1, 1) * 0.8, cut: 15000 * 0.08 ** far, rate })) return false;
    said[name] = snd; const end = t + snd.duration / rate; if (song) songT = end + 4; else talkT = end + 1.2; return true; // 1.2 s of quiet after every reply; a reply may sound over the humming
  },
  voices(clans = SPEAKS) { for (const w of SAYS) for (const c of clans) if (SPEAKS.includes(c)) for (const high of [false, true]) need(called(c, w, high)); for (const w of ['go', 'yes']) for (const c of clans) if (SPEAKS.includes(c)) for (const high of [false, true]) hurry(called(c, w, high)); }, // cook these clans now; one 'yes' and one 'go' of each go first, so there is an answer to the first click
  // The silence before an attack: music and jungle sink away in about a second and a half and come back by themselves. Asking again only makes it longer; hush(0) ends it.
  hush(seconds = 4) {
    if (!ctx) return; const s = clamp(seconds, 0, 60), t = ctx.currentTime, g = bus.calm.gain; if (s && t + s <= calmT) return; if (!s && t >= calmT) return;
    calmT = t + s; g.cancelScheduledValues(t); if (s) g.setTargetAtTime(0.01, t, 0.36); g.setTargetAtTime(1, t + s, 1.2);
  },
  mood({ night = 0, danger = 0, book = false, storm = 0, age = 0 } = {}) { want.age = Math.round(clamp(age, 0, 3)); want.storm = clamp(storm, 0, 1); want.night = clamp(night, 0, 1); want.danger = clamp(danger, 0, 1); want.book = !!book; },
  volume(kind, v) { if (!Object.hasOwn(vol, kind) || !Number.isFinite(+v)) return; vol[kind] = clamp(v, 0, 1); if (ctx) setVol(); try { localStorage.setItem(KEY, JSON.stringify(vol)); } catch { /* private window */ } },
  get: (kind) => vol[kind],
  pause(on) { paused = !!on; rest(); },
};
