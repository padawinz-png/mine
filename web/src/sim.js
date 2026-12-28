// The rules of the farm, without any graphics: field, days, weather, animals, bag, shops and friendships.
// Time is counted in minutes from midnight; a day starts at 6:00 and lasts until 2:00 at the latest.
import { CROPS, ITEMS, TOOLS, LEVELS, CAN, USES, ANIMALS, NAMES, ROOM, BUILDS, BAGS, STACK, PEOPLE, SHOPS, RECIPES, SEASON_LINES, GOALS, DAYS, UNLOCK, FRUITS, TREEDAYS, EXTRAS } from './data.js';
import { FESTIVALS } from './tale.js';
export const FW = 22, FH = 14, GW = 9, GH = 4, GREENHOUSE = 100, WAKE = 360, LATE = 1560, CART = 1020, HEART = 25, LOVE = 250;
const R = Math.random, pick = a => a[Math.floor(R() * a.length)], clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const seasonOf = day => Math.floor(day / DAYS) % 4, dateOf = day => day % DAYS + 1, yearOf = day => Math.floor(day / (DAYS * 4)) + 1;
const HP = { weed: 1, stone: 1, branch: 1, rock: 6, stump: 6, dead: 1 };

export function newGame() {
  const s = { v: 1, day: 0, min: WAKE, money: 500, earned: 0, wood: 0, stamina: 100, most: 100, tired: 0, weather: 'sun', next: 'sun', water: CAN[0],
    tools: { hoe: { l: 0, x: 0 }, can: { l: 0, x: 0 }, sickle: { l: 0, x: 0 }, hammer: { l: 0, x: 0 }, axe: { l: 0, x: 0 } }, extra: {}, bag: [['seed_turnip', 2], ['bread', 2]], bagLevel: 0,
    field: [], animals: [], nid: 1, feed: 5, fodder: 5, trough: { coop: 0, barn: 0 }, level: { coop: 0, barn: 0 }, eggs: 0, hatch: 0, out: { coop: false, barn: false },
    box: {}, sold: {}, people: {}, wild: [], stumps: [], dog: { love: 10, pet: false }, goals: [], count: { clear: 0, sow: 0, water: 0, fish: 0, asked: 0, fruit: 0, rocks: 0 }, shipped: 0, news: [],
    story: 0, asked: {}, favours: [], board: [], lit: {}, built: {}, mine: { deep: 0 }, caught: {}, relics: [], trees: [null, null, null, null], green: [], chest: [], horse: null, spouse: null, wedding: null, due: {}, books: 0, rod: 0, cures: 0, feast: -1 };
  for (const k in PEOPLE) s.people[k] = { love: 10, talk: false, gift: false, met: false };
  for (let i = 0; i < FW * FH; i++) s.field.push(tile()); for (let i = 0; i < GW * GH; i++) s.green.push(tile());
  // the field starts overgrown, more so towards the far side
  for (let z = 0; z < FH; z++) for (let x = 0; x < FW; x++) { const t = s.field[z * FW + x], q = R(), far = 1 - x / FW; if (x > 14 && z > 3 && z < 11 && q > .12) continue; if (q < .16 + .2 * far) t.o = 'weed'; else if (q < .24 + .28 * far) t.o = 'stone'; else if (q < .30 + .36 * far) t.o = 'branch'; else if (q < .30 + .42 * far && x < 15) t.o = 'rock'; else if (q < .30 + .47 * far && x < 15) t.o = 'stump'; if (t.o) t.h = HP[t.o]; }
  scatterWild(s); return s;
}
const tile = () => ({ t: 0, w: 0, c: null, g: 0, o: null, h: 0 });

// older or damaged saves get whatever is missing from a new game
export function repair(s) {
  if (!s || s.v !== 1 || !Array.isArray(s.field) || s.field.length !== FW * FH) return newGame(); const n = newGame(); for (const k in n) if (s[k] === undefined || s[k] === null) s[k] = n[k];
  for (const k in n.people) s.people[k] = { ...n.people[k], ...s.people[k] }; for (const k in n.count) s.count[k] = s.count[k] || 0; for (const k of ['bag', 'chest']) s[k] = s[k].filter(q => q && ITEMS[q[0]] && q[1] > 0); if (s.green.length !== n.green.length) s.green = n.green; for (const t of s.field) if (t.c && !CROPS[t.c]) t.c = null;
  for (const k of ['money', 'min', 'day', 'stamina', 'tired', 'wood', 'feed', 'fodder']) if (!Number.isFinite(s[k])) s[k] = n[k]; s.animals = s.animals.filter(a => ANIMALS[a.kind]); return s;
}

