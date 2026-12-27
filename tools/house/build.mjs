// node tools/house/build.mjs <folder>: a copy of the game that can also show the house designs
import { build } from 'esbuild'; import { cpSync, readFileSync, writeFileSync } from 'fs'; import { join, dirname } from 'path'; import { fileURLToPath } from 'url';
const H = dirname(fileURLToPath(import.meta.url)), A = join(H, '../../android/app/src/main/assets'), O = process.argv[2]; cpSync(A, O, { recursive: true }); const g = readFileSync(join(A, 'game.js'), 'utf8'), a = g.slice(0, g.indexOf('\n'));
await build({ entryPoints: [join(H, 'preview.js')], bundle: true, format: 'iife', target: 'chrome80', outfile: join(O, 'game.js'), banner: { js: a } });
