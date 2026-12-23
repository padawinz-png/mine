# Mine

A first-person 3D mining game for Android. You start at the timber-framed entrance of a mountain mine and chip the rock away one pickaxe hit at a time. The whole mountain can be dug, and coal, gold and gems are hidden inside.

**Play:** download the APK from the [updates branch](https://github.com/padawinz-png/mine/raw/updates/Mine-latest.apk) and open it on your phone (Android 8 or newer).

**Update:** in the game, tap **Debug**, then **Update**, then **Update game**.

## Controls

| | Phone | Keyboard (browser testing) |
|---|---|---|
| Move | drag on the left side | WASD |
| Look | drag on the right side | drag with the mouse |
| Mine | hold MINE (drag on it to aim) | E |
| Jump / headlamp | JUMP / LAMP | Space / F |

## Layout

- `web/src/world.js` the diggable mountain (voxel distance field, surface nets, ore placement)
- `web/src/props.js` mine entrance, supports, trees, grass, far mountains, sky
- `web/src/material.js` the shared textured material
- `web/src/main.js` player, mining, lighting, saving
- `web/src/debug.js` debug menu and update screen
- `android/` the Android app: full screen WebView host and the updater
- `tools/` texture and pickaxe model generators, release script

## Build

```
npm install
npm run build                         # bundles the game into the Android app
gradle -p android assembleRelease     # needs ANDROID_HOME and JDK 17 or newer
```

Without the private signing key the APK is signed with your debug key, so it cannot update an installed release.

## Release

Raise `code` and `name` in `version.properties`, commit, then run `tools/release.sh "What changed"`. It needs `MINE_KEYSTORE` and `MINE_KEYSTORE_PASSWORD`. The script puts the APK and `latest.json` on the `updates` branch, and the game updates itself when the `code` there is higher than its own.
