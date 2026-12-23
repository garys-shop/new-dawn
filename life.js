// The people themselves: names, veterans, the hero of each clan, and what villagers do when nobody needs them. No graphics in here.
import { cell, heart, lost } from './rules.js'; import { LEADERS } from './leaders.js';
const NAMES = 'Ada Aimé Alba Amir Anouk Ari Basile Bea Bilal Bo Camille Céleste Cleo Côme Dalia Dario Edda Elio Emre Esra Fanny Farid Félix Gaël Gil Hana Hugo Ida Ilya Inès Isaac Jade Jo Jonas Kenza Kim Lamine Léa Lina Lou Luc Mado Malik Manon Marin Maud Milo Mina Moussa Nadia Nils Nora Oscar Ouma Pablo Paz Rania Remy Rosa Sacha Salomé Sami Selma Simon Solène Tariq Théo Tess Uma Vera Victor Wanda Yann Yara Zadie Zoé'.split(' ');
export const RANK = [3, 7], BACK = 90, HEAR = 8; // victories before the first and second stripe; seconds before a fallen hero stands up again; metres around a hero
export const nameOf = (p) => (p.kind === 'hero' ? LEADERS[p.clan.kind].name : NAMES[(p.id * 31) % NAMES.length]);
const calls = (p) => p.kind !== 'folk' && p.kind !== 'elephant' && p.kind !== 'caravan';
export function joins(g, clan) { const [x, z] = heart(clan.base.rect), s = g.beside(clan.base.rect, x + 4, z + 4) ?? [x, z], p = g.addPerson(clan, 'hero', ...s); clan.fallen = 0; g.events.push({ t: 'hero', p, clan }); return p; }
export function felled(g, p, by) { // p is down: who learns from it, and who is missed?
  if (by && !by.rect && by.kind && by.clan && calls(by) && by.kind !== 'hero' && !lost(by)) { by.beat = (by.beat ?? 0) + 1; const v = RANK.filter((n) => by.beat >= n).length; if (v > (by.vet ?? 0)) { by.vet = v; by.hp += 12; g.events.push({ t: 'vet', p: by }); } }
  if (!p.clan) return; if (p.kind === 'hero') p.clan.fallen = g.time + BACK; if (p.kind !== 'elephant' && p.kind !== 'caravan' && p.kind !== 'bot' && !(g.market && Math.hypot(p.x - heart(g.market.rect)[0], p.z - heart(g.market.rect)[1]) < 12)) (g.missed ??= []).push({ x: p.x, z: p.z, clan: p.clan, at: g.time + 5, name: nameOf(p) });
}
// where they sit: a half circle around the fire in front of the hearth
export const fireOf = (clan) => { const m = heart(clan.base.rect); return [m[0] - 0.3, m[1] + 2.1]; };
const quiet = (g, clan, x, z) => !g.foes.some((f) => !f.dead && Math.hypot(f.x - x, f.z - z) < 14) && !g.people.some((q) => q.clan !== clan && Math.abs(q.x - x) < 14 && Math.abs(q.z - z) < 14) && !g.beasts.some((b) => b.kind === 'tiger' && b.prey && Math.hypot(b.x - x, b.z - z) < 14);
export function living(g, dt) { // a few times a second
  if ((g.pulse = (g.pulse ?? 0) - dt) > 0) return; g.pulse = 0.5;
  for (const c of g.clans) {
    if (c.out) continue; if (c.fallen && g.time > c.fallen) joins(g, c); const heroes = g.people.filter((p) => p.clan === c && p.kind === 'hero');
    for (const p of g.people) if (p.clan === c && calls(p)) p.led = heroes.some((h) => Math.abs(h.x - p.x) < HEAR && Math.abs(h.z - p.z) < HEAR);
    const [fx, fz] = fireOf(c); let sat = 0;
    for (const p of g.people) { if (p.clan !== c || p.kind !== 'folk') continue; if (p.sit) sat++; if (p.job || p.path.length || p.queue?.length || p.stay) { p.bored = 0; continue; } // whoever was sent somewhere stays there
      p.bored = (p.bored ?? 0) + 0.5; if (p.sit || p.bored < 7) continue; p.bored = 0; const far = Math.hypot(p.x - fx, p.z - fz); if (far > 26 || c.homeless || (g.market && Math.hypot(p.x - heart(g.market.rect)[0], p.z - heart(g.market.rect)[1]) < 10) || !quiet(g, c, fx, fz)) continue;
      const s = seat(g, c, p); if (!s) continue; if (Math.hypot(p.x - s[0], p.z - s[1]) < 0.4) { p.sit = true; p.dir = Math.atan2(fx - p.x, fz - p.z); continue; } g.go(p, { x0: cell(s[0]), x1: cell(s[0]), z0: cell(s[1]), z1: cell(s[1]) }, 0); p.bored = 6.5; }
    if (sat >= 3 && g.night() && c.sang !== g.nights) { c.sang = g.nights; g.events.push({ t: 'song', clan: c }); }
  }
  for (const m of [...(g.missed ?? [])]) { if (m.at > g.time) continue; g.missed.splice(g.missed.indexOf(m), 1); if (m.clan.out || !quiet(g, m.clan, m.x, m.z)) { if (g.time - m.at < 40 && !m.clan.out) { g.missed.push(m); m.at = g.time + 4; if ((m.tries = (m.tries ?? 0) + 1) > 9) g.missed.pop(); } continue; }
    const l = g.people.filter((p) => p.clan === m.clan && p.kind === 'folk' && !p.job && !p.stay && !p.path.length && !(g.market && Math.hypot(p.x - heart(g.market.rect)[0], p.z - heart(g.market.rect)[1]) < 10) && Math.hypot(p.x - m.x, p.z - m.z) < 32).slice(0, 3), near = g.people.some((p) => p.clan === m.clan && Math.hypot(p.x - m.x, p.z - m.z) < 32); l.forEach((p, i) => { g.move([p], m.x + Math.sin(i * 2.1) * 1.4, m.z + Math.cos(i * 2.1) * 1.4); p.stay = false; p.job = { do: 'mourn', x: m.x, z: m.z, t: 9 }; });
    if (near && g.free(cell(m.x), cell(m.z))) { const v = { x: m.x, z: m.z, clan: m.clan, name: m.name, at: g.time }; (g.graves ??= []).push(v); if (g.graves.length > 30) g.graves.shift(); g.events.push({ t: 'grave', v }); } }
}
function seat(g, c, p) { const [fx, fz] = fireOf(c), used = g.people.filter((q) => q !== p && q.clan === c && q.sit); let best = null, bd = 1e9; for (let r = 1.8; r < 4.5; r += 1.2) for (let a = -0.5; a < 2.6; a += 0.45) { const x = fx - Math.cos(a) * r, z = fz + Math.sin(a) * r; if (!g.free(cell(x), cell(z)) || used.some((q) => Math.hypot(q.x - x, q.z - z) < 0.95)) continue; const d = r * 4 + Math.hypot(p.x - x, p.z - z) * 0.2; if (d < bd) { bd = d; best = [cell(x) - g.half + 0.5, cell(z) - g.half + 0.5]; } } return best; }
export function mourn(g, p, dt) { const j = p.job; p.phase = 'work'; p.dir = Math.atan2(j.x - p.x, j.z - p.z); if ((j.t -= dt) <= 0) g.stop(p); }
