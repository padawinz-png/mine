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
