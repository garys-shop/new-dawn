// The kitchen: what every sound is made of, and how it is calculated. It runs in a worker, on a processor of its own, so the picture never waits for it.
// sound.js asks for a sound by name and gets the finished samples back. Only where workers are not possible does sound.js load this file itself and cook in small steps.
import { SR, rnd, pick, clamp } from './names.js';
import { makeVoices } from './voices.js';
const TAU = Math.PI * 2;

// ---- What sounds are made of. Each layer has: at (when), d (how long), f (pitch) and q: to (pitch at the end), v (loudness), a (rise time), k (how fast it dies), am ([times a second, how deep]).
const shape = (n, q) => { const A = Math.max(1, (q.a ?? 0.003) * SR), R = Math.min(n, (q.r ?? 0.03) * SR), K = Math.exp(-(q.k ?? 0) / SR), [w, deep] = q.am ?? [0, 0]; let e = q.v ?? 1; return (i) => { e *= K; let g = e; if (i < A) g *= i / A; if (n - i < R) g *= (n - i) / R; if (deep) g *= 1 - deep * (0.5 + 0.5 * Math.cos(TAU * w * i / SR)); return g; }; };
const layer = (at, d, body) => ({ end: at + d, *run(o, p) { const s = (at * SR) | 0, n = Math.min((d * SR) | 0, o.length - s), step = body(n, p); for (let i = 0; i < n; i++) { o[s + i] += step(i); if ((i & 255) === 255) yield; } } });
// A clean tone. fm: [ratio, amount, how fast it fades] makes it metal; vib: [rate, depth]; hard: more buzz.
const tone = (at, d, f, q = {}) => layer(at, d, (n, p) => { const env = shape(n, q), [mr, mi, mk] = q.fm ?? [0, 0, 0], MK = Math.exp(-mk / SR), G = Math.pow((q.to ?? f) / f, 1 / n), [vr, vd] = q.vib ?? [0, 0], h = q.hard ?? 0; let w = f * p * TAU / SR, a = 0, m = 0, x = mi; return (i) => { w *= G; const ww = vd ? w * (1 + vd * Math.sin(TAU * vr * i / SR)) : w; a += ww; let y; if (mi) { m += ww * mr; x *= MK; y = Math.sin(a + x * Math.sin(m)); } else y = Math.sin(a); if (h) y = y * (1 + h) / (1 + h * Math.abs(y)); return y * env(i); }; });
// Filtered noise. t: low, band or high; dust: loose ticks a second in place of a steady hiss (fire, falling stones).
const hiss = (at, d, f, q = {}) => layer(at, d, (n, p) => { const env = shape(n, q), to = q.to ?? f, k = 1 / (q.q ?? 0.9), low = q.t === 'low', high = q.t === 'high', dust = (q.dust ?? 0) / SR; let g = 0, a1 = 0, b1 = 0, b2 = 0; return (i) => { if (!(i & 31)) { g = Math.tan(Math.PI * Math.min(0.45, f * p * Math.pow(to / f, i / n) / SR)); a1 = 1 / (1 + g * (g + k)); } const x = dust ? (Math.random() < dust ? rnd(9, -9) : 0) : rnd(1, -1), hp = (x - (g + k) * b1 - b2) * a1, bp = g * hp + b1, lp = g * bp + b2; b1 = g * hp + bp; b2 = g * bp + lp; return (low ? lp : high ? hp : bp * k) * env(i); }; });
// A throat: a buzz through a mouth. mouth: list of [pitch, sharpness, loudness]; air: breath in it; rough: how hoarse.
const throat = (at, d, f, q) => layer(at, d, (n, p) => { const env = shape(n, q), to = q.to ?? f, mid = q.mid ?? Math.sqrt(f * to), air = q.air ?? 0.1, rough = q.rough ?? 0, M = q.mouth.map(([c, s, v]) => { const g = Math.tan(Math.PI * c * p / SR), k = 1 / s; return { g, k, v, a: 1 / (1 + g * (g + k)), x: 0, y: 0 }; }); let a = 0, w = 0, j = 1, s = 0; return (i) => { if (!(i & 31)) { const u = i / n; w = p / SR * (u < 0.5 ? f + (mid - f) * u * 2 : mid + (to - mid) * (u * 2 - 1)); } a += w * j; if (a > 1) { a -= 1; j = 1 + rough * rnd(1, -1); } s += 0.5 * ((a * 2 - 1) * (rough ? 0.6 + 0.4 * j : 1) + air * rnd(1, -1) - s); let y = 0; for (const m of M) { const hp = (s - (m.g + m.k) * m.x - m.y) * m.a, bp = m.g * hp + m.x, lp = m.g * bp + m.y; m.x = m.g * hp + bp; m.y = m.g * bp + lp; y += bp * m.k * m.v; } return y * env(i); }; });
// A plucked string.
const string = (at, d, f, q = {}) => layer(at, d, (n, p) => { const env = shape(n, q), len = SR / (f * p) - 0.5, N = Math.ceil(len), l = new Float32Array(N), fr = N - len; let w = 0, y1 = 0, soft = 0; for (let i = 0; i < N; i++) l[i] = soft += (q.bright ?? 0.35) * (rnd(1, -1) - soft); return (i) => { const r = (w + 1) % N, y = l[w] * (1 - fr) + l[r] * fr; l[w] = 0.4985 * (y + y1); y1 = y; w = r; return y * env(i); }; });
// Struck things: a few tones at once that die at their own speed.
const struck = (parts) => (at, f, v = 1, k = 1, d = 0) => parts.map(([m, l, s]) => tone(at, d || Math.min(4.5, 6 / (s * k)), f * m, { v: v * l, k: s * k, a: 0.002 }));
const wood = struck([[1, 1, 26], [2.42, 0.45, 42], [4.3, 0.2, 70]]), kalimba = struck([[1, 1, 5], [2, 0.12, 9], [5.4, 0.1, 30]]), glass = struck([[1, 1, 1.9], [1.004, 0.6, 1.7], [2.76, 0.22, 3.6], [5.4, 0.07, 8]]), iron = struck([[1, 1, 9], [1.51, 0.7, 12], [2.67, 0.5, 16], [4.13, 0.25, 26]]);
const thud = (at, f, v = 1, k = 16) => tone(at, 6 / k, f * 1.7, { to: f, v, k, a: 0.004 }), tick = (at, f, v = 0.4) => hiss(at, 0.03, f, { v, k: 150, a: 0.001, q: 1 });

