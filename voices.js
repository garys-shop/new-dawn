// The people's voices: a made-up language, one way of speaking for each clan, and the humming around the fire. Everything is calculated, no recordings.
// How it hangs together: WORDS (written sounds) -> spell() turns them into mouth positions -> talk() is the throat that moves smoothly from one to the next.
// sound.js cooks these like all its other sounds and decides when somebody may speak.

import { called } from './names.js';

// ---- The sounds of the language. d: how long, f: the three resonances of the mouth, v: voice, h: breath, s: hiss [loudness, pitch, sharpness]
const V = { a: [730, 1150, 2440], e: [520, 1800, 2480], i: [300, 2200, 2950], o: [500, 880, 2400], u: [330, 830, 2240], y: [310, 1700, 2200], E: [500, 1420, 2400] };
const stop = (d, f, burst, voiced, h = 0) => [{ d, f, v: voiced }, { d: 0.012, f, v: voiced, s: burst, quick: 1 }, ...(h ? [{ d: h, f, v: 0.05, h: 0.5 }] : [])];
const C = {
  m: [{ d: 0.07, f: [260, 1050, 2200], v: 0.6 }], n: [{ d: 0.06, f: [260, 1500, 2500], v: 0.6 }], l: [{ d: 0.055, f: [350, 1150, 2600], v: 0.7 }], w: [{ d: 0.06, f: [310, 680, 2200], v: 0.65 }],
  r: [{ d: 0.085, f: [430, 1300, 1900], v: 0.8, roll: 1 }], v: [{ d: 0.055, f: [300, 1100, 2300], v: 0.5, s: [0.1, 3800, 0.8] }], z: [{ d: 0.065, f: [300, 1600, 2500], v: 0.45, s: [0.22, 4900, 2] }],
  s: [{ d: 0.085, f: [330, 1600, 2600], v: 0, s: [0.42, 5400, 2.2] }], S: [{ d: 0.09, f: [330, 1700, 2500], v: 0, s: [0.45, 3000, 2] }], x: [{ d: 0.08, f: [500, 1300, 2300], v: 0, s: [0.4, 1500, 2.2] }], h: [{ d: 0.05, f: [600, 1300, 2400], v: 0.05, h: 0.8 }],
  p: stop(0.05, [300, 800, 2200], [0.7, 900, 1], 0, 0.015), t: stop(0.045, [320, 1700, 2600], [0.8, 4000, 1.4], 0, 0.016), k: stop(0.05, [320, 1900, 2300], [0.9, 1900, 1.8], 0, 0.024),
  b: stop(0.05, [270, 800, 2200], [0.35, 800, 1], 0.22), d: stop(0.045, [270, 1700, 2600], [0.4, 3400, 1.2], 0.22), g: stop(0.05, [270, 1900, 2300], [0.4, 1700, 1.6], 0.22),
  '-': [{ d: 0.05, f: [500, 1400, 2400], v: 0 }],
};
// ---- How each clan speaks. hz: pitch of a man, size: throat (below 1 = larger body), slow, range: how much it sings, lilt: up or down at the end, air: breath, rough: hoarse, dull: softer top, glide: how slowly the mouth moves
const CLAN = {
  seine: { hz: 136, size: 1.03, slow: 1.05, range: 1.15, lilt: 4.5, air: 0.2, rough: 0.012, dull: 0.65, glide: 20 }, // sly: half whispered, slides upwards as if it knows more
  roofs: { hz: 92, size: 0.93, slow: 1.04, range: 0.85, lilt: -2.5, air: 0.05, rough: 0.02, dull: 0.75, glide: 15 }, // proud: low, measured, rolling r
  gardens: { hz: 114, size: 0.98, slow: 1.2, range: 0.55, lilt: 0.5, air: 0.1, rough: 0.008, dull: 0.5, glide: 26 }, // patient: round, long, almost level
  cite: { hz: 104, size: 0.98, slow: 1.1, range: 1.05, lilt: -1.5, air: 0.06, rough: 0.03, dull: 0.72, glide: 14 }, // wise: deep, warm and calm
};
// ' stands before the syllable that is stressed, : makes a vowel long
const WORDS = {
  seine: { yes: ["lis'ua", "s'ae", "vel'i", "sil'o", "'iSae"], go: ["suv'ala", "laS'io", "vis'alue", "os'elia", "l'uSeva"], fight: ["S'ilvaras", "vis'aSa", "s'ules'a"], hello: ["al'uesi", "s'elumi'a", "osi'ela"], angry: ["S'e-vuS'a", "niS'alas", "sus'avi"] },
  roofs: { yes: ["d'orr", "orv'an", "t'arra", "ord'am", "bar'o"], go: ["ad'orvan", "tar'odran", "org'ava", "brod'ar", "darv'oro"], fight: ["arg'ador", "v'ardrog'a", "dr'andagor"], hello: ["ov'ardan", "dob'aron", "tor'adal"], angry: ["gr'a-dav'a", "norb'adar", "drag'arra"] },
  gardens: { yes: ["m'una", "ow'a:", "n'oma", "wam'u", "un'o:"], go: ["om'awa", "wen'uma", "nul'owe", "am'onu", "lum'ano"], fight: ["wom'aru", "n'amawo", "bam'uwa"], hello: ["nam'oa", "aw'emo", "mol'una"], angry: ["n'u-wom'a", "mom'aru", "ub'anal"] },
  cite: { yes: ["k'at", "t'ek", "pr'ax", "tr'ak", "k'eta"], go: ["tr'ekta", "kap'ex", "p'atek", "g'eskta", "t'akra"], fight: ["krat'axka", "t'aktar'ek", "pr'extak'a"], hello: ["x'etarak", "ek'apret", "k'eskat'o"], angry: ["kr'ex-tap'a", "zg'atrak", "axk'atraxe"] },
};
// what is meant: [loudness, the line of the voice from start to end (half tones), slower, force 0..1]
const MEANS = { yes: [0.055, [1, 3, -1], 1, 0.15], go: [0.055, [3, 2, -3], 0.95, 0.3], fight: [0.075, [4, 7, 4], 0.88, 0.9], hello: [0.055, [0, 4, 0], 0.98, 0.1], angry: [0.07, [7, 5, -1], 0.88, 1] };
// Three tunes a clan: [half tones above D, length]. Only notes that fit under every scale of the music. how: the sound they hum on; low: the note one voice keeps holding
const SONGS = {
  seine: { how: 'y', low: 0, tunes: [[[7, 2], [10, 1], [7, 1], [5, 2], [2, 1], [0, 3]], [[0, 1], [2, 1], [5, 2], [7, 3], [5, 1], [2, 2]], [[12, 2], [10, 1], [7, 2], [5, 1], [7, 3]]] },
  roofs: { how: 'o', low: -5, tunes: [[[0, 3], [5, 1.5], [7, 1.5], [5, 1], [0, 3]], [[7, 3], [5, 1.5], [2, 1.5], [0, 4]], [[0, 2], [2, 1], [5, 3], [2, 1], [0, 3]]] },
  gardens: { how: 'm', low: 0, tunes: [[[0, 2], [2, 2], [5, 2], [2, 2], [0, 3]], [[5, 2.5], [7, 2.5], [5, 2.5], [2, 3]], [[7, 2], [5, 2], [7, 2], [5, 2], [0, 3]]] },
  cite: { how: 'u', low: -5, tunes: [[[0, 1], [0, 1], [5, 1], [7, 2], [5, 1], [2, 1], [0, 2.5]], [[7, 1], [7, 1], [10, 2], [7, 1], [5, 1], [0, 3]], [[0, 1], [5, 1], [7, 1.5], [0, 1], [5, 1], [2, 1], [0, 2.5]]] },
};

