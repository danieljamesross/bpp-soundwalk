#!/usr/bin/env bash
# Regenerates everything in public/audio, public/img and public/icons from the
# original Cordova app's assets, read straight out of git history.
#
# Needs: git, python3, ffmpeg (with aac_at on macOS, or the built-in aac),
# cwebp, and sips (macOS) for the icons.
set -euo pipefail

SRC_COMMIT=3562b65 # last commit of the Cordova app
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PUB="$ROOT/public"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

show() { git -C "$ROOT" show "$SRC_COMMIT:$1" > "$2"; }

mkdir -p "$PUB/audio" "$PUB/img" "$PUB/icons"

# Map: lift the inline SVG out of the old index.html and shrink it.
show www/index.html "$TMP/index.html"
python3 "$ROOT/scripts/optimise_svg.py" "$TMP/index.html" "$PUB/img/map.svg"

# Intro / help / credits artwork.
for name in intro help thanks; do
  show "www/img/$name.png" "$TMP/$name.png"
  cwebp -quiet -q 82 -m 6 "$TMP/$name.png" -o "$PUB/img/$name.webp"
done

# App icons.
show res/icons/ios/icon-1024.png "$TMP/icon.png"
for size in 180 192 512; do
  sips -s format png -z "$size" "$size" "$TMP/icon.png" --out "$PUB/icons/icon-$size.png" >/dev/null
done

# Audio: the originals are 320 kbps AAC. 128 kbps keeps the stereo field and
# quality on headphones while cutting the download to about 40%.
if ffmpeg -hide_banner -encoders 2>/dev/null | grep -q aac_at; then CODEC=aac_at; else CODEC=aac; fi
for i in 0 1 2 3 4 5 6 7 8 9; do
  show "www/sounds/$i.m4a" "$TMP/$i.m4a"
  ffmpeg -hide_banner -loglevel error -y -i "$TMP/$i.m4a" -vn -c:a "$CODEC" -b:a 128k \
    -movflags +faststart "$PUB/audio/$i.m4a"
done

du -sh "$PUB/audio" "$PUB/img" "$PUB/icons"
