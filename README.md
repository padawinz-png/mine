# Lumberjack

A first-person 3D lumberjack game for Android. You start in front of a small open sawmill shed in a mountain forest. Every tree can be chopped piece by piece: cut a notch until the trunk gives way, then cut the fallen trunk into logs to collect the wood. Load logs onto the deck of the steam driven sawmill, pull the lever, and watch them get debarked, squared, sawn, trimmed, planed and stacked as boards. Wood and boards pay for a sharper axe at the workbench.

**Play:** download the APK from the [updates branch](https://github.com/padawinz-png/mine/raw/updates/Mine-latest.apk) and open it on your phone (Android 8 or newer).

**Update:** in the game, tap **Debug**, then **Update**, then **Update game**.

## Controls

| | Phone | Keyboard (browser testing) |
|---|---|---|
| Move | drag on the left side | WASD |
| Look | drag on the right side | drag with the mouse |
| Chop | hold CHOP (drag on it to aim) | E |
| Load a log, start the mill, sharpen the axe | button that appears when you are close | R |
| Jump / headlamp | JUMP / LAMP | Space / F |

## Layout

- `web/src/world.js` the shape of the valley and where the shed and path are
- `web/src/trees.js` the forest: chopping (voxel distance field, surface nets), falling and splitting
- `web/src/mill.js` the sawmill machines, their animations and the log's way through them
- `web/src/props.js` sawmill shed, workbench, grass, far mountains, sky
- `web/src/material.js` the shared textured material
- `web/src/main.js` player, chopping, lighting, saving
- `web/src/debug.js` debug menu and update screen
- `android/` the Android app: full screen WebView host and the updater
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
