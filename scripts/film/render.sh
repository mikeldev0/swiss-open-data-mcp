#!/usr/bin/env bash
# Renders the README demo. Needs Python with Pillow (built with brotli for the WOFF2 fonts) and ffmpeg.
# Usage: scripts/film/render.sh [work-dir]   (writes docs/images/agent-demo.gif)
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
work="${1:-$(mktemp -d)}"
mkdir -p "$work"
python3 "$root/scripts/film/make_film.py" "$work"

# Master with sound, for sharing outside GitHub.
ffmpeg -y -v error -framerate 30 -i "$work/frames/%04d.png" -i "$work/score.wav" \
  -vf scale=out_color_matrix=bt709:out_range=tv -c:v libx264 -pix_fmt yuv420p -crf 18 -color_primaries bt709 -color_trc bt709 -colorspace bt709 -color_range tv \
  -c:a aac -b:a 160k -shortest "$work/agent-demo.mp4"

# Silent GIF for the README.
ffmpeg -y -v error -framerate 30 -i "$work/frames/%04d.png" -filter_complex \
  "fps=15,scale=960:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=64:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle" \
  "$root/docs/images/agent-demo.gif"
echo "$work"
