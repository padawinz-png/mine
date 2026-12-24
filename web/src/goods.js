// What can be sold: six kinds of goods in four kinds of wood, their prices, and the special orders.
// A piece of goods is written [kind, species].
export const WOODS = ['Pine', 'Birch', 'Oak', 'Larch'];
export const LOG_K = 0, PEELED = 1, BEAM = 2, ROUGH = 3, TRIMMED = 4, PLANK = 5, BAG = 6, BARK_SACK = 7, DUST_SACK = 8;          // the sacks are only for carrying, they cannot be sold
export const KINDS = [['log', 'logs'], ['debarked log', 'debarked logs'], ['beam', 'beams'], ['rough plank', 'rough planks'], ['trimmed plank', 'trimmed planks'], ['plank', 'planks'], ['bag of pellets', 'bags of pellets'], ['sack of bark', 'sacks of bark'], ['sack of sawdust', 'sacks of sawdust']];
const PRICE = [[10, 11, 15, 12], [14, 15, 21, 17], [17, 19, 26, 21], [4, 4, 6, 5], [5, 6, 8, 6], [6, 7, 9, 7], [9, 9, 9, 9], [0, 0, 0, 0], [0, 0, 0, 0]];      // money for one, by kind and then by wood
export const price = ([k, sp]) => PRICE[k][sp], worth = list => list.reduce((s, q) => s + price(q), 0);
export const flat = k => k >= ROUGH && k <= PLANK, loose = k => k >= BAG, onPallet = k => flat(k) || k === BAG;
export const TINT = [[1, 1, 1], [1.10, 1.09, 1.05], [.66, .55, .45], [.93, .73, .60]];             // colour of each wood compared with pine
export const nameOf = (k, sp, n = 1) => { const w = KINDS[k][n === 1 ? 0 : 1], s = sp < 0 || loose(k) ? w : w.replace(/(\S+)$/, WOODS[sp].toLowerCase() + ' $1'); return n === 1 ? s : n + ' ' + s; };
export const cap = s => s[0].toUpperCase() + s.slice(1);

// The machines, in the order the log passes them. Each one is bought on its own, and each one makes something new to sell.
export const MACHINES = [
  { name: 'Ring debarker', price: 80, text: 'Peels the bark off a log.', makes: PEELED },
  { name: 'Head saw', price: 200, text: 'Squares a debarked log into a beam.', makes: BEAM },
  { name: 'Gang saw', price: 350, text: 'Cuts a beam into five rough planks.', makes: ROUGH },
  { name: 'Trim saw', price: 300, text: 'Squares the plank ends.', makes: TRIMMED },
  { name: 'Planer', price: 450, text: 'Planes the planks smooth.', makes: PLANK },
  { name: 'Board stacker', price: 400, text: 'Stacks finished planks on a pallet for you.', makes: PLANK },
];
export const ALL = MACHINES.length;
// The pellet line in the second shed. These can be bought in any order; own is one bit for each.
export const PELLET_LINE = [
  { name: 'Wood chipper', price: 250, text: 'Turns logs and bark into chips.' },
  { name: 'Hammer mill', price: 300, text: 'Beats the chips into fine meal.' },
  { name: 'Dryer', price: 450, text: 'Dries the meal. Sawdust goes straight in here.' },
  { name: 'Pellet mill', price: 600, text: 'Presses the dry meal into pellets.' },
  { name: 'Pellet cooler', price: 250, text: 'Cools the pellets until they are hard.' },
  { name: 'Packing machine', price: 350, text: 'Fills and sews the bags, and lifts them onto a pallet.' },
];

// ---- special orders
const BUYERS = [['Paper mill', 'Log cabin builder', 'Firewood seller'], ['Fence maker', 'Harbour crew', 'Playground builder'], ['Barn builder', 'Bridge crew', 'Boathouse owner'], ['Pallet maker', 'Shed builder'], ['Shed builder', 'Stable owner'], ['Furniture maker', 'Boat builder', 'Floor layer', 'Carpenter'], ['Mountain hotel', 'Village school', 'Bakery', 'Stove shop']];
const pick = a => a[Math.floor(Math.random() * a.length)];
export function makeOrder(own, taken = [], bags = false) {         // only asks for things the mill can make
  const kinds = [0, 0]; if (own >= 1) kinds.push(1, 1); if (own >= 2) kinds.push(2); if (own >= 3) kinds.push(...(own >= 5 ? [5, 5, 5] : own === 4 ? [4, 4] : [3, 3])); if (bags) kinds.push(BAG, BAG); let o;
  for (let i = 0; i < 12; i++) {
    const k = pick(kinds), sp = k === BAG || Math.random() < .22 ? -1 : pick([0, 0, 1, 1, 2, 3]), n = onPallet(k) ? (k === BAG ? 0 : 10) + 5 * (Math.floor(Math.random() * 7) + (k === BAG ? 1 : 0)) : 3 + Math.floor(Math.random() * 8), more = sp < 0 ? 1.4 + Math.random() * .2 : 1.6 + Math.random() * .5, usual = n * price([k, Math.max(0, sp)]);
    o = { id: Math.floor(Math.random() * 1e9), k, sp, n, usual, pay: Math.ceil(usual * more / 5) * 5, who: pick(BUYERS[k]) }; if (!taken.some(q => q.k === k && q.sp === sp)) break;
  } return o;
}
// planks of a better finish are always good enough
export const fits = (o, [k, sp]) => (flat(o.k) ? k >= o.k : k === o.k) && (o.sp < 0 || o.sp === sp);
export const orderText = o => cap(nameOf(o.k, o.sp, o.n)) + (o.sp < 0 && !loose(o.k) ? ', any wood' : '');
export const goodOrder = o => !!o && [o.k, o.sp, o.n, o.pay, o.usual, o.id].every(Number.isFinite) && !!KINDS[o.k] && o.sp >= -1 && o.sp < 4 && o.n > 0;
// goods as short text for the saved game: one letter for each piece
export const pack = list => list.map(([k, sp]) => String.fromCharCode(65 + k * 4 + sp)).join('');
export const unpack = s => typeof s === 'string' ? [...s].map(c => c.charCodeAt(0) - 65).filter(v => v >= 0 && v < 36).map(v => [v >> 2, v & 3]) : Number.isFinite(s) ? Array.from({ length: Math.max(0, Math.min(100, s)) }, () => [PLANK, 0]) : [];
