"""Renders the promo cut (1920x1080, light): "Introducing Swiss public data, in MCP".

Structure: an "Introducing" title that blurs in letter by letter, "MCP" set in a red highlight;
the agents it works from; three real questions typed into an agent, each answered by a card with
the values recorded on 10 Dec 2026 (make_film.py, src/lib/demo.ts); a closing line whose red
circle fills the screen; the mark on red. Nothing on screen is invented: every value is recorded.

Usage: python make_promo.py <out-dir> [t ...]
  out-dir  receives promo-frames/ and promo-score.wav; with times, only those frames
"""

import math
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

import make_film as demo
from make_film import mono, sans

W, H, FPS = 1920, 1080, 30
BG, CARD, INK, MUTED, FAINT, LINE = "#f7f7f4", "#ffffff", "#111214", "#5f636b", "#8b9098", "#e7e6e2"
RED, LIVE, PUBLISHED = "#e5484d", "#1f9d5c", "#4f5bd5"

INTRO, PICKER, ASK, CLOSE, BRAND, BLACK = 5.4, 2.4, 5.2, 3.8, 4.2, 0.6
STARTS = {"intro": 0.0, "picker": INTRO, "ask": INTRO + PICKER}
STARTS["close"] = STARTS["ask"] + 3 * ASK
STARTS["brand"] = STARTS["close"] + CLOSE
TOTAL = STARTS["brand"] + BRAND + BLACK


def ease(x):
    return demo.ease(min(max(x, 0.0), 1.0))


def rgb(colour):
    return tuple(int(colour[i : i + 2], 16) for i in (1, 3, 5))


def text_layer(text, face, colour):
    """Text on a transparent layer with room for blur."""
    # One line box for every string of a face, so words and letters share a baseline.
    left, _, right, _ = face.getbbox(text)
    _, top, _, bottom = face.getbbox("ÅHgjy")
    pad = 40
    layer = Image.new("RGBA", (right - left + 2 * pad, bottom - top + 2 * pad), (0, 0, 0, 0))
    ImageDraw.Draw(layer).text((pad - left, pad - top), text, font=face, fill=rgb(colour))
    return layer, pad


def blur_in(frame, text, face, colour, x, y, f, blur=14):
    """Text whose blur and opacity clear as f goes 0 to 1 (x, y = top-left of the ink)."""
    if f <= 0:
        return
    layer, pad = text_layer(text, face, colour)
    if f < 1:
        layer = layer.filter(ImageFilter.GaussianBlur(blur * (1 - f)))
        layer.putalpha(layer.getchannel("A").point(lambda a: round(a * f)))
    frame.alpha_composite(layer, (round(x - pad), round(y - pad + (1 - f) * 10)))


def width(text, face):
    left, _, right, _ = face.getbbox(text)
    return right - left


def centred_words(frame, words, face, y, start, t, gap=0.16, colours=None):
    """A line whose words blur in one after another, centred."""
    space = face.getlength(" ")
    total = sum(width(w, face) for w in words) + space * (len(words) - 1)
    x = (W - total) / 2
    places = []
    for i, word in enumerate(words):
        colour = (colours or {}).get(word, INK)
        blur_in(frame, word, face, colour, x, y, ease((t - start - i * gap) / 0.5))
        places.append((x, width(word, face)))
        x += width(word, face) + space
    return places


# --- Scenes ---------------------------------------------------------------------------------


def intro(frame, t):
    out = 1 - ease((t - (INTRO - 0.45)) / 0.4)  # everything blurs away at the end
    # "Introducing" arrives first, large and alone, letter by letter; then it shrinks into the
    # label above the title.
    shrink = ease((t - 1.5) / 0.5)
    size = round(120 + (40 - 120) * shrink)
    face = sans(size, 600 if shrink < 0.5 else 500)
    word = "Introducing"
    x = (W - width(word, face)) / 2
    y = 470 + (300 - 470) * shrink
    colour = INK if shrink < 0.5 else MUTED
    for i, char in enumerate(word):
        blur_in(frame, char, face, colour, x, y, min(ease((t - i * 0.06) / 0.45), out), blur=16)
        x += face.getlength(char)

    big = sans(118, 650)
    words = ["Swiss", "public", "data,", "in", "MCP"]
    places = centred_words(frame, words, big, 380, 1.9, t)
    # "MCP" gets a red box that sweeps in under it, and its letters turn white.
    mx, mw = places[-1]
    sweep = ease((t - 2.85) / 0.35)
    if sweep > 0:
        draw = ImageDraw.Draw(frame)
        x0, y0 = mx - 16, 368
        draw.rounded_rectangle([x0, y0, x0 + (mw + 32) * sweep, y0 + 150], radius=14, fill=RED)
        layer, pad = text_layer("MCP", big, "#ffffff")
        crop = layer.crop((0, 0, round(pad + (mw + 16) * sweep), layer.height))
        frame.alpha_composite(crop, (round(mx - pad), round(380 - pad)))
    blur_in(frame, "Read-only. No API key. Every answer cites its source.", sans(40, 450), MUTED,
            (W - width("Read-only. No API key. Every answer cites its source.", sans(40, 450))) / 2,
            575, ease((t - 3.4) / 0.6))
    # The whole title block blurs away at the end.
    return fade_block(frame, out) if out < 1 else frame


