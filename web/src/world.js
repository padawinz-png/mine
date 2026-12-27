// The shape of the valley and where everything is. x goes east, z goes south; one unit is a metre.
import { fbm, ss } from './noise.js';
export const L = { ROCK: 0, BARK: 1, WOOD: 2, BIRCH: 3, GRASS: 4, SNOW: 5, GRAVEL: 6, RINGS: 7, TIMBER: 8, PLANKS: 9, STEEL: 10, LEATHER: 11, CLOTH: 12, PINE: 13, HANDLE: 14, STRAW: 15, LEAVES: 16, FOREST: 17, SHINGLE: 18, BLADE: 19, GMESH: 20, GRUBBER: 21, GLEATHER: 22, GORANGE: 23, OBARK: 24, LBARK: 25, OWOOD: 26, LWOOD: 27, OLEAF: 28, LNEEDLE: 29, SOIL: 30, ROAD: 31 };
export const EDGE = 92;
export const FIELD = { x: -40, z: -8, w: 22, h: 14 };                                    // its north-west corner, and tiles of one metre
export const HUT = { x: -10.6, z: -16, w: 7.8, d: 5.8, floor: .25, wing: .9, deep: 1.25, door: -.1, fence: 5.9 };      // the farmhouse. Its kitchen reaches `deep` further south, from x = `wing` on. wing, door and fence count from its middle
export const BARN = { x: -33, z: -27, w: 12, d: 8 }, COOP = { x: -20, z: -24, w: 6.4, d: 5 };      // both have their door in the middle of the south wall
export const PASTURE = { x0: -40, x1: -25.5, z0: -22.4, z1: -10.6 }, RUN = { x0: -23.6, x1: -16.4, z0: -21, z1: -14.5 };      // where the animals walk about
export const POND = { x: -13, z: 5.5, r: 2.7 }, LAKE = { x: -2, z: 31, rx: 15, rz: 9.5 };
export const BOX = { x: -15.4, z: -7.6 }, BED = { x: HUT.x - 2.6, z: HUT.z - 1.3 }, WAKE = { x: HUT.x - 2.45, z: HUT.z - .1 }, STOVE = { x: HUT.x + 1.68, z: HUT.z - 2.3 }, RADIO = { x: HUT.x - .9, z: HUT.z + 2.2 };
export const PLAZA = { x: 36, z: 2, r: 9.5 };
export const HOUSES = { wood: { x: 11, z: -12, wall: 0xe3cfa2, roof: 0x9a7a52 }, store: { x: 25, z: -11, wall: 0xf0e4c8, roof: 0xb0563e }, cafe: { x: 36, z: -14, wall: 0xf2d9c4, roof: 0x5f7f8f }, smith: { x: 47, z: -11, wall: 0xc9c4ba, roof: 0x5a5560 }, ranch: { x: 58, z: -6, wall: 0xb8503c, roof: 0x8a8078 } };
const rect = (x, z, a, b, c, d, m = 0) => x > a - m && x < b + m && z > c - m && z < d + m, out = (x, z, a, b, c, d) => Math.hypot(Math.max(0, a - x, x - b), Math.max(0, c - z, z - d));
export const roadZ = x => 1.2 * Math.sin(x * .09) + .5;
export const onRoad = (x, z, m = 0) => x > -14 && x < 70 && Math.abs(z - roadZ(x)) < 1.7 + m;
export const inField = (x, z, m = 0) => rect(x, z, FIELD.x, FIELD.x + FIELD.w, FIELD.z, FIELD.z + FIELD.h, m), inHut = (x, z, m = 0) => rect(x, z, HUT.x - HUT.w / 2, HUT.x + HUT.w / 2, HUT.z - HUT.d / 2, HUT.z + HUT.d / 2, m) || rect(x, z, HUT.x + HUT.wing, HUT.x + HUT.w / 2, HUT.z, HUT.z + HUT.d / 2 + HUT.deep, m),
  onStep = (x, z) => Math.abs(x - HUT.x - HUT.door) < 1.03 && z > HUT.z && z < HUT.z + HUT.d / 2 + 1.33;
