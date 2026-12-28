// The shape of the valley and where everything is. x goes east, z goes south; one unit is a metre.
import { fbm, ss } from './noise.js';
export const L = { ROCK: 0, BARK: 1, WOOD: 2, BIRCH: 3, GRASS: 4, SNOW: 5, GRAVEL: 6, RINGS: 7, TIMBER: 8, PLANKS: 9, STEEL: 10, FUR: 11, CLOTH: 12, PINE: 13, HANDLE: 14, STRAW: 15, LEAVES: 16, FOREST: 17, SHINGLE: 18, BLADE: 19, GMESH: 20, GRUBBER: 21, GLEATHER: 22, THATCH: 23, OBARK: 24, LBARK: 25, OWOOD: 26, MASONRY: 27, OLEAF: 28, PLASTER: 29, SOIL: 30, ROAD: 31 };
export const MAP = 256, HALF = MAP / 2, EDGE = 134;      // the part of the valley that has a map of surfaces and heights, and the circle where the farmer has to turn back
export const under = x => x > 500;      // the mine lies far outside the map
export const FIELD = { x: -40, z: -8, w: 22, h: 14 };                                    // its north-west corner, and tiles of one metre
export const HUT = { x: -10.6, z: -16, w: 7.8, d: 5.8, floor: .25, wing: .9, deep: 1.25, door: -.1, fence: 5.9 };      // the farmhouse. Its kitchen reaches `deep` further south, from x = `wing` on. wing, door and fence count from its middle
export const BARN = { x: -33, z: -27, w: 12, d: 8 }, COOP = { x: -20, z: -24, w: 6.4, d: 5 };      // both have their door in the middle of the south wall
export const PASTURE = { x0: -40, x1: -25.5, z0: -22.4, z1: -10.6 }, RUN = { x0: -23.6, x1: -16.4, z0: -21, z1: -14.5 };      // where the animals walk about
export const POND = { x: -13, z: 5.5, r: 2.7 }, LAKE = { x: -2, z: 31, rx: 15, rz: 9.5 };
export const BOX = { x: -15.4, z: -7.6 }, BED = { x: HUT.x - 2.6, z: HUT.z - 1.3 }, WAKE = { x: HUT.x - 2.45, z: HUT.z - .1 }, STOVE = { x: HUT.x + 1.68, z: HUT.z - 2.3 }, RADIO = { x: HUT.x - .9, z: HUT.z + 2.2 };
export const PLAZA = { x: 36, z: 2, r: 9.5 };
// Houses. road: where the street in front of them runs. A home has no shop.
export const HOUSES = {
  wood: { x: 11, z: -12, wall: 0xe3cfa2, roof: 0x9a7a52, road: 1 }, store: { x: 25, z: -11, wall: 0xf0e4c8, roof: 0xb0563e, road: 1 }, cafe: { x: 36, z: -14, wall: 0xf2d9c4, roof: 0x5f7f8f, road: 1 }, smith: { x: 47, z: -11, wall: 0xc9c4ba, roof: 0x5a5560, road: 1 }, ranch: { x: 58, z: -6, wall: 0xb8503c, roof: 0x8a8078, road: 1 },
  clinic: { x: 25, z: 21.5, wall: 0xf4f1ea, roof: 0x4f8f86, road: 33 }, inn: { x: 47, z: 21.5, wall: 0xf0d8a8, roof: 0x8a4a3a, road: 33 }, books: { x: 58, z: 21.5, wall: 0xdcd6e6, roof: 0x5a5a8a, road: 33 },
  mill: { x: 97, z: -10, wall: 0xf3ead6, roof: 0xb8683c, road: 0 }, fish: { x: 17, z: 72, wall: 0x9fb8c4, roof: 0x6a7680, road: 80 }, mine: { x: 7, z: -66, wall: 0xc8b088, roof: 0x6e5a48, road: -60 },
  home1: { x: 15.5, z: 21.5, wall: 0xf2dcc8, roof: 0x7a8f5a, road: 33, home: true }, home2: { x: 20, z: 42, wall: 0xe4eadc, roof: 0xa8593f, road: 50, home: true }, home3: { x: 53, z: 42, wall: 0xf4e2b8, roof: 0x5f7a96, road: 50, home: true }, home4: { x: 69.5, z: -9, wall: 0xead2cc, roof: 0x7f6a5a, road: 1, home: true },
};
export const GREEN = { x: 36, z: 50, r: 9 }, RUIN = { x: -88, z: -12, r: 7.5 }, MINE = { x: 18, z: -74.6 }, SPRING = { x: -38, z: -64, r: 3.4 }, BAY = { x: 34, z: 114, rx: 62, rz: 28 }, MILL = { x: 105.5, z: -11 }, GLASS = { x: -29, z: 14.6, w: 11, d: 7 }, STABLE = { x: -.6, z: -9.4 }, LIGHT = { x: 3.5, z: 82.5 }, STORE = { x: -13.1, z: -7.7 }, WAGON = { x: 29.6, z: 38.4 }, QUAY = { x: 27, z0: 84.2, z1: 96 };
export const RIVER = [[78, -150], [76, -112], [83, -84], [77, -50], [82, -18], [80, 6], [84, 34], [76, 60], [64, 82], [60, 100]], WIDE = 3.1, BRIDGE = { x: 80.4, w: 5.4, z: 1.35 };
// the greenhouse has beds of its own. Its tiles are counted from 100 on
export const BEDS = { x: GLASS.x - 4.5, z: GLASS.z - 2.5, w: 9, h: 4 }, TREES = [[-19.5, 13.4], [-15.2, 13.4], [-19.5, 17.4], [-15.2, 17.4]];
export const roadZ = x => 1.2 * Math.sin(x * .09) + .5;
export const ROADS = [
  [[18, -1], [18, -20], [20.5, -40], [16.5, -57], [18, -72]], [[36, 10], [36, 33], [36, 41]], [[36, 59], [33, 68], [30, 84]], [[15.5, 33], [66, 33], [67.5, 18], [66, 1]], [[20, 50], [53, 50]], [[97, 0], [105, -7]],
  [[-8.6, 0], [-8.6, 9.6], [-20, 9], [-44, 9.2], [-58, 5], [-73, -5], [-82, -11]], [[19.5, -38], [4, -47], [-14, -54], [-33, -60.4]], [[97, 0], [97, -5]], [[31, 79.5], [17, 79.5], [5, 81.5]], [[17, -60.5], [7, -60.5]],
];
const rect = (x, z, a, b, c, d, m = 0) => x > a - m && x < b + m && z > c - m && z < d + m, out = (x, z, a, b, c, d) => Math.hypot(Math.max(0, a - x, x - b), Math.max(0, c - z, z - d));
const segs = l => l.slice(1).map(([c, d], i) => { const [a, b] = l[i], u = c - a, v = d - b; return [a, b, u, v, u * u + v * v, Math.min(a, c), Math.max(a, c), Math.min(b, d), Math.max(b, d)]; }), LANES = ROADS.flatMap(segs), BED_ = segs(RIVER);
// the pieces of road or river that can be within 16 m of each square of 8 m, so that most of the land has none to look at
const near = S => { const g = new Map(); return (x, z) => { const i = Math.floor(x / 8), k = Math.floor(z / 8), key = i * 4096 + k; let l = g.get(key); if (!l) g.set(key, l = S.filter(q => i * 8 + 8 > q[5] - 16 && i * 8 < q[6] + 16 && k * 8 + 8 > q[7] - 16 && k * 8 < q[8] + 16)); return l; }; };
const LANES_ = near(LANES), BED_N = near(BED_);
const toLine = (N, x, z, far) => { let m = far; for (const [a, b, u, v, q] of N(x, z)) { const t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / q)), e = x - a - u * t, f = z - b - v * t, d = Math.sqrt(e * e + f * f); if (d < m) m = d; } return m; };
export const onRoad = (x, z, m = 0) => x > -14 && x < 104 && Math.abs(z - roadZ(x)) < 1.7 + m || toLine(LANES_, x + .5 * Math.sin(z * .21), z + .5 * Math.sin(x * .19), 1.35 + m + .01) < 1.35 + m;
export const inField = (x, z, m = 0) => rect(x, z, FIELD.x, FIELD.x + FIELD.w, FIELD.z, FIELD.z + FIELD.h, m), inHut = (x, z, m = 0) => rect(x, z, HUT.x - HUT.w / 2, HUT.x + HUT.w / 2, HUT.z - HUT.d / 2, HUT.z + HUT.d / 2, m) || rect(x, z, HUT.x + HUT.wing, HUT.x + HUT.w / 2, HUT.z, HUT.z + HUT.d / 2 + HUT.deep, m),
  onStep = (x, z) => Math.abs(x - HUT.x - HUT.door) < 1.03 && z > HUT.z && z < HUT.z + HUT.d / 2 + 1.33;
