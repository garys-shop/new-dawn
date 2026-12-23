// Finding the way. Quick when one person walks, and when a whole army gets one order: they share one search of the map. No graphics in here.
// 1. `label`: which cells hang together, so nobody searches the whole map for a place that cannot be reached
// 2. `fields`: how far every cell is from a place many people go to; whoever follows it needs no search of their own
// 3. close by, or alone: an ordinary search straight towards the goal
import { SIZE, CLANS, cell, mid } from './rules.js';
let N = 0, cost, from, seen, shut, aim, HF, HI, label, line, turn = 0, who = null, ver = -1, fields = new Map(); const spare = [], NEAR = 14, SHARED = 2, MANY = 24, FAR = 65535, tubs = [[], [], [], [], [], [], [], []];
const room = () => { N = SIZE * SIZE; cost = new Float32Array(N); from = new Int32Array(N); seen = new Int32Array(N); shut = new Int32Array(N); aim = new Int32Array(N); HF = new Float32Array(N * 8); HI = new Int32Array(N * 8); label = new Int32Array(N); other.label = new Int32Array(N); line = new Int32Array(N); };
function areas(g) { // cells with the same number can reach each other
  if (g === who && g.ver === ver) return; if (!N) room(); who = g; ver = g.ver; for (const f of fields.values()) if (f.d) spare.push(f.d); fields.clear(); label.fill(0); const B = B0; let c = 0;
  for (let i = 0; i < N; i++) { if (B[i] || label[i]) continue; c++; let a = 0, b = 0; line[b++] = i; label[i] = c; while (a < b) { const j = line[a++], x = j % SIZE; if (x > 0 && !B[j - 1] && !label[j - 1]) { label[j - 1] = c; line[b++] = j - 1; } if (x < SIZE - 1 && !B[j + 1] && !label[j + 1]) { label[j + 1] = c; line[b++] = j + 1; } if (j >= SIZE && !B[j - SIZE] && !label[j - SIZE]) { label[j - SIZE] = c; line[b++] = j - SIZE; } if (j < N - SIZE && !B[j + SIZE] && !label[j + SIZE]) { label[j + SIZE] = c; line[b++] = j + SIZE; } } }
}
function measure(g, root) { // steps from everywhere to root: 5 straight, 7 slanting
  const d = spare.pop() ?? new Uint16Array(N), B = B0; d.fill(FAR); d[root] = 0; for (const t of tubs) t.length = 0; tubs[0].push(root); let left = 1;
  for (let c = 0; left > 0; c++) { const t = tubs[c & 7]; for (let q = 0; q < t.length; q++) { const i = t[q]; left--; if (d[i] !== c) continue; const x = i % SIZE, w = x > 0 && !B[i - 1], e = x < SIZE - 1 && !B[i + 1], n = i >= SIZE && !B[i - SIZE], s = i < N - SIZE && !B[i + SIZE], a = c + 5, b = c + 7;
    if (w && d[i - 1] > a) { d[i - 1] = a; tubs[a & 7].push(i - 1); left++; } if (e && d[i + 1] > a) { d[i + 1] = a; tubs[a & 7].push(i + 1); left++; } if (n && d[i - SIZE] > a) { d[i - SIZE] = a; tubs[a & 7].push(i - SIZE); left++; } if (s && d[i + SIZE] > a) { d[i + SIZE] = a; tubs[a & 7].push(i + SIZE); left++; }
    if (n && w && !B[i - SIZE - 1] && d[i - SIZE - 1] > b) { d[i - SIZE - 1] = b; tubs[b & 7].push(i - SIZE - 1); left++; } if (n && e && !B[i - SIZE + 1] && d[i - SIZE + 1] > b) { d[i - SIZE + 1] = b; tubs[b & 7].push(i - SIZE + 1); left++; } if (s && w && !B[i + SIZE - 1] && d[i + SIZE - 1] > b) { d[i + SIZE - 1] = b; tubs[b & 7].push(i + SIZE - 1); left++; } if (s && e && !B[i + SIZE + 1] && d[i + SIZE + 1] > b) { d[i + SIZE + 1] = b; tubs[b & 7].push(i + SIZE + 1); left++; } } t.length = 0; }
  return d;
}
// Boats see another map: for them the water is open. Each map keeps its own labels and measures
let afloat = false, other = { label: null, fields: new Map(), who: null, ver: -1 }, B0 = null; const change = (boat) => { if (boat === afloat) return; const now = { label, fields, who, ver }; ({ label, fields, who, ver } = other); other = now; afloat = boat; };
const NONE = () => ({ path: [], ok: false, end: -1 });
export function route(g, p, goal, reach, taken) {
  if (!N) room(); const boat = !!g.sail && !!CLANS[p.clan?.kind]?.boats; change(boat); B0 = boat ? g.sail : g.blocked; areas(g); const B = B0, sx = Math.min(SIZE - 1, Math.max(0, cell(p.x))), sz = Math.min(SIZE - 1, Math.max(0, cell(p.z))), start = sz * SIZE + sx; turn++;
  let a = label[start], b = 0, c = 0, e = 0; if (!a) { a = sx > 0 ? label[start - 1] : 0; b = sx < SIZE - 1 ? label[start + 1] : 0; c = sz > 0 ? label[start - SIZE] : 0; e = sz < SIZE - 1 ? label[start + SIZE] : 0; if (!(a || b || c || e)) return NONE(); }
  const mine = (i) => { const l = label[i]; return l !== 0 && (l === a || l === b || l === c || l === e); };
  // where can they end up?
  let x0 = Math.max(0, goal.x0 - reach), x1 = Math.min(SIZE - 1, goal.x1 + reach), z0 = Math.max(0, goal.z0 - reach), z1 = Math.min(SIZE - 1, goal.z1 + reach), ok = false, root = -1, bd = 1e9;
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const i = z * SIZE + x; if (!mine(i) || (taken && taken.has(i))) continue; aim[i] = turn; ok = true; const d = (x - sx) * (x - sx) + (z - sz) * (z - sz); if (d < bd) { bd = d; root = i; } }
  if (!ok) { // no room there: as close as they can get
    const w = Math.max(goal.x0 - sx, sx - goal.x1, goal.z0 - sz, sz - goal.z1, 0); for (let r = 0; r <= w && root < 0; r++) { const u0 = goal.x0 - r, u1 = goal.x1 + r, v0 = goal.z0 - r, v1 = goal.z1 + r; for (let z = Math.max(0, v0); z <= Math.min(SIZE - 1, v1); z++) { const edge = r === 0 || z === v0 || z === v1; for (let x = u0; x <= u1; x += edge ? 1 : Math.max(1, u1 - u0)) { if (x < 0 || x >= SIZE) continue; const i = z * SIZE + x; if (!mine(i)) continue; const d = (x - sx) * (x - sx) + (z - sz) * (z - sz); if (d < bd) { bd = d; root = i; } } } }
    if (root < 0) return NONE(); aim[root] = turn; x0 = x1 = root % SIZE; z0 = z1 = (root / SIZE) | 0; }
  if (aim[start] === turn) return { path: [], ok, end: ok ? start : -1 };
  // far away and busy: follow the shared measure until they are close
  const cells = [], away = (x, z) => { const u = Math.max(x0 - x, x - x1, 0), v = Math.max(z0 - z, z - z1, 0); return u > v ? u + 0.414 * v : v + 0.414 * u; }; let at = start;
  if (label[start] && away(sx, sz) > NEAR) { const key = ((((z0 + z1) >> 4) * SIZE + ((x0 + x1) >> 4)) * 64) + (label[start] & 63); let f = fields.get(key); if (!f) { if (fields.size >= MANY) { const [k, o] = fields.entries().next().value; if (o.d) spare.push(o.d); fields.delete(k); } fields.set(key, f = { n: 0, d: null }); } if (++f.n > SHARED && !f.d) f.d = measure(g, root);
    if (f.d && f.d[start] < FAR) { const d = f.d; for (let k = 0; k < N; k++) { const x = at % SIZE, z = (at / SIZE) | 0; if (away(x, z) <= NEAR * 0.6 || d[at] === 0) break; const v = d[at]; let next = -1; const w = x > 0 && !B[at - 1], o = x < SIZE - 1 && !B[at + 1], n = z > 0 && !B[at - SIZE], s = z < SIZE - 1 && !B[at + SIZE];
      // straight or slanting, whichever leads down; alternate a little so a crowd does not walk in single file
      const try1 = (i, c) => { if (next < 0 && d[i] === v - c) next = i; }, odd = (p.id ?? 0) + k & 1; if (n && w && !B[at - SIZE - 1]) try1(at - SIZE - 1, 7); if (s && o && !B[at + SIZE + 1]) try1(at + SIZE + 1, 7); if (n && o && !B[at - SIZE + 1]) try1(at - SIZE + 1, 7); if (s && w && !B[at + SIZE - 1]) try1(at + SIZE - 1, 7); const was = next; if (odd || was < 0) { next = -1; if (w) try1(at - 1, 5); if (o) try1(at + 1, 5); if (n) try1(at - SIZE, 5); if (s) try1(at + SIZE, 5); if (next < 0) next = was; }
      if (next < 0) break; at = next; cells.push(at); } } }
  if (aim[at] !== turn) { // search the rest
    let n = 0; const push = (f, i) => { let k = n++; while (k) { const q = (k - 1) >> 1; if (HF[q] <= f) break; HF[k] = HF[q]; HI[k] = HI[q]; k = q; } HF[k] = f; HI[k] = i; };
    const pop = () => { const top = HI[0], f = HF[--n], i = HI[n]; let k = 0; for (;;) { let a = 2 * k + 1; if (a >= n) break; if (a + 1 < n && HF[a + 1] < HF[a]) a++; if (f <= HF[a]) break; HF[k] = HF[a]; HI[k] = HI[a]; k = a; } HF[k] = f; HI[k] = i; return top; };
    cost[at] = 0; from[at] = -1; seen[at] = turn; push(0, at); let end = -1;
    while (n) { const i = pop(); if (shut[i] === turn) continue; shut[i] = turn; if (aim[i] === turn) { end = i; break; } const x = i % SIZE, z = (i / SIZE) | 0, c0 = cost[i];
      for (let dz = -1; dz <= 1; dz++) { const nz = z + dz; if (nz < 0 || nz >= SIZE) continue; for (let dx = -1; dx <= 1; dx++) { const nx = x + dx; if ((!dx && !dz) || nx < 0 || nx >= SIZE) continue; const j = nz * SIZE + nx; if (B[j] || (dx && dz && (B[z * SIZE + nx] || B[nz * SIZE + x]))) continue; const c = c0 + (dx && dz ? 1.414 : 1); if (seen[j] !== turn || c < cost[j]) { seen[j] = turn; cost[j] = c; from[j] = i; push(c + 1.15 * away(nx, nz), j); } } } }
    if (end < 0) return NONE(); const rest = []; for (let i = end; i !== at && i >= 0; i = from[i]) rest.push(i); for (let i = rest.length - 1; i >= 0; i--) cells.push(rest[i]); at = end; }
  // cut corners where there is a clear straight line, so people don't walk like chess pieces
  const path = []; let px = sx, pz = sz, k = 0; const free = (x, z) => x >= 0 && z >= 0 && x < SIZE && z < SIZE && !B[z * SIZE + x], open = (i) => clear(free, px, pz, i % SIZE, (i / SIZE) | 0);
  while (k < cells.length) { let far = k, hop = 8; while (hop) { const q = Math.min(cells.length - 1, far + hop); if (q > far && open(cells[q])) far = q; else hop >>= 1; } const i = cells[far]; px = i % SIZE; pz = (i / SIZE) | 0; path.push([mid(px), mid(pz)]); k = far + 1; }
  return { path, ok, end: ok ? at : -1 };
}
export function clear(free, ax, az, bx, bz) { const n = Math.ceil(Math.hypot(bx - ax, bz - az) * 2), dx = (bx - ax) / n, dz = (bz - az) / n; for (let i = 1; i <= n; i++) { const x = ax + 0.5 + dx * i, z = az + 0.5 + dz * i, u = Math.floor(x - 0.3), v = Math.floor(z - 0.3), s = Math.floor(x + 0.3), t = Math.floor(z + 0.3); if (!free(u, v) || (s !== u && !free(s, v)) || (t !== v && (!free(u, t) || (s !== u && !free(s, t))))) return false; } return true; }
