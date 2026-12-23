"""Renders docs/images/agent-demo.gif: three real questions someone moving to Switzerland asks an agent.

The question is typed, the agent calls one tool, and the answer arrives with its source. Every value
is the one recorded against the live providers on 10 Dec 2026, 23:45 CET (src/lib/demo.ts); the
film shows nothing that call did not return. The look is the site's dark theme (DESIGN.md).

Usage: python make_film.py <out-dir> [t ...]
  out-dir  receives frames/ and score.wav (see render.sh); with times, only those frames
"""

import math
import re
import subprocess
import sys
import tempfile
import wave
from functools import lru_cache
from array import array
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

W, H, FPS = 1200, 676, 30  # even height for yuv420p
ROOT = Path(__file__).resolve().parents[2]
FONTS = ROOT / "src" / "assets" / "fonts"
LUCIDE = (ROOT / "src" / "icons" / "LucideIcon.astro").read_text()
# Lucide's brain (licenses/lucide.txt): the film shows it, but the site no longer does.
BRAIN = (
    '<path d="M12 5a3 3 0 1 0-5.997.125 4 4 0 0 0-2.526 5.77 4 4 0 0 0 .556 6.588A4 4 0 1 0 12 18Z" />'
    '<path d="M12 5a3 3 0 1 1 5.997.125 4 4 0 0 1 2.526 5.77 4 4 0 0 1-.556 6.588A4 4 0 1 1 12 18Z" />'
    '<path d="M15 13a4.5 4.5 0 0 1-3-4 4.5 4.5 0 0 1-3 4" />'
    '<path d="M17.599 6.5a3 3 0 0 0 .399-1.375" />'
    '<path d="M6.003 5.125A3 3 0 0 0 6.401 6.5" />'
    '<path d="M3.477 10.896a4 4 0 0 1 .585-.396" />'
    '<path d="M19.938 10.5a4 4 0 0 1 .585.396" />'
    '<path d="M6 18a4 4 0 0 1-1.967-.516" />'
    '<path d="M19.967 17.484A4 4 0 0 1 18 18" />'
)

# DESIGN.md, dark values.
BG, PANEL, RAISED, LINE = "#08090a", "#0f1011", "#16171a", "#1e1f22"
INK, MUTED, FAINT, ACCENT = "#f7f8f8", "#a1a6ae", "#8a8f98", "#e5484d"
LIVE, PUBLISHED = "#4cc38a", "#8b97f7"


@lru_cache(maxsize=None)
def font(name, size, weight):
    face = ImageFont.truetype(str(FONTS / name), size)
    face.set_variation_by_axes([weight])
    return face


def sans(size, weight=450):
    return font("hanken-grotesk-latin.woff2", size, weight)


def mono(size, weight=400):
    return font("jetbrains-mono-latin.woff2", size, weight)


# Three questions someone moving to Switzerland asks, as recorded (src/lib/demo.ts).
COMMUTE = {
    "question": "How do I get from Zürich HB to Winterthur?",
    "tool": "swiss_transport_connections",
    "input": '{"from": "Zürich HB", "to": "Winterthur", "limit": 3}',
    "topic": 0,
    "head": ("Departs", "Arrives", "Line", "Pl."),
    "rows": [
        ("23:46", "+1′", "00:08", "S12", "43/44"),
        ("23:55", "", "00:19", "S8", "34"),
        ("00:08", "+1′", "00:32", "RE8", "33"),
    ],
    "tag": ("live", LIVE),
    "source": "transport.opendata.ch",
    "coverage": "Switzerland",
}
WASTE = {
    "question": "When is rubbish collected in Zürich 8004?",
    "tool": "swiss_zurich_waste_calendar",
    "input": '{"zip": "8004", "limit": 10}',
    "topic": 1,
    "rows": [("Fri 11 Dec", "Rubbish bags"), ("Tue 15 Dec", "Rubbish bags"), ("Thu 17 Dec", "Cardboard · Organic")],
    "tag": ("published", PUBLISHED),
    "source": "openerz.metaodi.ch",
    "coverage": "City of Zürich",
}
MONEY = {
    "question": "How many francs is one euro?",
    "tool": "swiss_exchange_rates",
    "input": '{"currency": "EUR", "months": 1}',
    "topic": 2,
    "rows": [("EUR 1", "CHF 0.91978"), ("Month", "November 2026"), ("Published by", "Swiss National Bank")],
    "tag": ("published", PUBLISHED),
    "source": "data.snb.ch",
    "coverage": "Switzerland",
}
CHATS = [COMMUTE, WASTE, MONEY]
TOPICS = ["Trains", "Rubbish", "Francs"]

