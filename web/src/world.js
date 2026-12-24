// The ground: a gentle forest valley with a flat clearing for the sawmill shed.
import { fbm, ss } from './noise.js';
export const L = { ROCK: 0, BARK: 1, WOOD: 2, BIRCH: 3, GRASS: 4, SNOW: 5, GRAVEL: 6, RINGS: 7, TIMBER: 8, PLANKS: 9, STEEL: 10, LEATHER: 11, CLOTH: 12, PINE: 13, HANDLE: 14, STRAW: 15, LEAVES: 16, FOREST: 17, SHINGLE: 18, BLADE: 19, GMESH: 20, GRUBBER: 21, GLEATHER: 22, GORANGE: 23, OBARK: 24, LBARK: 25, OWOOD: 26, LWOOD: 27, OLEAF: 28, LNEEDLE: 29, TREAD: 30, ROAD: 31 };
export const SHED = { x: 0, z: -7.7, w: 24, d: 7.4 };          // centre and size of the shed floor
export const EDGE = 100;                                        // how far the player can walk
export const pathX = z => 1.6 * Math.sin((z + 4) * .13);
// the road that passes the yard: straight beside the selling bay, bending away into the forest on both sides
export const ROAD = { z: 12.6, half: 2.5 };
export const roadZ = x => ROAD.z + 17 * ss(26, 100, Math.abs(x)) + .9 * Math.sin(x * .05) * ss(24, 40, Math.abs(x));
export const roadAt = (x, z) => Math.abs(z - roadZ(x));            // how far a place is from the middle of the road
const roadH = x => ss(22, 50, Math.abs(x)) * 1.5 * fbm(x / 34, 3.3, .4, 2) + ss(70, 200, Math.abs(x)) * 6;
export function groundOld(x, z) {       // the ground before the second shed was built
  const h = groundRaw(x, z), d = roadAt(x, z); return d < 8 ? h + (roadH(x) - h) * ss(8, 3.2, d) : h;
}
export function groundH(x, z) {
  const h = groundOld(x, z), d = Math.hypot(Math.max(0, -19 - x, x - 16), Math.max(0, -23.6 - z, z + 6)); return d < 7 ? h * ss(0, 7, d) : h;      // level around the second shed
}
export function groundRaw(x, z) {
  const r = Math.hypot(x, z), flat = ss(20, 34, Math.hypot(x, z + 4));
  return flat * (2.3 * fbm(x / 26, 3.3, z / 26, 3) + .35 * fbm(x / 6, 7.1, z / 6, 2)) + ss(70, 200, r) * (9 + 13 * fbm(x / 70, 8, z / 70, 3));
}
// the second shed behind the first one, for the pellet line, with a yard between the two and a way round both ends
export const PLANT = { x: 0, z: -19.4, w: 24, d: 7.4, line: -20.3 };
export const inPlant = (x, z, m = 0) => Math.abs(x - PLANT.x) < PLANT.w / 2 + m && Math.abs(z - PLANT.z) < PLANT.d / 2 + m;
export const plantLane = (x, z, m = 0) => rect(x, z, -19, 15.5, -15.7, -11.4, m) || rect(x, z, -19, -12, -12, -7, m) || rect(x, z, 12, 15.5, -12, -4, m);
export const inShed = (x, z, m = 0) => Math.abs(x - SHED.x) < SHED.w / 2 + m && Math.abs(z - SHED.z) < SHED.d / 2 + m;
export const SPOT = { lever: { x: 1.6, z: -3.45 }, deck: { x: -14.2, z: -2.3 }, rack: { x: -18.8, z: -2.7 }, pc: { x: 10.75, z: -8.3 }, call: { x: 10.6, z: 5.6 }, bark: { x: -10.6, z: -5.28 }, dust: { x: 5.9, z: -10.6 }, feed: { x: -9.95, z: -20.3 }, tip: { x: -2.45, z: -19.0 }, pellets: { x: 2.9, z: -18.3 } };
// the selling bay: a bunk for round logs, a place for one pallet, and where the truck stops
export const BAY = { bunk: { x: 7.9, z: 7.5 }, pal: { x: 13.0, z: 7.3 }, truck: 10.2 };
const rect = (x, z, a, b, c, d, m) => x > a - m && x < b + m && z > c - m && z < d + m;
const plantYard = (x, z, m) => rect(x, z, -20.4, -11, -8, -1.2, m) || rect(x, z, 4.6, 12, -4.5, 2.3, m);
export { plantYard };                                           // the yard as it was when the forest was planted; every saved game depends on it
// the hut where the lumberjack lives: middle, outside size, and where along its east end the door is
export const HUT = { x: -7.6, z: 6.3, w: 5.6, d: 4.7, door: 6.95 };
export const inHut = (x, z, m = 0) => rect(x, z, HUT.x - HUT.w / 2, HUT.x + HUT.w / 2 + 1.2, HUT.z - HUT.d / 2, HUT.z + HUT.d / 2, m);
export const hutPath = (x, z) => x > HUT.x && x < 1 && Math.abs(z - HUT.door) < .65 + .4 * fbm(x, 4, z, 1);
export const inBay = (x, z, m = 0) => rect(x, z, 4.9, 15.6, -4.5, 10.3, m);
export const inYard = (x, z, m = 0) => plantYard(x, z, m) || inBay(x, z, m);      // log deck and rack, and the yard down to the road
export const onRoad = (x, z, m = 0) => roadAt(x, z) < ROAD.half + m;
export const onPath = (x, z) => z > SHED.z && z < 34 && Math.abs(x - pathX(z)) < 1.5 + .5 * fbm(x, 2, z, 1);
export function groundLayer(x, z) {
  if (inShed(x, z, .7) || inPlant(x, z, .7) || plantLane(x, z, .4 * fbm(x, 6, z, 1)) || inYard(x, z, .6 + .5 * fbm(x, 6, z, 1)) || onPath(x, z) || inHut(x, z, .35) || hutPath(x, z) || onRoad(x, z, .5 + .5 * fbm(x, 9, z, 1))) return L.GRAVEL;
  const n = fbm(x / 9, 4, z / 9, 3); return Math.hypot(x, z + 2) < 21 + n * 9 || n > .24 || Math.hypot(x, z) > 118 ? L.GRASS : L.FOREST;
}
