import * as S from '../src/sim.js'; import assert from 'assert';
let s=S.newGame(); assert(s.field.filter(t=>t.o).length>60);
for(let x=15;x<18;x++)for(let z=5;z<8;z++){S.at(s,x,z).o=null;S.stroke(s,'hoe',0,[[x,z]])}
assert.equal(s.stamina,91); let r=S.sow(s,'seed_turnip',16,6);assert.equal(r.tiles.length,9);
assert(S.sow(s,'seed_turnip',16,6).error);
for(let d=0;d<4;d++){for(let x=15;x<18;x++)for(let z=5;z<8;z++){s.water=40;S.stroke(s,'can',0,[[x,z]])}S.sleep(s)}
assert(S.ripe(S.at(s,16,6)));for(let x=15;x<18;x++)for(let z=5;z<8;z++)assert.equal(S.harvest(s,x,z).id,'turnip');
assert.equal(S.has(s,'turnip'),9);S.ship(s,'turnip',9);let m=s.money;assert.equal(S.cart(s),495);assert.equal(s.money,m+495);
s.money=99999;assert(S.buy(s,'ranch','chicken'));assert(S.buy(s,'ranch','cow'));S.fill(s,'coop');S.fill(s,'barn');S.sleep(s);assert.equal(s.eggs,1);assert(s.animals[1].milk);
assert.equal(S.collect(s,s.animals[1]).id,'milk1');
S.at(s,16,6).c='turnip';while(S.seasonOf(s.day)===0)S.sleep(s);assert.equal(S.at(s,16,6).o,'dead');
for(const k of ['store','smith','ranch','cafe','wood'])for(let q=0;q<4;q++){s.day=q*30+3;const l=S.stock(s,k);assert(l.length&&l.every(i=>i.name&&i.cost>=0));assert.equal(new Set(l.map(i=>i.id)).size,l.length)}
s.tools.hoe.x=90;assert(S.buy(s,'smith','hoe'));assert.equal(S.reach('hoe',4,5,5,[1,0]).length,6);assert.equal(S.reach('can',4,5,5,[0,1]).length,15);assert.equal(S.reach('sickle',4,5,5,[0,1]).length,25);
for(let i=0;i<300;i++){S.sleep(s,i%9?'bed':'faint');for(const k in s)if(typeof s[k]==='number')assert(Number.isFinite(s[k]),k)}
S.repair(JSON.parse(JSON.stringify(s)));for(const k in s.people){S.talk(s,k);S.give(s,'corn',1);S.present(s,k,'corn')}
console.log('goals',S.goals(s).map(g=>g.id),'money',s.money);console.log('sim ok');

