// The rules of the game: clans, who walks where, what gets gathered, built and fought over. No graphics in here.
import { BEASTS, addBeast, wild, slay, stung, lead, milk, space, HERD } from './wild.js';
import { route, clear } from './way.js'; import { LEADERS } from './leaders.js'; import { joins, felled, living, mourn } from './life.js';
export { BEASTS };
export const SIZE = 260, HALF = SIZE / 2, CARRY = 10;
// Every clan plays the same way, with a few clear strengths and one weakness. A number multiplies; `sight` and `reach` add metres.
export const CLANS = {
  seine: { name: 'Seine', who: 'River people', gift: 'Only they have boats', how: 'They cross the river and the ponds. The far bank, with its wood, rock and wrecks, is theirs alone.', boats: true },
  roofs: { name: 'Roofs', who: 'People of the old houses', gift: 'Only they can hide', how: 'Fighters who stand still near trees or old houses are not seen, and their first blow lands harder.', hides: true },
  gardens: { name: 'Gardens', who: 'Jungle people', gift: 'Only they tame elephants', how: 'And no tiger or crocodile ever touches them.', wild: true },
  cite: { name: 'Cité', who: 'They kept the lights on', gift: 'All their buildings give light', how: 'At night machines are slow and weak there, tigers stay away, and people heal.', lamps: true },
};
export const TYPES = {
  camp: { name: 'Hearth', cost: { wood: 200, rock: 50 }, size: 5, time: 40, hp: 2400, home: true }, // only for a clan that lost its own
  tent: { name: 'Hut', cost: { wood: 30 }, size: 3, time: 10, hp: 400 },
  war: { name: 'War camp', cost: { wood: 50, rock: 30 }, size: 4, time: 18, hp: 1000 }, // spears and bows
  fire: { name: 'Watchfire', cost: { wood: 10, rock: 10 }, size: 1, time: 4, hp: 120 }, // machines are slow and weak in its light
  store: { name: 'Storehouse', cost: { wood: 30, rock: 20 }, size: 4, time: 13, hp: 600, age: 1 },
  field: { name: 'Field', cost: { wood: 40 }, size: 5, time: 8, hp: 250 },
  rocket: { name: 'Rocket', cost: { wood: 180, food: 160, rock: 60, scrap: 160, cell: 3 }, size: 5, time: 200, hp: 900, age: 3, once: true }, // the other way to win: build it, and keep its pad standing until it is back
  pen: { name: 'Cattle pen', cost: { wood: 60 }, size: 5, time: 12, hp: 400, age: 1 }, // for up to four cows
};
// Four ages. You pay for the next one at your hearth, and it welcomes nobody new until that is done
export const AGES = [
  { name: 'Ashes' },
  { name: 'Roots', cost: { food: 120, wood: 50, rock: 40 }, gives: 'Storehouses, riders and new upgrades' },
  { name: 'Sparks', cost: { food: 190, wood: 115, scrap: 45 }, gives: 'Power cells at the market. But the old machines wake up too' },
  { name: 'New Dawn', cost: { food: 260, wood: 185, scrap: 110 }, gives: 'The rocket, and the best upgrades' },
], AGE_TIME = 40;
// Things you get better at, once and for all. `at`: where you buy it; `age`: from when
export const UPGRADES = {
  axe: { name: 'Stone axe', note: 'Wood comes in 25% faster', at: 'camp', age: 0, cost: { wood: 15, rock: 20 }, time: 8 },
  hook: { name: 'Fish spear', note: 'Fishing goes 30% faster', at: 'camp', age: 0, cost: { wood: 25, rock: 10 }, time: 8 },
  baskets: { name: 'Big baskets', note: 'Villagers carry half as much again', at: 'camp', age: 1, cost: { wood: 80 }, time: 18 },
  rain: { name: 'Rainwater', note: 'Fields give 40% more food', at: 'camp', age: 1, cost: { wood: 60, scrap: 30 }, time: 18 },
  tools: { name: 'Solar tools', note: 'Wood, rock and scrap come in 25% faster', at: 'camp', age: 2, cost: { wood: 100, scrap: 60 }, time: 24 },
  walls: { name: 'Strong walls', note: 'All your buildings have 40% more health', at: 'camp', age: 2, cost: { wood: 100, rock: 100 }, time: 24 },
  blades: { name: 'Hard steel', note: 'Fighters hit 15% harder', at: 'war', age: 1, cost: { food: 80, scrap: 30 }, time: 18 },
  plates: { name: 'Car doors', note: 'Fighters have 20% more health', at: 'war', age: 2, cost: { food: 120, scrap: 60 }, time: 24 },
  legs: { name: 'Light legs', note: 'Fighters walk 15% faster', at: 'war', age: 3, cost: { food: 150, scrap: 80 }, time: 24 },
  edge: { name: 'Blue edge', note: 'Fighters hit another 20% harder', at: 'war', age: 3, cost: { food: 200, scrap: 120 }, time: 30 },
};
export const GOODS = ['wood', 'food', 'rock', 'scrap'], KINDLING = 10; // everything a clan can own; the wood that lights the fire of a cold home
export const TRIP = 180; // seconds a rocket is away. It has to land on the pad it left from
export const HEARTH = { name: 'Hearth', size: 5, hp: 2400, room: 8 }, HOME = { cost: { wood: 40, rock: 20 }, time: 40, hp: 900, room: 7 }, TENT_ROOM = 4, MOST = 60, MEAT = 80, FIND = 60; // FIND: scrap in a ruin
// At every new age you choose: machines or nature. It counts every time, and from Sparks on it brings a fighter of its own
export const WAYS = { m: { name: 'Machines', note: 'Fighters hit 8% harder and wrecks give 20% more', hit: 0.08, scrap: 0.2 }, n: { name: 'Nature', note: 'Fighters have 8% more health and food comes in 12% faster', life: 0.08, food: 0.12 } };
// loose = seconds into the blow when it lands; house = how well it breaks buildings; foe = against machines
export const UNITS = {
  folk: { name: 'Villager', at: 'camp', cost: { food: 50 }, time: 11, hp: 40, hit: 4, range: 5, every: 1.2, loose: 0.6, speed: 4.2, sight: 11, house: 0.4, foe: 2.2 },
  spear: { name: 'Spear fighter', at: 'war', cost: { food: 40, wood: 20 }, time: 13, hp: 90, hit: 11, range: 2, every: 1.2, loose: 0.55, speed: 3.8, sight: 12, house: 1, foe: 1.5, vs: { rider: 2 } },
  bow: { name: 'Archer', at: 'war', cost: { wood: 40, food: 25 }, time: 14, hp: 48, hit: 8, range: 9.5, every: 1.5, loose: 0.85, speed: 4.3, sight: 14, house: 0.25, foe: 1.3, vs: { spear: 3 } },
  rider: { name: 'Rider', at: 'war', cost: { food: 45, scrap: 25 }, time: 14, hp: 100, hit: 11, range: 2, every: 1.2, loose: 0.5, speed: 6.4, sight: 13, house: 0.5, foe: 1.3, vs: { bow: 1.8 }, age: 1 },
  hero: { name: 'Hero', at: '', cost: {}, time: 0, hp: 240, hit: 17, range: 2.6, every: 1.2, loose: 0.55, speed: 4.3, sight: 15, house: 0.8, foe: 2 }, // one for each clan, from Roots on
  caravan: { name: 'Caravan', at: '', cost: {}, time: 0, hp: 130, hit: 0, range: 1, every: 9, loose: 0.5, speed: 3.3, sight: 9, house: 0, foe: 0 }, // a cow from your own pen with goods on its back
  elephant: { name: 'Elephant', at: '', cost: {}, time: 0, hp: 360, hit: 20, range: 2.4, every: 1.8, loose: 0.7, speed: 3.4, sight: 11, house: 1, foe: 1.5 }, // never trained, only tamed
};
export const DAY = 150, NIGHT = 75, DUSK = 18, LIGHT = 7; // seconds of day and night, seconds of warning, metres of firelight
// gap: seconds between two machines; ring, rally: they first surround their target this wide and attack together this long after dark
export const CELLS = { every: 80, most: 1, need: 3 }; // power cells: seconds between two at the market, how many lie there at most, what a rocket takes
export const WAKE = 2; // the age that wakes them: from then on they come every night, for the clans that have the old power
export const SEEKER = { hp: 85, speed: 3.1, hit: 12, every: 1.1, sees: 6, scrap: 15, gap: 0.6, ring: 14, rally: 32, lit: 2.5, most: 26 };
export const GRACE = 180; // seconds a clan without its hearth, and so without its Book, has to build a new one
export const MARKET = { near: 9, give: 100, get: 72, step: 0.07, calm: 0.004 }; // metres around it; you hand over 100 and get about 72 back; every swap moves the price, and it slowly calms down again
// keeps a match open: `near`: a clan smaller than this part of the biggest gets new people `soon` times as fast; machines: `extra` more per part that the leader is ahead, at `most` that many, and `step` more every night
export const EVEN = { near: 0.9, soon: 2.2, from: 1.08, extra: 24, most: 14, step: 5 };
const AMBUSH = 1.6, COVER = 3; // how much harder the first blow from the trees lands; metres to the trees you hide between
const RATE = { wood: 1.1, food: 1.3, rock: 0.9, scrap: 0.9, cell: 0.3, fish: 1.0, meat: 2.2 }; // pieces per second
const THROW = 5, SEARCH = 10, STROLL = 1.2, FULL = 5; // metres a hunting spear flies, seconds to search a ruin, how fast deer walk, longest queue
const RANKS = { spear: 0, hero: 1, rider: 1, bow: 2 }; // who walks in front
const REGROW = 200; // seconds before the jungle has grown a felled tree back
export const CARAVAN = { wood: 40, pay: 0.32, share: 0.5, shut: 120 }; // what it costs; goods for every metre between two homes; what the other clan earns from it; seconds a gate stays closed after a blow
export const cell = (v) => Math.floor(v + HALF);
export const mid = (c) => c - HALF + 0.5;
export const heart = (r) => [mid((r.x0 + r.x1) / 2), mid((r.z0 + r.z1) / 2)];
const inside = (x, z) => x >= 0 && z >= 0 && x < SIZE && z < SIZE;
const gap = (r, x, z) => Math.max(r.x0 - x, x - r.x1, r.z0 - z, z - r.z1, 0); // cells between a spot and a block
const one = (x, z) => ({ x0: x, x1: x, z0: z, z1: z });
export const away = (o, t) => { if (!t.rect) return Math.hypot(t.x - o.x, t.z - o.z); const r = t.rect; return Math.hypot(Math.max(r.x0 - HALF - o.x, o.x - (r.x1 + 1 - HALF), 0), Math.max(r.z0 - HALF - o.z, o.z - (r.z1 + 1 - HALF), 0)); }; // metres to someone, or to the wall of a building
const chose = (clan, k) => { let n = 0; for (const w of clan.way ?? []) if (w === k) n++; return n; };
export const lost = (t) => t.dead || t.gone; // no longer worth a blow
export const fullHp = (o) => (o.foe ? SEEKER.hp : o.wild ? BEASTS[o.kind].hp : o.type ? Math.round((o.type === 'camp' ? (o.raw ? HOME.hp : HEARTH.hp) : TYPES[o.type].hp) * (o.clan?.ups?.has('walls') ? 1.4 : 1)) : Math.round(UNITS[o.kind].hp * (CLANS[o.clan.kind].life ?? 1) * (o.kind !== 'folk' && o.clan.ups?.has('plates') ? 1.2 : 1) * (o.kind !== 'folk' ? 1 + WAYS.n.life * chose(o.clan, 'n') : 1) * (1 + 0.12 * (o.vet ?? 0))));

