// The debug menu: everything needed to test the game on the phone, plus the in-app updater.
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
export function initDebug(g) {
  const { S } = g, root = document.getElementById('debug'), tabs = el('div', 'tabs'), body = el('div', 'body'), syncs = []; let cur = null, timer = 0;
  const head = el('div', 'head'), close = el('button', 'x', 'Close'); head.append(el('b', '', 'Debug menu'), tabs, close); root.append(head, body);
  const T = {};
  const tab = (n, f) => { const b = el('button', '', n), p = el('div', 'page'); f(p); body.append(p); b.onclick = () => { for (const k in T) { T[k].b.classList.toggle('on', k === n); T[k].p.style.display = k === n ? '' : 'none'; } cur = n; body.scrollTop = 0; if (n === 'Update' && !U.busy && !U.seen) check(); }; tabs.append(b); T[n] = { b, p }; };
  const row = (p, l) => { const r = el('div', 'row'); r.append(el('span', '', l)); p.append(r); return r; };
  const slider = (p, l, k, a, b, st, fmt = v => v.toFixed(st < .1 ? 2 : 1), after) => { const r = row(p, l), i = el('input'), v = el('i'); i.type = 'range'; i.min = a; i.max = b; i.step = st; i.setAttribute('aria-label', l); const s = () => { i.value = S[k]; v.textContent = fmt(S[k]); }; i.oninput = () => { S[k] = +i.value; v.textContent = fmt(S[k]); (after || g.applySettings)(false); }; i.onchange = () => { (after || g.applySettings)(true); g.applySettings(); }; r.append(i, v); syncs.push(s); s(); };
  const toggle = (p, l, k) => { const r = row(p, l), b = el('button', 'tg'); const s = () => { b.textContent = S[k] ? 'ON' : 'OFF'; b.classList.toggle('on', !!S[k]); }; b.setAttribute('aria-label', l); b.onclick = () => { S[k] = !S[k]; s(); g.applySettings(); g.play('click'); }; r.append(b); syncs.push(s); s(); };
  const choice = (p, l, k, o) => { const r = row(p, l), w = el('div', 'ch'), bs = o.map(([n, v]) => { const b = el('button', '', n); b.onclick = () => { S[k] = v; s(); g.applySettings(); }; w.append(b); return [b, v]; }); const s = () => bs.forEach(([b, v]) => b.classList.toggle('on', S[k] === v)); r.append(w); syncs.push(s); s(); };
  const btns = (p, l, o) => { const r = row(p, l), w = el('div', 'ch'); for (const [n, f, danger] of o) { const b = el('button', danger ? 'danger' : '', n); let arm = 0; b.onclick = () => { if (danger && !arm) { arm = setTimeout(() => { arm = 0; b.textContent = n; }, 3000); b.textContent = 'Tap again'; return; } if (danger) { clearTimeout(arm); arm = 0; b.textContent = n; } f(b); g.play('click'); }; w.append(b); } r.append(w); };
  const sync = () => syncs.forEach(f => f());

  tab('Player', p => {
    btns(p, 'Teleport', [['Start', () => go('start')], ['Workbench', () => go('bench')], ['Saw', () => go('saw')], ['Log deck', () => go('deck')], ['Lever', () => go('lever')], ['Stacker', () => go('stacker')], ['Log rack', () => go('rack')], ['Computer', () => go('office')], ['Selling bay', () => go('bay')], ['Road', () => go('truck')], ['Hut', () => go('hut')], ['Pellet shed', () => go('pellets')], ['ATV', () => go('atv')], ['Her', () => go('npc')], ['Forest', () => go('forest')]]);
    slider(p, 'Player height', 'tall', .7, 2.3, .05, v => v.toFixed(2) + ' m'); toggle(p, 'Fly through walls', 'fly'); slider(p, 'Walk speed', 'speed', 1, 15, .1); slider(p, 'Jump power', 'jump', 0, 14, .1); slider(p, 'Gravity', 'gravity', 1, 25, .5); slider(p, 'Look sensitivity', 'sens', .3, 3, .05); toggle(p, 'Invert look up/down', 'invert'); slider(p, 'Field of view', 'fov', 45, 95, 1, v => v.toFixed(0) + '°');
  });
  tab('Chopping', p => {
    slider(p, 'Chip size', 'power', .06, .5, .01); slider(p, 'Swing speed', 'swing', .5, 5, .1, v => v.toFixed(1) + 'x'); slider(p, 'Reach', 'reach', 1.5, 8, .1, v => v.toFixed(1) + ' m'); toggle(p, 'Auto chop', 'autoMine'); toggle(p, 'One hit cuts', 'oneHit'); toggle(p, 'Show trees through everything', 'mark');
    btns(p, 'Fell nearest trees', [['1', () => { hide(); g.fell(1); }], ['5', () => { hide(); g.fell(5); }], ['20', () => { hide(); g.fell(20); }]]);
    btns(p, 'Axe level', [1, 2, 3, 4].map(n => [String(n), () => g.setAxe(n)]));
    btns(p, 'Money', [['+$100', () => g.addMoney(100)], ['+$1000', () => g.addMoney(1000)], ['Clear counts', () => g.clearInv()]]); btns(p, 'Chainsaw', [['Own it', () => g.setSaw(true)], ['Remove it', () => g.setSaw(false)]]);
    btns(p, 'Forest', [['Regrow all trees', () => g.regrow(), true]]);
  });
  tab('Sawmill', p => {
    btns(p, 'Mill', [['Start or stop', () => g.toggleMill()], ['Load a free log', () => g.loadLog()], ['Clear the line', () => g.mill().clear(), true]]);
    slider(p, 'Machine speed', 'millSpeed', .1, 6, .1, v => v.toFixed(1) + 'x'); toggle(p, 'Keep loading free logs', 'autoLoad');
    btns(p, 'Boards on the pallet', [['Empty', () => g.fillPallet(0)], ['1 short', () => g.fillPallet(S.pallet - 1)], ['Full', () => g.fillPallet(S.pallet)]]); btns(p, 'Sawdust barrel', [['Empty', () => g.fillBarrel(0)], ['Half', () => g.fillBarrel(.5)], ['Full', () => g.fillBarrel(1)]]); slider(p, 'Boards that fill a pallet', 'pallet', 5, 100, 5, v => v.toFixed(0)); btns(p, 'Logs on the rack', [['+1', () => g.addLogs(1)], ['+10', () => g.addLogs(10)]]);
  });
  tab('Pellets', p => {
    btns(p, 'Machines', [['None', () => g.setPlant(0)], ['Sawdust only', () => g.setPlant(60)], ['All', () => g.setPlant(63)]]); btns(p, 'Pellet line', [['Start or stop', () => g.togglePlant()], ['Put a log in', () => g.plantIn(0)], ['Bark', () => g.plantIn(7)], ['Sawdust', () => g.plantIn(8)]]);
    btns(p, 'Bark crate', [['Empty', () => g.fillBark(0)], ['Full', () => g.fillBark(1)]]); btns(p, 'Bags on the pallet', [['Empty', () => g.fillBags(0)], ['1 short', () => g.fillBags(35)], ['Full', () => g.fillBags(36)]]);
  });
  tab('ATV', p => {
    btns(p, 'ATV and wagon', [['Own it', () => g.setAtv(true)], ['Remove it', () => g.setAtv(false)], ['Bring it here', () => { hide(); g.atvHere(); }], ['Park it', () => g.callAtv()]]); slider(p, 'Driving speed', 'atvSpeed', .3, 3, .1, v => v.toFixed(1) + 'x');
    btns(p, 'On the wagon', [['Empty', () => g.fillWagon(0, 0)], ['Logs', () => g.fillWagon(0, 5)], ['Planks', () => g.fillWagon(5, 45)], ['Bags', () => g.fillWagon(6, 36)]]);
  });
  tab('Her', p => {
    toggle(p, 'Show her', 'npc'); btns(p, 'Tell her to', [['Wave', () => { hide(); g.npc().hello(); }], ['Come here', () => { hide(); g.npcCome(false); }], ['Run here', () => { hide(); g.npcCome(true); }], ['Follow me', () => { hide(); g.npc().follow = true; }], ['Walk a round', () => { hide(); g.npcRound(false); }], ['Run a round', () => { hide(); g.npcRound(true); }], ['Stop', () => g.npc().stay()], ['Go back', () => g.npc().home()]]);
  });
  tab('Wolf', p => {
    toggle(p, 'Wolf at night', 'wolf'); btns(p, 'The wolf', [['Show it here', () => { hide(); g.wolfShow(); }], ['Let it stalk me now', () => { hide(); g.wolfCome(); }], ['Chase it off', () => { hide(); g.wolf().leave(); }]]);
  });
  tab('Selling', p => {
    btns(p, 'Machines owned', [0, 1, 2, 3, 4, 5, 6].map(n => [String(n), () => g.setOwn(n)]));
    btns(p, 'Selling bay', [['Fill it', () => g.fillBay()], ['Call the truck', () => { hide(); g.callTruck(); }]]); slider(p, 'Truck and crane speed', 'truckSpeed', .5, 5, .1, v => v.toFixed(1) + 'x');
    btns(p, 'Orders', [['New orders', () => g.newOffers()], ['Fill my first order', () => g.fillOrder()]]); btns(p, 'Computer', [['Open it', () => { hide(); g.pause(true); g.office().open(); }]]);
  });
  tab('World', p => {
    const hh = v => { const m = Math.round(v * 60) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
    slider(p, 'Time of day', 'tod', 0, 23.9, .1, hh, g.applyTime); btns(p, 'Jump to', [['Morning', () => t(8)], ['Noon', () => t(12)], ['Sunset', () => t(17.4)], ['Night', () => t(23)]]); const t = v => { S.tod = v; g.applyTime(true); g.applySettings(); sync(); };
    slider(p, 'Light at night', 'night', .2, 4, .1, v => v.toFixed(1) + 'x', g.applyTime); toggle(p, 'Day and night cycle', 'cycle'); slider(p, 'Fog', 'fog', 0, 4, .1); toggle(p, 'Headlamp', 'lamp'); slider(p, 'Headlamp power', 'lampPower', .2, 4, .1); slider(p, 'Volume', 'volume', 0, 1, .05, v => Math.round(v * 100) + '%'); toggle(p, 'Vibrate on hit', 'vibrate');
  });
  tab('Graphics', p => {
    btns(p, 'Preset', [['Low', () => q(.6, 0, .25, 0)], ['Medium', () => q(.8, 1, .6, 1)], ['High', () => q(1, 2, 1, 2)]]); const q = (a, b, c, d) => { S.scale = a; S.shadows = b; S.grass = c; S.treeQ = d; g.applySettings(); sync(); };
    toggle(p, 'Auto resolution (keeps it smooth)', 'autoScale'); slider(p, 'Resolution', 'scale', .3, 1, .05, v => Math.round(v * 100) + '%'); choice(p, 'Shadows', 'shadows', [['Off', 0], ['Medium', 1], ['High', 2]]); choice(p, 'Tree quality', 'treeQ', [['Low', 0], ['Middle', 1], ['Full', 2]]); slider(p, 'Grass amount', 'grass', 0, 1, .05, v => Math.round(v * 100) + '%'); toggle(p, 'Show FPS and position', 'stats'); toggle(p, 'Full bright', 'fullbright'); toggle(p, 'Wireframe', 'wire'); toggle(p, 'Show collision boxes', 'colliders');
  });
  let info, logv;
  tab('Info', p => { info = el('pre'); p.append(info); btns(p, 'Log', [['Copy log', b => { const x = info.textContent + '\n\n' + g.logs.join('\n'); let ok = false; try { if (g.native) { g.native.copy(x); ok = true; } } catch { } if (!ok) try { navigator.clipboard.writeText(x); ok = true; } catch { } b.textContent = ok ? 'Copied' : 'Failed'; setTimeout(() => b.textContent = 'Copy log', 1200); }], ['Clear log', () => g.logs.length = 0]]); logv = el('pre', 'log'); p.append(logv); });
  tab('Save', p => { btns(p, 'Game', [['Save now', b => { b.textContent = g.save() ? 'Saved' : 'Failed'; setTimeout(() => b.textContent = 'Save now', 1200); }], ['Reload game', () => { g.save(); location.reload(); }]]); btns(p, 'Settings', [['Reset debug settings', () => { g.resetSettings(); sync(); }]]); btns(p, 'Start over', [['Erase save and settings', () => g.resetAll(), true]]); });

  // ---- updater. The Android side downloads the newest release from GitHub and opens the installer.
  const U = { busy: false, seen: false, info: null }; let st, ub, bar, notes;
  tab('Update', p => { const r = row(p, 'Installed version'); r.append(el('i', 'ver', g.version())); st = el('p', 'st', 'Tap the button to look for a newer version.'); bar = el('div', 'ub'); bar.append(el('div')); bar.style.display = 'none'; ub = el('button', 'big', 'Check for update'); notes = el('pre', 'log'); notes.style.display = 'none'; p.append(st, bar, ub, notes); ub.onclick = () => { if (U.busy) return; if (U.info && U.info.newer) install(); else check(); }; });
  function check() { if (!g.native) { st.textContent = 'Updating works in the installed Android app.'; return; } U.busy = U.seen = true; ub.disabled = true; st.textContent = 'Checking for a new version...'; try { g.native.checkUpdate(); } catch (e) { fail(e.message); } }
  function install() { U.busy = true; ub.disabled = true; bar.style.display = ''; g.save(); st.textContent = 'Downloading...'; try { g.native.installUpdate(); } catch (e) { fail(e.message); } }
  const fail = m => { U.busy = false; ub.disabled = false; bar.style.display = 'none'; st.textContent = m; ub.textContent = U.info && U.info.newer ? 'Try update again' : 'Check again'; g.log('Update: ' + m); };
  window.onUpdate = m => {
    if (m.type === 'check') { U.info = m; U.busy = false; ub.disabled = false; if (m.newer) { st.textContent = `Version ${m.name} is ready (${(m.size / 1048576).toFixed(1)} MB).`; ub.textContent = 'Update game'; } else { st.textContent = 'You have the newest version.'; ub.textContent = 'Check again'; } notes.textContent = m.notes || ''; notes.style.display = m.notes ? '' : 'none'; g.log('Update check: newest is ' + m.name); }
    else if (m.type === 'progress') { bar.firstChild.style.width = m.pct + '%'; st.textContent = 'Downloading... ' + m.pct + '%'; }
    else if (m.type === 'permission') { U.busy = false; ub.disabled = false; bar.style.display = 'none'; st.textContent = 'Allow this app to install updates on the screen that opened, then come back and tap Update game.'; ub.textContent = 'Update game'; }
    else if (m.type === 'installing') { bar.firstChild.style.width = '100%'; st.textContent = 'Confirm the update on the Android prompt, then open the game again.'; U.busy = false; ub.disabled = false; ub.textContent = 'Update game'; g.log('Installer opened'); }
    else if (m.type === 'error') fail(m.message);
  };
  const go = w => { g.teleport(w); hide(); };
  const upd = () => { if (cur !== 'Info') return; const r = g.renderer(), m = performance.memory, c = r.getContext(), x = c.getExtension('WEBGL_debug_renderer_info'); info.textContent = `Version      ${g.version()}\nFPS          ${g.stats.fps.toFixed(0)}  (${g.stats.ms.toFixed(1)} ms)\nTriangles    ${g.stats.tris.toLocaleString()}\nDraw calls   ${g.stats.calls}\nResolution   ${r.domElement.width} x ${r.domElement.height}\nPosition     ${g.P.x.toFixed(2)}, ${g.P.y.toFixed(2)}, ${g.P.z.toFixed(2)}\nTrees        ${g.forest().left()} standing, ${g.inv.felled} felled\nHits         ${g.inv.hits}\nMemory       ${m ? (m.usedJSHeapSize / 1048576).toFixed(0) + ' MB' : 'n/a'}\nGPU          ${x ? c.getParameter(x.UNMASKED_RENDERER_WEBGL) : 'n/a'}\nBrowser      ${(navigator.userAgent.match(/Chrome\/[\d.]+/) || ['?'])[0]}`; logv.textContent = g.logs.slice(-60).reverse().join('\n') || 'Log is empty.'; };
  const show = () => { sync(); root.classList.add('on'); timer = setInterval(upd, 500); upd(); }, hide = () => { root.classList.remove('on'); clearInterval(timer); };
  close.onclick = hide; document.getElementById('dbg').onclick = () => root.classList.contains('on') ? hide() : show(); window.onBack = () => { if (root.classList.contains('on')) { hide(); return true; } return false; };
  T.Player.b.click();
}
