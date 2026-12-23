#!/usr/bin/env bash
# Builds the signed APK and publishes it on the "updates" branch, where the in-app updater looks.
# Usage: tools/release.sh "What changed"
set -euo pipefail
cd "$(dirname "$0")/.."
: "${MINE_KEYSTORE:?set MINE_KEYSTORE to the private signing key}" "${MINE_KEYSTORE_PASSWORD:?}"
. ./version.properties; APK="Mine-$name.apk"; W=$(mktemp -d); trap 'git worktree remove --force "$W" 2>/dev/null || true' EXIT
node web/build.mjs
gradle -p android assembleRelease --console=plain -q
OUT=android/app/build/outputs/apk/release/app-release.apk
if git fetch -q origin updates 2>/dev/null; then git worktree add -q --detach "$W" FETCH_HEAD; else git worktree add -q --detach "$W" HEAD; (cd "$W" && git checkout -q --orphan updates-first && git rm -rqf .); fi
if [ -f "$W/latest.json" ] && [ "$(node -p "JSON.parse(require('fs').readFileSync('$W/latest.json')).code")" -ge "$code" ]; then echo "Raise code in version.properties first"; exit 1; fi
rm -f "$W"/Mine-*.apk; cp "$OUT" "$W/$APK"; cp "$OUT" "$W/Mine-latest.apk"
CODE=$code NAME=$name NOTES="${1:-}" FILE=$APK node -e '
const fs=require("fs"),c=require("crypto"),e=process.env,d=process.argv[1],b=fs.readFileSync(d+"/"+e.FILE);
fs.writeFileSync(d+"/latest.json",JSON.stringify({code:+e.CODE,name:e.NAME,file:e.FILE,size:b.length,sha256:c.createHash("sha256").update(b).digest("hex"),notes:e.NOTES},null,1)+"\n")' "$W"
cd "$W"; git add -A; git commit -q -m "Mine $name"; git push -q origin HEAD:refs/heads/updates; cat latest.json