// ---------- the bag
export const bagSize = s => BAGS[s.bagLevel].size, has = (s, id) => s.bag.reduce((n, q) => n + (q[0] === id ? q[1] : 0), 0);
export function room(s, id) { return s.bag.reduce((n, q) => n + (q[0] === id ? STACK - q[1] : 0), 0) + (bagSize(s) - s.bag.length) * STACK; }
export function give(s, id, n = 1) { if (room(s, id) < n) return false; for (const q of s.bag) if (q[0] === id && n) { const k = Math.min(n, STACK - q[1]); q[1] += k; n -= k; } while (n > 0) { const k = Math.min(n, STACK); s.bag.push([id, k]); n -= k; } return true; }
export function take(s, id, n = 1) { if (has(s, id) < n) return false; for (let i = s.bag.length - 1; i >= 0 && n; i--) { const q = s.bag[i]; if (q[0] !== id) continue; const k = Math.min(n, q[1]); q[1] -= k; n -= k; if (!q[1]) s.bag.splice(i, 1); } return true; }

// ---------- strength
export const upset = s => s.tired >= 100;
export function spend(s, n = 1) { const wet = s.weather === 'rain' || s.weather === 'storm' || s.weather === 'snow', late = s.min >= 1320; if (s.stamina >= n) { s.stamina -= n; if (late) s.tired += .4 * n; } else { s.stamina = 0; s.tired += (2 + (wet ? 1 : 0) + (late ? 2 : 0)) * n; } s.tired = clamp(s.tired, 0, 100); }
export function eat(s, id) { const i = ITEMS[id]; if (!i || !i.eat || !take(s, id)) return false; s.stamina = Math.min(s.most, s.stamina + i.eat); s.tired = Math.max(0, s.tired - (i.tired || 0)); return true; }

