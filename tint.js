// Gives the blue cloth in a picture the colour of a clan.
export const COLOR = { seine: [47, 125, 224], roofs: [240, 182, 38], gardens: [92, 178, 62], cite: [214, 52, 40] };
export const LOOKS = new Set(['gardens', 'roofs', 'seine', 'cite']); // clans with their own houses
export const css = (kind, a = 1) => `rgba(${COLOR[kind]},${a})`;
export function dye(pic, kind) {
  if (kind === 'seine') return pic; const c = document.createElement('canvas'); c.width = pic.width; c.height = pic.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(pic, 0, 0); const im = g.getImageData(0, 0, c.width, c.height), d = im.data, [R, G, B] = COLOR[kind].map((v) => v / 224);
  for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 8) continue; const r = d[i], e = d[i + 1], b = d[i + 2]; if (b < 34 || b < r * 1.22 || b < e * 1.08) continue; const s = Math.min(1, (b - r) / b * 1.35), w = b * (1 - s); d[i] = Math.min(255, b * R * s + w); d[i + 1] = Math.min(255, b * G * s + w); d[i + 2] = Math.min(255, b * B * s + w); }
  g.putImageData(im, 0, 0); const out = document.createElement('canvas'); out.width = c.width; out.height = c.height; out.getContext('2d').drawImage(c, 0, 0); return out;
}