def fade_block(frame, f):
    """Blurs and fades everything drawn so far into the background."""
    soft = frame.filter(ImageFilter.GaussianBlur(16 * (1 - f)))
    return Image.blend(Image.new("RGBA", (W, H), rgb(BG) + (255,)), soft, f)


AGENTS = [
    ("Claude Code", '<path d="m7 11 2-2-2-2"/><path d="M11 13h4"/><rect width="18" height="18" x="3" y="3" rx="2"/>'),
    ("Codex", '<path d="m18 16 4-4-4-4"/><path d="m6 8-4 4 4 4"/><path d="m14.5 4-5 16"/>'),
    ("OpenCode", '<path d="M12 19h8"/><path d="m4 17 6-6-6-6"/>'),
    ("Cursor", '<path d="M4.04 4.04 10.5 21l2.6-7.9L21 10.5Z"/>'),
    ("Your agent", '<path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2"/>'
                   '<path d="M20 14h2"/><path d="M15 13v2"/><path d="M9 13v2"/>'),
]


def icon(body, size, colour):
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" '
           f'stroke="{colour}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">{body}</svg>')
    return demo.svg_image(svg, size)


# A macOS-style arrow: tip at (0, 0) in a 12x20 grid.
ARROW = [(0, 0), (0, 16.5), (3.9, 12.9), (6.4, 18.8), (8.9, 17.8), (6.4, 12.0), (11.8, 12.0)]


