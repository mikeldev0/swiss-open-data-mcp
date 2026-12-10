"""Renders the launch cut for X: title card, the agent demo, end card. 1280x720 with sound.

Usage: python make_x_film.py <terrain.png> <out-dir>
Then encode with docs/film/render-x.sh.
"""

import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

import make_film as demo

W, H, FPS = 1280, 720, 30
INTRO, OUTRO = 2.5, 6.5
TOTAL = INTRO + demo.DURATION + OUTRO
SITE = "swissdatamcp.ch"
REPO = "github.com/mikeldev0/swiss-open-data-mcp"

title = ImageFont.truetype(demo.SANS_BOLD, 64)
title_small = ImageFont.truetype(demo.SANS_BOLD, 40)
body = ImageFont.truetype(demo.MONO, 24)
label = ImageFont.truetype(demo.MONO, 18)


def centred(draw, y, text, font, fill):
    width = draw.textlength(text, font=font)
    draw.text(((W - width) / 2, y), text, font=font, fill=fill)


def intro_frame(t):
    frame = Image.new("RGB", (W, H), demo.PAPER)
    draw = ImageDraw.Draw(frame)
    first = demo.ease(t / 0.6)
    second = demo.ease((t - 0.9) / 0.6)
    centred(draw, 250, "Ask your AI agent", title, demo.blend(demo.PAPER, demo.INK, first))
    centred(draw, 330, "about Switzerland.", title, demo.blend(demo.PAPER, demo.RED, second))
    centred(draw, 440, "SWISS OPEN DATA MCP", label, demo.blend(demo.PAPER, demo.MUTED, second))
    return frame


def outro_frame(t):
    frame = Image.new("RGB", (W, H), demo.PAPER)
    draw = ImageDraw.Draw(frame)
    lines = [
        (0.0, "Swiss Open Data MCP", title_small, demo.INK),
        (0.5, "Transport · geodata · weather · rivers", body, demo.INK),
        (0.8, "energy · parliament · open-data portals", body, demo.INK),
        (1.3, "10 tools · 57 sources · read-only · no API key", label, demo.MUTED),
        (1.8, "Open source, MIT", label, demo.MUTED),
        (2.2, SITE, title_small, demo.RED),
        (2.6, REPO, label, demo.MUTED),
    ]
    y = 190
    for start, text, font, colour in lines:
        centred(draw, y, text, font, demo.blend(demo.PAPER, colour, demo.ease((t - start) / 0.5)))
        y += 74 if font is title_small else 48
    return frame


def demo_frame(terrain, t):
    shot = demo.render_frame(terrain, t).resize((W, round(W * demo.H / demo.W)), Image.LANCZOS)
    frame = Image.new("RGB", (W, H), demo.PAPER)
    frame.paste(shot, (0, (H - shot.height) // 2))
    return frame


def frame_at(terrain, t):
    if t < INTRO:
        return intro_frame(t)
    if t < INTRO + demo.DURATION:
        return demo_frame(terrain, t - INTRO)
    return outro_frame(t - INTRO - demo.DURATION)


def score_samples(rate=44100):
    samples = [0.0] * int(TOTAL * rate)
    demo.tone(samples, 0.0, 220, 1.6, 0.10)
    demo.tone(samples, 0.9, 330, 1.4, 0.08)
    offset = int(INTRO * rate)
    for i, value in enumerate(demo.score_samples(rate)):
        samples[offset + i] += value
    end = INTRO + demo.DURATION
    for n, freq in enumerate((392.0, 493.88, 587.33, 783.99)):
        demo.tone(samples, end + n * 0.12, freq, 2.4, 0.10)
    return samples


def main():
    terrain = Image.open(sys.argv[1]).convert("RGB").resize((demo.MAP_W, demo.MAP_H), Image.LANCZOS)
    out = Path(sys.argv[2])
    frames = out / "x-frames"
    frames.mkdir(parents=True, exist_ok=True)
    only = [float(a) for a in sys.argv[3:]]
    times = only or [i / FPS for i in range(int(TOTAL * FPS))]
    for i, t in enumerate(times):
        frame_at(terrain, t).save(frames / (f"t{t:05.2f}.png" if only else f"{i:04d}.png"))
    if not only:
        demo.write_wav(out / "x-score.wav", score_samples())


if __name__ == "__main__":
    main()