// ---------- the field
// tiles from 100 on are the beds in the greenhouse
export const inside = x => x >= GREENHOUSE, at = (s, x, z) => inside(x) ? x < GREENHOUSE + GW && z >= 0 && z < GH ? s.green[z * GW + x - GREENHOUSE] : null : x < 0 || z < 0 || x >= FW || z >= FH ? null : s.field[z * FW + x];
export const ripe = t => !!t && !!t.c && t.g >= CROPS[t.c].grow;
export function stage(t) { const c = CROPS[t.c]; if (t.g >= c.grow) return 3; if (t.g <= 0) return 0; const f = t.g / c.grow; return f < .5 ? 1 : 2; }
// which tiles a tool reaches when it is charged to level l. d is the direction the farmer faces, one of the four sides.
export function reach(tool, l, x, z, [dx, dz]) {
  const p = [], f = (a, b) => p.push([x + dx * a - dz * b, z + dz * a + dx * b]);
  if (tool === 'hoe') for (let i = 0; i < [1, 2, 3, 4, 6][l]; i++) f(i, 0);
  else if (tool === 'can') { const [n, w] = [[1, 0], [1, 1], [2, 1], [3, 1], [3, 2]][l]; for (let i = 0; i < n; i++) for (let k = -w; k <= w; k++) f(i, k); }
  else if (tool === 'sickle') { const [n, w] = [[1, 0], [1, 1], [2, 1], [3, 1], [5, 2]][l]; for (let i = 0; i < n; i++) for (let k = -w; k <= w; k++) f(l > 2 ? i - (l > 3 ? 2 : 1) : i, k); }
  else f(0, 0);
  return p;
}
// one stroke. Returns what happened on every tile, for sounds and chips.
export function stroke(s, tool, l, tiles) {
  const out = []; let useful = 0, dry = false;
  for (const [x, z] of tiles) {
    const t = at(s, x, z); if (!t) continue; let r = null;
    if (tool === 'hoe') { if (!t.o && !t.t) { t.t = 1; t.w = wetDay(s) && !inside(x) ? 1 : 0; r = 'till'; } }
    else if (tool === 'can') { if (s.water <= 0) { dry = true; continue; } s.water--; if (t.t && !t.w) { t.w = 1; s.count.water++; useful++; } r = 'wet'; }
    else if (tool === 'sickle') { if (t.o === 'weed' || t.o === 'dead') { r = t.o; t.o = null; s.count.clear++; } else if (t.c === 'grass' && ripe(t)) { t.g = CROPS.grass.grow - CROPS.grass.again; s.fodder++; r = 'hay'; } else if (t.c && t.c !== 'grass' && !ripe(t)) { t.c = null; t.g = 0; r = 'cutcrop'; } }
    else if (tool === 'hammer') { if (t.o === 'sprinkler') { if (give(s, 'sprinkler')) { t.o = null; r = 'gear'; } } else if (t.o === 'stone') { t.o = null; r = 'stone'; s.count.clear++; } else if (t.o === 'rock') r = blow(s, t, s.tools.hammer.l, l) ? 'rock' : s.tools.hammer.l ? 'crack' : 'hard'; else if (t.t && !t.c) { t.t = 0; t.w = 0; r = 'flat'; } }
    else if (tool === 'axe') { if (t.o === 'branch') { t.o = null; s.wood++; r = 'branch'; s.count.clear++; } else if (t.o === 'stump') r = blow(s, t, s.tools.axe.l, l) ? 'stump' : s.tools.axe.l ? 'chip' : 'hard'; }
    if (r) { out.push({ x, z, r }); if (tool !== 'can' && r !== 'hard') useful++; }
  }
  if (s.tools[tool]) s.tools[tool].x += useful ? 1 : .25; spend(s, 1 + l); out.dry = dry; return out;
}
function blow(s, t, have, l) { if (!have) return false; t.h -= [0, 1, 2, 3.1, 6][Math.min(have, l)] || .5; if (t.h > 0) return false; if (t.o === 'stump') s.wood += 6; t.o = null; s.count.clear++; return true; }
export function sow(s, id, x, z) {         // x, z is the middle of the 3 by 3 square
  const c = ITEMS[id].crop, k = CROPS[c]; if (inside(x)) { if (k.season < 0) return { error: 'Pasture grass needs the open field' }; } else if (k.season >= 0 ? k.season !== seasonOf(s.day) : seasonOf(s.day) === 3) return { error: k.season < 0 ? 'Nothing grows in winter' : k.name + ' does not grow in this season' }; const got = [];
  for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const t = at(s, x + a, z + b); if (t && t.t && !t.c && !t.o) got.push([x + a, z + b, t]); } if (!got.length) return { error: 'Till the soil with the hoe first' }; if (!take(s, id)) return { error: 'No seeds left' };
  for (const [, , t] of got) { t.c = c; t.g = 0; } s.count.sow++; return { tiles: got };
}
// a sprinkler stands on a free tile and waters the eight around it every morning
export function setSprinkler(s, x, z) { const t = at(s, x, z); if (!t || t.c || t.o) return false; if (!take(s, 'sprinkler')) return false; t.o = 'sprinkler'; t.t = 0; t.w = 0; return true; }
const sprinkle = s => { for (const [l, w, h, o] of [[s.field, FW, FH, 0], [s.green, GW, GH, GREENHOUSE]]) l.forEach((q, i) => { if (q.o === 'sprinkler') for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const t = at(s, o + i % w + a, Math.floor(i / w) + b); if (t && t.t) t.w = 1; } }); };
// fruit trees
export const bears = t => !!t && t.d >= TREEDAYS;
export function plantTree(s, i, id) { if (s.trees[i] || !take(s, id)) return false; s.trees[i] = { k: ITEMS[id].fruit, d: 0, n: 0 }; return true; }
export function pickTree(s, i) { const t = s.trees[i]; if (!t || !t.n) return 0; const n = Math.min(t.n, room(s, t.k)); if (!n || !give(s, t.k, n)) return -1; t.n -= n; s.count.fruit += n; return n; }
// the storage chest
export function store(s, id, n = 1) { n = Math.min(n, has(s, id)); if (!n) return; take(s, id, n); const q = s.chest.find(a => a[0] === id); if (q) q[1] += n; else s.chest.push([id, n]); }
export function fetch(s, id, n = 1) { const q = s.chest.find(a => a[0] === id); if (!q) return false; n = Math.min(n, q[1], room(s, id)); if (n < 1) return false; give(s, id, n); q[1] -= n; if (!q[1]) s.chest.splice(s.chest.indexOf(q), 1); return true; }
export function harvest(s, x, z) { const t = at(s, x, z); if (!ripe(t) || t.c === 'grass') return null; const id = t.c, c = CROPS[id]; if (!give(s, id)) return { full: true }; if (c.again) t.g = c.grow - c.again; else { t.c = null; t.g = 0; } return { id }; }
export const wetDay = s => s.weather === 'rain' || s.weather === 'storm';

// ---------- selling
export function ship(s, id, n) { n = Math.min(n, has(s, id)); if (!n || !ITEMS[id].price) return 0; take(s, id, n); s.box[id] = (s.box[id] || 0) + n; return n; }
export const boxWorth = s => Object.entries(s.box).reduce((m, [k, n]) => m + ITEMS[k].price * n, 0);
export function cart(s) { const m = boxWorth(s); for (const k in s.box) s.sold[k] = (s.sold[k] || 0) + s.box[k]; s.box = {}; s.money += m; s.earned += m; return m; }