// ---------- version 6: the story, favours, requests, festivals, the greenhouse, trees, the mine and love
import * as Q from '../src/quest.js'; import { STORY, FAVOURS, FESTIVALS, WATERS, RELICS, CHAPTERS } from '../src/tale.js'; import { ITEMS, PEOPLE, SHOPS, RECIPES, ROMANCE } from '../src/data.js';
for (const f of [...STORY, ...FAVOURS]) { if (f.who) assert(PEOPLE[f.who], f.id); for (const [w] of f.need || []) if (!['crop', 'food', 'wood'].includes(w)) for (const k of w.split('|')) assert(ITEMS[k], k); for (const [k] of (f.gets || {}).items || []) assert(ITEMS[k], k); assert(f.say || f.done); if (f.need) assert(f.ask, f.id); }
for (const k in PEOPLE) for (const g of [...PEOPLE[k].loves, ...PEOPLE[k].likes, ...PEOPLE[k].hates]) assert(ITEMS[g], k + ' ' + g);
for (const w of Object.values(WATERS)) for (const [k] of w) assert(ITEMS[k], k); for (const r of RECIPES) for (const o of [r.makes, ...r.of.flatMap(q => q.split('|'))]) assert(ITEMS[o], o); for (const r in RELICS) assert.equal(ITEMS[r].type, 'relic');
{ // the whole story from beginning to end
  const s = S.newGame(); s.bagLevel = 3; let guard = 0; const ready = q => { for (const [w, n] of q.need || []) if (w === 'wood') s.wood += n; else S.give(s, w === 'crop' ? 'turnip' : w === 'food' ? 'soup' : w.split('|')[0], n); };
  while (Q.step(s) && guard++ < 40) { const q = Q.step(s); if (q.id === 'turnips') s.sold.turnip = 5; if (q.id === 'friends') for (const k of Object.keys(s.people).slice(0, 5)) s.people[k].love = 100; if (q.hour) { assert.equal(Q.finish(s, 'x'), null); s.min = q.hour * 60; } if (q.who) { if (q.need) { const b = Q.business(s, q.who); assert(b); b.run(); assert.equal(Q.step(s), q); ready(q); } const r = Q.business(s, q.who).run(); assert(r.lines.length); } else if (q.place) { if (q.need) assert.equal(Q.finish(s, 'x'), null); ready(q); assert(Q.finish(s, 'x')); } else assert(Q.auto(s)); }
  assert.equal(s.story, STORY.length); for (const k of ['earth', 'wind', 'stone', 'water', 'night']) assert(s.lit[k], k); assert(s.built.bridge); assert.equal(new Set(STORY.map(q => q.ch)).size, CHAPTERS.length); assert(s.most > 100);
  // every favour
  for (const f of FAVOURS) { s.people[f.who].love = 250; s.board = []; const a = Q.business(s, f.who).run(); assert(a.lines[0][1] === f.ask, f.id); for (const q of s.bag) q[1] = 0; s.bag = []; ready(f); Q.business(s, f.who).run(); assert(s.favours.includes(f.id), f.id); }
  // proposals: eight hearts and a ring, and one at a time
  S.give(s, 'ring', 2); s.people.pia.love = 100; assert(!Q.propose(s, 'pia').joy); s.people.pia.love = 200; assert(Q.propose(s, 'pia').joy); assert.equal(Q.propose(s, 'wren'), null); assert.equal(Q.propose(s, 'pip'), null); assert(!ROMANCE.includes('pip')); for (let i = 0; i < 3; i++) S.sleep(s); assert.equal(s.spouse.who, 'pia'); const n = S.sleep(s); assert(n.some(t => t.includes('Pia')));
}
{ // greenhouse, sprinklers, fruit trees, calves, chest
  const s = S.newGame(); s.day = 95; s.bagLevel = 3; for (let x = 100; x < 103; x++) for (let z = 0; z < 3; z++) S.stroke(s, 'hoe', 0, [[x, z]]); S.give(s, 'seed_corn'); assert(S.sow(s, 'seed_corn', 5, 5).error); const c = S.at(s, 101, 1); c.t = 0; S.give(s, 'sprinkler'); assert(S.setSprinkler(s, 101, 1)); assert.equal(S.sow(s, 'seed_corn', 101, 1).tiles.length, 8); for (let i = 0; i < 14; i++) S.sleep(s); assert.equal(S.at(s, 100, 0).c, 'corn'); assert(S.at(s, 100, 0).g > 11, S.at(s, 100, 0).g); s.day = 119; S.sleep(s); assert.equal(S.at(s, 100, 0).c, 'corn'); assert.equal(S.at(s, 109, 0), null); assert.equal(S.at(s, 100, 4), null);
  S.give(s, 'tree_cherry'); assert(S.plantTree(s, 0, 'tree_cherry')); for (let i = 0; i < 19; i++) S.sleep(s); assert(s.trees[0].n > 0); assert(S.pickTree(s, 0) > 0); assert(S.has(s, 'cherry') > 0);
  S.addAnimal(s, 'cow'); s.fodder = 99; s.money = 1e5; s.day -= s.day % 7; s.min = 600; assert(S.buy(s, 'ranch', 'young_cow')); for (let i = 0; i < 16; i++) { S.fill(s, 'barn'); S.sleep(s); } assert.equal(s.animals.length, 2); assert(!S.grown(s.animals[1]) && !s.animals[1].milk);
  S.give(s, 'egg', 3); S.store(s, 'egg', 3); assert.equal(S.has(s, 'egg'), 0); assert(S.fetch(s, 'egg', 2)); assert.equal(S.has(s, 'egg'), 2); assert.equal(s.chest.find(q => q[0] === 'egg')[1], 1);
}
{ // shops on every day of the year, requests, festivals, fish, rocks
  const s = S.newGame(); s.money = 1e6; s.wood = 999; s.lit.wind = true; for (let d = 0; d < 120; d++) { s.day = d; s.min = 720; for (const k in SHOPS) { const l = S.stock(s, k); assert(l.length, k); assert.equal(new Set(l.map(i => i.id)).size, l.length, k); assert(l.every(i => i.name && Number.isFinite(i.cost) && !/undefined|NaN/.test(i.text)), k); } Q.newDay(s); assert(s.board.length <= 3 && s.board.every(b => ITEMS[b.id] && b.pay > 0)); const f = S.festival(s); if (f) { for (const k in SHOPS) assert(!S.isOpen(s, k)); const id = Object.keys(ITEMS).find(k => Q.mayEnter(s, k)); assert(id, f.id); S.give(s, id); assert(Q.enter(s, id).lines.length); assert(!Q.mayEnter(s, id)); } }
  for (const w in WATERS) for (let i = 0; i < 200; i++) assert(ITEMS[Q.bite(s, w, i % 2)]); s.min = 1200; assert.equal(Q.bite(s, 'bay', true, .9999), 'oldsilver'); assert.notEqual(Q.bite(s, 'bay', false, .9999), 'oldsilver'); for (let f = 1; f <= 25; f++) for (let i = 0; i < 100; i++) assert(Q.HARD[Q.vein(f)]);
  for (let i = 1; i < 6; i++) for (let k = 0; k < i; k++) assert(Q.vein(1) !== 'diamond');
}
{ // a save from version 5 keeps everything and gets the new parts
  const s = S.newGame(); s.money = 1234; s.people.pia.love = 77; for (const k of ['story', 'asked', 'favours', 'board', 'lit', 'built', 'mine', 'caught', 'relics', 'trees', 'green', 'chest', 'horse', 'spouse', 'wedding', 'due', 'books', 'rod', 'cures', 'feast']) delete s[k]; for (const k of ['wren', 'ivo', 'nell', 'maud', 'fenn', 'silas', 'pip', 'zuri']) delete s.people[k]; delete s.count.asked; const r = S.repair(JSON.parse(JSON.stringify(s))); assert.equal(r.money, 1234); assert.equal(r.people.pia.love, 77); assert(r.people.wren && r.green.length === 36 && r.count.asked === 0 && r.story === 0); for (let i = 0; i < 40; i++) S.sleep(r); assert.equal(Q.step(r).id, 'letter');
}
console.log('version 6 ok');