// Room to search for a way, made once and used again

export class Rules {
  // clans: [{ kind, camp: rect }]; market: rect in the middle, of nobody; book: rect of the Book next to a hearth; lair: where the machines crawl out (without one the nights are safe)
  constructor({ blocked, nodes = [], clans, market = null, lair = null, rand = Math.random, hills = [], bushes = [], cold = false }) { // cold: everybody starts with empty hands and a fire that is not lit
    this.half = HALF; this.ver = 0; /* goes up when something is built, felled or flooded */ this.hills = hills; this.bushes = bushes;
    this.rand = rand; this.blocked = blocked; this.nodes = nodes; this.lair = lair; this.nextId = 1; this.events = [];
    this.people = []; this.buildings = []; this.foes = []; this.deer = []; this.ruins = []; this.stumps = []; this.beasts = []; this.flocks = [];
    this.time = 0; this.nights = 0; this.coming = 0; this.next = 0; this.warned = false; this.over = false; this.winner = null;
    this.market = market && { market: true, rect: market, worth: { wood: 1, food: 1, rock: 1, scrap: 1 } }; if (market) this.fill(market, 1);
    for (const n of nodes) if (!n.open && !n.flat) this.fill(n.rect, 1);
    this.clans = clans.map((c, i) => ({ id: i, kind: c.kind, stock: cold ? { wood: 0, food: 0, rock: 0, scrap: 0, cell: 0 } : { wood: 60, food: 60, rock: 60, scrap: 0, cell: 0 }, age: 0, way: [], ups: new Set(), out: false, tally: { made: 0, lost: 0, beat: 0 } }));
    this.clans.forEach((c, i) => { c.base = this.raise(c, 'camp', clans[i].camp); c.base.done = 1; c.base.cold = c.base.raw = cold; c.base.hp = fullHp(c.base); c.homeless = 0; c.book = clans[i].book ?? null; if (c.book) this.fill(c.book, 1); });
  }
  float(p) { const x = cell(p.x), z = cell(p.z); return !!this.wet && inside(x, z) && this.wet[z * SIZE + x] === 1; } // on the water
  fill(r, v) { this.ver++; for (let z = r.z0; z <= r.z1; z++) for (let x = r.x0; x <= r.x1; x++) if (inside(x, z)) { this.blocked[z * SIZE + x] = v; if (this.sail) this.sail[z * SIZE + x] = v; } }
  free(x, z) { return inside(x, z) && !this.blocked[z * SIZE + x]; }
  raise(clan, type, rect) { const b = { id: this.nextId++, clan, type, rect, done: 0, hp: 1, queue: [], t: 0, study: null }; this.buildings.push(b); if (type !== 'field') this.fill(rect, 1); return b; }
  addNode(n) { this.nodes.push(n); if (!n.open && !n.flat) this.fill(n.rect, 1); return n; }
  addDeer(x, z) { const d = { id: this.nextId++, x, z, home: [x, z], dir: 0, path: [], wait: this.rand() * 5, dead: false }; this.deer.push(d); return d; }
  addBeast(kind, x, z, more) { return addBeast(this, kind, x, z, more); }
  addFlock(x, z) { const f = { id: this.nextId++, x, z, up: 0 }; this.flocks.push(f); return f; }
  addRuin(rect) { const r = { id: this.nextId++, ruin: true, rect, done: 0 }; this.ruins.push(r); this.fill(rect, 1); return r; }
  addPerson(clan, kind, x, z) {
    const p = { id: this.nextId++, clan, kind, x, z, dir: 0, path: [], job: null, phase: 'idle', carry: { kind: null, n: 0 }, hp: 0, look: this.rand() * 0.4, aim: 0, t: 0, spot: -1 };
    p.hp = fullHp(p); this.people.push(p); return p;
  }
  mod(clan, key) { return CLANS[clan.kind][key] ?? 1; }
  mine(clan) { return this.people.filter((p) => p.clan === clan); }
  has(clan, type) { return this.buildings.some((b) => b.clan === clan && b.type === type && b.done >= 1); }
  room(clan) { return Math.min(MOST, (clan.homeless ? 0 : clan.base.raw ? HOME.room : HEARTH.room) + TENT_ROOM * this.buildings.filter((b) => b.clan === clan && b.type === 'tent' && b.done >= 1).length); }
  crowd(clan) { let n = 0; for (const p of this.people) if (p.clan === clan && p.kind !== 'hero') n++; for (const b of this.buildings) if (b.clan === clan) n += b.queue.length; return n; }
  sight(o) { return (o.type ? (o.type === 'camp' ? 21 : o.type === 'fire' ? 14 : 11) : UNITS[o.kind].sight + (this.high(o) ? 3 : 0)) + (CLANS[o.clan.kind].sight ?? 0); }
  high(o) { return this.hills.some(([x, z]) => Math.hypot(o.x - x, o.z - z) < 3.4); } // on top of a hill you see and shoot further
  hidden(p) { return !!p.hid; }
  reach(p) { return p.kind === 'bow' ? (UNITS.bow.range + (CLANS[p.clan.kind].reach ?? 0) + (this.high(p) ? 2.5 : 0) + (p.led ? LEADERS[p.clan.kind].near.reach ?? 0 : 0)) : UNITS[p.kind].range; }
  night() { return this.time % (DAY + NIGHT) >= DAY; }
  lit(x, z) { return this.buildings.some((b) => (b.type === 'camp' || b.type === 'fire' || (CLANS[b.clan.kind].lamps && b.type !== 'field')) && b.done >= 1 && !b.cold && Math.hypot(heart(b.rect)[0] - x, heart(b.rect)[1] - z) < LIGHT); }
  level() { return Math.max(0, ...this.clans.map((c) => c.age)); } // how far the city has come back to life

  // ---------- Getting better: a new age (k = 'age') or an upgrade
  price(clan, k) { return k === 'age' ? AGES[clan.age + 1]?.cost ?? {} : (UPGRADES[k] ?? TYPES[k] ?? UNITS[k]).cost; }
  short(clan, k) { return Object.entries(this.price(clan, k)).find(([g, n]) => clan.stock[g] < n)?.[0] ?? null; } // which supply is missing
  studying(clan, k) { return this.buildings.some((b) => b.clan === clan && b.study?.k === k); }
  cantStudy(b, k) { const c = b.clan, u = UPGRADES[k]; if (c.out || b.done < 1 || b.dead) return 'out'; if (c.homeless) return 'home'; if (b.cold) return 'cold'; if (k === 'age' ? !AGES[c.age + 1] || b.type !== 'camp' || c.age >= (this.last ?? 9) : c.ups.has(k) || u.at !== b.type) return 'done'; if (k === 'age' && b.raw) return 'raw'; if (k !== 'age' && u.age > c.age) return 'age'; return b.study || this.studying(c, k) ? 'busy' : this.short(c, k); }
  study(b, k, way = 'm') { if (this.cantStudy(b, k)) return false; const cost = this.price(b.clan, k); for (const g in cost) b.clan.stock[g] -= cost[g]; b.study = { k, way, cost, t: 0, time: k === 'age' ? AGE_TIME : UPGRADES[k].time }; this.events.push({ t: 'study', b, k }); return true; }
  learned(b) {
    const c = b.clan, { k, way } = b.study; b.study = null; const all = [...this.people, ...this.buildings].filter((o) => o.clan === c), was = all.map(fullHp);
    if (k === 'age') { c.age++; c.way.push(way); } else c.ups.add(k); all.forEach((o, i) => { o.hp *= fullHp(o) / was[i]; });
    this.events.push(k === 'age' ? { t: 'age', clan: c, age: c.age, way } : { t: 'upgrade', clan: c, k }); if (k === 'age' && c.age === 1) joins(this, c);
  }

