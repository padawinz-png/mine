// Bundles the game into android/app/src/main/assets  (node web/build.mjs)
import { build } from 'esbuild'; import { mkdirSync, copyFileSync, writeFileSync, readFileSync } from 'fs'; import { dirname, join } from 'path'; import { fileURLToPath } from 'url';
const W = dirname(fileURLToPath(import.meta.url)), O = join(W, '../android/app/src/main/assets'); mkdirSync(O, { recursive: true });
for (const f of ['index.html', 'assets/albedo.jpg', 'assets/normal.jpg', 'assets/foliage.webp']) copyFileSync(join(W, f), join(O, f.split('/').pop()));
await build({ entryPoints: [join(W, 'src/main.js')], bundle: true, minify: true, format: 'iife', target: 'chrome80', outfile: join(O, 'game.js'), banner: { js: `window.ASSETS={albedo:"albedo.jpg",normal:"normal.jpg",foliage:"foliage.webp",tool:${readFileSync(join(W, 'assets/tool.json'), 'utf8')},grip:"${readFileSync(join(W, 'assets/grip.bin'), 'base64')}",open:"${readFileSync(join(W, 'assets/open.bin'), 'base64')}",truck:"${readFileSync(join(W, 'assets/truck.bin'), 'base64')}",truckParts:${readFileSync(join(W, 'assets/truck.json'), 'utf8')}};` } });
console.log('built');
