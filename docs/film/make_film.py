"""Renders docs/images/agent-demo.gif: an agent answering a river question through Swiss Open Data MCP.

The tool calls and readings are a real session against the local server (9 Dec 2026, 23:00 CET):
Aare at Bern, Schönau (FOEN station 2135), 8.16 °C, 76.14 m³/s.

Usage: python make_film.py <terrain.png> <out-dir>
  terrain.png  public/terrain.svg without its trace, rasterised at 960x592
  out-dir      receives frames/, score.wav and the encoded films (see render.sh)
"""

import math
from array import array
import sys
import wave
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

W, H, FPS, DURATION = 1200, 676, 30, 15.0  # even height for yuv420p
PAPER, INK, RED, MUTED, PANEL = "#f5f2e9", "#22251f", "#a93422", "#6b7058", "#1d201a"
CREAM, DIM, GREEN = "#efe9d6", "#8d917c", "#b9c79a"

MONO = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"
SANS_BOLD = "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"
mono = ImageFont.truetype(MONO, 17)
mono_small = ImageFont.truetype(MONO, 13)
mono_big = ImageFont.truetype(MONO, 44)
sans = ImageFont.truetype(SANS_BOLD, 19)

MAP_X, MAP_Y, MAP_W, MAP_H = 680, 112, 480, 296
SVG_TO_MAP = MAP_W / 600
# The trace and waypoints of public/terrain.svg, in SVG units.
TRACE = [(0, 303), (96, 276), (146, 236), (191, 235), (239, 174), (306, 162),
         (356, 103), (418, 105), (471, 68)]
STOPS = [2, 5, 8]  # trace vertices that carry a waypoint

# The real reading the film shows; re-shoot by changing only this.
READING = {"station": "2135", "place": "Bern, Schönau", "water": "Aare",
           "temperature": 8.16, "flow": 76.14, "time": "23:00"}
R = READING

# (start time, text, colour, typed?) for the terminal. Each tool call moves the trace one leg.
LINES = [
    (0.6, "> How warm is the Aare in Bern right now?", CREAM, True),
    (3.0, "● swiss_find_sources  query: \"river\"", GREEN, False),
    (3.6, "  └ rivers · live · stations, latest", DIM, False),
    (4.6, "● swiss_describe_source  source: \"rivers\"", GREEN, False),
    (5.2, "  └ 2 operations, schemas loaded on demand", DIM, False),
    (6.2, "● swiss_query_source  rivers.stations", GREEN, False),
    (6.8, f"  └ {R['station']}  {R['place']} · {R['water']}", DIM, False),
    (7.8, f"● swiss_query_source  rivers.latest  {R['station']}", GREEN, False),
    (8.4, f"  └ temperature {R['temperature']} · flow {R['flow']} · {R['time']}", DIM, False),
    (10.0, f"The {R['water']} at {R['place']} is {R['temperature']:.1f} °C,", CREAM, True),
    (10.9, f"flowing at {R['flow']:.0f} m³/s (FOEN, {R['time']} CET).", CREAM, True),
    (11.8, "Source: api.existenz.ch", "#d9a08f", True),
]
LEGS = [(3.0, 3.9, 0, 1), (4.6, 5.5, 1, 2), (7.8, 8.7, 2, 3)]  # time span, from stop, to stop
ARRIVAL = 8.7
TYPE_RATE = 34  # characters per second


def blend(a, b, f):
    """Mix two #rrggbb colours."""
    return tuple(int(int(a[i : i + 2], 16) * (1 - f) + int(b[i : i + 2], 16) * f) for i in (1, 3, 5))


def ease(x):
    x = min(max(x, 0.0), 1.0)
    return x * x * (3 - 2 * x)


def to_map(point):
    return (MAP_X + point[0] * SVG_TO_MAP, MAP_Y + point[1] * SVG_TO_MAP)


def trace_until(progress):
    """Points of the trace from its start up to a fractional stop index."""
    stops = [0] + STOPS
    whole = int(progress)
    if whole >= len(STOPS):
        return [to_map(p) for p in TRACE]
    start, end = stops[whole], stops[whole + 1]
    points = TRACE[: start + 1]
    span = TRACE[start : end + 1]
    lengths = [math.dist(a, b) for a, b in zip(span, span[1:])]
    remaining = (progress - whole) * sum(lengths)
    for (a, b), length in zip(zip(span, span[1:]), lengths):
        if remaining >= length:
            points.append(b)
            remaining -= length
        else:
            f = remaining / length if length else 0
            points.append((a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f))
            break
    return [to_map(p) for p in points]


def route_progress(t):
    progress = 0.0
    for start, end, origin, target in LEGS:
        if t >= start:
            progress = origin + (target - origin) * ease((t - start) / (end - start))
    return progress


def dashed(draw, points, width):
    dash, gap, carry = 9, 6, 0.0
    for a, b in zip(points, points[1:]):
        length = math.dist(a, b)
        pos = -carry
        while pos < length:
            s, e = max(pos, 0), min(pos + dash, length)
            if e > s:
                pa = (a[0] + (b[0] - a[0]) * s / length, a[1] + (b[1] - a[1]) * s / length)
                pb = (a[0] + (b[0] - a[0]) * e / length, a[1] + (b[1] - a[1]) * e / length)
                draw.line([pa, pb], fill=RED, width=width)
            pos += dash + gap
        carry = dash + gap - (pos - length)


def visible_text(line, t):
    start, text, _, typed = line
    if t < start:
        return ""
    return text[: int((t - start) * TYPE_RATE)] if typed else text


