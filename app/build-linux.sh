#!/bin/bash
# Builds Sweepy for Linux (.deb and .rpm) inside Docker, from this Mac (Apple Silicon). Output: release/linux/
#   ./build-linux.sh          ARM (aarch64), built natively
#   ./build-linux.sh amd64    regular PCs (x86_64), cross-compiled in the same ARM container
# x86_64 is cross-compiled rather than emulated: the linker crashes under x86 emulation here.
# The build images (Tauri's documented Debian packages on rust:1-bookworm) are made once, with run + commit:
# the classic docker build here (no buildx) ignores --platform.
set -euo pipefail
cd "$(dirname "$0")"
ARCH=${1:-arm64}
DEPS="libwebkit2gtk-4.1-dev libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev libdbus-1-dev"
if [ "$ARCH" = amd64 ]; then
  TRIPLE=x86_64-unknown-linux-gnu IMG=sweepy-linux-cross:amd64 BUNDLE="src-tauri/target/$TRIPLE/release/bundle"
  # gobject-introspection:amd64 would pull in an x86_64 Python; its tools are never run here, so a placeholder stands in
  SETUP="dpkg --add-architecture amd64 && apt-get update && apt-get install -y --no-install-recommends crossbuild-essential-amd64 pkg-config file rsync nodejs npm equivs \
    && cd /tmp && printf 'Section: misc\nPriority: optional\nStandards-Version: 3.9.2\nPackage: gobject-introspection\nVersion: 1.74.0-3\nArchitecture: amd64\nMulti-Arch: foreign\nDescription: placeholder for cross builds\n' > gi.ctl \
    && equivs-build --arch amd64 gi.ctl && dpkg -i gobject-introspection_*_amd64.deb \
    && apt-get install -y --no-install-recommends $(printf '%s:amd64 ' $DEPS) && rustup target add $TRIPLE && rm -rf /var/lib/apt/lists/*"
  BUILD="export PKG_CONFIG_ALLOW_CROSS=1 PKG_CONFIG_PATH=/usr/lib/x86_64-linux-gnu/pkgconfig PKG_CONFIG_SYSROOT_DIR=/ \
    CARGO_TARGET_X86_64_UNKNOWN_LINUX_GNU_LINKER=x86_64-linux-gnu-gcc CC_x86_64_unknown_linux_gnu=x86_64-linux-gnu-gcc CXX_x86_64_unknown_linux_gnu=x86_64-linux-gnu-g++; TARGET='--target $TRIPLE'"
else
  TRIPLE=aarch64-unknown-linux-gnu IMG=sweepy-linux-build:arm64 BUNDLE=src-tauri/target/release/bundle
  SETUP="apt-get update && apt-get install -y --no-install-recommends $DEPS file rsync nodejs npm && rm -rf /var/lib/apt/lists/*"
  BUILD="TARGET="
fi
SWEEPY_TRIPLE=$TRIPLE node build-cli.mjs # the bundled scanner/CLI, cross-compiled by bun
if ! docker image inspect "$IMG" >/dev/null 2>&1; then
  docker rm -f sweepy-linux-setup >/dev/null 2>&1 || true
  docker run --platform linux/arm64 --name sweepy-linux-setup rust:1-bookworm bash -euc "$SETUP"
  docker commit sweepy-linux-setup "$IMG" >/dev/null && docker rm sweepy-linux-setup >/dev/null
fi
mkdir -p release/linux
docker run --rm --platform linux/arm64 -v "$PWD":/src:ro -v "$PWD/release/linux":/out \
  -v sweepy-cargo:/usr/local/cargo/registry -v "sweepy-target-$ARCH":/build/src-tauri/target \
  "$IMG" bash -euc "$BUILD"'
    rsync -a --exclude node_modules --exclude src-tauri/target --exclude release --exclude dist /src/ /build/
    cd /build && npm ci --no-audit --no-fund --loglevel=error
    rm -rf /build/'"$BUNDLE"' # cached between runs: start the packages fresh
    # .deb and .rpm only: AppImage tools patch every program inside, which breaks the bun-compiled sweepy-cli.
    # The CLI is already built above, so build:cli is skipped.
    npx tauri build $TARGET --bundles deb,rpm -c "{\"build\":{\"beforeBuildCommand\":\"npm run build\"}}"
    cp '"$BUNDLE"'/deb/*.deb '"$BUNDLE"'/rpm/*.rpm /out/
    dpkg-deb -c /out/*'"$([ "$ARCH" = amd64 ] && echo amd64 || echo arm64)"'.deb | grep usr/bin/'
ls -lh release/linux
