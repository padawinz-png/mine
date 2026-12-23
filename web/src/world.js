// The ground: a gentle forest valley with a flat clearing for the sawmill shed.
import { fbm, ss } from './noise.js';
export const L = { ROCK: 0, BARK: 1, WOOD: 2, BIRCH: 3, GRASS: 4, SNOW: 5, GRAVEL: 6, RINGS: 7, TIMBER: 8, PLANKS: 9, STEEL: 10, LEATHER: 11, CLOTH: 12, PINE: 13, HANDLE: 14, STRAW: 15, LEAVES: 16, FOREST: 17, SHINGLE: 18, BLADE: 19 };
export const SHED = { x: 0, z: -7.7, w: 24, d: 7.4 };          // centre and size of the shed floor
export const EDGE = 100;                                        // how far the player can walk
export const pathX = z => 1.6 * Math.sin((z + 4) * .13);
export function groundH(x, z) {
  const r = Math.hypot(x, z), flat = ss(20, 34, Math.hypot(x, z + 4));
  return flat * (2.3 * fbm(x / 26, 3.3, z / 26, 3) + .35 * fbm(x / 6, 7.1, z / 6, 2)) + ss(70, 200, r) * (9 + 13 * fbm(x / 70, 8, z / 70, 3));
}
export const inShed = (x, z, m = 0) => Math.abs(x - SHED.x) < SHED.w / 2 + m && Math.abs(z - SHED.z) < SHED.d / 2 + m;
export const inYard = (x, z, m = 0) => x > -16.4 - m && x < -11 && z > -8 - m && z < -1.2 + m;          // the log deck beside the shed
export const onPath = (x, z) => z > SHED.z && z < 34 && Math.abs(x - pathX(z)) < 1.5 + .5 * fbm(x, 2, z, 1);
export function groundLayer(x, z) {
  if (inShed(x, z, .7) || inYard(x, z, .6 + .5 * fbm(x, 6, z, 1)) || onPath(x, z)) return L.GRAVEL;
  const n = fbm(x / 9, 4, z / 9, 3); return Math.hypot(x, z + 2) < 21 + n * 9 || n > .24 || Math.hypot(x, z) > 118 ? L.GRASS : L.FOREST;
}
