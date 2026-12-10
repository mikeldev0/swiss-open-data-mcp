#!/usr/bin/env bash
# Renders the README demo. Needs Python with Pillow, Chrome and ffmpeg.
# Usage: docs/film/render.sh [work-dir]   (writes docs/images/agent-demo.gif)
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
work="${1:-$(mktemp -d)}"
mkdir -p "$work"

# Terrain without its trace, so the film can draw the route as the agent calls tools.
python3 - "$root/public/terrain.svg" "$work/base.svg" <<'PY'
import re, sys
s = open(sys.argv[1]).read()
for pattern in (r'<path class="trace"[^>]*/>', r'<circle [^>]*/>', r'<text[^>]*>.*?</text>', r'<rect x="3\d\d"[^>]*/>'):
    s = re.sub(pattern, '', s, flags=re.S)
open(sys.argv[2], 'w').write(s)
PY
google-chrome --headless --disable-gpu --hide-scrollbars --force-device-scale-factor=1.6 \
  --window-size=600,370 --screenshot="$work/base.png" "file://$work/base.svg" >/dev/null 2>&1

python3 "$root/docs/film/make_film.py" "$work/base.png" "$work"

# Master with sound, for sharing outside GitHub.
ffmpeg -y -v error -framerate 30 -i "$work/frames/%04d.png" -i "$work/score.wav" \
  -c:v libx264 -pix_fmt yuv420p -crf 18 -color_primaries bt709 -color_trc bt709 -colorspace bt709 \
  -c:a aac -b:a 160k -shortest "$work/agent-demo.mp4"

# Silent GIF for the README.
ffmpeg -y -v error -framerate 30 -i "$work/frames/%04d.png" -filter_complex \
  "fps=15,scale=960:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle" \
  "$root/docs/images/agent-demo.gif"
echo "$work"