export const inBarn = (x, z, m = 0) => rect(x, z, BARN.x - BARN.w / 2, BARN.x + BARN.w / 2, BARN.z - BARN.d / 2, BARN.z + BARN.d / 2, m), inCoop = (x, z, m = 0) => rect(x, z, COOP.x - COOP.w / 2, COOP.x + COOP.w / 2, COOP.z - COOP.d / 2, COOP.z + COOP.d / 2, m), inGlass = (x, z, m = 0) => rect(x, z, GLASS.x - GLASS.w / 2, GLASS.x + GLASS.w / 2, GLASS.z - GLASS.d / 2, GLASS.z + GLASS.d / 2, m);
// the edges are only uneven close by, where it can be seen: noise is slow to work out
const rough = (v, far, k, f) => v > far ? v : v + k * f();
export const lakeAt = (x, z) => rough(Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz), 2.3, .10, () => fbm(x / 7, 2, z / 7, 2)), pondAt = (x, z) => rough(Math.hypot(x - POND.x, z - POND.z) / POND.r, 4, .12, () => fbm(x / 2, 8, z / 2, 1)), bayAt = (x, z) => rough(Math.hypot((x - BAY.x) / BAY.rx, (z - BAY.z) / BAY.rz), 2.1, .05, () => fbm(x / 9, 4, z / 9, 2));
const springAt = (x, z) => Math.hypot(x - SPRING.x, z - SPRING.z) / SPRING.r + .10 * fbm(x / 2, 5, z / 2, 1), riverAt = (x, z) => toLine(BED_N, x, z, 14) - WIDE + (x > 60 ? .7 * fbm(x / 6, 9, z / 6, 2) : 0);
// roughly how far from the water, below 0 in it
export const shore = (x, z) => under(x) ? 9 : Math.min((lakeAt(x, z) - 1) * 9, (pondAt(x, z) - 1) * 2.7, (bayAt(x, z) - 1) * 22, (springAt(x, z) - 1) * 3.2, x > 50 ? riverAt(x, z) : 9);
// which water this is: what can be caught depends on it
export const waterAt = (x, z) => [['lake', (lakeAt(x, z) - 1) * 9], ['pond', (pondAt(x, z) - 1) * 2.7], ['bay', (bayAt(x, z) - 1) * 22], ['spring', (springAt(x, z) - 1) * 3.2], ['river', riverAt(x, z)]].sort((a, b) => a[1] - b[1])[0][0];
// how far from the parts people have made level
const LEVEL = [[-45, -5, -34, 19], [-6, 5, -14, 6], [70, 92, -7, 9], [-2, 10, 78, 87], [4, 74, -17, 13], [-8, 6, -5, 6], [12, 66, 15, 40], [15, 58, 38, 60], [8, 44, 64, 84], [3, 28, -70, -57], [-96, -80, -20, -4], [90, 112, -18, 4], [-46, -30, -70, -57]];
const apart = (x, z) => { let m = 99; for (const [a, b, c, d] of LEVEL) m = Math.min(m, out(x, z, a, b, c, d)); return m; };
// the rock face with the mine in it
export const cliff = (x, z) => z > -70 || Math.abs(x - 18) > 36 ? 0 : ss(-74.2, -80, z + .06 * (x - 18) ** 2 * .25 + 1.2 * fbm(x / 5, 2, z / 5, 2)) * ss(36, 22, Math.abs(x - 18)) * ss(-128, -104, z);
export function groundH(x, z) {
  if (under(x)) return 0;
  const d = apart(x, z), r = Math.hypot(x, z), k = cliff(x, z), h = ss(0, 16, d) * (1.5 * fbm(x / 24, 3.3, z / 24, 3) + .5 + .25 * fbm(x / 6, 7.1, z / 6, 2)) + ss(100, 195, r) * (11 + 13 * fbm(x / 70, 8, z / 70, 3)) + (k ? k * (8.5 + 3 * fbm(x / 9, 1, z / 9, 3)) : 0);
  let y = h; const dip = (a, far, base, low, bed, slope) => { if (a < far) y = Math.min(y, a < 0 ? Math.max(low, bed + a * slope) : bed + (h - bed) * ss(0, far, a)); };
  dip((lakeAt(x, z) - 1) * 9, 9, h, -1.6, -.30, .5); dip((bayAt(x, z) - 1) * 22, 14, h, -2.4, -.30, .22); if (x > 50) dip(riverAt(x, z), 6, h, -1.5, -.26, .5); dip((pondAt(x, z) - 1) * 2.7, 1.4, h, -.7, -.22, .6); dip((springAt(x, z) - 1) * 3.2, 1.6, h, -.8, -.22, .7); return y;
}
export const WATER = { lake: -.42, pond: -.30 };
// where nothing may grow in the way: the farm, the village, the roads, the water, and the strips south of them that the camera looks across
const CLEAR = [[-45, -3, -33, 20], [-42, -8, 18, 27], [2, 76, -19, 17], [-5, 4, -14, 8], [12, 68, 15, 38], [12, 62, 36, 62], [-2, 44, 60, 92], [2, 34, -72, -52], [88, 114, -20, 9], [-46, -29, -70, -54]];
export const open = (x, z, m = 0) => under(x) || CLEAR.some(q => out(x, z, ...q) <= m) || onRoad(x, z, 3 + m) || shore(x, z) < 2.4 + m || rect(x, z, -14, 10, 5, 24, m) || Math.hypot(x - RUIN.x, z - RUIN.z) < RUIN.r + 3.5 + m || cliff(x, z) > .02 && cliff(x, z) < .97;
const yard = (x, z, n) => rect(x, z, -17.4, -6.4, -9.6, -1.2, n) || rect(x, z, HUT.x + HUT.door - .75, HUT.x + HUT.door + .75, -13.2, -9, n * .4);
const LIST = Object.values(HOUSES), front = (x, z, n) => LIST.some(h => z > h.z - 4 && z < h.road + 2 && Math.abs(x - h.x) < 12 && (rect(x, z, h.x - 3.6, h.x + 3.6, h.z - 2.6, h.z + (h.home ? 2.9 : 4.6), n) || Math.abs(x - h.x - (h.road !== 1 || h.x < 20 || h.home ? 0 : (PLAZA.x - h.x) * .4 * ss(h.z + 4, 0, z))) < (h.home ? .8 : 1.1) + n && z > h.z && z < h.road));
export function groundLayer(x, z) {
  if (Math.max(Math.abs(x), Math.abs(z)) > HALF) return L.GRASS;
  const n = .7 * fbm(x / 1.7, 6, z / 1.7, 1); if (inField(x, z)) return L.FOREST; const w = shore(x, z); if (w < .5 + n * .5 || w < 5.5 + 3 * n && z > 74 && x < 52 && x > 4) return L.GRAVEL; if (inBarn(x, z, .5) || inCoop(x, z, .5) || inGlass(x, z, .4)) return L.ROAD;
  const p = Math.hypot(x - PLAZA.x, z - PLAZA.z) < PLAZA.r + n, g = Math.hypot(x - GREEN.x, z - GREEN.z), q = Math.hypot(x - RUIN.x, z - RUIN.z); if (p || Math.abs(g - GREEN.r + .9) < .9 + n * .5 || q < RUIN.r + n || cliff(x, z) > .03 && cliff(x, z) < .9) return L.GRAVEL;
  if (onRoad(x, z, n) || yard(x, z, n) || front(x, z, n) || inHut(x, z, .3) || rect(x, z, 10, 26, -73, -61, n * 2) || rect(x, z, 16.2, 19.8, -76, -72, n) || Math.hypot(x - MILL.x, z - MILL.z) < 4.6 + n || Math.hypot(x - LIGHT.x, z - LIGHT.z) < 3.6 + n) return L.ROAD;
  return open(x, z, 3 + 5 * n) || fbm(x / 9, 4, z / 9, 3) > .1 ? L.GRASS : L.FOREST;
}
