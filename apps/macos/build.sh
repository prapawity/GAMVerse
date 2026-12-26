#!/bin/bash
set -euo pipefail
# Supply a public development CA only for a local HTTPS origin that needs it.
origin=${1:-https://localhost:5173}
public_ca=${2:-}
if [[ -n "$public_ca" && "$public_ca" != /* ]]; then public_ca="$PWD/$public_ca"; fi
cd "$(dirname "$0")"
mkdir -p dist
work=$(mktemp -d "$PWD/dist/release.XXXXXXXX")
app="$work/GAMVerse.app"
resources="$app/Contents/Resources"
mkdir -p "$app/Contents/MacOS" "$resources/en.lproj" "$resources/th.lproj"
cp Info.plist "$app/Contents/"
cp th.lproj/InfoPlist.strings "$resources/th.lproj/"
plutil -lint Info.plist GAMVerse.entitlements th.lproj/InfoPlist.strings
make test
if [[ -n "$public_ca" ]]; then
  openssl x509 -in "$public_ca" -outform DER -out "$resources/ServerRoot.cer"
  ./dist/OfficeOriginTests "$origin" "$resources/ServerRoot.cer"
else
  ./dist/OfficeOriginTests "$origin"
fi
plutil -insert GAMVerseServer -string "$origin" "$app/Contents/Info.plist"
icons="$work/GAMVerse.iconset"
mkdir "$icons"
for size in 16 32 128 256 512; do
  for scale in 1 2; do
    suffix=""
    if [[ "$scale" == 2 ]]; then suffix="@2x"; fi
    sips -z "$((size * scale))" "$((size * scale))" ../../packages/client/public/app-icon-512.png \
      --out "$icons/icon_${size}x${size}${suffix}.png" >/dev/null
  done
done
iconutil -c icns "$icons" -o "$resources/GAMVerse.icns"
for arch in arm64 x86_64; do
  xcrun swiftc -O -warnings-as-errors -target "$arch-apple-macos13.0" \
    -sdk "$(xcrun --sdk macosx --show-sdk-path)" Sources/*.swift -o "$work/$arch"
done
xcrun lipo -create "$work/arm64" "$work/x86_64" -output "$app/Contents/MacOS/GAMVerse"
codesign --sign - --timestamp=none --options runtime --entitlements GAMVerse.entitlements "$app"
codesign --verify --strict --verbose=2 "$app"
ditto -c -k --sequesterRsrc --keepParent "$app" "$work/GAMVerse.zip"
echo "Built $app"
echo "Archive $work/GAMVerse.zip"
