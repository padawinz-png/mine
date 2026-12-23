# Lumberjack

A first-person 3D lumberjack game for Android. You start in front of a small open sawmill shed in a mountain forest. Every tree can be chopped piece by piece: cut a notch until the trunk gives way, then cut the fallen trunk into logs to collect the wood. Spend the wood at the workbench to sharpen the axe.

**Play:** download the APK from the [updates branch](https://github.com/padawinz-png/mine/raw/updates/Mine-latest.apk) and open it on your phone (Android 8 or newer).

**Update:** in the game, tap **Debug**, then **Update**, then **Update game**.

## Controls

| | Phone | Keyboard (browser testing) |
|---|---|---|
| Move | drag on the left side | WASD |
| Look | drag on the right side | drag with the mouse |
| Chop | hold CHOP (drag on it to aim) | E |
| Sharpen the axe | button at the workbench | R |
| Jump / headlamp | JUMP / LAMP | Space / F |

## Layout

- `web/src/world.js` the shape of the valley and where the shed and path are
- `web/src/trees.js` the forest: chopping (voxel distance field, surface nets), falling and splitting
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
