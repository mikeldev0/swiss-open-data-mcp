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
# (start in seconds on the X cut's clock, line). Starts follow the picture: the question is
# spoken while it is typed, the explanation over the tool calls, the answer with the answer.
CHAT = cut.HOOK
TURN = [CHAT + start for start in cut.demo.STARTS]
ANSWER = [turn + cut.demo.beats(chat)["rows"] for turn, chat in zip(TURN, cut.demo.CHATS)]
INSTALL = CHAT + cut.CHAT
END = INSTALL + cut.INSTALL
CUES = [
    (0.1, "Your AI agent doesn't know Switzerland."),
    (cut.NOW + 0.05, "Now it does."),
    (TURN[0] + 0.1, "Just moved to Zurich? How do I get to Winterthur?"),
    (ANSWER[0], "Three trains, live, with the source."),
    (TURN[1] + 0.2, "When is the rubbish collected?"),
    (ANSWER[1], "Friday and Tuesday. Cardboard on Thursday."),
    (TURN[2] + 0.2, "How many francs is one euro?"),
    (ANSWER[2], "Zero point nine two, from the Swiss National Bank."),
    (INSTALL + 0.2, "To install it, paste one prompt into your agent. No API key."),
    (END + 0.3, "Swiss Open Data MCP. Free and open source."),
    (END + 3.6, "swiss data M C P dot C H."),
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
