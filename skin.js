// Loads the squeezed pictures made by art/squeeze.mjs. They stay squeezed on the graphics chip: a quarter of the memory of an ordinary picture.
const FORMAT = 0x8E8C; // BC7, colours already multiplied by see-through
export const canSkin = (gl) => !!gl.getExtension('EXT_texture_compression_bptc') && typeof DecompressionStream === 'function';
// small: also keep the smaller copies, for zooming out. Gives null when this computer or this picture can't do it: then use the webp.
// w, h = size on the chip (for looking up a part); width, height = the real picture, up to 3 pixels less.
export async function skin(gl, name, small = true) {
  if (!canSkin(gl)) return null;
  try { const d = await read(name, small); return d && { t: put(gl, d), w: d.w, h: d.h, width: d.width, height: d.height, pen: true, name, small }; } catch (e) { console.warn('skin', name, e); return null; }
}
// After the graphics chip was taken away and given back: every picture is empty at once (nothing breaks) and comes back by itself. Gives the names that failed.
export async function reskin(gl, list) {
  for (const k of list) if (k.lazy) { k.full = k.job = null; k.w = k.lw; k.h = k.lh; }
  for (const k of list) { k.t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, k.t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 1, 1); }
  const again = lows(gl), back = await Promise.all(list.map(async (k) => { const s = k.lazy ? (await again)?.[k.name] : await skin(gl, k.name, k.small); if (s) { gl.deleteTexture(k.t); k.t = s.t; if (k.lazy) k.low = s.t; } return s ? null : k.name; })); return back.filter(Boolean);
}
async function read(name, small, skip = 0) { // skip: leave out this many of the biggest sizes
  const res = await fetch(`./sprites/${name}.bc7.gz`); if (!res.ok) return null; const raw = new Uint8Array(await res.arrayBuffer()), zipped = raw[0] === 0x1f && raw[1] === 0x8b; // some servers unzip on the way
  const from = (zipped ? new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip')) : new Blob([raw]).stream()).getReader(); let all = null, n = 0, head = new Uint8Array(0), d = null;
  for (;;) {
    let { done, value } = await from.read(); if (done) break;
    if (!all) { const h = new Uint8Array(head.length + value.length); h.set(head); h.set(value, head.length); head = h; if (h.length < 16) continue; d = shape(h, small, skip); all = new Uint8Array(d.size); value = h.subarray(16); }
    if (d.jump) { const j = Math.min(d.jump, value.length); d.jump -= j; value = value.subarray(j); if (!value.length) continue; }
    const v = value.subarray(0, all.length - n); all.set(v, n); n += v.length; if (n === all.length) { from.cancel().catch(() => {}); break; }
  }
  if (!all || n < all.length) throw new Error('file is too short'); d.all = all; return d;
}
function shape(h, small, skip = 0) {
  const v = new DataView(h.buffer, h.byteOffset), u = (i) => v.getUint16(4 + i * 2, true); if (v.getUint32(0, false) !== 0x42433750) throw new Error('not a squeezed picture');
  const d = { w: u(0), h: u(1), width: u(2), height: u(3), levels: [], size: 0, jump: 0 }; skip = Math.min(skip, u(4) - 1); for (let i = 0; i < skip; i++) d.jump += Math.ceil(Math.max(1, d.w >> i) / 4) * Math.ceil(Math.max(1, d.h >> i) / 4) * 16; for (let i = skip; i < (small || skip ? u(4) : 1); i++) { const w = Math.max(1, d.w >> i), h = Math.max(1, d.h >> i), size = Math.ceil(w / 4) * Math.ceil(h / 4) * 16; d.levels.push([w, h, d.size, size]); d.size += size; } return d;
}
function put(gl, { levels, all }) { // no waiting in here, so the pen is never interrupted half way; the pen ties its own pictures again before it draws
  const t = room(gl, levels); levels.forEach((_, i) => fill(gl, levels, all, i)); return t;
}
function room(gl, levels) { const T = gl.TEXTURE_2D, t = gl.createTexture(), [w, h] = levels[0]; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(T, t); gl.texStorage2D(T, levels.length, FORMAT, w, h);
  gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, levels.length > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(T, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(T, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }
function fill(gl, levels, all, i, y = 0, rows = Infinity) { // part of one size: rows of pixels, a multiple of 4
  const [w, h, at] = levels[i], n = Math.min(rows, h - y), line = Math.ceil(w / 4) * 16, a = at + (y / 4) * line; gl.compressedTexSubImage2D(gl.TEXTURE_2D, i, 0, y, w, n, FORMAT, all.subarray(a, a + Math.ceil(n / 4) * line)); return y + n; }

// Pictures that are not always needed. A small copy (a sixteenth) is always there; the sharp one comes when it is drawn or about to be, and goes when nobody has seen it for a while.
const KEEP = 40, STEP = 2e6; // seconds, bytes per picture on the screen
let asked = []; export async function lows(gl, clans) { // all the small copies come in one file, plus one for each clan in the match: { name: picture }. Null when this computer can't do it
  if (!canSkin(gl)) return null;
  if (clans) asked = clans; try { const out = {}; await Promise.all(['', ...asked.map((k) => '-' + k)].map(async (k) => { const res = await fetch(`./sprites/low${k}.bc7.gz`); if (!res.ok) throw new Error(k); let b = new Uint8Array(await res.arrayBuffer()); if (b[0] === 0x1f && b[1] === 0x8b) b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    const n = new DataView(b.buffer).getUint32(0, true), list = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))), all = b.subarray(4 + n);
    for (const [name, [w, h, width, height, at]] of Object.entries(list)) { const a = w >> 2, c = h >> 2, W = Math.ceil(a / 4) * 4, H = Math.ceil(c / 4) * 4, t = put(gl, { levels: [[W, H, at, W * H]], all }), lw = w * W / a, lh = h * H / c; // the chip only takes multiples of 4
      out[name] = { t, low: t, lw, lh, fw: w, fh: h, full: null, job: null, at: -99, w: lw, h: lh, width, height, pen: true, lazy: true, name, small: devicePixelRatio < 1.5 }; } })); return out;
  } catch (e) { console.warn('low', e); return null; }
}
export class Shelf {
  constructor(gl, list, most = 120e6) { this.gl = gl; this.list = list.filter((k) => k.lazy); this.most = most; this.busy = null; this.used = 0; }
  // once per picture on the screen, before anything is drawn. Gives true when it touched the chip.
  tick(now) {
    const { gl } = this, j = this.busy;
    if (j) {
      if (j.k.job !== j) { this.busy = null; return false; } // the chip was lost meanwhile
      if (!j.d) return false; let left = STEP; if (!j.t) j.t = room(gl, j.d.levels); else { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, j.t); }
      while (left > 0 && j.i < j.d.levels.length) { const [w, h] = j.d.levels[j.i], rows = Math.max(4, Math.floor(left / (w * 4)) * 4), y = fill(gl, j.d.levels, j.d.all, j.i, j.y, rows); left -= (y - j.y) * w; j.y = y; if (y >= h) { j.i++; j.y = 0; } }
      if (j.i >= j.d.levels.length) { j.k.full = j.k.t = j.t; j.k.w = j.k.fw; j.k.h = j.k.fh; j.k.size = j.d.size; j.k.job = null; this.used += j.d.size; this.busy = null; } return true;
    }
    let next = null, old = null; for (const k of this.list) { if (k.full) { if (!old || k.at < old.at) old = k; } else if (now - k.at < 2 && !k.bad && (!next || k.at > next.at)) next = k; }
    if (old && (now - old.at > KEEP || (this.used > this.most && now - old.at > 3))) { gl.deleteTexture(old.full); old.full = null; old.t = old.low; old.w = old.lw; old.h = old.lh; this.used -= old.size; return true; }
    if (next) { const job = this.busy = next.job = { k: next, d: null, t: null, i: 0, y: 0 }; read(next.name, next.small).then((d) => { if (!d) throw new Error('gone'); job.d = d; }).catch((e) => { console.warn('shelf', next.name, e); next.bad = true; next.job = null; }); } return false;
  }
  lost() { this.busy = null; this.used = 0; for (const k of this.list) k.full = k.job = null; }
}
