"""Voice-over for the promo cut, synthesised locally with Kokoro-82M (Apache-2.0) via kokoro-onnx.

Usage: python voice_promo.py <kokoro-v1.0.onnx> <voices-v1.0.bin> <out.wav>
Model files: https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0
"""

import sys

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

import make_promo as cut

VOICE = "af_heart"
S = cut.STARTS
# Each answer line lands as the answer card appears (typed question + send + reply).
ANSWER = [S["ask"] + i * cut.ASK + 0.2 + len(chat["question"]) / 32 + 1.1 for i, (chat, *_r) in enumerate(cut.ANSWERS)]
CUES = [
    (0.3, "Introducing Swiss Open Data MCP."),
    (3.2, "Swiss public data, right inside your AI agent."),
    (ANSWER[0], "Trains, live."),
    (ANSWER[1], "Rubbish collection, published."),
    (ANSWER[2], "Exchange rates, from the Swiss National Bank."),
    (S["close"] + 0.3, "Now your agent can read it."),
    (S["brand"] + 0.2, "swiss data M C P dot C H. Free and open source."),
]


def main():
    kokoro = Kokoro(sys.argv[1], sys.argv[2])
    rate = 24000
    track = np.zeros(int(cut.TOTAL * rate), dtype=np.float32)
    previous_end = 0
    for start, line in CUES:
        audio, rate = kokoro.create(line, voice=VOICE, speed=1.1, lang="en-us")
        begin = int(start * rate)
        end = begin + len(audio)
        print(f"{start:6.2f}-{end / rate:6.2f}  {line}")
        if begin < previous_end:
            raise SystemExit(f"Line overlaps the previous one: {line!r} starts at {start:.2f}s")
        if end > len(track):
            raise SystemExit(f"Line overruns the cut: {line!r} ends at {end / rate:.2f}s")
        track[begin:end] += audio
        previous_end = end
    sf.write(sys.argv[3], track, rate)


if __name__ == "__main__":
    main()
