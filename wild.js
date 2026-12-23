// The animals. A hundred years ago the zoos broke open; the heat did the rest. Every kind has one clear rule. No graphics in here.
import { CLANS, SIZE, cell, mid, heart, away, lost } from './rules.js';
export const BEASTS = {
  boar: { name: 'Wild boar', hp: 55, hit: 8, every: 1.1, speed: 4.6, walk: 1.1, meat: 200, far: 16, note: 'A lot of meat, but it fights back. Never send one villager alone.' },
  croc: { name: 'Crocodile', hp: 90, hit: 20, every: 6, speed: 1.8, meat: 120, reach: 4.2, note: 'Swims along the bank and grabs whoever is fishing there.' },
  tiger: { name: 'Tiger', hp: 120, hit: 13, every: 1, speed: 5.4, walk: 1.8, meat: 90, sees: 24, far: 30, note: 'Hunts at night, only people who are alone. Fire keeps it away.' },
  monkey: { name: 'Monkey', hp: 12, speed: 3.7, walk: 1.5, note: 'Leaves you alone.' },
  cow: { name: 'Wild cow', hp: 70, speed: 2.7, walk: 0.8, meat: 150, note: 'Send a villager to lead it to your pen. In there it gives food for as long as it lives.' },
  elephant: { name: 'Elephant', hp: 360, hit: 28, every: 1.8, speed: 3.6, walk: 0.9, meat: 350, far: 22, fruit: 60, note: 'Peaceful until you hurt it. The Gardens can tame it with 60 food: it carries what they gather, and it fights.' },
};
export const addBeast = (g, kind, x, z, more = {}) => { const b = { id: g.nextId++, wild: true, kind, x, z, home: [x, z], dir: 0, path: [], wait: g.rand() * 5, hp: BEASTS[kind].hp, dead: false, gone: false, prey: null, hit: 0, blow: 0, track: 0, ...more }; g.beasts.push(b); return b; };
const fromHome = (b) => Math.hypot(b.x - b.home[0], b.z - b.home[1]);
function chase(g, b, dt) {
  const B = BEASTS[b.kind], p = b.prey; if (away(b, p) < 1.9) { b.path = []; b.dir = Math.atan2(p.x - b.x, p.z - b.z); if (b.hit <= 0) { b.hit = B.every; b.blow = 0.5; g.wound(p, B.hit, b); } return; }
  if ((b.track -= dt) <= 0) { b.track = 0.5; if (!g.after(b, p)) { b.prey = null; b.path = []; return; } } b.moving = b.path.length > 0; g.walk(b, B.speed * dt);
}
const calm = (g, b, dt) => g.stroll(b, dt, fromHome(b) > 12 ? BEASTS[b.kind].speed * 0.7 : BEASTS[b.kind].walk);
function grudge(g, b, dt) { // boar and elephant: leave them alone and they leave you alone
  if (b.prey && (lost(b.prey) || fromHome(b) > BEASTS[b.kind].far)) { b.prey = null; b.path = []; } if (b.prey) return chase(g, b, dt);
  b.hp = Math.min(BEASTS[b.kind].hp, b.hp + dt); if ((b.still = Math.max(0, (b.still ?? 0) - dt)) > 0) { b.path = []; return; } if (b.trust) b.trust = Math.max(0, b.trust - dt / 20); calm(g, b, dt);
}
export const alone = (g, p) => !g.lit(p.x, p.z) && !g.people.some((q) => q !== p && q.clan === p.clan && Math.abs(q.x - p.x) < 6 && Math.abs(q.z - p.z) < 6);
function tiger(g, b, dt) {
  const B = BEASTS.tiger, up = g.night() && b.fed !== g.nights; b.lie = false; b.hp = Math.min(B.hp, b.hp + dt * 0.7); b.shy = Math.max(0, (b.shy ?? 0) - dt);
  if (b.prey) { if (lost(b.prey)) { b.prey = null; b.path = []; if (!b.angry) { b.fed = g.nights; b.eat = 7; } b.angry = false; } else if (g.lit(b.x, b.z) || fromHome(b) > B.far + 6 || (b.angry ? b.hp < B.hp * 0.35 : !alone(g, b.prey))) { b.prey = null; b.angry = false; b.shy = 9; b.path = []; } else return chase(g, b, dt); }
  if ((b.eat = Math.max(0, (b.eat ?? 0) - dt)) > 0) return;
  if (up && !b.shy) { if ((b.look = (b.look ?? 0) - dt) <= 0) { b.look = 0.7; let bd = B.sees; for (const p of g.people) { if (p.kind === 'elephant' || CLANS[p.clan.kind].wild) continue; const d = away(b, p); if (d < bd && Math.hypot(p.x - b.home[0], p.z - b.home[1]) < B.far && alone(g, p)) { bd = d; b.prey = p; } } if (b.prey) { b.track = 0; g.events.push({ t: 'stalk', b, p: b.prey }); return; } } return calm(g, b, dt); }
  if (fromHome(b) < 1.5) { b.path = []; b.lie = true; return; } if (!b.path.length && (b.track -= dt) <= 0) { b.track = 1; b.path = g.route(b, { x0: cell(b.home[0]), x1: cell(b.home[0]), z0: cell(b.home[1]), z1: cell(b.home[1]) }, 0).path; } b.moving = b.path.length > 0; g.walk(b, B.speed * 0.75 * dt);
}
const guard = (g, b) => g.people.some((p) => p.kind !== 'folk' && p.kind !== 'elephant' && p.kind !== 'caravan' && Math.abs(p.x - b.x) < 4 && Math.abs(p.z - b.z) < 4);
function croc(g, b, dt) { // `trail`: a line of places in the water it swims up and down
  b.hp = Math.min(BEASTS.croc.hp, b.hp + dt * 0.4); const B = BEASTS.croc; if (b.prey && (lost(b.prey) || away(b, b.prey) > B.reach + 3)) b.prey = null; if (b.blow > 0) return; if (g.time < (b.asleep ?? 0)) return;
  if (b.hit <= 0) { let p = null, bd = B.reach; for (const q of g.people) { const d = away(b, q); if (d < bd && q.kind !== 'elephant' && q.kind !== 'caravan' && !CLANS[q.clan.kind].wild) { bd = d; p = q; } } if (p) { b.prey = p; b.hit = B.every; b.blow = 0.9; b.dir = Math.atan2(p.x - b.x, p.z - b.z); g.events.push({ t: 'snap', b, p }); g.wound(p, B.hit, b); return; } }
  if ((b.wait -= dt) > 0) return; const to = b.trail[b.at]; b.path = [to]; b.moving = true; g.walk(b, B.speed * dt); if (!b.path.length) { if (b.stops.has(b.at)) b.wait = 11; if (b.at + b.way < 0 || b.at + b.way >= b.trail.length) b.way = -b.way; b.at += b.way; }
}
export const HERD = { most: 4, food: 0.2, calf: 75, wild: 4, theirs: 9 }; // cows in one pen; food a second from each; seconds to a calf; seconds to win over a wild one, or one of somebody else's
const SPOTS = [[-1, 1.3], [1.3, 0.3], [0.7, 1.6], [0, 0.2]];
export const herd = (g, pen) => g.beasts.filter((b) => b.pen === pen && !b.dead), space = (g, clan) => g.buildings.filter((q) => q.type === 'pen' && q.clan === clan && q.done >= 1 && !q.dead).find((q) => herd(g, q).length < HERD.most) ?? null;
const settle = (g, b) => { const l = herd(g, b.pen).filter((q) => q !== b && q.in), n = [0, 1, 2, 3].find((i) => !l.some((q) => q.slot === i)) ?? 0, [x, z] = heart(b.pen.rect); Object.assign(b, { in: true, slot: n, x: x + SPOTS[n][0], z: z + SPOTS[n][1], path: [], dir: n * 1.7 + 0.6, moving: false }); };
export function free(g, b) { if (b.in) { const s = g.around(b.x, b.z, 1, new Set())[0]; if (s !== undefined) [b.x, b.z] = [mid(s % SIZE), mid((s / SIZE) | 0)]; } b.in = false; b.pen = b.owner = null; b.path = []; b.home = [b.x, b.z]; }
export function lead(g, b, clan) { const from = b.owner ?? null; free(g, b); b.pen = space(g, clan); b.owner = clan; b.track = 0; b.trust = 0; if (from) from.grudge = (from.grudge ?? 0) + 1; return from; }
export function milk(g, pen, dt) { // food comes in by itself, and two or more get calves
  const n = herd(g, pen).filter((b) => b.in).length; pen.milk = (pen.milk ?? 0) + n * HERD.food * (pen.clan.pace ?? 1) * dt; if (pen.milk >= 5) { pen.milk -= 5; pen.clan.stock.food += 5; g.events.push({ t: 'milk', b: pen, n: 5 }); }
  if (n < 2 || herd(g, pen).length >= HERD.most) { pen.calf = 0; return; } if ((pen.calf = (pen.calf ?? 0) + dt) < HERD.calf) return; pen.calf = 0; const b = addBeast(g, 'cow', ...heart(pen.rect), { pen, owner: pen.clan }); settle(g, b); g.events.push({ t: 'calf', b, clan: pen.clan });
}
function cow(g, b, dt) {
  b.prey = null; b.hp = Math.min(BEASTS.cow.hp, b.hp + dt * 0.5); if (b.pen?.dead) { const clan = b.owner; free(g, b); g.events.push({ t: 'loose', b, clan }); } if (b.in) return; if (b.trust) b.trust = Math.max(0, b.trust - dt / 20);
  if (!b.pen) { if ((b.still = Math.max(0, (b.still ?? 0) - dt)) > 0) { b.path = []; return; } return calm(g, b, dt); }
  if (away(b, b.pen) < 1.7) { settle(g, b); g.events.push({ t: 'penned', b, clan: b.owner }); return; } if (!b.path.length && (b.track -= dt) <= 0) { b.track = 1; b.path = g.route(b, b.pen.rect, 1).path; } b.moving = b.path.length > 0; g.walk(b, BEASTS.cow.speed * dt);
}
const MIND = { cow, boar: grudge, elephant: grudge, tiger, monkey: calm, croc };
export function wild(g, dt) {
  for (const b of g.beasts) { b.moving = false; if (b.dead) { if (b.back && g.time > b.back) Object.assign(b, { dead: false, back: 0, hp: BEASTS[b.kind].hp, x: b.home[0], z: b.home[1], ax: undefined, path: [], loot: 0, raid: null, flee: false, next: g.time + 60 }); continue; } b.hit -= dt; b.blow = Math.max(0, b.blow - dt); MIND[b.kind](g, b, dt); }
  for (const f of g.flocks) { if (f.up > 0) { f.up -= dt; continue; } if ((f.look = (f.look ?? g.rand()) - dt) > 0) continue; f.look = 0.4; let n = 0, who = null; const close = (o) => Math.abs(o.x - f.x) < 9 && Math.abs(o.z - f.z) < 9; for (const p of g.people) if (p.kind !== 'folk' && p.kind !== 'elephant' && p.kind !== 'caravan' && close(p)) { n++; who = p.clan; } for (const o of g.foes) if (!o.dead && close(o)) n += 3; if (n >= 3) { f.up = 13; f.at = g.time; g.events.push({ t: 'birds', f, clan: who }); } }
}
export function slay(g, b, by) {
  b.dead = true; b.path = []; b.prey = b.raid = null; if (b.loot && by?.clan) { by.clan.stock.food += b.loot; g.events.push({ t: 'back', b, clan: by.clan, n: b.loot }); } b.loot = 0; const B = BEASTS[b.kind]; if (b.kind === 'croc' || b.in) { b.in = false; const s = g.around(b.x, b.z, 1, new Set())[0]; if (s !== undefined) [b.x, b.z] = [mid(s % SIZE), mid((s / SIZE) | 0)]; } // washed ashore
  if (B.meat) b.node = g.addNode({ kind: 'food', way: 'meat', name: 'Meat', flat: true, reach: 1, left: B.meat, all: B.meat, rect: { x0: cell(b.x), x1: cell(b.x), z0: cell(b.z), z1: cell(b.z) }, x: b.x, z: b.z, h: 0.4, deer: b }); else b.back = g.time + 150; g.events.push({ t: 'slain', b, by });
}
export function stung(g, b, by) { // it was hit and still stands
  if (by.kind && !by.rect && (!b.prey || lost(b.prey) || b.kind !== 'croc')) { if (!b.prey || lost(b.prey)) { b.prey = by; b.track = 0; } b.angry = true; b.trust = 0; }
}
export { mid };
