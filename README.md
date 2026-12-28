# Pine Hollow

A 3D farm game for Android, inspired by the classic farm games of the late nineties. You take over an old farm next to a small village. Clear the field, till it, sow and water, sell the harvest in the shipping box and buy better seeds, animals and tools. A year has four seasons of thirty days, each with its own crops and weather. Work costs stamina, and food and sleep bring it back. Fifteen villagers live by their own daily schedule, have birthdays, like different gifts and ask for favours, and five of them can be married. A story in five chapters leads through the whole valley: ruins in the west wood, a windmill across the river, a mine with 25 floors, a lighthouse on the big lake. There are also four festivals, a notice board with requests, a horse, a greenhouse and fruit trees. All names, art and texts are our own. The game that was here before, Lumberjack 4.3, is in the history at commit `bacfdf4`.

**Play:** download the APK from the [updates branch](https://github.com/padawinz-png/mine/raw/updates/Mine-latest.apk) and open it on your phone (Android 8 or newer).

**Update:** in the game, tap **Debug**, then **Update**, then **Update game**.

## Controls

| | Phone | Keyboard (browser testing) |
|---|---|---|
| Walk | drag on the left side | WASD |
| Turn the camera / zoom | drag on the right side / pinch | drag with the mouse / wheel |
| Use what you hold (hold it for a better tool to reach further) | big button | E or Space |
| Talk, shop, pet, sell, sleep and so on | button that appears when you are close | R (second button: T) |
| Choose a tool, seeds or goods | bar at the bottom | 1 to 0 |
| From above / first person | VIEW | V |
| Quests, map, goals, bag, tools, animals, people | Book | B |
| Call the horse, get on and off | button beside VIEW, once you own one | the same button |

## Layout

- `web/src/data.js` every crop, item, tool, price, shop, person and goal
- `web/src/sim.js` the rules, without any graphics; `npm test` plays them for hundreds of days
- `web/src/tale.js` the story, favours and festivals, as text and numbers; `web/src/quest.js` their rules, and what bites and what lies in the mine
- `web/src/main.js` the farmer, tools, fishing, camera, clock, lighting, saving
- `web/src/ui.js` the bar, messages, conversations, shops, farm book and new-day card; `web/src/skin.css` their look (fonts Fredoka and Nunito under the Open Font License, see `web/assets/fonts-OFL.txt`)
- `web/src/world.js` where everything is and the shape of the ground
- `web/src/land.js` ground, water, forest, grass, rain and snow
- `web/src/light.js` colours of the picture, cloud shadows, moving shadows, glow, soft shade in corners and the blur of near and far things; `web/src/meadow.js` grass, wild flowers, butterflies, fireflies; `web/src/decor.js` bushes, ferns, stones, water lilies
- `web/src/buildings.js` barn, coop, fences, village; `web/src/house.js` the farmhouse, a small stone cottage, with everything inside it; `web/src/thatch.js` its roof; `web/src/carpentry.js` the walls, windows and roofs they share; `web/src/blob.js` soft bodies with fur, for the animals and people
- `web/src/places.js` bridge, windmill, ruins, lighthouse, jetty, hot spring, greenhouse, stable, the green and its festivals; `web/src/mine.js` the floors of the mine; `web/src/rocks.js` the shapes of boulders
- `web/src/field.js` soil, plants and debris in the field
- `web/src/craft.js` roof tiles, field stones, boards, hewn beams and worn plaster; `web/src/street.js` benches, lamps, signs, counters and fences; `web/src/soft.js` hair and eyes
- `web/src/kit.js` the model builder (`more`, `less` and `both` decide what is drawn nearby and far away); `web/src/models.js` crops, goods and animals; `web/src/tools.js` the hand tools at every level; `web/src/people.js` the farmer and villagers
- `web/src/herd.js` how animals and the horse move; `web/src/folk.js` how villagers move
- `web/src/npc.js` Tilda with her flower cart; her model comes from `tools/npc/make.py`
- `web/src/hands.js` the farmer's hands in first person
- `web/src/material.js` the shared textured material, with seasons and snow; textures come from `tools/textures.py`
- `web/src/foliage.js` the shapes of the trees; `tools/foliage.py` paints their branches
- `web/src/debug.js` debug menu and update screen
- `tools/truck/kit.py` a helper that the model script of Tilda uses
- `android/` the Android app: full screen WebView host and the updater

## Build

```
npm install
npm test                              # checks the rules
npm run build                         # bundles the game into the Android app
gradle -p android assembleRelease     # needs ANDROID_HOME and JDK 17 or newer
```

Without the private signing key the APK is signed with your debug key, so it cannot update an installed release.

## Release

Raise `code` and `name` in `version.properties`, commit, then run `tools/release.sh "What changed"`. It needs `MINE_KEYSTORE` and `MINE_KEYSTORE_PASSWORD`. The script puts the APK and `latest.json` on the `updates` branch, and the game updates itself when the `code` there is higher than its own.
