#!/usr/bin/env bash
# Renders the 25-second launch cut for X (1280x720, H.264 + AAC).
# Usage: KOKORO_DIR=<model dir> [PYTHON=<python with kokoro-onnx>] scripts/film/render-x.sh <work-dir>
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
work="$1"
mkdir -p "$work"
PYTHONPATH="$here" python3 "$here/make_x_film.py" "$work"
# Voice-over: Kokoro model files in $KOKORO_DIR (kokoro-v1.0.onnx, voices-v1.0.bin).
PYTHONPATH="$here" "${PYTHON:-python3}" "$here/voice.py" "$KOKORO_DIR/kokoro-v1.0.onnx" "$KOKORO_DIR/voices-v1.0.bin" "$work/voice.wav"
# The score sits under the voice; the mix is normalised for social video.
ffmpeg -y -v error -framerate 30 -i "$work/x-frames/%04d.png" -i "$work/x-score.wav" -i "$work/voice.wav" \
  -filter_complex "[1:a]aresample=44100,volume=0.35[m];[2:a]aresample=44100,volume=1.0[v];[m][v]amix=inputs=2:normalize=0,loudnorm=I=-16:TP=-1.5:LRA=11[a]" \
  -map 0:v -map "[a]" -vf scale=out_color_matrix=bt709:out_range=tv -c:v libx264 -profile:v high -pix_fmt yuv420p -crf 18 -movflags +faststart \
  -color_primaries bt709 -color_trc bt709 -colorspace bt709 -color_range tv \
  -c:a aac -b:a 192k -ar 44100 -shortest "$work/swiss-open-data-mcp-x.mp4"
echo "$work/swiss-open-data-mcp-x.mp4"