// ---------- animals
export const hearts = a => Math.floor(a.love / HEART), living = (s, home) => s.animals.filter(a => ANIMALS[a.kind].home === home), space = (s, home) => ROOM[home][s.level[home]] - living(s, home).length - (home === 'coop' && s.hatch ? 1 : 0) - (home === 'barn' ? Object.keys(s.due).length : 0);
export const grown = a => a.age >= ANIMALS[a.kind].baby, ready = a => a.kind === 'cow' ? a.milk : a.kind === 'sheep' ? a.wool >= 6 : false;
export function addAnimal(s, kind, age = 99) { const used = new Set(s.animals.map(a => a.name)), free = NAMES.filter(n => !used.has(n)), a = { id: s.nid++, kind, name: pick(free.length ? free : NAMES), age, love: 10, fed: false, pet: false, brushed: false, milk: false, wool: 3, hungry: 0 }; s.animals.push(a); return a; }
export function fill(s, home) { const n = living(s, home).length, k = home === 'coop' ? 'feed' : 'fodder', want = Math.min(n - s.trough[home], s[k]); if (want <= 0) return 0; s[k] -= want; s.trough[home] += want; return want; }
export function pet(s, a) { if (a.pet) return false; a.pet = true; a.love = Math.min(LOVE, a.love + 5); return true; }
export function brush(s, a) { if (a.brushed || a.kind === 'chicken') return false; a.brushed = true; a.love = Math.min(LOVE, a.love + 3); spend(s); return true; }
export function collect(s, a) { if (!ready(a)) return null; const q = a.love >= 175 ? 3 : a.love >= 90 ? 2 : 1, id = (a.kind === 'cow' ? 'milk' : 'wool') + q; if (!give(s, id)) return { full: true }; if (a.kind === 'cow') a.milk = false; else a.wool = 0; spend(s); return { id }; }

// ---------- people
export const birthday = (s, k) => PEOPLE[k].born[0] === seasonOf(s.day) && PEOPLE[k].born[1] === dateOf(s.day);
export function talk(s, k) {
  const p = s.people[k], d = PEOPLE[k], first = !p.met; p.met = true; if (!p.talk) { p.talk = true; p.love = Math.min(LOVE, p.love + 3); }
  if (first) return `Hello! I am ${d.name}, ${d.role === 'the mayor' ? 'the mayor here' : d.role === 'the carpenter' ? 'the carpenter' : d.role.startsWith('the ') || k === 'pip' ? d.role : 'the one who ' + d.role}. ${d.lines[0]}`; if (birthday(s, k)) return 'It is my birthday today! You remembered, or you got lucky.';
  const q = R(); if (s.weather === 'storm' && q < .4) return 'What a storm. I hope you shut the barn.'; if (q < .22) return pick(SEASON_LINES[seasonOf(s.day)]); return pick(hearts(p) >= 4 && q < .65 ? d.warm : d.lines);
}
export function present(s, k, id) {
  const p = s.people[k], d = PEOPLE[k], i = ITEMS[id]; if (p.gift) return { text: 'You already gave me something today. Keep it, really.' }; if (i.type === 'seed') return { text: 'Seeds? Those belong in your field, not in my pocket.' }; if (!take(s, id)) return { text: '...' }; p.gift = p.met = true;
  const [n, text] = d.loves.includes(id) ? [15, `For me? ${i.name} is my favourite! How did you know?`] : d.likes.includes(id) ? [8, `Oh, I like this. Thank you!`] : d.hates.includes(id) ? [-6, `Hm. ${i.name}. You... should not have.`] : [3, 'A present? That is kind of you.'], x = n > 0 && birthday(s, k) ? 3 : 1; p.love = clamp(p.love + n * x, 0, LOVE); return { text: x > 1 ? 'And on my birthday! ' + text : text, love: n };
}