// ---- The recipes. name: [loudness, shortest time between two (ms), how many different ones, room (0 = dry), what is in it, fixed pitch?, made small?]
// made small (1 or 2 = a half or a quarter of the samples, in 16 bits): only for sounds without a sharp top. Those with a _ in front are then cooked when they are first needed, not at the start.
const D = 293.66, st = (n) => D * Math.pow(2, n / 12); // everything with a melody is built on the note D, so it fits the music
const HEAVY = [[160, 1.6, 1], [430, 2.5, 0.7], [1100, 2, 0.25]];
export const RECIPES = {
  select: [0.05, 50, 3, 0, () => [...wood(0, 620, 1, 1.4), ...wood(0.045, 930, 0.5, 1.6)]],
  order: [0.06, 60, 3, 0, () => [...wood(0, 392, 1, 1.1), ...wood(0.075, 523, 0.9, 1.1), tick(0, 1800, 0.2)]],
  click: [0.045, 40, 3, 0, () => [...wood(0, 780, 1, 2.4), tick(0, 2600, 0.25)]],
  no: [0.06, 150, 2, 0, () => [tone(0, 0.13, 208, { v: 1, k: 14, hard: 2, a: 0.006 }), tone(0.12, 0.2, 165, { v: 1, k: 13, hard: 2, a: 0.006 })]],
  build: [0.075, 70, 4, 0.06, () => [tick(0, 1500, 0.9), ...wood(0, rnd(460, 380), 1, 1.1), ...iron(0.002, rnd(1500, 1250), 0.18, 2)]],
  built: [0.085, 300, 2, 0.16, () => [...wood(0, 330, 0.8), ...wood(0.13, 330, 0.9), ...kalimba(0.28, D, 0.8), ...kalimba(0.36, st(7), 0.8), ...kalimba(0.44, st(14), 0.7)], 1],
  chop: [0.075, 70, 4, 0.05, () => [hiss(0, 0.09, 1100, { to: 500, v: 1.4, k: 45, a: 0.001 }), ...wood(0.002, rnd(300, 240), 1, 1), thud(0, 105, 0.8, 22), hiss(0.03, 0.16, 1700, { dust: 150, v: 0.4, k: 14 })]],
  dig: [0.06, 70, 4, 0, () => [hiss(0, 0.2, 700, { to: 1500, v: 0.8, k: 12, a: 0.02, am: [rnd(60, 45), 0.5] }), thud(0, 90, 0.5, 24), hiss(0.14, 0.24, 1300, { dust: 260, v: 0.45, k: 12 })]],
  splash: [0.06, 80, 4, 0.06, () => [hiss(0, 0.34, 1500, { to: 500, v: 0.8, k: 11, a: 0.012 }), ...[0, 1, 2, 3].map(() => { const f = rnd(850, 380); return tone(rnd(0.3, 0.05), 0.08, f, { to: f * 1.7, v: 0.35, k: 32, a: 0.006 }); })]],
  pick: [0.035, 70, 4, 0, () => [hiss(0, 0.12, 2400, { to: 3400, v: 0.5, k: 20, a: 0.02, am: [40, 0.6] }), tone(0.07, 0.07, 420, { to: 640, v: 0.35, k: 50 })]],
  arrive: [0.055, 250, 2, 0.12, () => [...kalimba(0, st(-5), 0.8, 1.6), ...kalimba(0.14, D, 0.9, 1.4), hiss(0, 0.4, 800, { v: 0.15, a: 0.12, r: 0.2 })], 1],
  coin: [0.028, 80, 4, 0.08, () => [...kalimba(0, pick([st(12), st(14)]), 0.8, 2.4), ...kalimba(0.07, pick([st(19), st(21)]), 0.7, 2.4)], 1],
  spear: [0.085, 60, 4, 0.03, () => [hiss(0, 0.17, 500, { to: 1900, v: 0.7, a: 0.09, r: 0.05, q: 1.6 }), thud(0.15, 120, 1, 20), hiss(0.15, 0.08, 1500, { to: 600, v: 0.9, k: 40, a: 0.001 }), ...wood(0.15, 350, 0.4, 1.5)]],
  bow: [0.06, 60, 4, 0, () => [string(0, 0.3, rnd(185, 150), { v: 1, k: 13, bright: 0.5 }), hiss(0.015, 0.22, 2600, { to: 1200, v: 0.35, k: 9, a: 0.03, q: 1.8 })]],
  rider: [0.085, 80, 3, 0.03, () => [tone(0, 0.42, 95, { to: 270, v: 0.6, a: 0.06, r: 0.1, fm: [2, 1.5, 1], am: [38, 0.35] }), tone(0, 0.42, 380, { to: 1080, v: 0.14, a: 0.12, r: 0.1 }), thud(0.36, 90, 1.2, 18), hiss(0.36, 0.12, 1300, { to: 500, v: 0.8, k: 30, a: 0.001 }), ...iron(0.36, 640, 0.25, 1.6)]],
  hurt: [0.06, 80, 4, 0, () => [throat(0, 0.17, rnd(170, 125), { to: 100, v: 1, k: 9, a: 0.012, air: 0.35, rough: 0.05, mouth: [[600, 3, 1], [1050, 4, 0.6], [2400, 4, 0.15]] }), hiss(0, 0.05, 700, { v: 0.35, k: 60 })]],
  fall: [0.07, 100, 4, 0.04, () => [throat(0, 0.36, rnd(155, 120), { to: 72, v: 0.8, k: 5, a: 0.02, air: 0.5, rough: 0.06, mouth: [[520, 3, 1], [950, 4, 0.5]] }), thud(0.34, 75, 1.3, 15), hiss(0.34, 0.22, 600, { to: 300, v: 0.6, k: 18, a: 0.004 })]],
  crash: [0.17, 200, 3, 0.14, () => [thud(0, 48, 1.6, 5), hiss(0, 1.7, 1500, { to: 180, t: 'low', v: 1.5, k: 2.4, a: 0.02 }), hiss(0, 1.8, 900, { dust: 130, v: 1, k: 1.8, q: 2 }), ...[...Array(7)].flatMap(() => wood(rnd(1, 0.05), rnd(420, 130), rnd(0.8, 0.3), 0.8)), ...iron(0.12, 210, 0.4, 0.6)]],
  fire: [0.05, 500, 3, 0, () => [hiss(0, 1.5, 420, { t: 'low', v: 0.5, a: 0.4, r: 0.6, am: [rnd(7, 4), 0.4] }), hiss(0, 1.5, 1700, { dust: 26, v: 0.9, q: 2.5, a: 0.2, r: 0.4 }), hiss(0, 1.5, 700, { dust: 12, v: 1.1, q: 3, a: 0.1, r: 0.3 })]],
  horn: [0.13, 1500, 1, 0.3, () => [[0, 0.75, -12], [0.85, 1.35, -5]].flatMap(([t, d, n]) => [1, 1.006, 0.5].map((m, i) => tone(t, d, st(n) * m * 0.97, { to: st(n) * m, v: i === 2 ? 0.5 : 0.6, a: 0.09, r: 0.3, k: 0.4, hard: 2.5, fm: [1, 1.7, 0.6] }))), 1],
  dusk: [0.07, 2000, 1, 0.35, () => [...glass(0, st(12), 0.7), ...glass(0.7, st(8), 0.7), ...glass(1.5, st(3), 0.8), ...glass(2.4, D, 0.9), tone(0.2, 4.5, st(-24), { v: 0.6, a: 1.6, r: 1.8, hard: 1 }), hiss(0, 4.5, 500, { to: 260, v: 0.25, a: 1.5, r: 2 })], 1],
  dawn: [0.075, 2000, 1, 0.3, () => [...[0, 4, 7, 9, 14, 16].flatMap((n, i) => kalimba(0.15 + i * 0.34, st(n), 0.75 + i * 0.04, 0.6)), ...[-12, -5, 4].map((n) => tone(0.4, 4.2, st(n), { v: 0.22, a: 1.5, r: 1.8, vib: [4, 0.002] })), ...glass(2.5, st(21), 0.25)], 1],
  machines: [0.15, 2000, 2, 0.22, () => [throat(0, 3, 38, { mid: 60, to: 34, v: 1.4, a: 0.7, r: 1.2, air: 0.3, rough: 0.12, am: [9, 0.45], mouth: [[130, 2, 1.2], [340, 4, 0.8], [760, 5, 0.3]] }), tone(0.3, 2.4, 73, { to: 110, v: 0.5, a: 0.8, r: 0.9, fm: [1.41, 2.4, 0.4] }), tone(0.9, 1.6, 370, { to: 520, v: 0.09, a: 0.6, r: 0.7, fm: [0.27, 1.5, 0], vib: [6, 0.01] }), ...[0, 0.16, 0.27].flatMap((t) => iron(t, 330, 0.25, 1.4))]],
  seeker: [0.04, 140, 4, 0.05, () => { const f = rnd(1500, 1150); return [tone(0, 0.06, f, { to: f * 1.4, v: 0.5, a: 0.008, fm: [0.5, 1, 8] }), tone(0.085, 0.07, f * 1.35, { to: f * 0.9, v: 0.45, a: 0.008, fm: [0.5, 1, 8] }), ...iron(0.17, 620, 0.6, 2.4), tick(0.17, 1400, 0.3)]; }],
  theft: [0.1, 800, 1, 0.2, () => [hiss(0, 0.4, 400, { to: 2600, v: 0.5, a: 0.36, r: 0.03, q: 2 }), ...glass(0.4, st(15), 0.8, 2.2), ...glass(0.54, st(14), 0.8, 2.2), ...glass(0.68, st(9), 0.8, 2), ...glass(0.86, st(3), 1, 1.6), throat(0.4, 0.9, 62, { to: 44, v: 0.7, a: 0.1, r: 0.4, rough: 0.1, am: [13, 0.4], mouth: HEAVY })], 1],
  page: [0.09, 800, 1, 0.4, () => [0, 7, 14, 16, 19, 23, 26].flatMap((n, i) => glass(i * 0.085, st(n), 0.85 - i * 0.08, 0.75)).concat([-12, -5].map((n) => tone(0, 3.6, st(n), { v: 0.13, a: 0.5, r: 2, vib: [4.5, 0.002] })), hiss(0, 1.4, 5200, { v: 0.06, a: 0.5, r: 0.8, q: 3 })), 1],
  gift: [0.075, 500, 1, 0.25, () => [...kalimba(0, st(4), 0.9, 0.9), ...kalimba(0.15, st(7), 0.9, 0.9), ...kalimba(0.3, st(12), 1, 0.7), ...glass(0.45, st(16), 0.4, 1)], 1],
  book_taken: [0.11, 1000, 1, 0.35, () => [...[-12, -5, 0].map((n) => tone(0, 3.4, st(n), { v: 0.35, a: 0.25, r: 1.8, hard: 1.2, vib: [4.5, 0.002] })), ...[7, 12, 16, 19, 24].flatMap((n, i) => glass(0.25 + i * 0.16, st(n), 0.75, 0.8)), thud(0, 73, 0.9, 5)], 1],
  book_lost: [0.11, 1000, 1, 0.35, () => [...[19, 15, 12, 8, 7].flatMap((n, i) => glass(i * 0.24, st(n), 0.75, 1.1)), tone(0.1, 3.4, st(-12), { to: st(-17), v: 0.5, a: 0.3, r: 1.8, hard: 1.5 }), tone(0.1, 3.4, st(-9), { to: st(-16), v: 0.3, a: 0.5, r: 1.8 }), thud(0, 52, 1, 5)], 1],
  growl: [0.12, 400, 3, 0.08, () => [throat(0, 1.15, rnd(66, 54), { mid: 74, to: 42, v: 1.2, a: 0.14, r: 0.5, air: 0.55, rough: 0.16, am: [rnd(26, 21), 0.55], mouth: [[260, 2.5, 1], [680, 3, 0.8], [1500, 3, 0.3]] }), hiss(0.05, 1, 500, { v: 0.25, a: 0.2, r: 0.5, am: [24, 0.6] })]],
  snap: [0.12, 200, 3, 0.06, () => [hiss(0, 0.22, 500, { to: 1500, v: 0.7, a: 0.1, r: 0.08 }), tick(0.16, 1300, 1.6), ...wood(0.16, rnd(300, 240), 1.4, 1), ...wood(0.175, 520, 0.7, 1.4), thud(0.16, 80, 1.2, 16), hiss(0.2, 0.4, 1200, { to: 450, v: 0.5, k: 9 })]],
  squeal: [0.075, 250, 3, 0.05, () => [throat(0, 0.13, 95, { to: 120, v: 0.9, a: 0.02, air: 0.6, rough: 0.12, mouth: [[380, 3, 1], [1000, 3, 0.5]] }), throat(0.13, 0.38, rnd(520, 440), { mid: 760, to: 330, v: 0.6, a: 0.03, r: 0.15, air: 0.4, rough: 0.05, mouth: [[950, 2.5, 1], [2100, 3, 0.35]] })]],
  monkey: [0.065, 300, 4, 0.12, () => { let t = 0; return [...Array(3 + (rnd(3) | 0))].flatMap((_, i) => { const f = rnd(420, 350) + i * 45, d = rnd(0.15, 0.1), l = throat(t, d, f, { mid: f * 1.4, to: f * 1.1, v: 0.6 + i * 0.12, a: 0.025, r: 0.05, air: 0.25, mouth: [[f * 1.3, 3, 1], [1300, 3, 0.4]] }); t += d + rnd(0.09, 0.05); return [l]; }); }],
  trumpet: [0.11, 600, 2, 0.2, () => [throat(0, 1.15, 300, { mid: rnd(560, 480), to: 340, v: 1, a: 0.07, r: 0.3, air: 0.3, rough: 0.04, am: [31, 0.3], mouth: [[620, 2, 1], [1350, 3, 0.6], [2400, 3, 0.15]] }), throat(0, 1.1, 75, { to: 60, v: 0.4, a: 0.1, r: 0.4, rough: 0.1, mouth: HEAVY })]],
  birds: [0.055, 600, 3, 0.1, () => [...[...Array(7)].map(() => hiss(rnd(0.5), rnd(1.3, 0.8), rnd(1500, 700), { to: 2000, v: 0.4, k: 1.8, a: 0.05, r: 0.4, am: [rnd(15, 10), 0.95] })), ...[...Array(5)].map(() => { const f = rnd(2700, 1900); return tone(rnd(1.2, 0.1), 0.09, f, { to: f * 0.75, v: 0.14, a: 0.015, k: 10 }); })]],
  rocket_ready: [0.09, 1500, 1, 0.25, () => [tone(0, 2.4, 73.4, { to: 146.8, v: 0.6, a: 0.8, r: 0.9, fm: [2, 1.2, 0.2] }), tone(0, 2.4, D, { to: st(12), v: 0.12, a: 1, r: 0.9 }), ...[0, 1, 2].flatMap((i) => glass(0.9 + i * 0.32, st([7, 12, 19][i]), 0.7, 1.3))], 1],
  rocket_launch: [0.2, 4000, 1, 0, () => [hiss(0, 8, 90, { to: 240, t: 'low', q: 1.1, v: 3.4, a: 1.6, r: 4.5 }), hiss(0.3, 7.7, 600, { to: 260, t: 'low', v: 1.1, a: 1.8, r: 5, am: [13, 0.25] }), hiss(0.5, 6.5, 850, { dust: 230, v: 0.8, a: 1.4, r: 4, q: 1.5 }), hiss(0, 2.2, 1600, { to: 700, v: 0.35, a: 0.4, r: 1.6 }), tone(0.6, 7, 55, { to: 98, v: 0.8, a: 1.6, r: 4, fm: [0.5, 1.6, 0] }), thud(0, 45, 1.6, 3)]],
  won: [0.12, 3000, 1, 0.32, () => [...[[0, 0], [0.3, 7], [0.6, 12], [1.1, 14], [1.4, 16]].flatMap(([t, n]) => kalimba(t, st(n), 0.9, 0.7)), ...[-12, -5, 0, 4, 9].map((n) => tone(1.5, 3.8, st(n), { v: 0.32, a: 0.5, r: 2.2, hard: 1.2, vib: [4.5, 0.002] })), ...[12, 16, 19, 24].flatMap((n, i) => glass(1.9 + i * 0.2, st(n), 0.5, 0.8)), thud(1.5, 73, 1, 4)], 1],
  lost: [0.11, 3000, 1, 0.38, () => [...[[0, 12], [0.7, 10], [1.4, 7], [2.3, 3], [3.3, 0]].flatMap(([t, n]) => glass(t, st(n), 0.8, 0.9)), ...[-12, -9].map((n) => tone(1.2, 4.6, st(n), { to: st(n - 2), v: 0.35, a: 1, r: 2.6, hard: 1 })), thud(0, 55, 0.9, 4), thud(3.3, 49, 1, 3)], 1],
  // What is hit sounds like what it is made of: machines, wood, wrecks, trees, animals
  clang: [0.085, 70, 3, 0.02, () => { const f = rnd(560, 430); return [tick(0, 3200, 0.7), ...iron(0, f, 1, 0.8), ...iron(0.004, f * 1.86, 0.35, 1.3), thud(0, 130, 0.7, 24)]; }, 0, 1],
  knock: [0.08, 70, 3, 0.02, () => [hiss(0, 0.07, 900, { to: 400, v: 0.9, k: 50, a: 0.001 }), ...wood(0, rnd(215, 165), 1.2, 0.8), thud(0, 88, 0.9, 20), hiss(0.03, 0.14, 1900, { dust: 130, v: 0.35, k: 16 })], 0, 2],
  hammer: [0.06, 70, 3, 0.02, () => { const f = rnd(840, 700); return [tick(0, 2600, 0.8), ...iron(0, f, 0.7, 2.2), thud(0, 170, 0.8, 34), ...iron(rnd(0.13, 0.1), f * 1.02, 0.3, 2.8)]; }, 0, 1],
  scrape: [0.055, 120, 3, 0.02, () => { const f = rnd(330, 250); return [hiss(0, 0.34, 4600, { to: 5600, v: 0.5, a: 0.015, r: 0.08, q: 1.2, am: [rnd(97, 78), 0.7] }), hiss(0, 0.45, 3800, { dust: 170, v: 0.7, k: 4, q: 2 }), tone(0, 0.32, 118, { v: 0.22, a: 0.02, r: 0.08, hard: 3, am: [59, 0.5] }), throat(0.27, 0.42, f, { mid: f * 1.35, to: f * 0.8, v: 0.7, a: 0.05, r: 0.14, air: 0.25, rough: 0.09, mouth: [[780, 7, 1], [1640, 9, 0.7], [2900, 9, 0.35]] }), ...iron(0.62, 520, 0.3, 2.2)]; }, 0, 1],
  crumple: [0.095, 150, 3, 0.02, () => [thud(0, 95, 1, 14), hiss(0, 0.45, 1900, { to: 500, v: 0.8, k: 7, a: 0.004, am: [rnd(34, 24), 0.6] }), ...[0, 1, 2, 3, 4].flatMap((i) => iron(i * 0.09 + rnd(0.05), rnd(900, 380), 0.55 - i * 0.07, 1.8)), tone(0.05, 0.5, 620, { to: 130, v: 0.25, k: 4, fm: [1.41, 2, 3] }), hiss(0.2, 0.5, 2600, { dust: 60, v: 0.6, k: 5, q: 3 })], 0, 1],
  rummage: [0.055, 150, 3, 0.02, () => [hiss(0, 0.7, 750, { dust: 95, v: 1, a: 0.05, r: 0.25, q: 2.5 }), hiss(0, 0.55, 1300, { v: 0.16, a: 0.12, r: 0.25, am: [rnd(11, 7), 0.8] }), ...[0, 1, 2].flatMap(() => wood(rnd(0.55, 0.02), rnd(560, 330), rnd(0.6, 0.35), 1.3)), ...[0, 1].flatMap(() => iron(rnd(0.6, 0.1), rnd(1250, 850), 0.28, 2.6))], 0, 1],
  slice: [0.038, 90, 3, 0, () => [hiss(0, 0.15, 2600, { to: 1300, v: 0.55, a: 0.05, r: 0.05, q: 1.3 }), hiss(0.09, 0.13, 650, { to: 380, v: 0.7, a: 0.02, k: 18, am: [38, 0.4] }), thud(0.17, 135, 0.35, 34)], 0, 1],
  treefall: [0.11, 250, 2, 0.02, () => [throat(0, 0.6, 38, { mid: 52, to: 88, v: 0.8, a: 0.05, r: 0.12, air: 0.1, rough: 0.3, mouth: [[420, 5, 1], [980, 6, 0.8], [1900, 6, 0.3]] }), ...wood(0.42, 260, 0.8, 1), hiss(0.35, 0.95, 900, { to: 2600, v: 0.75, a: 0.5, r: 0.3, am: [rnd(17, 12), 0.35] }), thud(1, 62, 1.5, 10), hiss(1, 0.4, 1500, { to: 500, v: 0.6, k: 9, a: 0.01 }), hiss(1.02, 0.35, 1800, { dust: 90, v: 0.5, k: 8 })], 0, 1],
  thump: [0.11, 120, 3, 0.02, () => [thud(0, rnd(66, 56), 1.5, 9), thud(0.07, 84, 0.5, 15), hiss(0, 0.24, 420, { to: 170, t: 'low', v: 1, k: 13, a: 0.004 }), hiss(0.02, 0.28, 1300, { to: 600, v: 0.22, k: 11, a: 0.02 })], 0, 2],
  crackle: [0.06, 400, 3, 0, () => [hiss(0, 2, 520, { t: 'low', v: 0.4, a: 0.45, r: 0.7, am: [rnd(6, 3), 0.45] }), hiss(0, 2, 2300, { dust: 34, v: 1, q: 2.5, a: 0.3, r: 0.6 }), hiss(0, 2, 1100, { dust: 15, v: 1.2, q: 3, a: 0.3, r: 0.6 }), ...[...Array(4)].map(() => tick(rnd(1.6, 0.2), rnd(1700, 900), rnd(2.2, 1)))], 0, 1],
  rush: [0.085, 900, 2, 0, () => [hiss(0, 3, 380, { to: 480, t: 'low', q: 0.7, v: 1.3, a: 0.9, r: 1.2, am: [rnd(0.9, 0.6), 0.3] }), hiss(0, 3, 1150, { to: 900, v: 0.55, a: 1, r: 1.2, am: [rnd(3.4, 2.4), 0.35] }), ...[...Array(9)].map(() => { const f = rnd(620, 260); return tone(rnd(2.3, 0.4), 0.12, f, { to: f * 1.6, v: 0.16, a: 0.015, k: 20 }); })], 0, 2],
  // For the music and the jungle around it, not for play().
  _pluck: [0.045, 0, 2, 0.22, () => [string(0, 3.2, D, { bright: 0.22, k: 0.5, r: 1 }), tone(0, 1.5, D / 2, { v: 0.12, k: 3 })], 1],
  _kalimba: [0.045, 0, 1, 0.25, () => [...kalimba(0, D, 1, 0.45), tick(0, 700, 0.12)], 1],
  _glass: [0.04, 0, 1, 0.4, () => [...glass(0, D * 2, 1, 0.7), tone(0, 3.6, D * 2, { v: 0.25, a: 0.5, r: 2 })], 1],
  _metal: [0.035, 0, 1, 0.42, () => [tone(0, 4, D, { v: 1, k: 1.3, a: 0.006, fm: [1.41, 1.1, 2.5] }), tone(0, 4, D * 1.003, { v: 0.6, k: 1.1, a: 0.02 })], 1],
  _breath: [0.036, 0, 2, 0.3, () => [tone(0, 2.6, D, { v: 0.7, a: 0.35, r: 1.3, vib: [4.6, 0.004] }), tone(0, 2.4, D * 2, { v: 0.09, a: 0.4, r: 1.3 }), hiss(0, 2.6, D * 2, { v: 0.5, q: 6, a: 0.2, r: 1.5 })], 1],
  _pad: [0.032, 0, 1, 0.3, () => [0.997, 1, 1.004, 2.003].map((m, i) => tone(0, 7.5, D / 2 * m, { v: i === 3 ? 0.2 : 0.5, a: 2.6, r: 3.6, hard: 0.6 })), 1],
  _heart: [0.075, 0, 2, 0.05, () => [thud(0, 62, 1, 13), tone(0, 0.2, 124, { v: 0.35, k: 24, a: 0.006 }), hiss(0, 0.07, 240, { v: 0.4, k: 40 })]],
  _wood: [0.04, 0, 3, 0.2, () => wood(0, rnd(270, 220), 1, 0.9)],
  _bird: [0.03, 0, 6, 0.45, () => { const f = rnd(2300, 1300), m = pick([0.8, 1.2, 1.35]); let t = 0; return [...Array(2 + (rnd(4) | 0))].map((_, i) => { const l = tone(t, 0.14, f * (i % 2 ? m : 1), { to: f * (i % 2 ? 1 : m), v: 0.7, a: 0.03, r: 0.06, vib: [28, 0.02] }); t += rnd(0.26, 0.13); return l; }); }],
  _owl: [0.03, 0, 2, 0.45, () => [[0, 0.22], [0.42, 0.7]].map(([t, d]) => tone(t, d, 330, { to: 300, v: 1, a: 0.07, r: 0.2, vib: [6, 0.008] }))],
  _cricket: [0.022, 0, 3, 0.1, () => [0, 1, 2].map((i) => tone(i * 0.062, 0.042, 3900, { v: 0.6, a: 0.012, r: 0.02, am: [120, 0.4] }))],
  // The music of the later ages: hand drum and low string (1), electric pulse (2), wide chords (3)
  _drum: [0.05, 0, 4, 0.12, () => [tone(0, 0.6, rnd(112, 100), { to: 78, v: 1, k: 9, a: 0.005 }), tone(0, 0.3, rnd(212, 196), { v: 0.3, k: 18, a: 0.004 }), hiss(0, 0.06, 800, { v: 0.4, k: 60, a: 0.003 })], 1, 2],
  _finger: [0.022, 0, 4, 0.14, () => [tone(0, 0.2, rnd(330, 290), { v: 0.8, k: 28, a: 0.003 }), hiss(0, 0.05, 1500, { v: 0.5, k: 70, a: 0.002 })], 1, 1],
  _cello: [0.04, 0, 2, 0.25, () => [1, 1.004].map((m) => throat(0, 7, D / 4 * m, { mid: D / 4 * m, v: 0.6, a: 1.7, r: 2.8, air: 0.07, mouth: [[230, 1.6, 1], [470, 2.5, 0.6], [1050, 3, 0.2]] })), 1, 2],
  _pulse: [0.034, 0, 1, 0.16, () => [tone(0, 1.1, D / 2, { v: 0.7, k: 4.5, a: 0.03, r: 0.4, fm: [1, 1.3, 5] }), tone(0, 1.1, D / 2 * 1.005, { v: 0.4, k: 4, a: 0.04, r: 0.4, hard: 1.2 }), tone(0, 1, D / 4, { v: 0.5, k: 5, a: 0.02, r: 0.3 })], 1, 2],
  _shimmer: [0.03, 0, 1, 0.35, () => [[1, 0.6, 0.31], [1.003, 0.6, 0.23], [2.001, 0.3, 0.7], [2.996, 0.13, 1.1], [4.008, 0.08, 1.7]].map(([m, v, w]) => tone(0, 7, D * m, { v, a: 2.3, r: 3.6, am: [w, 0.6], vib: [4.3, 0.0015] })), 1, 2],
  ...makeVoices({ SR, layer, rnd }),
};
// Sounds that go round and round without a seam: [loudness, seconds, how to join, what is in it].
export const LOOPS = {
  wind: [0.05, 11, 1, (d) => [hiss(0, d, 700, { t: 'low', q: 0.6, a: 0, r: 0 })]],
  cicada: [0.03, 9, 1, (d) => [hiss(0, d, 4300, { q: 5, a: 0, r: 0, v: 0.6, am: [43, 0.7] }), hiss(0, d, 3300, { q: 6, a: 0, r: 0, v: 0.4, am: [61, 0.6] })]],
  drone: [0.045, 12, 0, (d) => [[73.5, 1], [110, 0.5], [110.25, 0.4], [147, 0.3], [174.5, 0.14], [220.25, 0.12]].map(([f, v]) => tone(0, d, f, { v, a: 0, r: 0, hard: 0.8 }))],
};