def draw_terminal(draw, t):
    draw.rounded_rectangle([40, 60, 640, 615], radius=10, fill=PANEL)
    for i, colour in enumerate(["#c4573f", "#d9a441", "#7d9a5a"]):
        draw.ellipse([62 + i * 20, 80, 74 + i * 20, 92], fill=colour)
    draw.text((132, 78), "agent · swiss-open-data", font=mono_small, fill=DIM)
    y = 124
    for index, line in enumerate(LINES):
        text = visible_text(line, t)
        if index == 9:
            y += 22  # a breath before the answer
        if text:
            draw.text((64, y), text, font=mono, fill=line[2])
        y += 34 if index in (0, 8) else 30


def draw_map(frame, draw, terrain, t):
    draw.text((MAP_X, 74), "ROUTE TO SOURCE · ILLUSTRATIVE", font=mono_small, fill=MUTED)
    draw.text((MAP_X + MAP_W - 92, 74), "FIG. 02", font=mono_small, fill=MUTED)
    frame.paste(terrain, (MAP_X, MAP_Y))
    draw.rectangle([MAP_X, MAP_Y, MAP_X + MAP_W, MAP_Y + MAP_H], outline="#b9b49f")
    progress = route_progress(t)
    points = trace_until(progress)
    if len(points) > 1:
        dashed(draw, points, 3)
    for n, stop in enumerate(STOPS):
        if progress >= n + 1 - 1e-6:
            x, y = to_map(TRACE[stop])
            draw.ellipse([x - 6, y - 6, x + 6, y + 6], fill="#fffbf0", outline=RED, width=3)
    if t >= ARRIVAL:
        x, y = to_map(TRACE[STOPS[-1]])
        pulse = (t - ARRIVAL) % 1.6 / 1.6
        r = 8 + pulse * 26
        draw.ellipse([x - r, y - r, x + r, y + r], outline=RED, width=2)
        label = f"{R['place'].upper()} · {R['station']}"
        draw.rectangle([x - 186, y + 14, x - 14, y + 36], fill="#fffbf0")
        draw.text((x - 178, y + 18), label, font=mono_small, fill=INK)


def draw_readout(draw, t):
    top = 440
    draw.line([MAP_X, top, MAP_X + MAP_W, top], fill=INK, width=2)
    rise = ease((t - ARRIVAL) / 1.0) if t >= ARRIVAL else 0
    waiting = t < ARRIVAL
    temperature = "-.--" if waiting else f"{R['temperature'] * rise:4.2f}"
    flow = "--.--" if waiting else f"{R['flow'] * rise:5.2f}"
    value_colour = "#c9c4ae" if waiting else INK
    draw.text((MAP_X, top + 22), temperature, font=mono_big, fill=value_colour)
    draw.text((MAP_X + 150, top + 44), "°C water", font=mono_small, fill=MUTED)
    draw.text((MAP_X + 260, top + 22), flow, font=mono_big, fill=value_colour)
    draw.text((MAP_X + 420, top + 44), "m³/s", font=mono_small, fill=MUTED)
    draw.line([MAP_X, top + 96, MAP_X + MAP_W, top + 96], fill="#c9c4ae", width=1)
    draw.text((MAP_X, top + 108), "FOEN hydrology via swiss_query_source", font=mono_small, fill=MUTED)


def draw_end_card(draw, t):
    if t < 12.8:
        return
    alpha = ease((t - 12.8) / 0.8)
    colour = blend(PAPER, INK, alpha)
    draw.text((MAP_X, 590), "Swiss Open Data MCP", font=sans, fill=colour)
    draw.text((MAP_X, 616), "One read-only server for Swiss public data", font=mono_small, fill=colour)


def render_frame(terrain, t):
    frame = Image.new("RGB", (W, H), PAPER)
    draw = ImageDraw.Draw(frame)
    draw_terminal(draw, t)
    draw_map(frame, draw, terrain, t)
    draw_readout(draw, t)
    draw_end_card(draw, t)
    fade = ease(t / 0.5)
    return Image.blend(Image.new("RGB", (W, H), PAPER), frame, fade) if fade < 1 else frame


def tone(samples, start, freq, length, gain, rate=44100):
    begin = int(start * rate)
    for i in range(int(length * rate)):
        if begin + i >= len(samples):
            break
        env = math.exp(-6 * i / (length * rate))
        samples[begin + i] += gain * env * math.sin(2 * math.pi * freq * i / rate)


def score_samples(rate=44100):
    samples = [0.0] * int(DURATION * rate)
    for start, text, _, typed in LINES:
        if typed:
            for c in range(len(text)):
                tone(samples, start + c / TYPE_RATE, 2400, 0.012, 0.05)
    for n, (start, _, _, _) in enumerate(LEGS + [(6.2, 0, 0, 0)]):
        tone(samples, start, 440 * 2 ** (n * 4 / 12), 0.35, 0.18)
    for freq in (523.25, 659.25, 783.99):
        tone(samples, ARRIVAL, freq, 1.4, 0.12)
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
    terrain = Image.open(sys.argv[1]).convert("RGB").resize((MAP_W, MAP_H), Image.LANCZOS)
    out = Path(sys.argv[2])
    frames = out / "frames"
    frames.mkdir(parents=True, exist_ok=True)
    only = [float(a) for a in sys.argv[3:]]
    times = only or [i / FPS for i in range(int(DURATION * FPS))]
    for i, t in enumerate(times):
        name = f"t{t:05.2f}.png" if only else f"{i:04d}.png"
        render_frame(terrain, t).save(frames / name)
    if not only:
        write_wav(out / "score.wav", score_samples())


if __name__ == "__main__":
    main()
