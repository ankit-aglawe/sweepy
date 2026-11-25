#!/bin/zsh
# Build a Sweepy release: Apple Silicon app + DMG, signed with your Developer ID, notarized by Apple,
# plus the signed update files the app checks at https://sweepy.sh/updates/latest.json.
#
#   ./release.sh            real release (needs the one-time setup in RELEASE.md)
#   ./release.sh --dev      same pipeline signed with "Sweepy Dev", no notarization (to test the pipeline)
#
# Output: release/<version>/  Sweepy_<version>_aarch64.dmg, Sweepy.app.tar.gz(.sig), latest.json
set -euo pipefail
cd "${0:A:h}"
export PATH="$HOME/.cargo/bin:$PATH"
VERSION=$(node -p "require('./src-tauri/tauri.conf.json').version")
OUT="release/$VERSION"

if [[ "${1:-}" == "--dev" ]]; then
  export APPLE_SIGNING_IDENTITY="Sweepy Dev"
  unset APPLE_ID APPLE_PASSWORD APPLE_TEAM_ID APPLE_API_KEY APPLE_API_ISSUER APPLE_API_KEY_PATH
  echo "Dev release $VERSION: signed with Sweepy Dev, not notarized (only opens on this Mac)."
else
  # Developer ID from the login keychain, e.g. "Developer ID Application: Your Name (TEAMID)"
  export APPLE_SIGNING_IDENTITY="${APPLE_SIGNING_IDENTITY:-$(security find-identity -v -p codesigning | sed -n 's/.*"\(Developer ID Application: .*\)"/\1/p' | head -1)}"
  [[ "$APPLE_SIGNING_IDENTITY" == Developer\ ID\ Application:* ]] || { echo "No Developer ID Application certificate found. See RELEASE.md step 1."; exit 1; }
  # Tauri notarizes when these are set (App Store Connect API key, RELEASE.md step 2)
  [[ -n "${APPLE_API_KEY:-}" && -n "${APPLE_API_ISSUER:-}" && -n "${APPLE_API_KEY_PATH:-}" ]] || { echo "Notarization key not set (APPLE_API_KEY, APPLE_API_ISSUER, APPLE_API_KEY_PATH). See RELEASE.md step 2."; exit 1; }
  echo "Release $VERSION: $APPLE_SIGNING_IDENTITY, notarized."
fi

# update files are signed with the key whose public half is built into the app (password lives in the Keychain)
export TAURI_SIGNING_PRIVATE_KEY="$(cat ~/.tauri/sweepy-updater.key)"
export TAURI_SIGNING_PRIVATE_KEY_PASSWORD="$(security find-generic-password -s sweepy-updater-key-password -w)"

npm test
npx tauri build --bundles app,dmg --config '{"bundle":{"createUpdaterArtifacts":true}}'

B=src-tauri/target/release/bundle
mkdir -p "$OUT"
cp "$B/dmg/Sweepy_${VERSION}_aarch64.dmg" "$B/macos/Sweepy.app.tar.gz" "$B/macos/Sweepy.app.tar.gz.sig" "$OUT/"
node -e '
const [v, sig, out] = process.argv.slice(1);
require("fs").writeFileSync(out + "/latest.json", JSON.stringify({ version: v, notes: "See https://sweepy.sh/changelog", pub_date: new Date().toISOString(),
  platforms: { "darwin-aarch64": { signature: sig, url: `https://sweepy.sh/updates/${v}/Sweepy.app.tar.gz` } } }, null, 2));
' "$VERSION" "$(cat "$OUT/Sweepy.app.tar.gz.sig")" "$OUT"

codesign --verify --deep --strict "$B/macos/Sweepy.app" && echo "Signature OK"
if [[ "${1:-}" != "--dev" ]]; then spctl --assess --type execute "$B/macos/Sweepy.app" && echo "Gatekeeper accepts it"; fi
echo "Done: $OUT"
ls -lh "$OUT"
