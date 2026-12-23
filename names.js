// What the game side (sound.js) and the kitchen (cook.js, voices.js) both need. Kept tiny, because both sides load it.
export const SR = 32000, rnd = (a = 1, b = 0) => b + Math.random() * (a - b), pick = (l) => l[(Math.random() * l.length) | 0], clamp = (v, a, b) => Math.min(b, Math.max(a, +v || 0));
export const SPEAKS = ['seine', 'roofs', 'gardens', 'cite'], SAYS = ['yes', 'go', 'fight', 'hello', 'angry'], called = (clan, what, high) => `_${clan} ${what}${what === 'song' ? '' : high ? ' high' : ' low'}`;
