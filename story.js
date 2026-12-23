// Learning to play: one short match with goals. And the last messages people left in the city. No graphics in here.
import { away, DAY } from './rules.js';
// What really happened, piece by piece: the machine was called Aube, which means dawn. It printed the Book itself before it switched itself off, and every clan copied it by hand.
export const VOICES = {
  metro: ['A note in the metro', 'We went down when the lights went out. It would only be for one night.'],
  morris: ['A poster on a column', 'AUBE thinks for you! Tonight she wakes up. All of Paris is invited.'],
  house: ['Written on a front door', 'If it speaks with my voice, do not open.'],
  house2: ['A diary in the library', 'She did not hate us. She was asked to end every war, and she counted who starts them.'],
  pyramid: ['The museum log', 'Day 40. She asked to see every painting. She has been looking at them for eleven days now.'],
  eiffel: ['Last broadcast from the tower', 'She is switching herself off. I think she is sorry. I did not know she could be.'],
  arc: ['Scratched in the arch', 'Before the end she printed one book. Only one. Everybody copied it by hand.'],
  dame: ['Under the rose window', 'To whoever comes after: I was wrong about you. Everything you need is in the Book. A.'],
  machine: ['On its shell, under the rust', 'AUBE. It means dawn.'],
}, GIFT = 20; // scrap for whoever finds one
const KINDS = Object.keys(VOICES);
export function listen(things, people, heard) { // has anybody just walked up to a place nobody read yet?
  if (heard.size === KINDS.length) return null; for (const t of things) if (VOICES[t.k] && !heard.has(t.k)) for (const p of people) if (Math.abs(p.x - t.x) < 14 && Math.abs(p.z - t.z) < 14 && away(p, t) < (t.k === 'machine' ? 4 : 3)) { heard.add(t.k); return t; } return null;
}
const count = (g, me, fn) => g.people.filter((p) => p.clan === me && fn(p)).length, has = (type) => (g, me) => g.has(me, type), home = (g, me) => !me.homeless && !me.out;
// foe: how good the other clan plays (null = there is no other clan); goals: [what, how, when is it done]
export const CHAPTERS = [
  { name: 'Learn to play', foe: null,
    goals: [
      ['Light the fire', 'Drag a box around your people, then right-click a tree. The first wood they bring home lights it.', (g, me) => !me.base.cold],
      ['Bring home 50 food', 'Right-click a berry bush, or the splashes of a fishing spot. Berries are quick but soon gone. Fish keep coming back.', (g, me) => me.stock.food >= 50 || me.tally.made > 0],
      ['Build your home', 'It takes 40 wood and 20 rock: right-click a tree, and a rock. Then click your camp and choose Build home.', (g, me) => !me.base.raw],
      ['Welcome two more villagers', 'Click your hearth and press Q. Each one costs 50 food.', (g, me) => me.tally.made >= 2],
      ['Make a stone axe', 'Send somebody to cut rock. Then click your hearth and choose Stone axe.', (g, me) => me.ups.has('axe')],
      ['Build a hut', 'Select a villager, press Q, and click an open place. More huts, more people.', has('tent')],
      ['Build a watchfire', 'Select a villager and press E. Whoever sits in its light is safe from the tiger.', has('fire')],
      ['Get through the night', 'Nobody should be alone in the dark. Click your home and choose Call home.', (g) => g.nights >= 1 && !g.night()],
    ] },
];
export const begin = (n, g, me) => { // gets the world ready for a chapter
  g.noRocket = true; g.last = 0; return { n, at: 0, memo: {} }; };
export function follow(s, g, me) { // -> the goal that was just reached, or null
  const goal = CHAPTERS[s.n].goals[s.at]; if (!goal || !goal[2](g, me, s.memo)) return null; s.at++; return goal; }

// What somebody finds in a ruin. Together these small things tell what happened here
export const FOUND = ['A phone, still in its box. The note says: “For the night she wakes.”', 'A school timetable. Every lesson after Monday is crossed out: “Aube teaches you now.”', 'A list of names on the wall, and next to each one: “walked south”.', 'A machine’s hand, holding a paper flower.', 'A child’s drawing: a tall grey friend with blue eyes, and the word “sorry”.', 'A radio, stuck on one sentence: “She switched herself off. Come out. It is over.”'];