  // ---------- New people and fighters
  cantTrain(clan, kind) { return clan.out ? 'out' : clan.homeless ? 'home' : clan.base.cold ? 'cold' : UNITS[kind].way && !clan.way.includes(UNITS[kind].way) ? 'way' : (UNITS[kind].age ?? 0) > clan.age ? 'age' : !this.has(clan, UNITS[kind].at) ? 'place' : this.crowd(clan) >= this.room(clan) ? 'room' : Object.entries(UNITS[kind].cost).find(([k, n]) => clan.stock[k] < n)?.[0] ?? null; }
  train(b, kind) {
    if (b.done < 1 || b.dead || UNITS[kind].at !== b.type || b.queue.length >= FULL || this.cantTrain(b.clan, kind)) return false;
    for (const [k, n] of Object.entries(UNITS[kind].cost)) b.clan.stock[k] -= n; b.queue.push(kind); return true;
  }
  undo(b) { if (!b.dead && !b.queue.length && b.study) { for (const [k, n] of Object.entries(b.study.cost)) b.clan.stock[k] += n; b.study = null; return true; } const kind = b.dead ? null : b.queue.pop(); if (!kind) return false; if (!b.queue.length) b.t = 0; for (const [k, n] of Object.entries(UNITS[kind].cost)) b.clan.stock[k] += n; return true; }
  behind(clan) { let most = 0, own = 0; for (const c of this.clans) if (!c.out) { const n = this.crowd(c); if (c === clan) own = n; most = Math.max(most, n); } return most >= 10 && own < most * EVEN.near; } // those without a home join the smaller clan sooner
  launch(b) { b.up = true; b.fuse = TRIP; this.events.push({ t: 'launch', b }); } // it fetches the Ark. Without its pad it cannot come home
  end(clan, rocket) { if (this.over) return; this.over = true; this.winner = clan; this.events.push(rocket ? { t: 'won', clan, rocket } : { t: 'won', clan }); } // a match ends once
  beside(rect, x, z) { // the free spot around a building that is closest to a place
    let best = null, bd = Infinity; for (let m = 1; m < 6 && !best; m++) for (let cz = rect.z0 - m; cz <= rect.z1 + m; cz++) for (let cx = rect.x0 - m; cx <= rect.x1 + m; cx++) { if (gap(rect, cx, cz) !== m || !this.free(cx, cz)) continue; const d = Math.hypot(mid(cx) - x, mid(cz) - z); if (d < bd) { bd = d; best = [mid(cx), mid(cz)]; } } return best;
  }
  work(b, dt) { // a building: trains whoever is in the queue. Buildings do not shoot: people defend them
    if (b.done < 1) return; if (b.cold) { if (b.clan.stock.wood < KINDLING) return; b.clan.stock.wood -= KINDLING; b.cold = false; this.events.push({ t: 'lit', b, clan: b.clan }); } if (b.type === 'pen') return milk(this, b, dt);
    if (b.type === 'rocket') { if (!b.up) this.launch(b); else if ((b.fuse -= dt) <= 0) this.end(b.clan, b); return; }
    if (b.study) { if ((b.study.t += dt) >= b.study.time) this.learned(b); } // meanwhile nobody is trained here
    else if (b.queue.length && (b.t += dt * this.mod(b.clan, 'train') * (this.behind(b.clan) ? EVEN.soon : 1)) >= UNITS[b.queue[0]].time) { b.t = 0; const m = heart(b.rect), to = b.rally ?? { x: m[0] + 5, z: m[1] + 5 }, s = this.beside(b.rect, to.x, to.z) ?? m, p = this.addPerson(b.clan, b.queue.shift(), ...s); b.clan.tally.made++; this.events.push({ t: 'arrive', p, b }); }
  }

