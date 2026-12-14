#!/bin/zsh
# Build a Sweepy release for every platform, ready to upload to a GitHub Release (tag v<version>):
#   Mac (Apple Silicon) .dmg + update archive, Windows installer, Linux .deb/.rpm (x86_64 and ARM),
#   latest.json (what installed apps check for updates) and SHA256SUMS.
#
#   ./release.sh     needs Colima (docker) running, plus the sweepy-nsis image (see nsis/makensis)
#
# The Mac app is signed with your Developer ID and notarized when one is set up (RELEASE.md), and left
# unsigned (ad-hoc) otherwise. Update files are always signed with the updater key.
# Output: release/<version>/
set -euo pipefail
cd "${0:A:h}"
export PATH="$PWD/nsis:$HOME/.cargo/bin:$PATH"
VERSION=$(node -p "require('./src-tauri/tauri.conf.json').version")
OUT="release/$VERSION"
REPO="https://github.com/ankit-aglawe/sweepy/releases/download/v$VERSION"
docker info >/dev/null 2>&1 || { echo "Start Colima first (colima start): Linux and Windows build in Docker."; exit 1; }

# Mac signing: Developer ID + notarization when available, ad-hoc otherwise
ID=$(security find-identity -v -p codesigning | sed -n 's/.*"\(Developer ID Application: .*\)"/\1/p' | head -1)
if [[ -n "$ID" && -n "${APPLE_API_KEY:-}" && -n "${APPLE_API_ISSUER:-}" && -n "${APPLE_API_KEY_PATH:-}" ]]; then
  export APPLE_SIGNING_IDENTITY="$ID"; echo "Release $VERSION: Mac signed with $ID and notarized."
else
  export APPLE_SIGNING_IDENTITY="-"; unset APPLE_API_KEY APPLE_API_ISSUER APPLE_API_KEY_PATH
  echo "Release $VERSION: Mac app unsigned (no Developer ID + notarization key; see RELEASE.md)."
fi

# update files are signed with the key whose public half is built into the app (password lives in the Keychain)
export TAURI_SIGNING_PRIVATE_KEY="$(cat ~/.tauri/sweepy-updater.key)"
export TAURI_SIGNING_PRIVATE_KEY_PASSWORD="$(security find-generic-password -s sweepy-updater-key-password -w)"
UPD='{"bundle":{"createUpdaterArtifacts":true}}'

npm test
rm -rf "$OUT" && mkdir -p "$OUT"
# a Sweepy DMG still mounted (an earlier one opened to check it, or a failed build's scratch image) makes the DMG step fail
detach_dmgs() { hdiutil info | awk '/^image-path/ { p = /Sweepy|rw\.[0-9]+\./ } p && /^\/dev\/disk[0-9]+\t/ { print $1 }' | while read -r d; do hdiutil detach "$d" -force >/dev/null || true; done; }
detach_dmgs

echo "== Mac"
npm run build:cli
# macOS sometimes keeps the DMG's scratch image busy ("hdiutil: couldn't unmount … Resource busy"): clear it and try again
for try in 1 2 3; do
  npx tauri build --bundles app,dmg --config "$UPD" && break
  if [[ $try == 3 ]]; then echo "The DMG step failed 3 times."; exit 1; fi
  echo "DMG step failed (macOS held the disk image busy), trying again"; detach_dmgs; sleep 5
done
M=src-tauri/target/release/bundle
# Tauri notarizes the app inside; the DMG itself needs its own ticket or Gatekeeper calls it "Unnotarized"
if [[ "$APPLE_SIGNING_IDENTITY" != "-" ]]; then
  xcrun notarytool submit "$M/dmg/Sweepy_${VERSION}_aarch64.dmg" --key "$APPLE_API_KEY_PATH" --key-id "$APPLE_API_KEY" --issuer "$APPLE_API_ISSUER" --wait
  xcrun stapler staple "$M/dmg/Sweepy_${VERSION}_aarch64.dmg"
fi
cp "$M/dmg/Sweepy_${VERSION}_aarch64.dmg" "$OUT/"
cp "$M/macos/Sweepy.app.tar.gz" "$OUT/Sweepy_${VERSION}_aarch64.app.tar.gz"
cp "$M/macos/Sweepy.app.tar.gz.sig" "$OUT/Sweepy_${VERSION}_aarch64.app.tar.gz.sig"

echo "== Windows"
SWEEPY_TRIPLE=x86_64-pc-windows-msvc node build-cli.mjs
npx tauri build --runner cargo-xwin --target x86_64-pc-windows-msvc --bundles nsis --config "$UPD"
W=src-tauri/target/x86_64-pc-windows-msvc/release/bundle/nsis
cp "$W/Sweepy_${VERSION}_x64-setup.exe" "$W/Sweepy_${VERSION}_x64-setup.exe.sig" "$OUT/"

echo "== Linux"
./build-linux.sh && ./build-linux.sh amd64
cp "release/linux/Sweepy_${VERSION}_arm64.deb" "release/linux/Sweepy_${VERSION}_amd64.deb" \
   "release/linux/Sweepy-${VERSION}-1.aarch64.rpm" "release/linux/Sweepy-${VERSION}-1.x86_64.rpm" "$OUT/"

# Linux installs from .deb/.rpm update through the package, not the app, so they have no entry here
node -e '
const [v, repo, out, mac, win] = process.argv.slice(1);
require("fs").writeFileSync(out + "/latest.json", JSON.stringify({ version: v, notes: `https://github.com/ankit-aglawe/sweepy/releases/tag/v${v}`, pub_date: new Date().toISOString(),
  platforms: {
    "darwin-aarch64": { signature: mac, url: `${repo}/Sweepy_${v}_aarch64.app.tar.gz` },
    "windows-x86_64": { signature: win, url: `${repo}/Sweepy_${v}_x64-setup.exe` } } }, null, 2));
' "$VERSION" "$REPO" "$OUT" "$(cat "$OUT/Sweepy_${VERSION}_aarch64.app.tar.gz.sig")" "$(cat "$OUT/Sweepy_${VERSION}_x64-setup.exe.sig")"
(cd "$OUT" && shasum -a 256 Sweepy* > SHA256SUMS)

codesign --verify --deep --strict "$M/macos/Sweepy.app" && echo "Mac signature OK"
if [[ "$APPLE_SIGNING_IDENTITY" != "-" ]]; then spctl --assess --type execute "$M/macos/Sweepy.app" && spctl --assess --type open --context context:primary-signature "$OUT/Sweepy_${VERSION}_aarch64.dmg" && echo "Gatekeeper accepts app and DMG"; fi
echo "Done: $OUT"
ls -lh "$OUT"
echo "Upload (GitHub CLI signed in to the account that owns the repo):"
echo "  gh release create v$VERSION $OUT/* --repo ankit-aglawe/sweepy --title \"Sweepy $VERSION\" --notes-file RELEASE-NOTES.md"
