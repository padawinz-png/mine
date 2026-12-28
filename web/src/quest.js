// The rules of the story, of favours and requests, festivals, fishing and the mine. The texts are in tale.js.
import { ITEMS, CROPS, PEOPLE, ROMANCE, RING, ANIMALS } from './data.js';
import { STORY, FAVOURS, WATERS, RELICS } from './tale.js';
import { has, give, take, room, seasonOf, unlocked, hearts, festival, LOVE } from './sim.js';
const R = Math.random, pick = a => a[Math.floor(R() * a.length)];
const KIND = { crop: i => i.type === 'crop', food: i => i.type === 'food' && i.price > 0, fish: i => i.type === 'fish', farm: i => ['crop', 'animal', 'fruit', 'made', 'food'].includes(i.type) && i.price > 0 };
const fits = (what, id) => Array.isArray(what) ? what.includes(id) : KIND[what] ? KIND[what](ITEMS[id]) : what.split('|').includes(id);
export const amount = (s, what) => what === 'wood' ? s.wood : s.bag.reduce((n, [id, k]) => n + (fits(what, id) ? k : 0), 0);
export const named = what => ({ crop: 'vegetables', food: 'cooked dishes', wood: 'wood' })[what] || what.split('|').map(k => ITEMS[k].name.toLowerCase()).join(' or ');
export const enough = (s, need = []) => need.every(([w, n]) => amount(s, w) >= n);
// takes the cheapest things that will do
function pay(s, need = []) { for (let [w, n] of need) { if (w === 'wood') { s.wood -= n; continue; } for (const [id] of [...s.bag].filter(q => fits(w, q[0])).sort((a, b) => ITEMS[a[0]].price - ITEMS[b[0]].price)) { const k = Math.min(n, has(s, id)); take(s, id, k); n -= k; if (!n) break; } } }
const LANTERN = ['earth', 'wind', 'stone', 'water', 'night'];
function reward(s, q, who) {
  const g = q.gets || {}, l = []; if (g.money) { s.money += g.money; l.push(`+${g.money.toLocaleString('en-US')} G`); } if (g.stamina) { s.most += g.stamina; s.stamina += g.stamina; l.push(`Stamina raised by ${g.stamina}`); } if (g.love && who) { s.people[who].love = Math.min(LOVE, s.people[who].love + g.love); l.push(`${PEOPLE[who].name} likes you more`); }
  for (const [id, n] of g.items || []) { if (!give(s, id, n)) { const q = s.chest.find(a => a[0] === id); if (q) q[1] += n; else s.chest.push([id, n]); l.push(`${ITEMS[id].name}${n > 1 ? ' x' + n : ''} (in your chest)`); } else l.push(`${ITEMS[id].name}${n > 1 ? ' x' + n : ''}`); } if (q.does) (LANTERN.includes(q.does) ? s.lit : s.built)[q.does] = true; return l;
}

// ---------- the story
export const step = s => STORY[s.story] || null;
export const reached = (s, q) => (!q.count || q.count(s) >= q.of) && enough(s, q.need) && (!q.hour || s.min >= q.hour * 60);
const lines = (q, name) => q.say.map(t => Array.isArray(t) ? t : [name, t]);
export function finish(s, name) { const q = step(s); if (!q || !reached(s, q)) return null; pay(s, q.need); const got = reward(s, q, q.who); s.story++; return { lines: lines(q, name), got, q }; }
// steps that finish by themselves
export function auto(s) { const q = step(s); return q && !q.who && !q.place && reached(s, q) ? finish(s, 'Farm book') : null; }