// ---- The kitchen. Each job is done a little at a time.
function* room(o, wet) { // a simple echo chamber
  const C = [0.0297, 0.0371, 0.0411, 0.0437].map((s) => ({ l: new Float32Array((s * 1.6 * SR) | 0), i: 0, s: 0 })), P = [0.005, 0.0127].map((s) => ({ l: new Float32Array((s * SR) | 0), i: 0 }));
  for (let i = 0; i < o.length; i++) { let y = 0; for (const c of C) { const v = c.l[c.i]; c.s += 0.6 * (v - c.s); c.l[c.i] = o[i] + c.s * 0.84; if (++c.i === c.l.length) c.i = 0; y += v; } for (const p of P) { const v = p.l[p.i], x = y + v * 0.5; p.l[p.i] = x; y = v - x * 0.5; if (++p.i === p.l.length) p.i = 0; } o[i] += y * wet * 0.6; if ((i & 255) === 255) yield; }
}
function* finish(o, loud, loop, join) { // no hum at zero, the same loudness for the same number, soft top, soft ends
  let x1 = 0, y1 = 0, lo = 0, sum = 0, most = 1e-9, peak = 1e-9; let n = loop || o.length;
  for (let i = 0; i < o.length; i++) { const x = o[i]; y1 = x - x1 + 0.9951 * y1; x1 = x; o[i] = y1; lo += 0.094 * (y1 - lo); const w = y1 - 0.8 * lo; sum += w * w; if (i % 1600 === 1599) { most = Math.max(most, sum / 1600); sum = 0; } peak = Math.max(peak, Math.abs(y1)); if ((i & 511) === 511) yield; }
  if (o.length < 1600) most = sum / o.length;
  const g = Math.min(loud / Math.sqrt(most), 1.2 / peak), more = o.length - n; if (!loop) while (n > 1600 && Math.abs(o[n - 1]) * g < 0.0012) n--; // cut off the silence at the end
  // the ear hardly hears deep bass, so that counts for less (w)
  for (let i = 0; i < n; i++) { let y = o[i] * g; if (loop) { if (i < more) { const u = i / more; y = join ? y * Math.sqrt(u) + o[n + i] * g * Math.sqrt(1 - u) : y * u + o[n + i] * g * (1 - u); } } else y *= Math.min(1, i / 40, (n - 1 - i) / 400); const a = Math.abs(y); o[i] = a > 0.5 ? Math.sign(y) * (0.5 + 0.42 * Math.tanh((a - 0.5) / 0.42)) : y; if ((i & 511) === 511) yield; }
  return { x: o, n, duration: n / SR, id: 0, buf: null };
}
const HALF = [...Array(31)].map((_, i) => { const k = i - 15; return (k ? Math.sin(Math.PI * k / 2) / (Math.PI * k) : 0.5) * (0.5 + 0.5 * Math.cos(Math.PI * k / 16)); }); // keeps the lower half of the tones
function* small({ x, n }, times) { // half the samples (or a quarter), 16 bits each: four to eight times less memory
  for (let t = times; t--;) { const m = n >> 1, o = new Float32Array(m); for (let i = 0; i < m; i++) { let y = 0; for (let k = 0; k < 31; k++) y += (x[i * 2 + k - 15] ?? 0) * HALF[k]; o[i] = y; if ((i & 127) === 127) yield; } x = o; n = m; }
  const o = new Int16Array(n); for (let i = 0; i < n; i++) { o[i] = Math.round(clamp(x[i] * Math.min(1, i / 16, (n - 1 - i) / 64), -1, 1) * 32767); if ((i & 511) === 511) yield; }
  return { x: o, n, duration: n * 2 ** times / SR, id: 0, buf: null, slow: 0.5 ** times, unit: 1 / 32767 };
}
export function* cook({ name, loop, v = 0 }) {
  const [loud, len, count, wet, make, fixed, less] = loop ? [] : RECIPES[name];
  if (loop) { const [v, d, join, parts] = LOOPS[name], o = new Float32Array((d + 1) * SR); yield; for (const l of parts(d + 1)) yield* l.run(o, 1); return yield* finish(o, v, d * SR, join); }
  const ls = make(v), o = new Float32Array(Math.ceil((Math.max(...ls.map((l) => l.end)) + (wet > 0.02 ? 0.35 + wet * 4 : wet ? 0.1 : 0.02)) * SR)), p = fixed ? 1 : rnd(1.06, 0.94); yield;
  for (const l of ls) yield* l.run(o, p); if (wet) yield* room(o, wet); const r = yield* finish(o, loud); return less ? yield* small(r, less) : r;
}
// What sound.js has to know about each sound without knowing the recipe
export const MENU = { sounds: Object.fromEntries(Object.entries(RECIPES).map(([name, r]) => [name, { gap: r[1], count: r[2], fixed: !!r[5], late: name[0] === '_' && !!r[6] }])), loops: Object.keys(LOOPS) };
if (typeof WorkerGlobalScope !== 'undefined' && globalThis instanceof WorkerGlobalScope) { // one job at a time, in the order in which they come in; the samples move over without being copied
  onmessage = ({ data: job }) => { let snd = null; try { const g = cook(job); let r; do r = g.next(); while (!r.done); snd = r.value; if (snd.x.length > snd.n) snd.x = snd.x.slice(0, snd.n); } catch { /* this one stays silent */ } postMessage({ job: job.id, snd }, snd ? [snd.x.buffer] : []); };
  postMessage({ menu: MENU });
}