def cursor(press=1.0, scale=2.4, ss=4):
    """A solid black arrow with a white 2 px outline and a soft shadow, drawn at 4x then reduced."""
    k = scale * press * ss
    pad = 6 * ss
    size = (round(12 * k + 2 * pad), round(20 * k + 2 * pad))
    points = [(pad + x * k, pad + y * k) for x, y in ARROW]
    shape = Image.new("L", size, 0)
    ImageDraw.Draw(shape).polygon(points, fill=255)
    outline = shape.filter(ImageFilter.MaxFilter(2 * 2 * ss + 1))
    shadow = Image.new("RGBA", size, (0, 0, 0, 0))
    shadow.putalpha(outline.point(lambda v: v * 0.35).filter(ImageFilter.GaussianBlur(2 * ss)))
    shadow = shadow.transform(size, Image.AFFINE, (1, 0, -1.5 * ss, 0, 1, -2.5 * ss))
    layer = Image.new("RGBA", size, (0, 0, 0, 0))
    layer.alpha_composite(shadow)
    layer.paste(Image.new("RGBA", size, (255, 255, 255, 255)), (0, 0), outline)
    layer.paste(Image.new("RGBA", size, rgb(INK) + (255,)), (0, 0), shape)
    return layer.resize((size[0] // ss, size[1] // ss), Image.LANCZOS)


def picker(frame, t):
    out = 1 - ease((t - (PICKER - 0.35)) / 0.35)
    label = "From your AI agent"
    blur_in(frame, label, sans(30, 500), MUTED, (W - width(label, sans(30, 500))) / 2, 330, min(ease(t / 0.4), out))
    tile, gap = 190, 26
    x0 = (W - (len(AGENTS) * tile + (len(AGENTS) - 1) * gap)) / 2
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    picked = t > 1.35
    for i, (name, body) in enumerate(AGENTS):
        f = min(ease((t - 0.15 - i * 0.08) / 0.4), out)
        if f <= 0:
            continue
        x, y = x0 + i * (tile + gap), 420 + (1 - f) * 16
        on = i == 0 and picked
        draw.rounded_rectangle([x, y, x + tile, y + tile], radius=24, fill=rgb(CARD) + (round(255 * f),),
                               outline=rgb(RED if on else LINE) + (round(255 * f),), width=4 if on else 2)
        image = icon(body, 64, RED if i == 0 else INK)
        demo.paste(draw, image, x + (tile - 64) / 2, y + 42, f)
        face = sans(24, 500)
        draw.text((x + (tile - width(name, face)) / 2, y + 128), name, font=face, fill=rgb(INK) + (round(255 * f),))
    frame.alpha_composite(layer)
    # The pointer glides to Claude Code and clicks.
    if 0.5 < t < PICKER - 0.35:
        p = ease((t - 0.5) / 0.75)
        cx, cy = 1180 + (x0 + tile * 0.62 - 1180) * p, 760 + (420 + tile * 0.66 - 760) * p
        press = 0.85 if 1.3 < t < 1.45 else 1.0
        frame.alpha_composite(cursor(press), (round(cx) - 6, round(cy) - 6))
    return frame


def prompt_bar(frame, text, shown, t, y=250):
    """A message box like an agent's: client chip, the typed question, a send button."""
    draw = ImageDraw.Draw(frame)
    x0, x1 = 460, W - 460
    draw.rounded_rectangle([x0, y, x1, y + 96], radius=48, fill=rgb(CARD), outline=rgb(LINE), width=2)
    chip = sans(24, 500)
    draw.rounded_rectangle([x0 + 22, y + 24, x0 + 22 + width("Claude Code", chip) + 56, y + 72], radius=24,
                           fill=rgb("#f1f0ec"))
    draw.ellipse([x0 + 40, y + 42, x0 + 52, y + 54], fill=rgb(RED))
    draw.text((x0 + 64, y + 33), "Claude Code", font=chip, fill=rgb(MUTED))
    face = sans(32, 450)
    tx = x0 + 22 + width("Claude Code", chip) + 80
    typed = text[:shown]
    draw.text((tx, y + 28), typed, font=face, fill=rgb(INK))
    if shown < len(text) and int(t * 3) % 2 == 0:
        cx = tx + face.getlength(typed) + 4
        draw.rectangle([cx, y + 30, cx + 3, y + 70], fill=rgb(RED))
    draw.ellipse([x1 - 78, y + 18, x1 - 18, y + 78], fill=rgb(INK))
    draw.line([(x1 - 48, y + 62), (x1 - 48, y + 36)], fill=rgb(CARD), width=4)
    draw.line([(x1 - 60, y + 46), (x1 - 48, y + 34), (x1 - 36, y + 46)], fill=rgb(CARD), width=4, joint="curve")


def card_frame(draw, x, y, w, h, f):
    shadow = Image.new("RGBA", (w + 80, h + 80), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).rounded_rectangle([40, 52, w + 40, h + 40], radius=28, fill=(0, 0, 0, round(28 * f)))
    shadow = shadow.filter(ImageFilter.GaussianBlur(18))
    draw._image.alpha_composite(shadow, (round(x - 40), round(y - 40)))
    draw.rounded_rectangle([x, y, x + w, y + h], radius=26, fill=rgb(CARD) + (round(255 * f),),
                           outline=rgb(LINE) + (round(255 * f),), width=2)


def fade(colour, f):
    return rgb(colour) + (round(255 * min(max(f, 0), 1)),)


def card(frame, chat, t, title, rows, tool):
    """The answer: title and freshness badge, rows that arrive one by one, the source."""
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    f = ease(t / 0.45)
    w, h = 1000, 140 + 74 * len(rows) + 80
    x, y = (W - w) / 2, 420 + (1 - f) * 30
    card_frame(draw, x, y, w, h, f)
    draw.rounded_rectangle([x + 36, y + 34, x + 92, y + 90], radius=14, fill=fade("#fdecec", f))
    demo.paste(draw, icon(tool, 32, RED), x + 48, y + 46, f)
    draw.text((x + 116, y + 30), title, font=sans(34, 600), fill=fade(INK, f))
    draw.text((x + 116, y + 74), chat["tool"], font=mono(22), fill=fade(FAINT, f))
    tag, colour = chat["tag"]
    tag_colour = LIVE if tag == "live" else PUBLISHED
    face = sans(24, 600)
    tw = width(tag, face) + 40
    draw.rounded_rectangle([x + w - 36 - tw, y + 40, x + w - 36, y + 84], radius=22, fill=fade(BG, f))
    draw.text((x + w - 36 - tw + 20, y + 48), tag, font=face, fill=fade(tag_colour, f))
    for n, cells in enumerate(rows):
        g = ease((t - 0.35 - n * 0.16) / 0.35)
        ry = y + 140 + n * 74
        draw.line([x + 36, ry, x + w - 36, ry], fill=fade(LINE, g))
        for cx, text, bold in cells:
            draw.text((x + 36 + cx, ry + 20), text, font=sans(30, 600 if bold else 450),
                      fill=fade(INK if bold else MUTED, g))
    g = ease((t - 0.35 - len(rows) * 0.16) / 0.35)
    fy = y + 140 + len(rows) * 74 + 22
    draw.text((x + 36, fy), f"{chat['source']}  ·  {chat['coverage']}", font=sans(24, 450), fill=fade(FAINT, g))
    frame.alpha_composite(layer)


TRAIN = '<path d="M8 3.1V7a4 4 0 0 0 8 0V3.1"/><path d="m9 15-1-1"/><path d="m15 15 1-1"/><path d="M9 19c-2.8 0-5-2.2-5-5v-4a8 8 0 0 1 16 0v4c0 2.8-2.2 5-5 5Z"/><path d="m8 19-2 3"/><path d="m16 19 2 3"/>'
BIN = '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>'
NOTE = '<rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/>'


def answers():
    commute, waste, money = demo.CHATS
    trains = [[(0, d, True), (130, "+1 min" if late else "", False), (300, f"arrives {a}", False),
               (560, line, True), (700, f"Platform {pl}", False)]
              for d, late, a, line, pl in commute["rows"]]
    bins = [[(0, day, True), (300, kind, False)] for day, kind in waste["rows"]]
    rate = [[(0, k, False), (300, v, True)] for k, v in money["rows"]]
    return [(commute, "Zürich HB to Winterthur", trains, TRAIN),
            (waste, "Rubbish collection · 8004", bins, BIN),
            (money, "Euro in Swiss francs", rate, NOTE)]


ANSWERS = answers()


def ask(frame, n, t):
    chat, title, rows, tool = ANSWERS[n]
    out = 1 - ease((t - (ASK - 0.4)) / 0.4)
    layer = Image.new("RGBA", (W, H), rgb(BG) + (0,))
    question = chat["question"]
    shown = int(max(t - 0.2, 0) * 32)
    prompt_bar(layer, question, shown, t)
    typed = 0.2 + len(question) / 32
    if t > typed + 0.25:
        draw = ImageDraw.Draw(layer)
        g = ease((t - typed - 0.25) / 0.3)
        status = "Thinking…" if t < typed + 1.1 else f"Called {chat['tool']}"
        face = sans(26, 450)
        draw.text(((W - width(status, face)) / 2, 375), status, font=face, fill=fade(FAINT, g))
    if t > typed + 1.1:
        card(layer, chat, t - typed - 1.1, title, rows, tool)
    if out < 1:
        layer = layer.filter(ImageFilter.GaussianBlur(14 * (1 - out)))
        layer.putalpha(layer.getchannel("A").point(lambda a: round(a * out)))
    frame.alpha_composite(layer)
    return frame


def close(frame, t):
    big = sans(104, 650)
    one = ["Switzerland", "publishes", "its", "data."]
    two = ["Now", "your", "agent", "can", "read", "it."]
    if t < 1.7:
        centred_words(frame, one, big, 470, 0.0, t, gap=0.12)
        if t > 1.3:
            return fade_block(frame, 1 - ease((t - 1.3) / 0.4))
        return frame
    places = centred_words(frame, two, big, 470, 1.7, t, gap=0.12, colours={"your": RED, "agent": RED})
    grow = ease((t - 2.9) / 0.8)
    if grow > 0:
        cx = places[1][0] + (places[2][0] + places[2][1] - places[1][0]) / 2
        r = 40 + grow * math.hypot(W, H)
        ImageDraw.Draw(frame).ellipse([cx - r, 540 - r, cx + r, 540 + r], fill=rgb(RED))
    return frame


def brand(frame, t):
    draw = ImageDraw.Draw(frame)
    draw.rectangle([0, 0, W, H], fill=rgb(RED))
    f = ease((t - 0.2) / 0.5)
    svg = ('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="3 3 19 19" fill="none">'
           '<path d="M5 17L11 7L16 15H19" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" '
           'stroke-linejoin="round"/><circle cx="19" cy="15" r="1.8" fill="#ffffff"/></svg>')
    name = "Swiss Open Data MCP"
    face = sans(84, 650)
    total = 110 + 30 + width(name, face)
    x = (W - total) / 2
    demo.paste(draw, demo.svg_image(svg, 110), x, 425 + (1 - f) * 12, f)
    blur_in(frame, name, face, "#ffffff", x + 140, 440, f)
    url = "swissdatamcp.ch"
    blur_in(frame, url, sans(36, 500), "#ffe3e1", (W - width(url, sans(36, 500))) / 2, 600, ease((t - 0.7) / 0.5))
    return frame


def frame_at(t):
    frame = Image.new("RGBA", (W, H), rgb(BG) + (255,))
    if t < STARTS["picker"]:
        frame = intro(frame, t)
    elif t < STARTS["ask"]:
        frame = picker(frame, t - STARTS["picker"])
    elif t < STARTS["close"]:
        n = int((t - STARTS["ask"]) // ASK)
        frame = ask(frame, n, t - STARTS["ask"] - n * ASK)
    elif t < STARTS["brand"]:
        frame = close(frame, t - STARTS["close"])
    elif t < STARTS["brand"] + BRAND:
        frame = brand(frame, t - STARTS["brand"])
    else:
        frame = Image.new("RGBA", (W, H), (0, 0, 0, 255))
    return frame.convert("RGB")


# --- Score: a warm pad, a soft pulse, and a few accents where things land -------------------


def score(rate=44100):
    import numpy as np

    n = int(TOTAL * rate)
    t = np.arange(n) / rate
    out = np.zeros(n)
    chords = [(220.0, 277.18, 329.63), (185.0, 233.08, 277.18), (246.94, 311.13, 369.99), (207.65, 261.63, 311.13)]
    bar = 4 * 60 / 100
    for k in range(int(TOTAL / bar) + 1):
        a, b = int(k * bar * rate), min(n, int((k * bar + bar + 0.4) * rate))
        if a >= n:
            break
        x = np.linspace(0, 1, b - a)
        env = np.minimum(1, x / 0.12) * np.minimum(1, (1 - x) / 0.25)
        tt = t[a:b]
        out[a:b] += 0.11 * env * sum(np.sin(2 * np.pi * f * tt) + 0.25 * np.sin(4 * np.pi * f * tt) for f in chords[k % 4]) / 3

    def ping(at, freq, length=0.4, gain=0.08, decay=8.0):
        a = int(at * rate)
        b = min(n, a + int(length * rate))
        if a < n:
            tt = np.arange(b - a) / rate
            out[a:b] += gain * np.exp(-decay * tt) * np.sin(2 * np.pi * freq * tt)

    for beat in np.arange(0, STARTS["brand"], 60 / 100):
        ping(beat, 55, 0.25, 0.09, 9)
    ping(2.85, 880, 0.9, 0.08, 4)  # MCP highlight
    ping(STARTS["picker"] + 1.35, 1320, 0.2, 0.06, 12)  # click
    for i, (chat, *_rest) in enumerate(ANSWERS):
        start = STARTS["ask"] + i * ASK
        for c in range(0, len(chat["question"]), 2):
            ping(start + 0.2 + c / 32, 2400, 0.03, 0.012, 60)
        typed = start + 0.2 + len(chat["question"]) / 32
        ping(typed + 0.05, 660, 0.25, 0.05, 10)  # send
        ping(typed + 1.1, 990, 0.6, 0.06, 6)  # answer
    for j, f in enumerate((392.0, 493.88, 587.33, 783.99)):
        ping(STARTS["close"] + 2.9 + j * 0.1, f, 2.2, 0.06, 2)
    return out


def main():
    out = Path(sys.argv[1])
    frames = out / "promo-frames"
    frames.mkdir(parents=True, exist_ok=True)
    only = [float(a) for a in sys.argv[2:]]
    if only:
        for t in only:
            frame_at(t).save(frames / f"t{t:06.2f}.png")
        return
    for i in range(round(TOTAL * FPS)):
        frame_at(i / FPS).save(frames / f"{i:04d}.png")
    demo.write_wav(out / "promo-score.wav", score().tolist())
    print(f"{TOTAL:.2f} s")


if __name__ == "__main__":
    main()
