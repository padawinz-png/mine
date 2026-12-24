// The computer in the workshop: the desk it stands on, and the screen where machines are bought and orders are taken.
import * as THREE from 'three';
import { L, SPOT } from './world.js';
import { Geo, M4 } from './props.js';
import { rng } from './noise.js';
import { ATV_PRICE, HOLD } from './atv.js';
import { MACHINES, PELLET_LINE, BAG, KINDS, WOODS, price, cap, orderText } from './goods.js';

export function buildDesk(mat, colliders) {         // facing -x, at the end of the shed
  const G = new Geo(), R = rng(21), X = SPOT.pc.x + .52, Z = SPOT.pc.z, box = (x, y, z, w, h, d, lay, o = {}, r = [0, 0, 0], s = 1.3) => G.add(new THREE.BoxGeometry(w, h, d), M4(X + x, y, Z + z, ...r), lay, s, { vary: .1, R, ...o }), g = new THREE.Group();
  for (let i = 0; i < 3; i++) box(-.24 + i * .235, .75, 0, .23, .05, 1.5, L.PLANKS, { grain: 'z', tint: 1.1 }, [0, 0, 0], .9); for (const z of [-.66, .66]) for (const x of [-.26, .26]) box(x, .36, z, .08, .74, .08, L.TIMBER, { grain: 'cyl' }); box(.27, .5, 0, .03, .4, 1.3, L.PLANKS, { grain: 'z', tint: .8 }); colliders.push({ min: [X - .36, -.2, Z - .76], max: [X + .36, .8, Z + .76], kind: 'wood' });
  const D = L.GRUBBER, dark = { tint: .10, vary: .02 }; box(.12, 1.10, .05, .05, .46, .74, D, dark, [0, 0, -.06]); box(.17, 1.08, .05, .07, .30, .46, D, dark); box(.17, .86, .05, .05, .20, .10, D, dark); box(.12, .785, .05, .24, .02, .34, D, dark); box(-.16, .79, .05, .17, .025, .50, D, { tint: .16, vary: .02 }); for (let r = 0; r < 4; r++) for (let i = 0; i < 12; i++) box(-.215 + r * .036, .806, -.165 + i * .039, .028, .012, .031, D, { tint: .34, vary: .1 }); box(-.15, .79, .42, .10, .03, .06, D, { tint: .2 });
  box(-.02, .31, .56, .44, .48, .20, D, { tint: .14, vary: .02 }); G.add(new THREE.CylinderGeometry(.042, .036, .10, 10), M4(X - .08, .825, Z - .46), L.CLOTH, 2, { tint: 1.1, R }); for (let i = 0; i < 4; i++) box(.10 + i * .004, .785 + i * .008, -.52, .21, .007, .29, L.SNOW, { tint: .95 }, [0, .1 * i - .1, 0]); box(-.75, .47, .05, .36, .05, .36, L.PLANKS, { grain: 'x' }); for (const x of [-.14, .14]) for (const z of [-.14, .14]) box(-.75 + x, .23, .05 + z, .045, .46, .045, L.TIMBER, { grain: 'cyl' });
  const o = new THREE.Mesh(G.build(), mat); o.castShadow = o.receiveShadow = true; g.add(o);
  const c = document.createElement('canvas'); c.width = 512; c.height = 300; const x = c.getContext('2d'); x.fillStyle = '#f1ead9'; x.fillRect(0, 0, 512, 300); x.fillStyle = '#22402f'; x.fillRect(0, 0, 512, 56); x.fillStyle = '#fff'; x.font = '700 30px Roboto,Arial,sans-serif'; x.fillText('Sawmill office', 20, 39); x.fillStyle = '#e8b563'; x.fillRect(404, 14, 90, 28); x.font = '600 21px Roboto,Arial,sans-serif';
  MACHINES.slice(0, 5).forEach((m, i) => { const y = 72 + i * 45; x.fillStyle = i % 2 ? '#e5dcc6' : '#ece4d1'; x.fillRect(14, y, 484, 39); x.fillStyle = '#2b2a24'; x.fillText(m.name, 28, y + 27); x.fillStyle = '#2f6b48'; x.fillRect(398, y + 7, 88, 25); x.fillStyle = '#fff'; x.fillText('$' + m.price, 416, y + 27); }); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const s = new THREE.Mesh(new THREE.PlaneGeometry(.69, .405), new THREE.MeshBasicMaterial({ map: t, color: 0xc4c4c4 })); s.position.set(X + .093, 1.103, Z + .05); s.rotation.set(0, -Math.PI / 2, 0); s.rotateX(-.06); g.add(s); return g;
}

