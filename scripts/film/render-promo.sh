#!/usr/bin/env bash
# Renders the promo cut (1920x1080, H.264 + AAC, voice-over over a music bed).
# Usage: KOKORO_DIR=<model dir> [PYTHON=<python with Pillow, numpy and kokoro-onnx>] scripts/film/render-promo.sh <work-dir>
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
work="$1"
mkdir -p "$work"
PYTHONPATH="$here" "${PYTHON:-python3}" "$here/make_promo.py" "$work"
# Voice-over: Kokoro model files in $KOKORO_DIR (kokoro-v1.0.onnx, voices-v1.0.bin).
PYTHONPATH="$here" "${PYTHON:-python3}" "$here/voice_promo.py" "$KOKORO_DIR/kokoro-v1.0.onnx" "$KOKORO_DIR/voices-v1.0.bin" "$work/promo-voice.wav"
# The music bed stays clearly audible under the voice; the mix is normalised for social video.
ffmpeg -y -v error -framerate 30 -i "$work/promo-frames/%04d.png" -i "$work/promo-score.wav" -i "$work/promo-voice.wav" \
  -filter_complex "[1:a]aresample=44100,volume=0.4[m];[2:a]aresample=44100,volume=1.0[v];[m][v]amix=inputs=2:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11[a]" \
  -map 0:v -map "[a]" -vf scale=out_color_matrix=bt709:out_range=tv -c:v libx264 -profile:v high -pix_fmt yuv420p -crf 18 -movflags +faststart \
  -color_primaries bt709 -color_trc bt709 -colorspace bt709 -color_range tv \
  -c:a aac -b:a 192k -ar 44100 -shortest "$work/swiss-open-data-mcp-promo.mp4"
echo "$work/swiss-open-data-mcp-promo.mp4"
