#!/bin/bash
# Crop originals to portraits and write data/portraits/<id>.webp. macOS only (Vision).
set -e; cd "$(dirname "$0")/.."
BIN=$(mktemp -d)/crop; swiftc -O -o "$BIN" scripts/crop_photos.swift
O=data/photos/orig; C=data/photos/crop; mkdir -p $C data/portraits/s; "$BIN" $O $C | awk '{print $2}' | sort | uniq -c
# Detector missed these; boxes set by eye: id x y w h (fractions of the original)
while read -r id x y w h; do [ -f $O/$id.img ] && ffmpeg -nostdin -loglevel error -y -i $O/$id.img -vf "crop=iw*$w:ih*$h:iw*$x:ih*$y" -frames:v 1 -update 1 $C/$id.png; done <<'M'
2e171977 .27 0 .52 .8
4ae1755b .29 .08 .36 .45
5574750c .35 0 .47 .45
a343262c .02 0 .2 .35
c96f6ac5 .39 .06 .22 .42
eaa76d3c .47 .2 .24 .4
ba5e1069 .2 .1 .49 .35
M
# Commons only has a childhood photo of this player.
rm -f $C/44aac2f0.png data/portraits/44aac2f0.webp
ls $C | grep png | sed 's/.png//' | xargs -P 6 -I{} cwebp -quiet -q 72 -resize 320 400 $C/{}.png -o data/portraits/{}.webp
ls $C | grep png | sed 's/.png//' | xargs -P 6 -I{} cwebp -quiet -q 68 -resize 104 130 $C/{}.png -o data/portraits/s/{}.webp
echo "$(ls data/portraits/*.webp | wc -l) portraits, $(du -sh data/portraits | cut -f1)"