// ---------- favours and requests
export const favourOf = (s, k) => FAVOURS.find(f => f.who === k && !s.favours.includes(f.id) && hearts(s.people[k]) >= f.hearts);
export const openFavours = s => FAVOURS.filter(f => s.asked[f.id] && !s.favours.includes(f.id));
// what someone wants from the farmer right now: { text, detail, run } or nothing. run gives { lines, got }
export function business(s, k) {
  const name = PEOPLE[k].name, q = step(s);
  if (q && q.who === k) { if (reached(s, q)) return { text: q.need ? `Give ${name} what is needed` : `Talk to ${name}`, detail: q.title, run: () => finish(s, name) }; if (!s.asked[q.id]) return { text: `Talk to ${name}`, detail: q.title, run: () => { s.asked[q.id] = 1; return { lines: [[name, q.ask]], got: [] }; } }; }
  const f = favourOf(s, k); if (f) { if (!s.asked[f.id]) return { text: `Talk to ${name}`, detail: 'A favour', run: () => { s.asked[f.id] = 1; return { lines: [[name, f.ask]], got: ['New in your farm book: ' + f.title] }; } }; if (enough(s, f.need)) return { text: `Give ${name} what is needed`, detail: f.title, run: () => { pay(s, f.need); s.favours.push(f.id); return { lines: [[name, f.done]], got: reward(s, f, k), joy: true }; } }; }
  const b = s.board.find(b => b.who === k && has(s, b.id) >= b.n); if (b) return { text: `Hand over ${b.n} ${ITEMS[b.id].name.toLowerCase()}`, detail: `${b.pay.toLocaleString('en-US')} G`, run: () => { take(s, b.id, b.n); s.board.splice(s.board.indexOf(b), 1); s.money += b.pay; s.earned += b.pay; s.count.asked++; s.people[k].love = Math.min(LOVE, s.people[k].love + 12); return { lines: [[name, pick(['Exactly what I needed. Thank you!', 'You read the notice board! Nobody reads the notice board!', 'Wonderful. Here is your money, and a bit more.'])]], got: [`+${b.pay.toLocaleString('en-US')} G`], joy: true }; } };
  if (k === 'nell') { const r = s.bag.map(q => q[0]).filter(id => ITEMS[id].type === 'relic' && !s.relics.includes(id) && !FAVOURS.some(f => f.need[0][0] === id && !s.favours.includes(f.id)))[0]; if (r) return { text: `Show Nell the ${ITEMS[r].name.toLowerCase()}`, detail: `${s.relics.length} of 8 found`, run: () => { take(s, r); s.relics.push(r); s.money += 300; s.people.nell.love = Math.min(LOVE, s.people.nell.love + 10); return { lines: [['Nell', RELICS[r]]], got: ['+300 G'], joy: true }; } }; }
  return null;
}
// somebody who has something to say carries a mark over the head
export const marked = (s, k) => { const q = step(s); if (q && q.who === k && (reached(s, q) || !s.asked[q.id])) return true; const f = favourOf(s, k); return !!f && (!s.asked[f.id] || enough(s, f.need)) || s.board.some(b => b.who === k && has(s, b.id) >= b.n); };

// the notice board: up to three requests at a time, new ones on some mornings
export function newDay(s) {
  s.board = s.board.filter(b => b.until >= s.day); const now = seasonOf(s.day), pool = [['bread', 3], ['fish1', 3], ['fish2', 2], ['copper', 3], ['iron', 2], ['quartz', 1]]; for (const [c, q] of Object.entries(CROPS)) if (q.season === now && unlocked(s, c)) pool.push([c, 5], [c, 9]); if (s.animals.some(a => a.kind === 'chicken')) pool.push(['egg', 4], ['mayo', 2]); if (s.animals.some(a => a.kind === 'cow')) pool.push(['milk1', 2], ['cheese', 1]); for (const [id, i] of Object.entries(ITEMS)) if (i.type === 'wild' && i.season === now && i.price < 200) pool.push([id, 3]);
  for (let i = 0; i < 2 && s.board.length < 3; i++) { if (R() < .35 && s.board.length) continue; const [id, n] = pick(pool), who = pick(Object.keys(PEOPLE).filter(k => !s.board.some(b => b.who === k) && k !== 'zuri' && !PEOPLE[k].hates.includes(id))); if (who && !s.board.some(b => b.id === id)) s.board.push({ who, id, n, pay: Math.round(((ITEMS[id].price || ITEMS[id].cost) * n * 1.5 + 120) / 10) * 10, until: s.day + 5 }); }
}

