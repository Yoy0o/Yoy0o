#!/bin/bash
# build/v 的画面 + build/mix.wav → 成片和海报
cd "$(dirname "$0")/.." && O=把世界装进浏览器.mp4
ffmpeg -v error -y -framerate 60 -i build/v/%04d.jpg -i build/mix.wav -map 0:v -map 1:a -c:v libx264 -preset medium -crf 20 -pix_fmt yuv420p \
  -vf "scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709" -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv \
  -c:a aac -b:a 192k -movflags +faststart -t 30 "$O"
ffmpeg -v error -y -i build/v/1704.jpg -q:v 3 poster.jpg
