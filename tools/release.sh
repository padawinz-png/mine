#!/usr/bin/env bash
# Builds the signed APK and publishes it as the newest GitHub release. Usage: tools/release.sh "What changed"
set -euo pipefail
cd "$(dirname "$0")/.."
: "${MINE_KEYSTORE:?set MINE_KEYSTORE to the private signing key}" "${MINE_KEYSTORE_PASSWORD:?}"
REPO=padawinz-png/mine; . ./version.properties; TAG="v$name-b$code"; APK="Mine-$name.apk"
node web/build.mjs
gradle -p android assembleRelease --console=plain -q
cp android/app/build/outputs/apk/release/app-release.apk "$APK"
# create as a draft first, so phones never see a release without its APK
ID=$(gh api "repos/$REPO/releases" -f tag_name="$TAG" -f target_commitish="$(git rev-parse HEAD)" -f name="Mine $name" -f body="${1:-}" -F draft=true --jq .id)
gh api -X POST "https://uploads.github.com/repos/$REPO/releases/$ID/assets?name=$APK" -H 'Content-Type: application/vnd.android.package-archive' --input "$APK" --jq .browser_download_url
gh api -X PATCH "repos/$REPO/releases/$ID" -F draft=false -f make_latest=true --jq .html_url
rm -f "$APK"
