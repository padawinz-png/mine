# Lumberjack

A first-person 3D lumberjack game for Android. You start in front of a small open sawmill shed in a mountain forest. Every tree can be chopped piece by piece until it falls. A fallen trunk shows cutting lines one log length apart; cut near a line to get a log, and carry it on your shoulder to the log deck or the rack beside it. Anything can be sold in the selling bay by the road: put it there, ring the bell, and a lumber truck with a crane comes to pick it up. The money pays for a sharper axe and a chainsaw at the workbench, and for the sawmill, which is bought one machine at a time at the computer in the workshop: debarker, head saw, gang saw, trim saw, planer and board stacker. Every machine makes something new to sell. The computer also has special orders that pay more. The lumberjack lives in a small log hut across the yard, with a bed, a fireplace and an iron stove. There are four kinds of trees: pine, birch, oak and larch.

**Play:** download the APK from the [updates branch](https://github.com/padawinz-png/mine/raw/updates/Mine-latest.apk) and open it on your phone (Android 8 or newer).

**Update:** in the game, tap **Debug**, then **Update**, then **Update game**.

## Controls

| | Phone | Keyboard (browser testing) |
|---|---|---|
| Move | drag on the left side | WASD |
| Look | drag on the right side | drag with the mouse |
| Chop | hold CHOP (drag on it to aim) | E |
| Pick up, put down, load, start, sell, buy | button that appears when you are close | R (second button: T) |
| Switch between axe and chainsaw | AXE / SAW | Q |
| Jump / headlamp | JUMP / LAMP | Space / F |

## Layout

- `web/src/world.js` the shape of the valley and where the shed and path are
- `web/src/trees.js` the forest: chopping (voxel distance field, surface nets), falling and splitting
- `web/src/goods.js` what can be sold, prices, machine prices, and special orders
- `web/src/yard.js` carried goods, storage rack, pallets and the selling bay
- `web/src/truck.js` the lumber truck and its crane
- `web/src/office.js` the computer in the workshop
- `web/src/hands.js` the gloved hands (models made by `tools/glove`)
- `web/src/saw.js` the chainsaw
- `web/src/mill.js` the sawmill machines, their animations and the log's way through them
- `web/src/props.js` sawmill shed, workbench, grass, far mountains, sky
- `web/src/hut.js` the log hut and its fire; the furniture inside comes from `tools/hut/furniture.py` (writes `web/assets/hut.bin` and `hut.json`)
- `web/src/material.js` the shared textured material
- `web/src/main.js` player, chopping, lighting, saving
- `web/src/debug.js` debug menu and update screen
- `android/` the Android app: full screen WebView host and the updater
- `web/src/foliage.js` the shapes of the trees; `tools/foliage.py` paints their branches
- `tools/truck` the lumber truck: `models.py` has five designs, `game.py` cuts number 3 into the moving parts used by `web/src/truck.js`
- `tools/mill` the sawmill machines: `machines.py` makes every machine and its moving parts, once in full and once simpler for a distance and for shadows
- `web/src/pellets.js` the wood pellet line in the second shed; its machines come from `tools/pellet/machines.py` (writes `web/assets/pellet.bin` and `pellet.json`)
- `web/src/atv.js` the ATV and its log wagon: driving, towing, bumping into things and the load; the models come from `tools/atv/models.py` (writes `web/assets/atv.bin` and `atv.json`)
- `web/src/npc.js` the woman at the sawmill: standing, waving, looking at the player, walking and running (all worked out in code, no recorded animations); she stays at `HOME` unless the debug menu tells her to move. Her model, skeleton and textures come from `tools/npc/make.py` (writes `web/assets/npc.bin`, `npc.json` and the `npc-*.jpg` files)
- `web/src/wolf.js` the shadow wolf that follows the player at night, with its smoke and glowing eyes; it never attacks. Its model and skeleton come from `tools/wolf/make.py` (writes `web/assets/wolf.bin` and `wolf.json`)
- `web/src/bags.js` the shapes of the pellet bags and of the sacks of bark and sawdust
- `tools/` texture and axe model generators, release script

## Build

```
npm install
npm run build                         # bundles the game into the Android app
gradle -p android assembleRelease     # needs ANDROID_HOME and JDK 17 or newer
```

Without the private signing key the APK is signed with your debug key, so it cannot update an installed release.

## Release

Raise `code` and `name` in `version.properties`, commit, then run `tools/release.sh "What changed"`. It needs `MINE_KEYSTORE` and `MINE_KEYSTORE_PASSWORD`. The script puts the APK and `latest.json` on the `updates` branch, and the game updates itself when the `code` there is higher than its own.