export const inBarn = (x, z, m = 0) => rect(x, z, BARN.x - BARN.w / 2, BARN.x + BARN.w / 2, BARN.z - BARN.d / 2, BARN.z + BARN.d / 2, m), inCoop = (x, z, m = 0) => rect(x, z, COOP.x - COOP.w / 2, COOP.x + COOP.w / 2, COOP.z - COOP.d / 2, COOP.z + COOP.d / 2, m);
export const lakeAt = (x, z) => Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz) + .10 * fbm(x / 7, 2, z / 7, 2), pondAt = (x, z) => Math.hypot(x - POND.x, z - POND.z) / POND.r + .12 * fbm(x / 2, 8, z / 2, 1);
export const shore = (x, z) => Math.min((lakeAt(x, z) - 1) * 9, (pondAt(x, z) - 1) * 2.7);      // roughly how far from the water, below 0 in it
// how far from the parts people have made level
const apart = (x, z) => Math.min(out(x, z, -43, -5, -32, 9), out(x, z, 4, 64, -17, 13), out(x, z, -8, 6, -5, 6));
export function groundH(x, z) {
  const d = apart(x, z), r = Math.hypot(x, z), h = ss(0, 16, d) * (1.5 * fbm(x / 24, 3.3, z / 24, 3) + .5 + .25 * fbm(x / 6, 7.1, z / 6, 2)) + ss(62, 190, r) * (11 + 13 * fbm(x / 70, 8, z / 70, 3)), a = (lakeAt(x, z) - 1) * 9, b = (pondAt(x, z) - 1) * 2.7;
  let y = h; if (a < 9) y = a < 0 ? Math.max(-1.6, -.30 + a * .5) : -.30 + (h + .30) * ss(0, 9, a); if (b < 1.4) y = Math.min(y, b < 0 ? Math.max(-.7, -.22 + b * .6) : -.22 + (h + .22) * ss(0, 1.4, b)); return y;
}
export const WATER = { lake: -.42, pond: -.30 };
// where nothing may grow in the way: the farm, the village, the road, the water, and the strip south of them that the camera looks across
export const open = (x, z, m = 0) => out(x, z, -45, -3, -33, 14) <= m || out(x, z, 2, 66, -19, 15) <= m || onRoad(x, z, 4 + m) || shore(x, z) < 2.4 + m || rect(x, z, -14, 10, 5, 24, m);
const yard = (x, z, n) => rect(x, z, -17.4, -6.4, -9.6, -1.2, n) || rect(x, z, HUT.x + HUT.door - .75, HUT.x + HUT.door + .75, -13.2, -9, n * .4);
const front = (x, z, n) => Object.values(HOUSES).some(h => rect(x, z, h.x - 3.6, h.x + 3.6, h.z - 2.6, h.z + 4.6, n) || Math.abs(x - h.x - (h.x < 20 ? 0 : (PLAZA.x - h.x) * .4 * ss(h.z + 4, 0, z))) < 1.1 + n && z > h.z && z < 1);
export function groundLayer(x, z) {
  const n = .7 * fbm(x / 1.7, 6, z / 1.7, 1); if (inField(x, z)) return L.FOREST; if (shore(x, z) < .5 + n * .5) return L.GRAVEL; if (inBarn(x, z, .5) || inCoop(x, z, .5)) return L.ROAD;
  if (onRoad(x, z, n) || yard(x, z, n) || front(x, z, n) || Math.hypot(x - PLAZA.x, z - PLAZA.z) < PLAZA.r + n || inHut(x, z, .3)) return Math.hypot(x - PLAZA.x, z - PLAZA.z) < PLAZA.r + n ? L.GRAVEL : L.ROAD;
  return open(x, z, 3 + 5 * n) || fbm(x / 9, 4, z / 9, 3) > .1 ? L.GRASS : L.FOREST;
}