// ---------- festivals. id: what is handed in
export const mayEnter = (s, id) => { const f = festival(s); return !!f && s.feast !== s.day && ITEMS[id] && fits(f.wants, id); };
export function enter(s, id) {
  const f = festival(s); if (!f || s.feast === s.day || !take(s, id)) return null; s.feast = s.day; const love = n => { for (const k in s.people) if (s.people[k].met) s.people[k].love = Math.min(LOVE, s.people[k].love + n); };
  if (f.fixed) { love(12); s.stamina = s.most; s.tired = 0; return { lines: [['Mayor Alder', f.thanks]], got: ['Everyone likes you more'], first: true }; }
  const w = ITEMS[id].price * (.85 + R() * .3), better = f.rivals.filter(r => r[1] * (.9 + R() * .2) > w), place = better.length, l = [['Mayor Alder', `Quiet, everyone! ${f.rivals.map(r => `${r[0]} brought ${r[2]}`).join(', ')}, and from Pine Hollow Farm we have: ${ITEMS[id].name.toLowerCase()}!`]]; const prize = [3000, 1200, 500, 150][place]; s.money += prize; love([10, 6, 4, 3][place]);
  l.push(['Mayor Alder', ['And the winner is... Pine Hollow Farm! I have never seen anything like it.', `Second place! ${better[0] && better[0][0]} was only a little better.`, 'Third place, and a loud clap for a good try!', 'Fourth place. But everyone wants to know how you did it, so that is something.'][place]]); return { lines: l, got: [`+${prize} G`], first: !place };
}

// ---------- love
export const mayAsk = (s, k) => ROMANCE.includes(k) && !s.spouse && !s.wedding;
export function propose(s, k) { const n = PEOPLE[k].name; if (!mayAsk(s, k)) return null; if (hearts(s.people[k]) < RING) return { lines: [[n, 'Is that... a ring? You are sweet. Let us get to know each other a little better first.']], got: [`${n} needs to like you more: ${hearts(s.people[k])} of ${RING} hearts`] }; if (!take(s, 'ring')) return null; s.wedding = { who: k, day: s.day + 3 }; return { lines: [[n, 'Yes. Yes! I had a whole speech ready in case you never asked, and now I have forgotten it.'], [n, 'In three days, on the green? I will tell Alder. Actually, I think he is behind that bush.']], got: ['The wedding is in three days'], joy: true }; }
export const VOWS = k => [['Mayor Alder', `We are here on the green because two people have decided to share one farm. ${PEOPLE[k].name}, do you want to get up at six for the rest of your life?`], [PEOPLE[k].name, 'No. But I want to be there when it happens. So, yes.'], ['Mayor Alder', 'And I know what our farmer says, because there is soil on the ring. Then it is done! Somebody ring something!'], [PEOPLE[k].name, 'Come on. The animals will not feed themselves. Let us go home.']];

// ---------- fishing: what bites here and now
export function bite(s, water, lure, luck = R()) { const l = (WATERS[water] || WATERS.lake).filter(q => !q[2] || q[2](s, lure)), w = q => q[1] * (lure && ITEMS[q[0]].price > 150 ? 1.8 : 1) * (q[0] === 'oldsilver' && s.caught.oldsilver ? .4 : 1); let r = luck * l.reduce((a, q) => a + w(q), 0); for (const q of l) if ((r -= w(q)) <= 0) return q[0]; return l[0][0]; }

// ---------- the mine: what is in a rock on this floor
export const BOTTOM = 25, STONE = 10;
export function vein(f, r = R()) {
  const l = [['stone', 52], ['copper', f < 16 ? 20 : 6], ['iron', f > 2 ? 13 + (f > 6 ? 4 : 0) : 3], ['quartz', f > 1 ? 8 : 2], ['silver', f > 5 ? 9 : 0], ['amethyst', f > 6 ? 6 : 0], ['gold', f > 12 ? 9 : 0], ['emerald', f > 11 ? 4 : 0], ['ruby', f > 16 ? 4 : 0], ['diamond', f > 19 ? 2.5 : 0], ['starstone', f > 22 ? 1.2 : 0]]; let t = r * l.reduce((a, q) => a + q[1], 0); for (const [k, w] of l) if ((t -= w) <= 0) return k; return 'stone';
}
// now and then there is something old in the rubble; what is still wanted comes first
export function relic(s, f) { if (R() > .035 + (f % 5 === 0 ? .03 : 0)) return null; const l = Object.keys(RELICS).filter(k => !s.relics.includes(k) && !has(s, k)); return l.length ? pick(l) : 'coin'; }
export const HARD = { stone: 2, copper: 2, iron: 3, quartz: 3, silver: 4, amethyst: 4, gold: 5, emerald: 5, ruby: 6, diamond: 7, starstone: 8 };      // blows with an iron hammer; every better hammer counts for more
