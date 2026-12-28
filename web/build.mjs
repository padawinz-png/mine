// Bundles the game into android/app/src/main/assets  (node web/build.mjs)
import { build } from 'esbuild'; import { mkdirSync, copyFileSync, writeFileSync, readFileSync } from 'fs'; import { dirname, join } from 'path'; import { fileURLToPath } from 'url';
const W = dirname(fileURLToPath(import.meta.url)), O = join(W, '../android/app/src/main/assets'); mkdirSync(O, { recursive: true });
for (const f of ['index.html', 'assets/albedo.jpg', 'assets/normal.jpg', 'assets/foliage.webp', 'assets/npc-cloth.jpg', 'assets/npc-normal.jpg', 'assets/npc-face.jpg', 'assets/npc-shut.jpg', 'assets/fredoka.woff2', 'assets/nunito.woff2', 'assets/fonts-OFL.txt', 'src/skin.css']) copyFileSync(join(W, f), join(O, f.split('/').pop()));
const text = f => readFileSync(join(W, 'assets', f), 'utf8'), b64 = f => readFileSync(join(W, 'assets', f), 'base64');
const assets = `window.ASSETS={albedo:"albedo.jpg",normal:"normal.jpg",foliage:"foliage.webp",grip:"${b64('grip.bin')}",open:"${b64('open.bin')}",npc:"${b64('npc.bin')}",npcInfo:${text('npc.json')},npcCloth:"npc-cloth.jpg",npcNormal:"npc-normal.jpg",npcFace:"npc-face.jpg",npcShut:"npc-shut.jpg"};`;
await build({ entryPoints: [join(W, 'src/main.js')], bundle: true, minify: true, format: 'iife', target: 'chrome80', outfile: join(O, 'game.js'), banner: { js: assets } });
console.log('built');
