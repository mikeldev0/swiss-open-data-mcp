"""Voice-over for the X cut, synthesised locally with Kokoro-82M (Apache-2.0) via kokoro-onnx.

Usage: python voice.py <kokoro-v1.0.onnx> <voices-v1.0.bin> <out.wav>
Model files: https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0
"""

import sys

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

import make_x_film as cut

VOICE = "af_heart"
INTRO = cut.INTRO
# (start in seconds on the X cut's clock, line). Starts follow the picture: the question is
# spoken while it is typed, the explanation over the tool calls, the answer with the answer.
CUES = [
    (0.2, "Ask your AI agent about Switzerland."),
    (INTRO + 0.6, "How warm is the Aare river in Bern right now?"),
    (INTRO + 3.0, "The agent finds the river source, loads its schema only when it needs it, "
                  "and reads the live gauge."),
    (INTRO + 9.9, "Eight point two degrees, with the source cited."),
    (INTRO + cut.demo.DURATION + 0.2, "Swiss Open Data MCP. Ten tools, no API key."),
    (INTRO + cut.demo.DURATION + 4.3, "swiss data M C P dot C H."),
]


def main():
    kokoro = Kokoro(sys.argv[1], sys.argv[2])
    rate = 24000
    track = np.zeros(int(cut.TOTAL * rate), dtype=np.float32)
    for start, line in CUES:
        audio, rate = kokoro.create(line, voice=VOICE, speed=1.0, lang="en-us")
        begin = int(start * rate)
        end = begin + len(audio)
        if end > len(track):
            raise SystemExit(f"Line overruns the cut: {line!r} ends at {end / rate:.2f}s")
        track[begin:end] += audio
    sf.write(sys.argv[3], track, rate)


if __name__ == "__main__":
    main()