const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
// g: inv, own(), have(order), buy(i), accept(i), cancel(i), refresh(), wait(), make(), setMake(k)
export function initOffice(g) {
  const root = document.getElementById('pc'), head = el('div', 'head'), tabs = el('div', 'tabs'), money = el('b', 'cash'), close = el('button', 'x', 'Close'), body = el('div', 'body'), page = el('div', 'page'); head.append(el('b', '', 'Sawmill office'), tabs, money, close); body.append(page); root.append(head, body); let tab = 'Machines', timer = 0; const B = {};
  const row = (name, text, tag, btn, on, off) => { const r = el('div', 'row'), t = el('div', 'tx'); t.append(el('strong', '', name), el('small', '', text)); r.append(t); if (tag) r.append(el('em', '', tag)); if (btn) { const b = el('button', 'go', btn); b.disabled = !!off; b.onclick = () => { on(); draw(); }; r.append(b); } page.append(r); return r; };
  const note = s => page.append(el('p', 'note', s)), title = s => page.append(el('h3', '', s));
  const V = {
    Machines() {
      const own = g.own(); note(own ? 'The log goes through the machines from left to right. Every machine makes something new to sell.' : 'Start by cutting down trees and selling the logs at the selling bay. Then buy the debarker.');
      MACHINES.forEach((m, i) => { const sells = i === 5 ? 'Without it, you carry the planks away by hand.' : 'Makes ' + KINDS[m.makes][1] + ', $' + price([m.makes, 0]) + ' or more each.'; if (i < own) row(m.name, m.text + ' ' + sells, 'Owned'); else row(m.name, m.text + ' ' + sells + (i > own ? ' Needs the ' + MACHINES[i - 1].name.toLowerCase() + ' first.' : ''), '', '$' + m.price, () => g.buy(i), i > own || g.inv.money < m.price); });
      if (own > 1) { title('What the mill makes'); note('Logs that are already past the first machine are finished as they were started.'); const r = el('div', 'row'), w = el('div', 'ch'); for (let k = 1; k <= Math.min(5, own); k++) { const b = el('button', g.make() === k ? 'on' : '', cap(KINDS[k][1])); b.onclick = () => { g.setMake(k); draw(); }; w.append(b); } w.style.marginLeft = 0; r.append(w); page.append(r); }
    },
    Pellets() {
      const own = g.plant(); note('The second shed makes bags of wood pellets, $' + price([BAG, 0]) + ' each. A log makes 4 bags, a sack of bark or sawdust makes 2. You can buy these machines in any order. For pellets from sawdust you need the last four; logs and bark need all six.');
      PELLET_LINE.forEach((m, i) => own >> i & 1 ? row(m.name, m.text, 'Owned') : row(m.name, m.text, '', '$' + m.price, () => g.buyPlant(i), g.inv.money < m.price));
    },
    ATV() {
      note('Drive it out to where you cut, load up, and unload everything at the selling bay in one go. The wagon holds ' + HOLD.log + ' logs, ' + HOLD.plank + ' planks or ' + HOLD.bag + ' bags of pellets, one kind at a time.');
      if (g.inv.atv) { row('ATV with log wagon', 'Parked where you left it.', 'Owned'); row('Bring it back', 'Puts the ATV and what is on the wagon in front of the sawmill.', '', 'Bring', () => g.callAtv()); } else row('ATV with log wagon', 'It waits for you in front of the sawmill.', '', '$' + ATV_PRICE, () => g.buyAtv(), g.inv.money < ATV_PRICE);
    },
    Orders() {
      const mine = g.inv.orders, off = g.inv.offers; title('Your orders'); if (!mine.length) note('No orders yet. An order pays more than selling the same goods in the ordinary way. Take one below.');
      mine.forEach((o, i) => row(orderText(o), o.who + '. ' + Math.min(o.n, g.have(o)) + ' of ' + o.n + ' in the selling bay. Ordinary price: $' + o.usual + '.', '$' + o.pay, 'Drop', () => g.cancel(i)));
      title('New orders'); off.forEach((o, i) => row(orderText(o), o.who + '. Ordinary price: $' + o.usual + '.', '$' + o.pay, 'Accept', () => g.accept(i), mine.length >= 3)); if (mine.length >= 3) note('You can have three orders at a time.');
      const w = g.wait(), b = el('button', 'go', w ? 'Other orders in ' + w + ' s' : 'Show other orders'); b.disabled = w > 0; b.onclick = () => { g.refresh(); draw(); }; page.append(b);
    },
    Prices() {
      note('What the truck pays for one piece. Put the goods in the selling bay by the road and ring the bell.'); const t = el('table'), h = el('tr'); h.append(el('th', '', '')); WOODS.forEach(w => h.append(el('th', '', w))); t.append(h);
      KINDS.slice(0, BAG + 1).forEach((k, i) => { const r = el('tr'); r.append(el('td', '', cap(k[0]))); WOODS.forEach((_, s) => r.append(el('td', '', '$' + price([i, s])))); t.append(r); }); page.append(t);
    },
  };
  const draw = () => { const y = body.scrollTop; page.replaceChildren(); money.textContent = '$' + g.inv.money; for (const k in B) B[k].classList.toggle('on', k === tab); V[tab](); body.scrollTop = y; };
  for (const k in V) { B[k] = el('button', '', k); B[k].onclick = () => { tab = k; draw(); body.scrollTop = 0; }; tabs.append(B[k]); }
  const hide = () => { root.classList.remove('on'); clearInterval(timer); timer = 0; g.closed(); }; close.onclick = hide;
  return { open(t) { if (t) tab = t; root.classList.add('on'); draw(); body.scrollTop = 0; clearInterval(timer); timer = setInterval(() => { if (tab === 'Orders') draw(); }, 1000); }, hide, get shown() { return root.classList.contains('on'); }, draw };
}