  // ---------- Finding a way. `goal` is a block of cells; reach 1 = stand next to it, 0 = stand on it
  route(p, goal, reach, taken) { return route(this, p, goal, reach, taken); }
  clear(a, b) { return clear((x, z) => this.free(x, z), a[0], a[1], b[0], b[1]); }
  sees(p, t) { return this.clear([cell(p.x), cell(p.z)], [cell(t.x), cell(t.z)]); }
  spots(p) { const s = new Set(); for (const q of this.people) if (q !== p && q.spot >= 0) s.add(q.spot); return s; }
  go(p, goal, reach) {
    const r = this.route(p, goal, reach, this.spots(p));
    p.path = r.ok ? r.path : []; p.spot = r.ok ? r.end : -1; return r.ok;
  }
  after(o, t) { // walk toward someone who may be moving too
    if (!t.rect && !t.in && this.sees(o, t)) { o.path = [[t.x, t.z]]; return true; }
    const r = this.route(o, t.rect ?? (t.in ? t.pen.rect : one(cell(t.x), cell(t.z))), 1); o.path = r.path; if (r.ok && !r.path.length && !t.rect) { // next to each other, but around a corner
      const x = cell(t.x), z = cell(t.z); let s = null, bd = 9; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const d = Math.hypot(mid(x + i) - o.x, mid(z + j) - o.z); if (d < bd && this.free(x + i, z + j) && this.clear([x + i, z + j], [x, z])) { bd = d; s = [x + i, z + j]; } } if (s) o.path = this.route(o, one(...s), 0).path; }
    return r.ok;
  }

  // ---------- The market in the middle belongs to nobody. Whoever has somebody there can swap, unless the fighters of another clan stand there alone
  muster(list, rect) { for (const p of list) { this.stop(p); this.go(p, rect, 2); } }
  cantTrade(clan, give = null) { // null = go ahead
    if (clan.out || !this.market) return 'out'; const [x, z] = heart(this.market.rect); let own = 0, arms = 0, foe = 0; for (const p of this.people) { if (Math.abs(p.x - x) > MARKET.near || Math.abs(p.z - z) > MARKET.near) continue; if (p.clan === clan) { own++; if (p.kind !== 'folk' && p.kind !== 'caravan') arms++; } else if (p.kind !== 'folk' && p.kind !== 'elephant' && p.kind !== 'caravan') foe++; }
    return !own ? 'far' : foe && !arms ? 'foe' : give && clan.stock[give] < MARKET.give ? give : null;
  }
  rate(give, get) { const w = this.market.worth; return Math.floor(MARKET.get * w[give] / w[get]); }
  trade(clan, give, get) { if (give === get || this.cantTrade(clan, give)) return false; const n = this.rate(give, get), w = this.market.worth; clan.stock[give] -= MARKET.give; clan.stock[get] += n; w[give] = Math.max(0.4, w[give] * (1 - MARKET.step)); w[get] = Math.min(2.2, w[get] * (1 + MARKET.step)); clan.tally.trades = (clan.tally.trades ?? 0) + 1; this.events.push({ t: 'trade', clan, give, get, n }); return true; }

  // ---------- The machines. They come every night, for the Books: some to every hearth, and more to whoever is far ahead; a rocket gets them all
  addFoe(x, z) { const f = { id: this.nextId++, foe: true, x, z, dir: 0, path: [], hp: SEEKER.hp, dead: false, gone: false, t: 0, track: 0, hit: 0, prey: null, goal: null }; this.foes.push(f); return f; }
  power(c) { let n = 0; for (const p of this.people) if (p.clan === c) n += p.kind === 'folk' ? 1 : 1.5; return n; }
  hunted() { // who do they want most?
    const r = this.buildings.find((b) => b.type === 'rocket'); if (r) return { clan: r.clan, goal: r, extra: Math.round(4 * (this.even ?? 1)) }; const l = this.awake().map((c) => [this.power(c), c]).sort((a, b) => b[0] - a[0]), k = l[1] ? l[0][0] / Math.max(4, l[1][0]) : 1;
    return k > EVEN.from ? { clan: l[0][1], goal: l[0][1].base, extra: Math.min(EVEN.most, EVEN.step * Math.max(1, this.nights), Math.round((k - 1) * EVEN.extra * (this.even ?? 1))) } : { clan: null, goal: null, extra: 0 };
  }
  awake() { return this.clans.filter((c) => !c.out && c.age >= WAKE); }
  wave() { const l = this.awake(); if (!l.length) return 0; this.woke ??= this.nights; return Math.min(SEEKER.most * Math.max(1, l.length / 2), Math.floor((2 + 2 * l.reduce((s, c) => s + c.age, 0) / l.length - 2 + (this.nights - this.woke) * 1.5) * Math.max(1, l.length / 2)) + this.hunted().extra + (this.fury ?? 0)); }
  prize(clan) { return !clan || clan.out ? null : clan.homeless ? this.buildings.find((b) => b.clan === clan) ?? null : clan.base; } // what the machines go for
  dusk(dt) {
    const c = this.time % (DAY + NIGHT); this.time += dt; const d = this.time % (DAY + NIGHT);
    if (!this.warned && d >= DAY - DUSK && d < DAY) { this.warned = true; this.events.push({ t: 'dusk' }); }
    if (c < DAY && d >= DAY) { this.nights++; this.coming = this.lair ? this.wave() : 0; this.want = this.hunted(); this.next = 4; this.events.push({ t: 'night', n: this.coming, clan: this.want.clan }); }
    if (d < c) { this.warned = false; this.coming = 0; this.events.push({ t: 'dawn' }); }
    if (this.coming > 0 && (this.next -= dt) <= 0) { this.coming--; this.next = SEEKER.gap; const f = this.addFoe(...this.lair), w = this.want ??= this.hunted(), l = this.awake(), rocket = w.goal?.type === 'rocket' && !w.goal.dead; if (!l.length) return void (f.gone = true); f.home = w.clan && !w.clan.out && (rocket || (w.extra && this.coming % 2)) ? w.clan : l[(this.coming >> (w.extra ? 1 : 0)) % l.length]; f.goal = rocket ? w.goal : this.prize(f.home); if (f.goal) this.surround(f); this.events.push({ t: 'foe' }); }
  }
  surround(f) { // everybody gets a side of their own
    const a = this.turn = (this.turn ?? this.rand() * 6.28) + 2.4, m = heart(f.goal.rect);
    for (let r = SEEKER.ring; r > 5; r -= 1.5) { const x = m[0] + Math.sin(a) * r, z = m[1] + Math.cos(a) * r; if (this.free(cell(x), cell(z))) { f.side = [x, z]; return; } }
  }
  foe(f, dt) {
    f.moving = false; if (f.dead) return; f.lit = this.lit(f.x, f.z); f.hit = Math.max(0, f.hit - dt); f.track -= dt; const home = !this.night() || (!f.goal && !f.prey);
    if (home) { // the sun comes up
      if (Math.hypot(f.x - this.lair[0], f.z - this.lair[1]) < 2) { f.gone = true; return; }
      if (!this.night() && this.time % (DAY + NIGHT) > 100 && this.nights) return this.fell(f); // the sun was up too long
      if (this.breach(f)) return; this.head(f, one(cell(this.lair[0]), cell(this.lair[1])), 0, 'home');
    } else {
      if (!f.goal || f.goal.dead) f.goal = this.buildings.filter((b) => b.clan === f.home).sort((a, b) => away(f, a) - away(f, b))[0] ?? null;
      if (f.prey && (lost(f.prey) || away(f, f.prey) > 9)) f.prey = null;
      if (!f.prey && (f.blind = (f.blind ?? 0) - dt) <= 0) { let bd = SEEKER.sees; for (const p of this.people) { const d = away(f, p); if (d < bd && !(p.hid && d > 3)) { bd = d; f.prey = p; } } if (f.prey) f.track = 0; }
      if (f.prey) {
        const p = f.prey; if (away(f, p) < 1.8) { f.path = []; f.dir = Math.atan2(p.x - f.x, p.z - f.z); if (!f.hit) { f.hit = SEEKER.every; this.wound(p, SEEKER.hit, f); } return; }
        if (f.track <= 0) { f.track = 0.6; f.way = 'prey'; if (!this.after(f, p)) { f.prey = null; f.blind = 1.5; } }
      } else if (!f.goal || this.breach(f)) return;
      else if (f.side) { // creep to its side of the target and wait there for the others
        if (this.time % (DAY + NIGHT) - DAY > SEEKER.rally) f.side = null;
        else if (Math.hypot(f.side[0] - f.x, f.side[1] - f.z) < 1.5) { const m = heart(f.goal.rect); f.path = []; f.dir = Math.atan2(m[0] - f.x, m[1] - f.z); return; }
        else if (f.track <= 0 && (!f.path.length || f.way !== 'side')) { f.track = 1; f.way = 'side'; const r = this.route(f, one(cell(f.side[0]), cell(f.side[1])), 0); f.path = r.path; if (!r.ok) f.side = null; }
      } else if (gap(f.goal.rect, cell(f.x), cell(f.z)) <= 1) {
        const m = heart(f.goal.rect); f.path = []; f.dir = Math.atan2(m[0] - f.x, m[1] - f.z);
        if (!f.hit) { f.hit = SEEKER.every; this.wound(f.goal, SEEKER.hit * 1.5, f); } return;
      } else { if (f.way !== 'goal') f.steal = 0; this.head(f, f.goal.rect, 1, 'goal'); }
    }
    this.shove(f, this.foes, 1.4, dt); f.moving = f.path.length > 0; this.walk(f, SEEKER.speed * (f.lit ? 0.5 : 1) * dt);
  }
  head(f, rect, reach, way) { // look for a way, but not more than once a second. No way at all? Then through whatever stands there
    if (f.way === way && (f.path.length || f.track > 0)) return; f.track = 1; f.way = way; const r = this.route(f, rect, reach); f.path = r.path; if (r.ok || r.path.length) return;
    let bd = 4; for (const b of this.buildings) { const d = b.type === 'field' ? 9 : away(f, b); if (d < bd) { bd = d; f.wall = b; } }
  }
  breach(f) { const b = f.wall; if (!b) return false; if (b.dead || away(f, b) > 4) { f.wall = null; f.track = 0; return false; } const m = heart(b.rect); f.path = []; f.dir = Math.atan2(m[0] - f.x, m[1] - f.z); if (!f.hit) { f.hit = SEEKER.every; this.wound(b, SEEKER.hit * 1.5, f); } return true; }
  shove(o, all, min, dt) { for (const q of all) { if (q === o || lost(q)) continue; const dx = o.x - q.x, dz = o.z - q.z; if (Math.abs(dx) >= min || Math.abs(dz) >= min) continue; const d = Math.hypot(dx, dz); if (d < min) { const a = d > 0.01 ? Math.atan2(dx, dz) : o.id * 2.4, x = o.x + Math.sin(a) * dt * 1.6, z = o.z + Math.cos(a) * dt * 1.6; if (this.free(cell(x), cell(z))) { o.x = x; o.z = z; } } } } // give each other room

  // ---------- Fighting. A target is a person, a machine or a building
  enemy(p, t) { return !!t && !lost(t) && (t.foe === true || (t.wild === true && !t.dead) || (!!t.clan && t.clan !== p.clan)); }
  blow(p, t) { const u = UNITS[p.kind]; return u.hit * (p.kind !== 'folk' ? 1 + WAYS.m.hit * chose(p.clan, 'm') : 1) * (p.led ? LEADERS[p.clan.kind].near.hit ?? 1 : 1) * (p.until > this.time && !t.rect ? AMBUSH : 1) * (p.kind !== 'folk' && p.clan.ups.has('blades') ? 1.15 : 1) * (p.kind !== 'folk' && p.clan.ups.has('edge') ? 1.2 : 1) * (u.vs?.[t.kind] ?? 1) * (t.foe ? u.foe * (this.lit(t.x, t.z) ? SEEKER.lit : 1) : t.rect ? u.house : 1); }
  guard(t) { const k = CLANS[t.clan.kind].guard, l = t.led ? LEADERS[t.clan.kind].near.guard ?? 1 : 1; if (!k) return l; let m = 0; for (const q of this.people) if (q !== t && q.clan === t.clan && q.kind !== 'folk' && Math.abs(q.x - t.x) < 2.5 && Math.abs(q.z - t.z) < 2.5 && ++m > 1) return k * l; return l; } // two friends at your side
  wound(t, n, by) {
    if (lost(t)) return; if (t.clan && !t.rect && t.kind !== 'folk') n *= this.guard(t); if (t.clan && by?.clan && by.clan !== t.clan) (t.clan.shut ??= {})[by.clan.id] = this.time + CARAVAN.shut; t.hp -= n; this.events.push({ t: 'hurt', o: t, by });
    if (t.foe) { if (t.hp <= 0) this.fell(t, by); else if (!t.prey && by.kind) t.prey = by; return; }
    if (t.wild) { if (t.hp <= 0) slay(this, t, by); else stung(this, t, by); return; }
    if (t.rect) { if (t.hp <= 0) this.raze(t, by); return; }
    if (by.hp > 0 && !by.rect) for (const q of this.people) if (q !== t && q.clan === t.clan && (q.kind !== 'folk' ? !q.job && !q.path.length : q.job?.do === 'gather' || q.job?.do === 'build') && away(q, t) < 9 && (q.kind !== 'folk' || by.foe || by.wild)) this.startFight(q, by); // whoever is close by comes to help
    if (t.hp <= 0) { this.die(t, by); return; }
    if (!by.rect && t.job?.do !== 'fight' && !(t.path.length && !t.job && !t.march)) this.startFight(t, by); // hits back, unless it was told to walk away
  }
  die(p, by) { p.dead = true; this.letGo(p); if (p.load && by?.clan) { by.clan.stock[p.goods] += p.load; this.events.push({ t: 'robbed', p, by: by.clan, n: p.load, kind: p.goods }); p.load = 0; } felled(this, p, by); if (by?.clan && by.clan !== p.clan) p.clan.grudge = (p.clan.grudge ?? 0) + (p.kind === 'folk' || p.kind === 'hero' ? 1 : 0.25); this.people.splice(this.people.indexOf(p), 1); p.clan.tally.lost++; if (by?.clan) by.clan.tally.beat++; this.events.push({ t: 'died', p, by }); }
  raze(b, by) {
    if (by?.clan) b.clan.grudge = (b.clan.grudge ?? 0) + 2; b.dead = true; b.hp = 0; this.buildings.splice(this.buildings.indexOf(b), 1); if (b.type !== 'field') this.fill(b.rect, 0); if (b.type === 'rocket' && !b.up) this.spill(...heart(b.rect), CELLS.need); if (b.node) { b.node.left = 0; this.nodes.splice(this.nodes.indexOf(b.node), 1); } this.events.push({ t: 'razed', b, by });
    if (b.type === 'camp' && b === b.clan.base) this.fallen(b.clan);
  }
  fallen(clan) { // the Book burns with the hearth: nothing gets built, trained or learned until there is a new one
    if (clan.out || clan.homeless) return; clan.homeless = this.time + GRACE; if (clan.stock.cell) { this.spill(...heart(clan.base.rect), clan.stock.cell); clan.stock.cell = 0; } if (clan.book) { this.fill(clan.book, 0); this.events.push({ t: 'burnt', clan, rect: clan.book }); clan.book = null; } for (const b of this.buildings) if (b.clan === clan) while (this.undo(b)); this.events.push({ t: 'homeless', clan });
  }
  settle(b) { // a new hearth, and what they still know by heart goes into a new Book
    const c = b.clan; if (!c.homeless) return; c.base = b; c.homeless = 0; const [x, z] = heart(b.rect); let best = null, bd = 99; for (let a = -7; a <= 7; a++) for (let q = -7; q <= 7; q++) { const r = { x0: cell(x + a) - 1, z0: cell(z + q) - 1, x1: cell(x + a) + 1, z1: cell(z + q) + 1 }, d = Math.hypot(a - 5, q - 2); if (d < bd && gap(b.rect, cell(x + a), cell(z + q)) > 2 && this.fits(r)) { bd = d; best = r; } }
    if (best) { c.book = best; this.fill(best, 1); this.makeWay(best); } this.events.push({ t: 'settled_in', clan: c, rect: best });
  }
  perish(clan) { // nobody left, or no home in time
    if (clan.out) return; clan.out = true; if (clan.book) { this.fill(clan.book, 0); this.events.push({ t: 'burnt', clan, rect: clan.book }); clan.book = null; } for (const p of this.mine(clan)) { p.dead = true; this.events.push({ t: 'died', p }); } this.people = this.people.filter((p) => p.clan !== clan);
    for (const b of this.buildings.filter((b) => b.clan === clan)) this.raze(b); this.events.push({ t: 'out', clan }); const left = this.clans.filter((c) => !c.out); if (!left.length) this.end(null); else if (left.length === 1 && this.clans.length > 1) this.end(left[0]);
  }
  fight(list, t) { for (const p of list) { p.back = null; p.march = null; this.startFight(p, t); } }
  startFight(p, t) { if (p.kind === 'caravan') return;
    if (!this.enemy(p, t)) return; if (p.job?.do === 'gather' || p.job?.do === 'build') p.back = p.job; // afterwards they pick up where they were
    const u = UNITS[p.kind]; p.job = { do: 'fight', foe: t }; p.phase = 'go'; p.path = []; p.spot = -1; p.aim = p.aim > u.loose && p.aim < u.every ? p.aim : 0; p.track = 0;
  }
  spy(p, max) { // the closest enemy: first whoever can hit back, then buildings
    let best = null, bd = max; for (const q of this.people) { if (q.clan === p.clan || q.kind === 'caravan' || (q.hid && away(p, q) > 3.5)) continue; const d = away(p, q) + (q.kind === 'folk' ? 2 : 0); if (d < bd) { bd = d; best = q; } } for (const f of this.foes) { if (lost(f)) continue; const d = away(p, f); if (d < bd) { bd = d; best = f; } } if (p.kind !== 'folk') for (const b of this.beasts) { if (b.dead || (!b.prey && !b.loot) || b.kind === 'croc') continue; const d = away(p, b); if (d < bd) { bd = d; best = b; } }
    if (best || p.kind === 'folk') return best; for (const b of this.buildings) { if (b.clan === p.clan) continue; const d = away(p, b) + (b.type === 'camp' ? 0 : 1.5); if (d < bd) { bd = d; best = b; } } return best;
  }
  next1(p) {
    const w = p.job?.foe; if (p.kind === 'folk' && w?.wild && w.node?.left > 0 && !p.back) return this.startGather(p, w.node); // now cut it up
    // this one is down: the next one close by, on with the march, or back to work
    const t = this.spy(p, p.kind === 'folk' ? 7 : 11); if (t && (p.kind !== 'folk' || t.foe)) return this.startFight(p, t);
    const b = p.back, m = p.march; p.back = null; this.stop(p); if (m) this.march([p], ...m); else if (b?.do === 'build' && b.b.done < 1 && !b.b.dead) this.build([p], b.b); else if (b?.do === 'gather' && b.node.left > 0) this.startGather(p, b.node);
  }
  brawl(p, dt) {
    const t = p.job.foe, u = UNITS[p.kind]; if (!this.enemy(p, t)) { if (p.aim > 0 && p.aim < u.every) { p.aim += dt; return; } p.aim = 0; return this.next1(p); } const far = away(p, t);
    if (p.aim > 0 || far < Math.min(1.8, u.range) || (far < this.reach(p) && (p.kind !== 'folk' || t.rect || t.kind === 'croc' || this.sees(p, t)))) {
      p.path = []; p.moving = false; p.hid = false; p.phase = 'work'; const m = t.rect ? heart(t.rect) : [t.x, t.z]; p.dir = Math.atan2(m[0] - p.x, m[1] - p.z); const was = p.aim; if (!was) this.events.push({ t: 'swing', p, foe: t }); p.aim += dt;
      if (was < u.loose && p.aim >= u.loose && (p.kind !== 'spear' || far < u.range + 1.5)) { const hard = p.until > this.time && !t.rect; this.wound(t, this.blow(p, t), p); if (hard) { p.until = 0; this.events.push({ t: 'ambush', p, o: t }); } }
      this.shove(p, this.people, 1, dt); if (p.aim >= u.every) p.aim = 0; return;
    }
    if ((p.track -= dt) <= 0 || !p.path.length) { p.track = 0.5 + (p.id % 7) * 0.05; if (!this.after(p, t) && far > this.reach(p) + 1 && !p.path.length) { p.shy = t; return this.stop(p); } }
    p.moving = p.path.length > 0; this.walk(p, this.pace(p) * dt);
  }
  fell(f, by) {
    f.dead = true; f.path = []; felled(this, f, by); if (by?.clan) by.clan.tally.beat++; const x = cell(f.x), z = cell(f.z);
    f.node = this.addNode({ kind: 'scrap', name: 'Broken machine', flat: true, left: SEEKER.scrap, all: SEEKER.scrap, rect: one(x, z), x: f.x, z: f.z, h: 0.4, foe: f }); this.events.push({ t: 'fell', f });
  }

  // ---------- Orders
  pace(p) { return (p.march && p.tempo && p.job?.do !== 'fight' ? Math.min(p.tempo, UNITS[p.kind].speed) : UNITS[p.kind].speed) * (p.led ? LEADERS[p.clan.kind].near.speed ?? 1 : 1) * this.mod(p.clan, 'speed') * (p.kind !== 'folk' && p.clan.ups.has('legs') ? 1.15 : 1); }
  stop(p) { p.job = null; p.sit = false; p.stay = false; p.tempo = 0; p.phase = 'idle'; p.path = []; p.spot = -1; p.march = null; p.aim = 0; }
  around(x, z, n, own) { // n free cells around a place, each reachable from the first
    const taken = new Set(); for (const q of this.people) if (q.spot >= 0 && !own.has(q)) taken.add(q.spot); let sx = Math.min(SIZE - 1, Math.max(0, cell(x))), sz = Math.min(SIZE - 1, Math.max(0, cell(z)));
    if (!this.free(sx, sz)) { let bd = Infinity, a = sx, b = sz; for (let r = 1; r < 14 && bd === Infinity; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (this.free(sx + i, sz + j) && i * i + j * j < bd) { bd = i * i + j * j; a = sx + i; b = sz + j; } sx = a; sz = b; }
    const out = [], line = [sz * SIZE + sx], been = new Set(line); for (let k = 0; k < line.length && out.length < n && k < 600; k++) { const i = line[k], a = i % SIZE, b = (i / SIZE) | 0; if (!taken.has(i) && !this.blocked[i]) out.push(i); for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { const j = (b + dz) * SIZE + a + dx; if (this.free(a + dx, b + dz) && !been.has(j)) { been.add(j); line.push(j); } } } return out;
  }
  move(list, x, z) { // everybody gets a spot of their own around the place you clicked. A band of fighters lines up: the strong in front, archers behind
    const own = new Set(list), l = this.around(x, z, list.length, own), troop = list.filter((p) => RANKS[p.kind] !== undefined); let order = list;
    if (troop.length >= 4 && l.length >= list.length) { let a = 0, b = 0; for (const p of troop) { a += p.x / troop.length; b += p.z / troop.length; } const far = Math.hypot(x - a, z - b); if (far > 5) { const u = (x - a) / far, v = (z - b) / far, along = (i) => (i % SIZE) * u + ((i / SIZE) | 0) * v, across = (p) => p.z * u - p.x * v; l.sort((i, j) => along(j) - along(i)); order = [...list].sort((p, q) => (RANKS[p.kind] ?? 3) - (RANKS[q.kind] ?? 3) || across(p) - across(q)); } }
    order.forEach((p, i) => { this.stop(p); const s = l[i] ?? l[0]; if (s === undefined) return; const r = this.route(p, one(s % SIZE, (s / SIZE) | 0), 0); p.path = r.path; p.spot = r.ok ? s : -1; p.stay = true; });
  }
  march(list, x, z) { this.move(list, x, z); const slow = Math.min(...list.map((p) => UNITS[p.kind].speed)); for (const p of list) { p.march = [x, z]; p.tempo = list.length > 3 ? slow * 1.12 : 0; } } // the same, but fight whatever you meet, and stay together
  gather(list, node) { for (const p of list) this.startGather(p, node); }
  startGather(p, node) {
    if (p.kind !== 'folk') return false; if (node.field && node.field.clan !== p.clan) return false;
    if (node.open && this.people.some((q) => q !== p && q.job?.node === node)) node = this.near(p, node.kind, p.x, p.z, 200) ?? null;
    if (!node) { this.stop(p); this.events.push({ t: 'busy', p }); return false; }
    if (p.carry.kind !== node.kind || p.carry.way !== node.way) this.letGo(p), p.carry = { kind: node.kind, way: node.way, n: 0 };
    p.march = null; p.job = { do: 'gather', node }; p.phase = 'go';
    if (this.go(p, node.rect, node.open ? 0 : node.reach ?? 1)) return true;
    this.stop(p); this.events.push({ t: 'blocked', p }); return false;
  }
  hunt(list, deer) { for (const p of list) this.startHunt(p, deer); }
  startHunt(p, deer) {
    if (p.kind !== 'folk') return false; if (deer.dead) return this.startGather(p, deer.node);
    p.march = null; p.job = { do: 'hunt', deer }; p.phase = 'go'; p.aim = 0; p.track = 0.7;
    if (this.go(p, one(cell(deer.x), cell(deer.z)), 1)) return true;
    this.stop(p); this.events.push({ t: 'blocked', p }); return false;
  }
  tame(list, beast) { for (const p of list) { if (p.kind !== 'folk') continue; this.stop(p); if (beast.dead || beast.gone || (beast.kind !== 'elephant' && beast.kind !== 'cow') || beast.owner === p.clan) continue; const no = this.cantTame(p.clan, beast); if (no) { this.events.push({ t: 'notame', p, no, b: beast }); continue; } p.job = { do: 'tame', beast }; p.phase = 'go'; p.track = 0; } }
  // ---------- Caravans: a loaded cow that walks between two homes for as long as both let it
  cantHarness(pen) { const c = pen.clan; return c.out || pen.done < 1 ? 'out' : !this.beasts.some((b) => b.pen === pen && b.in && !b.dead) ? 'cow' : c.stock.wood < CARAVAN.wood ? 'wood' : this.crowd(c) >= this.room(c) ? 'room' : null; }
  harness(pen) { if (this.cantHarness(pen)) return null; const b = this.beasts.find((b) => b.pen === pen && b.in && !b.dead), m = heart(this.market?.rect ?? pen.rect), s = this.beside(pen.rect, ...m); if (!s) return null; pen.clan.stock.wood -= CARAVAN.wood; b.gone = true; b.pen = null; const p = this.addPerson(pen.clan, 'caravan', ...s); this.events.push({ t: 'harnessed', p, clan: pen.clan }); return p; }
  closed(at, clan) { return (at.shut?.[clan.id] ?? 0) > this.time; }
  caravan(p, to) { if (p.kind !== 'caravan' || to === p.clan || to.out) return false; this.stop(p); p.job = { do: 'trade', to, leg: p.load ? 'home' : 'out' }; p.phase = 'go'; p.track = 0; return true; }
  trek(p, dt) {
    const j = p.job, c = p.clan, to = j.to, out = j.leg === 'out', at = out ? to : c; p.moving = false; if (to.out && out) return this.stop(p); if (at.homeless || at.out) return;
    if (away(p, at.base) < 2.3) { p.path = []; const least = (q) => GOODS.filter((k) => k !== 'scrap' || q.age > 0).sort((a, b) => q.stock[a] - q.stock[b])[0];
      if (out) { if (this.closed(to, c)) { j.last = true; this.events.push({ t: 'shut', p, clan: c, to }); } else { const [x, z] = heart(to.base.rect), [u, v] = heart(c.base.rect); p.load = Math.round(Math.hypot(x - u, z - v) * CARAVAN.pay); p.goods = least(c); } j.leg = 'home'; }
      else { if (p.load) { const n = Math.round(p.load * CARAVAN.share), kin = least(to); c.stock[p.goods] += p.load; if (!to.out) to.stock[kin] += n; c.tally.traded = (c.tally.traded ?? 0) + p.load; this.events.push({ t: 'earned', p, clan: c, to, n: p.load, kind: p.goods, half: n, kin }); p.load = 0; } if (j.last) return this.stop(p); j.leg = 'out'; } p.track = 0; return; }
    if (!p.path.length && (p.track -= dt) <= 0) { p.track = 1; const r = this.route(p, at.base.rect, 1); p.path = r.path; if (!r.ok && !r.path.length) { this.stop(p); this.events.push({ t: 'blocked', p }); return; } } p.moving = p.path.length > 0; this.walk(p, this.pace(p) * dt);
  }
  cantTame(clan, b) { if (b?.kind === 'cow') return space(this, clan) ? null : clan.age < TYPES.pen.age ? 'age' : this.buildings.some((q) => q.type === 'pen' && q.clan === clan) ? 'full' : 'pen'; return !CLANS[clan.kind].wild ? 'clan' : clan.stock.food < BEASTS.elephant.fruit ? 'food' : this.crowd(clan) >= this.room(clan) ? 'room' : null; }
  feed(p, dt) {
    const b = p.job.beast, far = away(p, b); if (b.dead || b.gone || b.prey || b.owner === p.clan) return this.stop(p); if (far < 14) b.still = 1;
    if (far > (b.in ? 4.5 : 3)) { if ((p.track -= dt) <= 0 || !p.path.length) { p.track = 0.6; if (!this.after(p, b) && !p.path.length) { this.stop(p); this.events.push({ t: 'blocked', p }); return; } } p.moving = p.path.length > 0; return this.walk(p, this.pace(p) * dt); }
    p.path = []; p.moving = false; p.phase = 'work'; p.dir = Math.atan2(b.x - p.x, b.z - p.z); if ((b.trust = (b.trust ?? 0) + dt / (b.kind === 'cow' ? (b.owner ? HERD.theirs : HERD.wild) : 8)) < 1) return; b.trust = 0; const no = this.cantTame(p.clan, b); if (no) { this.stop(p); this.events.push({ t: 'notame', p, no, b }); return; }
    if (b.kind === 'cow') { const from = lead(this, b, p.clan), pen = b.pen; this.stop(p); const s = this.beside(pen.rect, p.x, p.z); if (s) this.move([p], ...s); this.events.push({ t: 'caught', b, p, clan: p.clan, from }); return; }
    p.clan.stock.food -= BEASTS.elephant.fruit; b.gone = true; const e = this.addPerson(p.clan, 'elephant', b.x, b.z); e.dir = b.dir; this.stop(p); this.events.push({ t: 'tamed', b, p: e, clan: p.clan });
  }
  search(list, ruin) { for (const p of list) { const back = p.job?.do === 'gather' ? p.job.node : null; this.stop(p); if (ruin.done >= 1 || p.kind !== 'folk') continue; p.job = { do: 'search', ruin, back }; p.phase = 'go'; if (!this.go(p, ruin.rect, 1)) { this.stop(p); this.events.push({ t: 'blocked', p }); } } }
  // Power cells. They glow at the market as soon as somebody has the old power back on, and a villager carries them home one at a time. Whoever falls, drops it
  charge(dt) {
    if (!this.market || !this.awake().length || (this.brew = (this.brew ?? 6) - dt) > 0) return; this.brew = CELLS.every; if (this.nodes.filter((n) => n.fresh).length >= CELLS.most) return;
    const m = heart(this.market.rect), a = this.rand() * 6.28, s = this.beside(this.market.rect, m[0] + Math.sin(a) * 9, m[1] + Math.cos(a) * 9); if (s) this.spill(...s, 1, true);
  }
  spill(x, z, n, fresh = false) { for (const i of this.around(x, z, n, new Set())) { const u = i % SIZE, v = Math.floor(i / SIZE), q = this.addNode({ kind: 'cell', name: 'Power cell', flat: true, fresh, left: 1, all: 1, rect: one(u, v), x: mid(u), z: mid(v), h: 0.6 }); this.events.push({ t: 'cell', n: q, fresh }); } }
  letGo(p) { if (p.carry.kind === 'cell' && p.carry.n >= 1) { p.carry.n = 0; this.spill(p.x, p.z, 1); } }
  onward(p, old) { // this spot is used up: more of the same first, then the next deer, then anything of the same kind
    if (old.kind === 'cell') return void this.stop(p);
    const same = this.near(p, old.kind, p.x, p.z, 30, (n) => n.way === old.way); if (same) return this.startGather(p, same);
    if (old.way === 'meat') { let best = null, bd = 30; for (const d of this.deer) { const q = Math.hypot(d.x - p.x, d.z - p.z); if (!d.dead && q < bd) { bd = q; best = d; } } if (best) return this.startHunt(p, best); }
    const any = this.near(p, old.kind, p.x, p.z, 30); if (any) return this.startGather(p, any);
    this.stop(p); this.events.push({ t: 'empty', p, kind: old.kind }); return false;
  }
  near(p, kind, x, z, max, want = () => true) {
    let best = null, bd = max;
    for (const n of this.nodes) { if (n.kind !== kind || n.skip > this.time || n.left < (n.way === 'fish' ? 10 : 1) || (n.field && n.field.clan !== p.clan) || !want(n)) continue; const d = Math.hypot(mid((n.rect.x0 + n.rect.x1) / 2) - x, mid((n.rect.z0 + n.rect.z1) / 2) - z); if (d >= bd) continue; if (n.open && this.people.some((q) => q !== p && q.job?.node === n)) continue; bd = d; best = n; }
    return best;
  }
  afford(clan, type) { return !this.short(clan, type); }
  rectAt(type, x, z) { const s = TYPES[type].size, x0 = Math.round(x + HALF - s / 2), z0 = Math.round(z + HALF - s / 2); return { x0, z0, x1: x0 + s - 1, z1: z0 + s - 1 }; }
  fits(rect) {
    for (let z = rect.z0; z <= rect.z1; z++) for (let x = rect.x0; x <= rect.x1; x++) if (!this.free(x, z) || this.wet?.[z * SIZE + x]) return false;
    if (this.hills.some(([x, z]) => gap(rect, cell(x), cell(z)) < 4)) return false;
    if (this.lair && gap(rect, cell(this.lair[0]), cell(this.lair[1])) < 5) return false; // not on the way out of the machines
    const over = (q, m = 0) => q.x0 - m <= rect.x1 && q.x1 + m >= rect.x0 && q.z0 - m <= rect.z1 && q.z1 + m >= rect.z0;
    return !(this.market && over(this.market.rect, 3)) && !this.clans.some((c) => c.book && over(c.book, 1)) && !this.nodes.some((n) => n.flat && n.left > 0 && over(n.rect)) && !this.buildings.some((b) => over(b.rect));
  }
  may(clan, type) { return !!TYPES[type].home === !!clan.homeless && (TYPES[type].age ?? 0) <= clan.age && !(type === 'rocket' && this.noRocket) && !(TYPES[type].once && this.buildings.some((b) => b.clan === clan && b.type === type)); }
  place(clan, type, rect, list) {
    if (clan.out || !this.may(clan, type) || !this.afford(clan, type) || !this.fits(rect)) return null;
    const paid = this.price(clan, type); for (const k in paid) clan.stock[k] -= paid[k];
    const b = this.raise(clan, type, rect); b.paid = paid; if (type !== 'field') this.makeWay(rect);
    this.events.push({ t: 'placed', b }); this.build(list, b); return b;
  }
  makeWay(rect) { // nobody gets walled in, and whoever was going to walk through here looks for another way
    const cut = (o) => { let a = [cell(o.x), cell(o.z)]; for (const q of o.path) { const b = [cell(q[0]), cell(q[1])]; if (Math.min(a[0], b[0]) - 1 <= rect.x1 && Math.max(a[0], b[0]) + 1 >= rect.x0 && Math.min(a[1], b[1]) - 1 <= rect.z1 && Math.max(a[1], b[1]) + 1 >= rect.z0 && !this.clear(a, b)) return true; a = b; } return false; };
    for (const o of [...this.people, ...this.foes, ...this.deer, ...this.beasts]) { if (o.dead || o.kind === 'croc') continue; const moved = gap(rect, cell(o.x), cell(o.z)) === 0; if (moved) { const s = this.beside(rect, o.x, o.z); if (s) [o.x, o.z] = s; } if (!o.path.length || !(moved || cut(o))) continue; if (!o.kind || o.wild) { o.path = []; o.track = 0; continue; } this.again(o); }
  }
  again(p) { // the same order, from here
    const j = p.job, m = p.march, [x, z] = p.path.at(-1); if (j?.do === 'fight' || j?.do === 'hunt' || j?.do === 'tame' || j?.do === 'trade') { p.path = []; p.track = 0; return; } if (j?.do === 'build') return this.build([p], j.b); if (j?.do === 'search') return this.search([p], j.ruin);
    if (j?.node) { if (p.phase === 'haul') this.deliver(p); else this.startGather(p, j.node); return; } this.move([p], x, z); if (m) p.march = m;
  }
  // Every clan begins with a tent. The home rises on the same spot, once the fire burns
  cantRise(clan) { const b = clan.base; return clan.homeless || clan.out || !b.raw || b.rise !== undefined ? 'done' : b.cold ? 'cold' : Object.entries(HOME.cost).find(([k, n]) => clan.stock[k] < n)?.[0] ?? null; }
  rise(clan, list) { if (this.cantRise(clan)) return false; for (const k in HOME.cost) clan.stock[k] -= HOME.cost[k]; clan.base.rise = 0; this.build(list, clan.base); return true; }
  build(list, b) { for (const p of list) { if (p.kind !== 'folk') continue; p.march = null; p.job = { do: 'build', b }; p.phase = 'go'; if (!this.go(p, b.rect, 1)) { this.stop(p); this.events.push({ t: 'blocked', p }); } } }
  deliver(p) {
    let best = null, bd = Infinity;
    for (const b of this.buildings) if (b.clan === p.clan && (b.type === 'camp' || b.type === 'store') && b.done >= 1) { const d = gap(b.rect, cell(p.x), cell(p.z)); if (d < bd) { bd = d; best = b; } }
    for (const e of this.people) if (e.kind === 'elephant' && e.clan === p.clan) { const d = away(p, e); if (d < bd) { bd = d; best = e; } }
    p.phase = 'haul'; p.to = best; if (!best || !this.go(p, best.rect ?? one(cell(best.x), cell(best.z)), 1)) { const j = p.job; if (!best && p.clan.homeless && p.carry.n) { p.clan.stock[p.carry.kind] += p.carry.n; p.carry.n = 0; if (j?.node?.left > 0) return this.startGather(p, j.node); } this.stop(p); } // nowhere to bring it: they keep it with them
  }

  // ---------- One tick
  step(dt) {
    if (this.over) return; this.dusk(dt); this.charge(dt); living(this, dt); if (this.market) for (const k in this.market.worth) { const w = this.market.worth; w[k] += Math.sign(1 - w[k]) * Math.min(Math.abs(1 - w[k]), MARKET.calm * dt); }
    for (const c of this.clans) if (c.homeless && !c.out && (this.time > c.homeless || !this.people.some((p) => p.clan === c && p.kind !== 'elephant' && p.kind !== 'caravan'))) { this.perish(c); if (this.over) return; }
    for (const f of this.foes) this.foe(f, dt); if (this.foes.some((f) => f.gone)) this.foes = this.foes.filter((f) => !f.gone);
    for (const n of this.nodes) if (n.way === 'fish' && n.left < n.all) n.left = Math.min(n.all, n.left + dt * 0.3); // the river keeps giving, slowly
    const s = this.stumps.findIndex((n) => n.back <= this.time); if (s >= 0) { const [n] = this.stumps.splice(s, 1); if (n.fruit) n.left = n.all; else if (this.fits(n.rect) && ![this.people, this.foes, this.deer, this.beasts].some((l) => l.some((p) => !p.dead && (gap(n.rect, cell(p.x), cell(p.z)) < 1 || p.spot === n.rect.z0 * SIZE + n.rect.x0)))) { n.left = n.all; this.fill(n.rect, 1); this.events.push({ t: 'grown', n }); } else { n.back = this.time + 30; this.stumps.push(n); } }
    wild(this, dt); if (this.beasts.some((b) => b.gone)) this.beasts = this.beasts.filter((b) => !b.gone); for (const d of this.deer) if (!d.dead) this.stroll(d, dt); for (const b of [...this.buildings]) if (!b.dead) this.work(b, dt); if (this.over) return; for (const p of [...this.people]) if (!p.dead) this.person(p, dt); if (this.over) return;
    const alone = this.clans.length === 1, done = this.clans.filter((c) => !c.out && c.stock.food < UNITS.folk.cost.food && !this.buildings.some((b) => b.clan === c && b.queue.length) && !this.people.some((p) => p.clan === c && (alone ? p.kind === 'folk' : p.kind !== 'elephant' && p.kind !== 'caravan' && p.kind !== 'hero'))); // nobody left, and no food to welcome anybody
    if (done.length > 1 && done.length === this.clans.filter((c) => !c.out).length) this.end(null); for (const c of done) if (!this.over) this.perish(c);
  }
  walk(p, left) {
    while (left > 0 && p.path.length) { const [x, z] = p.path[0], dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d > 1e-4) p.dir = Math.atan2(dx, dz);
      if (d <= left) { p.x = x; p.z = z; p.path.shift(); left -= d; } else { p.x += dx / d * left; p.z += dz / d * left; left = 0; } }
  }
  hide(p, dt) { if (!CLANS[p.clan.kind].hides) return; // the Roofs only: whoever stands still between the trees or against an old house is not seen until close by; the first blow lands harder
    if (p.path.length || p.job) { if (p.hid && p.job?.do === 'fight') p.until = this.time + 4; if (!(p.job?.do === 'fight' && p.aim > 0)) p.hid = false; p.still = 0; return; }
    if ((p.still = (p.still ?? 0) + dt) < 1.5 || (p.leaf = (p.leaf ?? 0) - dt) > 0) return; p.leaf = 0.7; let n = 0; for (const t of this.nodes) if (t.kind === 'wood' && t.left > 0 && Math.abs(t.x - p.x) < COVER && Math.abs(t.z - p.z) < COVER) n++; for (const [x, z] of this.bushes) if (Math.abs(x - p.x) < COVER + 0.7 && Math.abs(z - p.z) < COVER + 0.7) n += 2; for (const h of this.old ?? []) if (away(p, h) < 2.5) n += 2; p.hid = n >= 2;
  }
  used(n) { // nothing left here
    if (n.fruit) { n.back = this.time + REGROW; this.stumps.push(n); this.events.push({ t: 'gone', n }); return; } // the plant stays and bears again
    if (!n.open && !n.flat) this.fill(n.rect, 0); if (n.wreck) { n.back = this.time + 300; this.stumps.push(n); } if (n.deer) n.deer.gone = true; if (n.foe) n.foe.gone = true; if (n.flat) this.nodes.splice(this.nodes.indexOf(n), 1); this.events.push({ t: 'gone', n });
  }
  stroll(d, dt, pace = STROLL) {
    d.moving = d.path.length > 0; if (d.moving) return this.walk(d, pace * dt);
    if ((d.wait -= dt) > 0) return;
    d.wait = 3 + this.rand() * 6; const x = cell(d.home[0] + this.rand() * 14 - 7), z = cell(d.home[1] + this.rand() * 14 - 7); if (!this.free(x, z)) return;
    const r = this.route(d, one(x, z), 0); if (r.ok) d.path = r.path;
  }
  chase(p, dt) { // hunting
    const d = p.job.deer; if (d.dead) { this.startGather(p, d.node); return; }
    const far = Math.hypot(d.x - p.x, d.z - p.z);
    if (far < 2 || (far < THROW && this.sees(p, d))) {
      p.path = []; p.moving = false; p.phase = 'work'; p.dir = Math.atan2(d.x - p.x, d.z - p.z); d.path = []; d.wait = Math.max(d.wait, 1); if (!p.aim) this.events.push({ t: 'throw', p, deer: d });
      if ((p.aim += dt) < 0.6) return;
      d.dead = true; const x = cell(d.x), z = cell(d.z); d.node = this.addNode({ kind: 'food', way: 'meat', flat: true, left: MEAT, rect: one(x, z), x: d.x, z: d.z, h: 0.4, deer: d });
      this.events.push({ t: 'kill', deer: d }); p.aim = 0; this.startGather(p, d.node); return;
    }
    if ((p.track -= dt) <= 0 || !p.path.length) { this.startHunt(p, d); if (!p.job) return; }
    p.moving = p.path.length > 0; this.walk(p, this.pace(p) * dt);
  }
  person(p, dt) {
    const full = fullHp(p); if (p.hp < full && p.job?.do !== 'fight' && (!this.night() || this.lit(p.x, p.z))) p.hp = Math.min(full, p.hp + dt * 0.5 * this.mod(p.clan, 'heal')); else if (p.led && p.hp < full && LEADERS[p.clan.kind].near.heal) p.hp = Math.min(full, p.hp + dt * LEADERS[p.clan.kind].near.heal);
    if (p.kind !== 'folk' && p.kind !== 'elephant' && p.kind !== 'caravan') this.hide(p, dt); else if (p.sit && (p.path.length || p.job)) p.sit = false;
    if (p.job?.do === 'fight') return this.brawl(p, dt);
    if (!p.job && p.kind !== 'elephant' && p.kind !== 'caravan' && (p.march || !p.path.length) && (p.look -= dt) <= 0) { p.look = 0.35; const t = this.spy(p, p.kind === 'folk' ? 7 : 10); if (t && t !== p.shy && (p.kind !== 'folk' || t.foe)) return this.startFight(p, t); }
    if (p.job?.do === 'hunt') return this.chase(p, dt); if (p.job?.do === 'tame') return this.feed(p, dt); if (p.job?.do === 'trade') return this.trek(p, dt);
    p.moving = p.path.length > 0; if (p.moving) return this.walk(p, this.pace(p) * (p.phase === 'haul' ? 0.85 : 1) * dt);
    if (!p.job && p.carry.kind === 'cell' && p.carry.n >= 1 && !p.path.length && (p.rest = (p.rest ?? 0) - dt) <= 0) { p.rest = 3; p.job = { do: 'gather', node: { kind: 'cell', left: 0, rect: one(cell(p.x), cell(p.z)), x: p.x, z: p.z } }; this.deliver(p); if (p.job) return; } // never leaves it lying around
    if (!p.job) { p.phase = 'idle'; p.march = null; p.shy = null; const x = cell(p.x), z = cell(p.z); if (inside(x, z) && this.blocked[z * SIZE + x]) { const s = this.beside(one(x, z), p.x, p.z); if (s && this.float(p) && CLANS[p.clan.kind].boats) { p.path = [s]; return; } if (s) [p.x, p.z] = s; } return; }
    if (p.job.do === 'mourn') return mourn(this, p, dt);
    const face = (r) => { const m = heart(r); p.dir = Math.atan2(m[0] - p.x, m[1] - p.z); };
    if (p.job.do === 'build') {
      const b = p.job.b; if (b.dead) return this.stop(p); p.phase = 'build'; face(b.rect); const full = fullHp(b), k = dt * this.mod(p.clan, 'build') / (b.type === 'camp' ? 60 : TYPES[b.type].time);
      if (b.raw && b.rise !== undefined) { b.rise += dt * this.mod(p.clan, 'build') / HOME.time; if (b.rise < 1) return; b.raw = false; delete b.rise; b.hp = fullHp(b); this.events.push({ t: 'risen', b, clan: b.clan }); }
      if (b.done < 1) { b.done = Math.min(1, b.done + k); b.hp = Math.min(full, b.hp + full * k); if (b.done >= 1) this.finish(b); } else if (b.hp < full) { b.hp = Math.min(full, b.hp + full * k * 0.4); if (b.hp < full) return; }
      if (b.done >= 1) { // what next? A farmer farms, the rest looks for something useful nearby
        if (p.queue?.length) return this.stop(p); // more orders are waiting
        const more = this.buildings.filter((q) => q.clan === p.clan && q.done < 1 && away(p, q) < 18).sort((a, c) => away(p, a) - away(p, c))[0]; if (more) this.build([p], more);
        else if (b.node && !this.people.some((q) => q.job?.node === b.node)) this.startGather(p, b.node);
        else { const n = b.type === 'store' ? ['scrap', 'rock', 'wood', 'food'].map((k) => this.near(p, k, p.x, p.z, 14)).find(Boolean) : this.near(p, 'wood', p.x, p.z, 25); if (n) this.startGather(p, n); else this.stop(p); }
      }
      return;
    }
    if (p.job.do === 'search') {
      const r = p.job.ruin; if (r.done >= 1) return this.stop(p);
      p.phase = 'work'; face(r.rect); r.done = Math.min(1, r.done + dt / SEARCH);
      if (r.done >= 1) { p.clan.stock.scrap += FIND; this.events.push({ t: 'find', ruin: r, p, n: FIND }); const b = p.job.back; if (b?.left > 0) this.startGather(p, b); else this.stop(p); }
      return;
    }
    const n = p.job.node, c = p.clan;
    if (p.phase === 'haul') {
      if (p.to?.kind === 'elephant' && (p.to.dead || away(p, p.to) > 3.6)) return this.deliver(p); // it walked on
      const got = p.carry.n; c.stock[p.carry.kind] += got; if (got) this.events.push({ t: 'got', p, kind: p.carry.kind, n: got }); p.carry.n = 0;
      if (n.left > 0) this.startGather(p, n); else this.onward(p, n);
      return;
    }
    if (n.left < 1) { if (p.carry.n > 0) this.deliver(p); else this.onward(p, n); return; }
    const skill = (n.kind === 'food' ? (1 + WAYS.n.food * chose(c, 'n')) * this.mod(c, 'food') * (n.way === 'fish' ? this.mod(c, 'fish') * (c.ups.has('hook') ? 1.3 : 1) : n.way ? 1 : this.mod(c, 'grow') * (n.open && c.ups.has('rain') ? 1.4 : 1)) : n.kind === 'scrap' ? this.mod(c, 'scrap') * (1 + WAYS.m.scrap * chose(c, 'm')) : n.kind === 'wood' && c.ups.has('axe') ? 1.25 : 1) * (c.pace ?? 1), bag = n.kind === 'cell' ? 1 : CARRY * (c.ups.has('baskets') ? 1.5 : 1);
    p.phase = 'work'; face(n.rect); p.t = (p.t ?? 0) + dt * RATE[n.way ?? n.kind] * (n.open ? 0.7 : 1) * (n.quick ?? 1) * (n.kind !== 'food' && c.ups.has('tools') ? 1.25 : 1) * skill;
    while (p.t >= 1 && p.carry.n < bag && n.left >= 1) { p.t--; p.carry.n++; n.left--; if (n.left < 1 && n.way !== 'fish') { n.left = 0; this.used(n); } }
    if (p.carry.n >= bag) { p.t = 0; this.deliver(p); }
  }
  finish(b) {
    this.events.push({ t: 'built', b }); if (b.type === 'camp') this.settle(b);
    if (b.type === 'field') { b.node = { kind: 'food', left: Infinity, open: true, rect: { x0: b.rect.x0 + 1, z0: b.rect.z0 + 1, x1: b.rect.x1 - 1, z1: b.rect.z1 - 1 }, field: b }; this.nodes.push(b.node); }
  }
}