// ---------- shops
export const festival = s => FESTIVALS.find(f => f.season === seasonOf(s.day) && f.day === dateOf(s.day)) || null, cartDay = s => SHOPS.cart.days.includes(s.day % 7) && !festival(s);
export const isOpen = (s, k) => { const q = SHOPS[k], h = s.min / 60; if (festival(s) || q.days && !q.days.includes(s.day % 7)) return false; return h >= q.open[0] && h < q.open[1] && s.day % 7 !== q.closed; };
export const unlocked = (s, c) => !CROPS[c].needs || CROPS[c].needs.every(k => (s.sold[k] || 0) >= UNLOCK);
export function stock(s, k) {
  const l = [], add = (id, name, text, cost, ok, why, buy) => l.push({ id, name, text, cost, ok: ok && s.money >= cost, why: ok ? s.money < cost ? 'Too expensive' : '' : why, buy }), goods = (id, text, n = 1) => add(id, ITEMS[id].name + (n > 1 ? ' x' + n : ''), text, ITEMS[id].cost * n, room(s, id) >= n, 'Bag is full', () => give(s, id, n));
  // something made out of what is in the bag: needs [[goods, how many]]
  const craft = (id, text, fee, needs, n = 1) => { const miss = needs.find(([q, m]) => has(s, q) < m); add(id, ITEMS[id].name + (n > 1 ? ' x' + n : ''), `${text}. Needs ${needs.map(([q, m]) => `${m} ${ITEMS[q].name.toLowerCase()}`).join(' and ')}`, fee, !miss && room(s, id) >= n, miss ? 'Missing' : 'Bag is full', () => { for (const [q, m] of needs) take(s, q, m); return give(s, id, n); }); };
  if (k === 'store') {
    const now = seasonOf(s.day); for (const [c, q] of Object.entries(CROPS)) if (q.season === now || q.season < 0 && now < 3) { if (unlocked(s, c)) goods('seed_' + c, q.season < 0 ? 'Ripe after 9 days, no watering. Cut it with the sickle for fodder' : `Ripe after ${q.grow} watered days${q.again ? ', then again every ' + q.again : ''}. Sells for ${q.price} each`); else l.push({ id: 'seed_' + c, name: q.name + ' seeds', text: `Sell ${UNLOCK} each of ${q.needs.map(n => CROPS[n].name.toLowerCase()).join(', ')} first`, cost: q.seed, ok: false, why: 'Not yet' }); }
    goods('bread', 'Restores 22 stamina'); goods('cloth', 'Strong cloth for sails'); goods('bouquet', 'Almost everyone likes flowers'); if (!s.extra.rod) add('rod', 'Fishing rod', 'For the lake, the river, the pond and the south shore', TOOLS.rod.cost, true, '', () => s.extra.rod = true); const b = BAGS[s.bagLevel + 1]; if (b) add('bag', b.name, `Carries ${b.size} kinds of things instead of ${bagSize(s)}`, b.cost, true, '', () => s.bagLevel++);
  } else if (k === 'smith') {
    for (const [t, q] of Object.entries(s.tools)) { const n = LEVELS[q.l + 1], name = LEVELS[q.l].name + ' ' + TOOLS[t].name.toLowerCase(); if (!n) l.push({ id: t, name, text: 'As good as it gets', cost: 0, ok: false, why: 'Finished' }); else { const p = Math.min(100, Math.floor(q.x / USES * 100)); add(t, `${name} to ${n.name.toLowerCase()}`, p < 100 ? `Worn in ${p}%. Keep using it` : 'Reaches further when you hold the button', n.cost, p >= 100, p + '% worn in', () => { q.l++; q.x = 0; if (t === 'can') s.water = CAN[q.l]; }); } }
    for (const t of ['brush', 'milker', 'shears']) if (!s.extra[t]) add(t, TOOLS[t].name, { brush: 'Cows and sheep like you more for it', milker: 'Milk a cow once a day', shears: 'Shear a sheep every 6 days' }[t], TOOLS[t].cost, true, '', () => s.extra[t] = true);
    craft('sprinkler', 'Waters the eight tiles around it every morning', 700, [['copper', 2], ['iron', 1]]); craft('ring', 'For someone who likes you very much', 3000, [['silver', 2]]);
  } else if (k === 'ranch') {
    for (const [a, q] of Object.entries(ANIMALS)) add(a, q.name, { chicken: 'Lays an egg every day it is fed', cow: 'Gives milk every day. You need a milking pail', sheep: 'Grows wool. You need shears' }[a], q.cost, space(s, q.home) > 0, 'No room in the ' + q.home, () => addAnimal(s, a));
    for (const a of ['cow', 'sheep']) if (s.animals.some(q => q.kind === a && grown(q))) add('young_' + a, a === 'cow' ? 'A calf from your own cow' : 'A lamb from your own sheep', s.due[a] ? `It will be born in ${s.due[a]} days` : 'Born after 15 days, grown up 14 days later', a === 'cow' ? 2500 : 1800, !s.due[a] && space(s, 'barn') > 0, s.due[a] ? 'On the way' : 'No room in the barn', () => s.due[a] = 15);
    if (!s.horse) add('horse', 'A horse of your own', 'You ride almost twice as fast as you walk', s.built.horse ? 4000 : 8000, true, '', () => s.horse = { name: pick(['Comet', 'Juniper', 'Thistle', 'Rusty', 'Star']), love: 10 });
    add('feed', 'Chicken feed x10', `One a day for each chicken. You have ${s.feed}`, 100, true, '', () => s.feed += 10); add('fodder', 'Fodder x10', `One a day for each cow or sheep. You have ${s.fodder}`, 200, true, '', () => s.fodder += 10);
  } else if (k === 'cafe') { for (const id of ['bread', 'salad', 'soup', 'stew', 'tonic']) goods(id, id === 'tonic' ? 'Takes away a lot of tiredness' : `Restores ${ITEMS[id].eat} stamina`); }
  else if (k === 'clinic') { goods('tonic', 'Takes away a lot of tiredness'); if (s.cures < 5) add('cure', 'Strengthening cure', `Raises your stamina for good by 10. You have ${s.most} now`, 3000 + 1500 * s.cures, true, '', () => { s.cures++; s.most += 10; s.stamina += 10; }); }
  else if (k === 'inn') for (const id of ['cider', 'toast', 'fishpie', 'cake']) goods(id, id === 'cider' ? 'Takes away tiredness' : `Restores ${ITEMS[id].eat} stamina`);
  else if (k === 'books') { for (const [n, name, text, cost] of [[1, 'Cookbook: Milk and flour', 'Four new dishes for your stove', 800], [2, 'Cookbook: The good oven', 'Four more, for guests and feasts', 2200]]) if (s.books < n) add('book' + n, name, text, cost, s.books === n - 1, 'Read the first one first', () => s.books = n); if (!l.length) l.push({ id: 'bookn', name: 'You have read every cookbook', text: 'Nell is proud of you', cost: 0, ok: false, why: 'Read' }); }
  else if (k === 'mill') { goods('flour', 'For baking'); if (s.lit.wind) { const milk = ['milk3', 'milk2', 'milk1'].find(q => has(s, q)) || 'milk1', wool = ['wool1', 'wool2', 'wool3'].find(q => has(s, q)) || 'wool1'; craft('cheese', 'Sells for more than milk', 20, [[milk, 1]]); craft('mayo', 'Sells for more than an egg', 10, [['egg', 1]]); craft('yarn', 'Sells for more than wool', 40, [[wool, 1]]); } else l.push({ id: 'cheese', name: 'Cheese, mayonnaise and yarn', text: 'The mill has to turn first', cost: 0, ok: false, why: 'Not yet' }); }
  else if (k === 'fish') { goods('lure', 'One is used up with every cast. Better fish, and sooner'); if (!s.extra.rod) add('rod', 'Fishing rod', 'For every water in the valley', TOOLS.rod.cost, true, '', () => s.extra.rod = true); else if (!s.rod) add('rod2', 'Better fishing rod', 'Fish stay on the hook for longer', 3500, true, '', () => s.rod = 1); }
  else if (k === 'mine') { goods('rope', 'Takes you down one floor at once'); for (const q of ['copper', 'iron']) add(q, ITEMS[q].name, 'If you would rather not dig', ITEMS[q].price * 3, room(s, q) > 0, 'Bag is full', () => give(s, q)); }
  else if (k === 'cart') { const d = Math.floor(s.day / 7) * 2 + (s.day % 7 > 3 ? 1 : 0), now = seasonOf(s.day), other = Object.keys(CROPS).filter(c => CROPS[c].season >= 0 && CROPS[c].season !== now), rare = ['truffle', 'pike', 'emerald', 'wool2', 'orange', 'gold', 'peach', 'ruby', 'cherry']; for (let i = 0; i < 3; i++) { const c = other[(d * 2 + i * 3) % other.length]; add('seed_' + c, ITEMS['seed_' + c].name, `Grows in ${['spring', 'summer', 'autumn', 'winter'][CROPS[c].season]}, or in a greenhouse at any time`, Math.round(CROPS[c].seed * 1.4), room(s, 'seed_' + c) > 0, 'Bag is full', () => give(s, 'seed_' + c)); } for (let i = 0; i < 2; i++) { const q = rare[(d * 2 + i) % rare.length]; add(q, ITEMS[q].name, 'From somewhere far away', Math.round(ITEMS[q].price * 1.8), room(s, q) > 0, 'Bag is full', () => give(s, q)); } add('sprinkler', ITEMS.sprinkler.name, 'Waters the eight tiles around it every morning', 1500, room(s, 'sprinkler') > 0, 'Bag is full', () => give(s, 'sprinkler')); }
  else { for (const f in FRUITS) add('tree_' + f, ITEMS['tree_' + f].name, `Grows for ${TREEDAYS} days, then bears fruit every ${['spring', 'summer', 'autumn', 'winter'][FRUITS[f].season]}. Plant it south of the field`, FRUITS[f].sapling, room(s, 'tree_' + f) > 0, 'Bag is full', () => give(s, 'tree_' + f)); for (const [b, q] of Object.entries(EXTRAS)) if (!s.built[b]) add(b, q.name, `${q.text}. Needs ${q.wood} wood, you have ${s.wood}`, q.cost, s.wood >= q.wood, 'Not enough wood', () => { s.wood -= q.wood; s.built[b] = true; }); add('wood', 'Wood x10', `You have ${s.wood}`, 450, true, '', () => s.wood += 10); for (const [b, q] of Object.entries(BUILDS)) if (s.level[b] < ROOM[b].length - 1) add(b, q.name, `${q.text}. Needs ${q.wood} wood, you have ${s.wood}`, q.cost, s.wood >= q.wood, 'Not enough wood', () => { s.wood -= q.wood; s.level[b]++; }); }
  return l;
}
export function buy(s, k, id) { const i = stock(s, k).find(q => q.id === id); if (!i || !i.ok) return false; if (i.buy() === false) return false; s.money -= i.cost; return true; }