export function makeVoices({ SR, layer, rnd }) {
  // Written word -> mouth positions one after the other, each with its own length and pitch
  function spell(text, c, line, slow) {
    const out = []; let hit = false; for (const ch of text) { if (ch === "'") hit = true; else if (ch === ':') out.at(-1).d *= 1.35; else if (V[ch]) { out.push({ d: hit ? 0.125 : 0.085, f: V[ch], v: hit ? 1 : 0.75, hit }); hit = false; } else out.push(...C[ch].map((s) => ({ ...s }))); }
    const last = out.findLast((s) => s.hit !== undefined), end = out.at(-1); last.d *= 1.2; if (end.v > 0.4) out.push({ ...end, d: 0.07, v: end.v * 0.3 }); /* the last sound dies away, it does not just stop */ for (const s of out) if (!s.quick) s.d *= slow * c.slow * rnd(1.06, 0.94);
    const all = out.reduce((n, s) => n + s.d, 0); let t = 0; for (const s of out) { const u = Math.min(0.999, (t + s.d * 0.6) / all) * 2, i = u | 0; s.tone = (line[i] + (line[i + 1] - line[i]) * (u - i) + (s.hit ? 1.5 : 0)) * c.range + c.lilt * Math.max(0, u - 1) + rnd(0.4, -0.4); t += s.d; } return out;
  }
  // The throat. segs: mouth positions; hz: pitch; size: how small the throat; slide: how slowly the pitch follows (ms); swell: [rise, fall] in seconds
  const talk = (at, segs, { hz, size, air = 0.1, rough = 0.01, dull = 0.5, glide = 14, open = 0.62, slide = 28, vib = 0, swell, lift = 2.4, loud = 1 }) => layer(at, segs.reduce((n, s) => n + s.d, 0) + 0.05, (n) => {
    const F = [...segs[0].f, 3450, 4400], B = [80, 95, 140, 220, 300].map((b) => -Math.exp(-2 * Math.PI * b * size / SR)), a = new Float64Array(5), b = new Float64Array(5), y1 = new Float64Array(5), y2 = new Float64Array(5), move = 1 - Math.exp(-1 / glide), bend = 1 - Math.exp(-1 / slide);
    let k = 0, left = segs[0].d * SR, tone = segs[0].tone, v = 0, h = 0, s = 0, w = 0, ph = 0, jit = 1, amp = 1, dark = 0, deep = 0, g = 0.1, q = 1, a1 = 0, b1 = 0, b2 = 0; const seed = rnd(9), wob = rnd(5.6, 4.8);
    return (i) => {
      if (!(i & 31)) { // a thousand times a second the mouth moves on
        while (k < segs.length && left <= 0) if (++k < segs.length) left += segs[k].d * SR; left -= 32; const x = segs[k], T = i / SR, m = x ?? segs[segs.length - 1]; // past the last one the voice dies out
        for (let j = 0; j < 5; j++) { if (j < 3) F[j] += (m.f[j] - F[j]) * move; const e = B[j], c = 2 * Math.sqrt(-e) * Math.cos(2 * Math.PI * Math.min(0.45 * SR, F[j] * size) / SR); b[j] = c; a[j] = 1 - c - e; }
        tone += (m.tone - tone) * bend; w = hz * Math.pow(2, (tone + 0.18 * Math.sin(T * 7.3 + seed) + 0.12 * Math.sin(T * 17.1 + seed * 3) + vib * Math.sin(T * 2 * Math.PI * wob + seed)) / 12) / SR;
        const full = (x?.v ?? 0) * (x?.roll ? 0.3 + 0.7 * (0.5 + 0.5 * Math.cos(2 * Math.PI * 27 * T)) : 1), to = x?.s?.[0] ?? 0; v += (full - v) * 0.14; h += ((x?.h ?? 0) - h) * 0.14; s += (to - s) * (x?.quick ? 0.5 : 0.12); if (to) { g = Math.tan(Math.PI * Math.min(0.42, x.s[1] / SR)); q = 1 / x.s[2]; a1 = 1 / (1 + g * (g + q)); }
      }
      ph += w * jit; if (ph >= 1) { ph -= 1; jit = 1 + rough * rnd(1, -1); amp = 1 - 3 * rough * Math.random(); } const o = ph / open, noise = rnd(1, -1);
      let y = ((o < 1 ? (2 - 3 * o) * o * amp : 0) + air * noise * (o < 1 ? 0.5 : 0.15)) * v + noise * h * 0.16; dark += dull * (y - dark); y = dark; // the vocal cords: open slowly, close with a snap
      for (let j = 0; j < 5; j++) { const z = a[j] * y + b[j] * y1[j] + B[j] * y2[j]; y2[j] = y1[j]; y1[j] = z; y = z; }
      if (s > 0.001) { const hp = (noise - (g + q) * b1 - b2) * a1, bp = g * hp + b1, lp = g * bp + b2; b1 = g * hp + bp; b2 = g * bp + lp; y += bp * q * s; }
      deep += 0.3 * (y - deep); y += lift * (y - deep); // a mouth is brighter than five resonances alone
      if (swell) y *= Math.min(1, i / (swell[0] * SR), (n - i) / (swell[1] * SR)); return y * loud;
    };
  });
  const word = (clan, what, high) => (n) => { const c = CLAN[clan], [, line, slow, force] = MEANS[what]; return [talk(0, spell(WORDS[clan][what][n], c, line, slow), { hz: c.hz * (high ? 1.6 : 1), size: c.size * (high ? 1.15 : 1), air: c.air * (1 - 0.5 * force), rough: c.rough * (1 + force), dull: Math.min(1, c.dull * (1 + 0.6 * force)), glide: c.glide, open: 0.66 - 0.16 * force })]; };
  // Around the fire: two men and two women hum the tune, never quite together, and one low voice holds a single note
  const song = (clan) => (n) => { const c = CLAN[clan], { how, low, tunes } = SONGS[clan], tune = tunes[n], beat = 7 / tune.reduce((s, [, l]) => s + l, 0), hum = (l, tone) => [{ d: 0.1, f: C.m[0].f, v: 0.45, tone }, { d: l * beat - 0.1, f: V[how] ?? C.m[0].f, v: 0.9, tone }];
    return [[0, 1, 0.8], [0.06, 1.004, 0.7], [0.03, 2.003, 0.3], [0.1, 1.994, 0.25], [0, 1.002, 0.55, 1]].map(([at, m, loud, keep]) => talk(at, keep ? hum(7 / beat, low) : tune.flatMap(([t, l]) => hum(l * rnd(1.015, 0.985), t)), { hz: 146.83 * m, size: c.size * (m > 1.5 ? 1.15 : 1), air: 0.12, rough: 0.008, dull: 0.16, glide: 45, slide: 55, vib: 0.16, open: 0.75, lift: 0, swell: [0.5, 1.4], loud })); };
  const out = {}; for (const clan in CLAN) { for (const what in MEANS) for (const high of [0, 1]) out[called(clan, what, high)] = [MEANS[what][0], 0, WORDS[clan][what].length, 0.012, word(clan, what, high), 1, clan === 'gardens' ? 2 : 1]; out[called(clan, 'song')] = [0.042, 0, 3, 0.25, song(clan), 1, 2]; }
  return out;
}
