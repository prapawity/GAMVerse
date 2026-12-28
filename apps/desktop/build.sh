#!/bin/bash
set -euo pipefail
if (( $# > 2 )); then echo "Usage: $0 [https://office.example.org] [public-ca.pem]" >&2; exit 2; fi
origin=${1:-https://localhost:5173}
public_ca=${2:-}
if [[ -n "$public_ca" && "$public_ca" != /* ]]; then public_ca="$PWD/$public_ca"; fi
cd "$(dirname "$0")"
export MACOSX_DEPLOYMENT_TARGET=13.0
export CARGO_HOME=${CARGO_HOME:-"$HOME/.cargo"}
export CARGO_TARGET_DIR=${CARGO_TARGET_DIR:-"$PWD/target"}
export CARGO_BUILD_JOBS=4
cargo_offline() { nice -n 10 cargo --offline "$@"; }

mkdir -p dist
work=$(mktemp -d "$PWD/dist/release.XXXXXXXX")
app="$work/GAMVerse.app"
resources="$app/Contents/Resources"
executable="$app/Contents/MacOS/GAMVerse"
mkdir -p "$app/Contents/MacOS" "$resources/en.lproj" "$resources/th.lproj"
cp Info.plist "$app/Contents/"
cp th.lproj/InfoPlist.strings "$resources/th.lproj/"
plutil -lint Info.plist GAMVerse.entitlements th.lproj/InfoPlist.strings
plutil -insert GAMVerseServer -string "$origin" "$app/Contents/Info.plist"
if [[ -n "$public_ca" ]]; then
  openssl x509 -in "$public_ca" -outform DER -out "$resources/ServerRoot.cer"
  plutil -insert GAMVerseHasCA -bool YES "$app/Contents/Info.plist"
else
  plutil -insert GAMVerseHasCA -bool NO "$app/Contents/Info.plist"
fi

cargo_offline test --locked
targets=(aarch64-apple-darwin)
if compgen -G "$(rustc --print target-libdir --target x86_64-apple-darwin)/libstd-*.rlib" >/dev/null; then
  targets+=(x86_64-apple-darwin)
fi
slices=()
for target in "${targets[@]}"; do
  cargo_offline build --locked --release --target "$target"
  slices+=("$CARGO_TARGET_DIR/$target/release/gamverse-desktop")
done
xcrun lipo -create "${slices[@]}" -output "$executable"
xcrun strip -x "$executable"
# Preflight the actual plist and DER with the same parser as the app, without a window.
codesign --force --sign - --timestamp=none "$executable"
"$executable" --check-bundle

icons="$work/GAMVerse.iconset"
mkdir "$icons"
# ICNS PNG chunks in the same 1x, 2x order as the iconset above. Writing
# the headers directly also works when iconutil cannot reach its XPC service.
write_header() {
  local length=$(( $2 + 8 ))
  printf '%s' "$1"
  printf '%b' "$(printf '\\%03o' "$((length >> 24))" "$((length >> 16 & 255))" "$((length >> 8 & 255))" "$((length & 255))")"
}
types=(icp4 ic11 icp5 ic12 ic07 ic13 ic08 ic14 ic09 ic10)
index=0
for size in 16 32 128 256 512; do
  for scale in 1 2; do
    suffix=""
    if [[ "$scale" == 2 ]]; then suffix="@2x"; fi
    png="$icons/icon_${size}x${size}${suffix}.png"
    pixels=$((size * scale))
    sips -z "$pixels" "$pixels" ../../packages/client/public/app-icon-512.png --out "$png" >/dev/null
    write_header "${types[$index]}" "$(stat -f%z "$png")"
    cat "$png"
    index=$((index + 1))
  done
done > "$work/frames"
{
  write_header icns "$(stat -f%z "$work/frames")"
  cat "$work/frames"
} > "$resources/GAMVerse.icns"
for target in "${targets[@]}"; do
  cargo_offline tree --locked --target "$target" -e normal,no-proc-macro --prefix none --format '{p}|{l}'
done | sed -e '/^gamverse-desktop /d' -e 's/ (\*)$//' | LC_ALL=C sort -u > "$work/crates.txt"
bash notices.sh "$work/crates.txt" "$resources"

codesign --force --sign - --timestamp=none --options runtime --entitlements GAMVerse.entitlements "$app"
codesign --verify --strict --verbose=2 "$app"
ditto -c -k --sequesterRsrc --keepParent "$app" "$work/GAMVerse.zip"
echo "Built $app"
echo "Archive $work/GAMVerse.zip"
