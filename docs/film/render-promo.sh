#!/usr/bin/env bash
# Renders the promo cut (1920x1080, H.264 + AAC, music only).
# Usage: [PYTHON=<python with Pillow and numpy>] docs/film/render-promo.sh <work-dir>
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
work="$1"
mkdir -p "$work"
PYTHONPATH="$here" "${PYTHON:-python3}" "$here/make_promo.py" "$work"
ffmpeg -y -v error -framerate 30 -i "$work/promo-frames/%04d.png" -i "$work/promo-score.wav" \
  -filter_complex "[1:a]aresample=44100,loudnorm=I=-16:TP=-1.5:LRA=11[a]" \
  -map 0:v -map "[a]" -c:v libx264 -profile:v high -pix_fmt yuv420p -crf 18 -movflags +faststart \
  -color_primaries bt709 -color_trc bt709 -colorspace bt709 \
  -c:a aac -b:a 192k -ar 44100 -shortest "$work/swiss-open-data-mcp-promo.mp4"
echo "$work/swiss-open-data-mcp-promo.mp4"