export const known = s => RECIPES.filter(r => !r.book || r.book <= s.books);
export function cookable(s, r) { const used = {}, l = []; for (const o of r.of) { const id = o.split('|').find(k => has(s, k) > (used[k] || 0)); if (!id) return null; used[id] = (used[id] || 0) + 1; l.push(id); } return l; }
export function cook(s, r) { const l = cookable(s, r); if (!l) return false; for (const id of l) take(s, id); if (give(s, r.makes)) return true; for (const id of l) give(s, id); return false; }

// ---------- goals
export function goals(s) { const done = []; for (const g of GOALS) if (!s.goals.includes(g.id) && g.count(s) >= g.of) { if (g.give && room(s, g.give[0]) < g.give[1]) continue; s.goals.push(g.id); if (g.money) s.money += g.money; if (g.give) give(s, ...g.give); if (g.feed) { s.feed += g.feed; s.fodder += g.feed; } done.push(g); } return done; }

// ---------- a new day
function weatherFor(day) { const q = R(), k = seasonOf(day), d = dateOf(day); if (d === 1) return 'sun'; return k === 3 ? q < .38 ? 'snow' : q < .6 ? 'cloud' : 'sun' : k === 1 ? q < .08 ? 'storm' : q < .22 ? 'rain' : q < .32 ? 'cloud' : 'sun' : q < .22 ? 'rain' : q < .36 ? 'cloud' : 'sun'; }
function scatterWild(s) { s.wild = []; const l = Object.entries(ITEMS).filter(([, i]) => i.type === 'wild' && i.season === seasonOf(s.day)).map(([k]) => k); for (let i = 0; i < 16; i++) s.wild.push({ id: i && i % 3 === 0 ? l[1] : l[0], p: Math.floor(R() * 1000) }); s.stumps = []; for (let i = 0; i < 9; i++) s.stumps.push(Math.floor(R() * 1000)); }
// how: 'bed', or 'faint' when the farmer worked until dropping or stayed up too late
export function sleep(s, how = 'bed') {
  const news = [], late = Math.max(0, s.min - 1260) / 60, sum = cartSum(s); if (sum) news.push(`The cart took the rest of your goods: +${sum}`);
  s.stamina = clamp(s.stamina + (how === 'bed' ? 100 - late * 9 : 55), 10, s.most); s.tired = clamp(s.tired - (how === 'bed' ? 45 - late * 7 : 40), 0, 90); let wake = WAKE + (how === 'faint' ? 240 : s.tired > 50 ? 120 : 0); if (how === 'faint') news.push('You collapsed. Someone carried you home and let you sleep.');
  // animals, before the weather changes
  const wet = s.weather === 'rain' || s.weather === 'storm' || s.weather === 'snow';
  for (const home of ['coop', 'barn']) for (const a of living(s, home)) {
    let grazed = false; if (s.out[home]) { if (wet) a.love -= 25; else { const g = home === 'barn' ? s.field.find(t => t.c === 'grass' && ripe(t)) : null; if (g) { g.g = CROPS.grass.grow - CROPS.grass.again; grazed = true; } } }
    const fed = grazed || s.trough[home] > 0; if (!grazed && fed) s.trough[home]--; if (fed) { a.hungry = 0; a.love += home === 'coop' ? 4 : 2; } else { a.hungry = 2; a.love -= 8; news.push(`${a.name} went hungry`); }
    a.age++; if (a.kind === 'chicken') { if (grown(a) && fed && !a.wait) s.eggs++; a.wait = fed ? Math.max(0, (a.wait || 0) - 1) : 2; } if (a.kind === 'cow') { a.wait = fed ? Math.max(0, (a.wait || 0) - 1) : 2; a.milk = fed && !a.wait && grown(a); } if (a.kind === 'sheep' && fed && grown(a)) a.wool++; if (a.kind !== 'chicken' && a.age === ANIMALS[a.kind].baby) news.push(`${a.name} is all grown up now`);
    if (a.kind === 'chicken' && a.age === ANIMALS.chicken.baby) news.push(`${a.name} is a grown chicken now`); a.love = clamp(a.love, 0, LOVE); a.fed = fed; a.pet = a.brushed = false;
  }
  if (s.hatch && --s.hatch === 0) news.push(`An egg hatched! Say hello to ${addAnimal(s, 'chicken', 0).name}`);
  for (const k in s.due) if (--s.due[k] <= 0) { delete s.due[k]; news.push(`A little ${k === 'cow' ? 'calf' : 'lamb'} was born in the night! Say hello to ${addAnimal(s, k, 0).name}`); }
  // field: what was watered grows
  const was = seasonOf(s.day); for (const t of [...s.field, ...s.green]) { if (t.c && (t.w || t.c === 'grass')) t.g = Math.min(CROPS[t.c].grow, t.g + 1); t.w = 0; } s.day++; const now = seasonOf(s.day);
  if (now !== was) { let n = 0; for (const t of s.field) { if (t.c && (CROPS[t.c].season >= 0 && CROPS[t.c].season !== now)) { t.c = null; t.g = 0; t.t = 0; t.o = 'dead'; t.h = 1; n++; } else if (t.c === 'grass' && now === 3) t.g = 0; } news.push(['Spring is here', 'Summer is here', 'Autumn is here', 'Winter is here. Nothing grows until spring'][now]); if (n) news.push(`${n} old plants withered. Clear them with the sickle`); }
  for (let i = 0; i < 2; i++) { const t = pick(s.field); if (!t.t && !t.c && !t.o && now < 3) { t.o = pick(['weed', 'weed', 'branch', 'stone']); t.h = 1; } }      // nature takes a little back every night
  s.weather = s.next; s.next = weatherFor(s.day + 1); if (seasonOf(s.day) !== 3 && s.weather === 'snow') s.weather = 'sun'; if (wetDay(s)) for (const t of s.field) if (t.t) t.w = 1; if (wetDay(s) || s.weather === 'snow') s.out = { coop: false, barn: false };
  s.min = wake; s.shipped = 0; for (const k in s.people) { const p = s.people[k]; if (!p.talk && p.love > 10 && R() < .15) p.love--; p.talk = p.gift = false; if (birthday(s, k)) news.push(`It is ${PEOPLE[k].name}'s birthday`); } if (!s.dog.pet) s.dog.love = Math.max(0, s.dog.love - 1); s.dog.pet = false; scatterWild(s);
  sprinkle(s); { let n = 0; for (const t of s.trees) if (t) { t.d++; if (t.d === TREEDAYS) news.push(`Your ${FRUITS[t.k].name.toLowerCase()} tree is fully grown`); if (FRUITS[t.k].season !== now) t.n = 0; else if (bears(t)) { t.n = Math.min(9, t.n + 3); n += t.n; } } if (n) news.push('There is ripe fruit on your trees'); }
  if (s.wedding && s.wedding.day <= s.day) { s.spouse = { who: s.wedding.who, since: s.day }; s.wedding = null; s.married = true; } else if (s.spouse) news.push(helped(s));
  { const f = festival(s), t = festival({ day: s.day + 1 }); if (f) news.push(`Today is ${f.name}! Everyone is on the green from ten o'clock. ${f.text}`); else if (t) news.push(`Tomorrow is ${t.name}. ${t.text}`); if (f) s.weather = now === 3 ? 'cloud' : 'sun'; } if (s.horse) s.horse.fed = false;
  s.news = news; return news;
}
// whoever shares the farm does something useful every morning
function helped(s) {
  const name = PEOPLE[s.spouse.who].name, dry = [...s.field, ...s.green].filter(t => t.c && !t.w && t.c !== 'grass'), l = []; if (dry.length) l.push(() => { dry.slice(0, 24).forEach(t => t.w = 1); return `${name} got up early and watered ${Math.min(24, dry.length)} plants`; });
  if (s.animals.length) l.push(() => { const a = fill(s, 'coop') + fill(s, 'barn'); if (!a) return `${name} brushed the animals`; return `${name} has already fed the animals`; }); l.push(() => { const id = pick(['omelet', 'salad', 'soup', 'bread']); return give(s, id) ? `${name} made breakfast: ${ITEMS[id].name.toLowerCase()}` : `${name} let you sleep a little longer`; }); return pick(l)();
}
const cartSum = s => Object.keys(s.box).length ? cart(s) : 0;