TYPE_RATE = 30  # characters per second
THINKING = 1.3  # seconds "Thinking…" shimmers before the tool runs
RUNNING = 0.9  # seconds the tool shows Running before Completed
ROW_GAP = 0.16


def blend(a, b, f):
    """Mix two #rrggbb colours."""
    f = min(max(f, 0.0), 1.0)
    return tuple(int(int(a[i : i + 2], 16) * (1 - f) + int(b[i : i + 2], 16) * f) for i in (1, 3, 5))


def ease(x):
    x = min(max(x, 0.0), 1.0)
    return 1 - (1 - x) ** 3


def beats(chat):
    """When each part of a conversation lands, in seconds from its start."""
    typed = len(chat["question"]) / TYPE_RATE
    think = typed + 0.3
    call = think + 0.25
    rows = think + THINKING + RUNNING
    source = rows + len(chat["rows"]) * ROW_GAP + 0.2
    return {"typed": typed, "think": think, "call": call, "rows": rows, "source": source, "end": source + 0.6}


def appear(t, start):
    """Opacity and rise of an element that arrives at `start`."""
    f = ease((t - start) / 0.4)
    return f, round((1 - f) * 8)


@lru_cache(maxsize=None)
def svg_image(markup, size):
    """An SVG rasterised by ImageMagick at 8x and scaled down, so strokes stay crisp."""
    with tempfile.TemporaryDirectory() as tmp:
        src, out = Path(tmp, "i.svg"), Path(tmp, "i.png")
        src.write_text(markup)
        subprocess.run(["convert", "-background", "none", "-density", str(72 * 8 * size // 24),
                        str(src), str(out)], check=True)
        return Image.open(out).convert("RGBA").resize((size, size), Image.LANCZOS)


@lru_cache(maxsize=None)
def lucide(name, size, colour):
    """A Lucide icon, from the site (src/icons/LucideIcon.astro) unless only the film uses it, in `colour`."""
    body = BRAIN if name == "brain" else re.search(r"\n  '?%s'?:\s*'([^']*)'" % re.escape(name), LUCIDE).group(1)
    return svg_image(f'<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" '
                     f'fill="none" stroke="{colour}" stroke-width="2" stroke-linecap="round" '
                     f'stroke-linejoin="round">{body}</svg>', size)


def paste(draw, image, x, y, f=1.0):
    """Composites `image` at (x, y), faded by f."""
    if f < 1:
        image = image.copy()
        image.putalpha(image.getchannel("A").point(lambda a: round(a * f)))
    draw._image.paste(image, (round(x), round(y)), image)  # ImageDraw keeps its target here


def draw_thinking(draw, x, y, t):
    """The brain icon and "Thinking…" with a light band sweeping across it."""
    face = sans(19)
    paste(draw, lucide("brain", 18, FAINT), x, y + 3)
    cx = x + 26
    band = (t % 1.0) * 1.5 - 0.25  # band centre, 0..1 across the word
    word = "Thinking…"
    total = draw.textlength(word, font=face)
    for char in word:
        w = draw.textlength(char, font=face)
        pos = (cx - x - 26 + w / 2) / total
        glow = max(0.0, 1 - abs(pos - band) / 0.18)
        draw.text((cx, y), char, font=face, fill=blend(FAINT, INK, glow))
        cx += w


def draw_tool(draw, x, y, right, tool, done, t, f):
    """Wrench, tool name and a state pill: Running (pulsing clock) or Completed (green check)."""
    small = mono(17, 500)
    paste(draw, lucide("wrench", 17, MUTED), x + 1, y + 2, f)
    draw.text((x + 28, y), tool, font=small, fill=blend(PANEL, INK, f))
    label = "Completed" if done else "Running"
    face = sans(15, 500)
    w = draw.textlength(label, font=face) + 40
    px = right - w
    draw.rounded_rectangle([px, y - 2, right, y + 24], radius=13, fill=blend(PANEL, RAISED, f))
    if done:
        paste(draw, lucide("circle-check", 15, LIVE), px + 8, y + 4, f)
    else:
        on = 0.35 + 0.65 * (0.5 + 0.5 * math.sin(t * 6.3))
        paste(draw, lucide("clock", 15, MUTED), px + 8, y + 4, on * f)
    draw.text((px + 28, y + 2), label, font=face, fill=blend(PANEL, MUTED, f))


def draw_conversation(draw, chat, t, box):
    """One recorded call inside `box` (x, y, width), at `t` seconds into it."""
    x, y, width = box
    b = beats(chat)
    q_font, small, data, data_bold = sans(24), mono(17), sans(21), mono(19, 500)
    right = x + width

    # Question bubble: types at TYPE_RATE, its width grows with the text.
    shown = chat["question"][: int(max(t, 0) * TYPE_RATE)]
    caret = t < b["typed"] + 0.3 and int(t * 2.5) % 2 == 0
    if t >= 0:
        text_w = draw.textlength(chat["question"], font=q_font)
        bx = right - text_w - 36
        draw.rounded_rectangle([bx, y, right, y + 54], radius=14, fill=RAISED, outline=LINE)
        draw.text((bx + 18, y + 13), shown, font=q_font, fill=INK)
        if caret:
            cx = bx + 20 + draw.textlength(shown, font=q_font)
            draw.rectangle([cx, y + 15, cx + 2, y + 41], fill=ACCENT)
    y += 88

    # The reasoning, as on the site: "Thinking…" shimmers while it is open and the tool runs, then
    # it says how long that took. Open, it shows the tool, its state and the real parameters.
    if t >= b["think"]:
        if t < b["rows"]:
            draw_thinking(draw, x, y, t - b["think"])
        else:
            seconds = math.ceil(b["rows"] - b["think"])
            label = f"Thought for {seconds} s"
            paste(draw, lucide("brain", 18, FAINT), x, y + 3)
            draw.text((x + 26, y), label, font=sans(19), fill=MUTED)
            paste(draw, lucide("chevron-down", 16, FAINT), x + 34 + draw.textlength(label, font=sans(19)), y + 4)
        f, rise = appear(t, b["think"] + 0.25)
        if f > 0:
            draw_tool(draw, x, y + 42 + rise, right, chat["tool"], t >= b["rows"], t, f)
            draw.rounded_rectangle([x, y + 80 + rise, right, y + 116 + rise], radius=8,
                                   fill=blend(PANEL, "#0b0c0d", f))
            draw.text((x + 14, y + 89 + rise), chat["input"], font=mono(15), fill=blend(PANEL, MUTED, f))
    y += 140

    # Answer rows.
    if "head" in chat:
        columns = [x, x + width * 0.3, x + width * 0.55, x + width * 0.8]
        f, _ = appear(t, b["rows"])
        for cx, head in zip(columns, chat["head"]):
            draw.text((cx, y), head, font=mono(15), fill=blend(PANEL, FAINT, f))
        y += 34
        for n, (departs, delay, arrives, line, platform) in enumerate(chat["rows"]):
            f, rise = appear(t, b["rows"] + n * ROW_GAP)
            if f <= 0:
                y += 50
                continue
            draw.line([x, y - 8, right, y - 8], fill=blend(PANEL, LINE, f))
            draw.text((columns[0], y + 4 + rise), departs, font=data_bold, fill=blend(PANEL, INK, f))
            if delay:
                tw = draw.textlength(departs + " ", font=data_bold)
                draw.text((columns[0] + tw, y + 7 + rise), delay, font=mono(14), fill=blend(PANEL, ACCENT, f))
            draw.text((columns[1], y + 2 + rise), arrives, font=data, fill=blend(PANEL, INK, f))
            draw.text((columns[2], y + 2 + rise), line, font=data, fill=blend(PANEL, INK, f))
            draw.text((columns[3], y + 2 + rise), platform, font=data, fill=blend(PANEL, INK, f))
            y += 50
    else:
        for n, (key, value) in enumerate(chat["rows"]):
            f, rise = appear(t, b["rows"] + n * ROW_GAP)
            if f > 0:
                draw.line([x, y - 8, right, y - 8], fill=blend(PANEL, LINE, f))
                draw.text((x, y + 4 + rise), key, font=sans(18), fill=blend(PANEL, MUTED, f))
                draw.text((x + 190, y + 2 + rise), value, font=data, fill=blend(PANEL, INK, f))
            y += 50
        y += 34

    # Source: freshness tag, host and coverage.
    f, rise = appear(t, b["source"])
    if f > 0:
        y += 18
        tag, colour = chat["tag"]
        tag_w = draw.textlength(tag, font=mono(15, 500))
        draw.rounded_rectangle([x, y + rise, x + tag_w + 20, y + 28 + rise], radius=14,
                               outline=blend(PANEL, colour, f * 0.45), fill=blend(PANEL, colour, f * 0.1))
        draw.text((x + 10, y + 5 + rise), tag, font=mono(15, 500), fill=blend(PANEL, colour, f))
        sx = x + tag_w + 36
        draw.text((sx, y + 4 + rise), chat["source"], font=sans(17), fill=blend(PANEL, MUTED, f))
        sw = draw.textlength(chat["source"], font=sans(17))
        draw.line([sx, y + 25 + rise, sx + sw, y + 25 + rise], fill=blend(PANEL, FAINT, f * 0.6))
        draw.text((sx + sw + 18, y + 4 + rise), chat["coverage"], font=sans(17), fill=blend(PANEL, FAINT, f))


# The GIF: the three conversations one after another, each held a beat after its source lands.
HOLD = 1.6
STARTS = []
_t = 0.0
for _chat in CHATS:
    STARTS.append(_t)
    _t += beats(_chat)["end"] + HOLD
DURATION = _t + 0.6
FIRST = STARTS[1]  # kept for the X cut's voice cues
CARD = (160, 30, 880, 616)  # x, y, width, height of the conversation panel


def render_frame(t, size=(W, H), card=CARD):
    frame = Image.new("RGB", size, BG)
    draw = ImageDraw.Draw(frame)
    x, y, width, height = card
    draw.rounded_rectangle([x, y, x + width, y + height], radius=18, fill=PANEL, outline=LINE)
    n = max(i for i, start in enumerate(STARTS) if t >= start)
    # The site's chat head: who is asking, and the suggested questions with the current one on.
    draw.text((x + 32, y + 22), "New in Zürich", font=sans(17), fill=FAINT)
    cx = x + width - 32
    for i, topic in reversed(list(enumerate(TOPICS))):
        face = sans(16, 500)
        w = draw.textlength(topic, font=face) + 28
        cx -= w
        on = i == CHATS[n]["topic"]
        draw.rounded_rectangle([cx, y + 16, cx + w, y + 48], radius=16,
                               fill=INK if on else PANEL, outline=INK if on else LINE)
        draw.text((cx + 14, y + 22), topic, font=face, fill=BG if on else MUTED)
        cx -= 8
    draw.line([x, y + 64, x + width, y + 64], fill=LINE)

    box = (x + 40, y + 94, width - 80)
    chat, local = CHATS[n], t - STARTS[n]
    # A short dissolve before the next conversation.
    nxt = STARTS[n + 1] if n + 1 < len(STARTS) else None
    out = ease((t - (nxt - 0.45)) / 0.45) if nxt else 0
    draw_conversation(draw, chat, local, box)
    if out > 0:
        veil = Image.new("RGB", size, PANEL)
        mask = Image.new("L", size, 0)
        ImageDraw.Draw(mask).rectangle([x + 1, y + 66, x + width - 1, y + height - 1], fill=int(out * 255))
        frame.paste(veil, (0, 0), mask)
    return frame


def tone(samples, start, freq, length, gain, rate=44100, decay=6.0):
    begin = int(start * rate)
    for i in range(int(length * rate)):
        if begin + i >= len(samples):
            break
        env = math.exp(-decay * i / (length * rate)) * min(1.0, i / (0.004 * rate))
        samples[begin + i] += gain * env * math.sin(2 * math.pi * freq * i / rate)


def conversation_sound(samples, chat, start):
    """Key taps while typing, a soft tick on the call, a rising note per row, a chord on the source."""
    b = beats(chat)
    for c, char in enumerate(chat["question"]):
        if char != " ":
            tone(samples, start + c / TYPE_RATE, 2200 + (c * 37) % 500, 0.018, 0.035, decay=12)
    tone(samples, start + b["call"], 880, 0.12, 0.08, decay=10)
    tone(samples, start + b["rows"], 1320, 0.1, 0.05, decay=10)
    for n in range(len(chat["rows"])):
        tone(samples, start + b["rows"] + n * ROW_GAP, 523.25 * 2 ** (n * 2 / 12), 0.3, 0.07)
    for freq in (523.25, 659.25, 783.99):
        tone(samples, start + b["source"], freq, 1.2, 0.05)


def score_samples(rate=44100):
    samples = [0.0] * int(DURATION * rate)
    for chat, start in zip(CHATS, STARTS):
        conversation_sound(samples, chat, start)
    return samples


def write_wav(path, samples, rate=44100):
    """Mono 16-bit WAV, peak-normalised to about -6 dBFS."""
    peak = max(abs(s) for s in samples) or 1
    pcm = array("h", (int(s * 0.5 / peak * 32767) for s in samples))
    with wave.open(str(path), "wb") as out:
        out.setnchannels(1)
        out.setsampwidth(2)
        out.setframerate(rate)
        out.writeframes(pcm.tobytes())


def main():
    out = Path(sys.argv[1])
    frames = out / "frames"
    frames.mkdir(parents=True, exist_ok=True)
    only = [float(a) for a in sys.argv[2:]]
    times = only or [i / FPS for i in range(int(DURATION * FPS))]
    for i, t in enumerate(times):
        render_frame(t).save(frames / (f"t{t:05.2f}.png" if only else f"{i:04d}.png"))
    if not only:
        write_wav(out / "score.wav", score_samples())


if __name__ == "__main__":
    main()
