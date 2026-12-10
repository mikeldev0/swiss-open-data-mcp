"""Renders the launch cut for X: hook, the two real conversations, the one-prompt install, end card.

1280x720 at 30 fps with a score; voice.py adds the voice-over and render-x.sh mixes and encodes.
Every value on screen is a recorded result (see make_film.py); the install beat shows the site's
own installer and the status line `claude mcp list` printed in our install test.

Usage: python make_x_film.py <out-dir> [t ...]
"""

import math
import sys
from pathlib import Path

from PIL import Image, ImageDraw

import make_film as demo
from make_film import ACCENT, BG, FAINT, INK, LINE, LIVE, MUTED, PANEL, RAISED, blend, ease, mono, sans

W, H, FPS = 1280, 720, 30
HOOK = 3.8
NOW = 2.35  # when "Now it does." lands, after the first line is spoken
CHAT = demo.DURATION
INSTALL = 5.0
END = 6.6
TOTAL = HOOK + CHAT + INSTALL + END
SITE = "swissdatamcp.ch"
REPO = "github.com/mikeldev0/swiss-open-data-mcp"
AGENTS = ["Claude Code", "OpenCode", "Codex", "Google Antigravity", "VS Code (Copilot)"]
# Lines quoted from installPrompt (src/lib/agents.ts) for Claude Code; "…" marks what is left out.
PROMPT = [
    ("", "Install the Swiss Open Data MCP server in Claude Code and prove it works."),
    ("1.", "Find out what you are running: `claude --version`, `claude mcp list`. …"),
    ("3.", "… Never add a second connection to this server, and leave every"),
    (" ", "other server untouched."),
    ("6.", "Then call the swiss_departures tool with station \"Zürich HB\" …"),
    ("", "Rules: do not install software, change permissions or ask me for credentials."),
]


def centred(draw, y, text, face, fill):
    draw.text(((W - draw.textlength(text, font=face)) / 2, y), text, font=face, fill=fill)


def rise(t, start, length=0.5):
    f = ease((t - start) / length)
    return f, round((1 - f) * 14)


def mark(draw, x, y, size, f, colour=demo.ACCENT):
    """The app icon's mark (src/icons/BrandIcon.astro), rasterised from its SVG."""
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="3 3 19 19" fill="none">'
           f'<path d="M5 17L11 7L16 15H19" stroke="{colour}" stroke-width="2.4" stroke-linecap="round" '
           f'stroke-linejoin="round"/><circle cx="19" cy="15" r="1.8" fill="{colour}"/></svg>')
    demo.paste(draw, demo.svg_image(svg, size), x, y, f)


def hook_frame(t):
    """Your agent doesn't know Switzerland; then it does."""
    frame = Image.new("RGB", (W, H), BG)
    draw = ImageDraw.Draw(frame)
    big = sans(64, 600)
    f, r = rise(t, 0.15)
    gone = ease((t - (NOW - 0.2)) / 0.3)
    if gone < 1:
        centred(draw, 270 + r, "Your AI agent doesn't", big, blend(BG, INK, f * (1 - gone)))
        centred(draw, 350 + r, "know Switzerland.", big, blend(BG, INK, f * (1 - gone)))
    f, r = rise(t, NOW)
    if f > 0:
        centred(draw, 310 + r, "Now it does.", sans(84, 650), blend(BG, ACCENT, f))
    return frame


def chat_frame(t):
    shot = demo.render_frame(t)
    frame = Image.new("RGB", (W, H), BG)
    frame.paste(shot, ((W - demo.W) // 2, (H - demo.H) // 2))
    return frame


def install_frame(t):
    """Pick an agent, copy one prompt, and the server shows up connected."""
    frame = Image.new("RGB", (W, H), BG)
    draw = ImageDraw.Draw(frame)
    f, r = rise(t, 0.0)
    centred(draw, 40 + r, "Paste one prompt. No API key.", sans(46, 600), blend(BG, INK, f))

    x, y, width = 200, 130, 880
    draw.rounded_rectangle([x, y, x + width, y + 420], radius=18, fill=PANEL, outline=LINE)
    draw.text((x + 28, y + 24), "Choose your agent", font=sans(19, 600), fill=INK)
    cx = x + 28
    for i, name in enumerate(AGENTS):
        face = sans(17)
        w = draw.textlength(name, font=face) + 28
        on = i == 0 and t > 0.6
        draw.rounded_rectangle([cx, y + 64, cx + w, y + 100], radius=18,
                               fill=INK if on else PANEL, outline=INK if on else LINE)
        draw.text((cx + 14, y + 72), name, font=face, fill=BG if on else MUTED)
        cx += w + 10
    draw.line([x, y + 124, x + width, y + 124], fill=LINE)

    copied = t > 2.0
    pressed = 1.85 < t < 2.0
    label = "Copied" if copied else "Copy install prompt"
    face = sans(18, 600)
    bw = draw.textlength(label, font=face) + 56
    bx, by = x + width - bw - 24, y + 144
    draw.rounded_rectangle([bx, by + pressed, bx + bw, by + 44 + pressed], radius=9, fill=INK)
    if copied:
        draw.line([(bx + 18, by + 23), (bx + 24, by + 29), (bx + 34, by + 16)], fill=LIVE, width=3)
    else:
        draw.rounded_rectangle([bx + 17, by + 15, bx + 29, by + 29], radius=2, outline=BG, width=2)
    draw.text((bx + 42, by + 11 + pressed), label, font=face, fill=BG)
    draw.text((x + 28, y + 152), "It checks its own setup, adds one", font=sans(17), fill=MUTED)
    draw.text((x + 28, y + 176), "connection and makes a test call.", font=sans(17), fill=MUTED)

    # The prompt itself is on screen before it is copied, so the viewer reads what gets pasted.
    shell = mono(16)
    draw.rounded_rectangle([x + 24, y + 222, x + width - 24, y + 396], radius=10, fill=BG, outline=LINE)
    for n, (step, text) in enumerate(PROMPT):
        f, r = rise(t, 0.6 + n * 0.14, 0.3)
        if f <= 0:
            continue
        ly = y + 238 + n * 25
        if step:
            draw.text((x + 44, ly), step, font=shell, fill=blend(BG, ACCENT, f))
        weight = INK if n == 0 else MUTED
        draw.text((x + 44 + (28 if step else 0), ly), text, font=mono(16, 500 if n == 0 else 400),
                  fill=blend(BG, weight, f))

    # Then the agent's own check after the install, as `claude mcp list` printed it in our test.
    shell = mono(18)
    f, r = rise(t, 2.5, 0.35)
    if f > 0:
        ty = y + 440 + r
        draw.rounded_rectangle([x, ty, x + width, ty + 92], radius=14, fill=blend(BG, PANEL, f),
                               outline=blend(BG, LINE, f))
        draw.text((x + 28, ty + 16), "$ claude mcp list", font=shell, fill=blend(BG, MUTED, f))
    f, _ = rise(t, 3.1, 0.35)
    if f > 0:
        line = "swiss-open-data: https://swissdatamcp.ch/mcp (HTTP) - "
        draw.text((x + 28, ty + 50), line, font=shell, fill=blend(BG, INK, f))
        lx = x + 28 + draw.textlength(line, font=shell)
        draw.text((lx, ty + 50), "Connected", font=shell, fill=blend(BG, LIVE, f))

    f, r = rise(t, 3.6)
    if f > 0:
        centred(draw, 680 + r, "Claude Code · OpenCode · Codex · Antigravity · VS Code · Cursor · and more",
                sans(19), blend(BG, FAINT, f))
    return frame


def end_frame(t):
    frame = Image.new("RGB", (W, H), BG)
    draw = ImageDraw.Draw(frame)
    f, r = rise(t, 0.0)
    if f > 0:
        mark(draw, W / 2 - 40, 140 + r, 80, f)
    f, r = rise(t, 0.25)
    centred(draw, 260 + r, "Swiss public data for your agent.", sans(54, 600), blend(BG, INK, f))
    f, r = rise(t, 0.7)
    centred(draw, 345 + r, "Timetables · places · local services · statistics · open data",
            sans(22), blend(BG, MUTED, f))
    f, r = rise(t, 1.1)
    centred(draw, 395 + r, "Read-only · No API key · Open source, MIT", sans(22), blend(BG, MUTED, f))
    f, r = rise(t, 1.6)
    centred(draw, 470 + r, SITE, sans(48, 650), blend(BG, ACCENT, f))
    f, r = rise(t, 2.0)
    centred(draw, 545 + r, REPO, mono(18), blend(BG, FAINT, f))
    return frame


def frame_at(t):
    if t < HOOK:
        return hook_frame(t)
    if t < HOOK + CHAT:
        return chat_frame(t - HOOK)
    if t < HOOK + CHAT + INSTALL:
        return install_frame(t - HOOK - CHAT)
    return end_frame(t - HOOK - CHAT - INSTALL)


# Score: a soft four-chord pad on a slow pulse, under the conversation's own sounds.
BPM = 96
CHORDS = [(220.0, 261.63, 329.63), (174.61, 220.0, 261.63), (261.63, 329.63, 392.0), (196.0, 246.94, 293.66)]


def pad(samples, start, freqs, length, gain, rate=44100):
    begin = int(start * rate)
    for i in range(int(length * rate)):
        if begin + i >= len(samples):
            break
        x = i / (length * rate)
        env = min(1.0, x / 0.15) * min(1.0, (1 - x) / 0.25)
        t = i / rate
        samples[begin + i] += gain * env * sum(
            math.sin(2 * math.pi * f * t) + 0.3 * math.sin(2 * math.pi * f * 2.003 * t) for f in freqs
        ) / len(freqs)


def score_samples(rate=44100):
    samples = [0.0] * int(TOTAL * rate)
    bar = 4 * 60 / BPM
    n = 0
    while n * bar < TOTAL:
        pad(samples, n * bar, CHORDS[n % 4], bar + 0.4, 0.05)
        n += 1
    beat = 60 / BPM
    k = 0
    while k * beat < TOTAL - END:
        demo.tone(samples, k * beat, 55, 0.25, 0.10, decay=9)
        k += 1
    demo.tone(samples, NOW, 880, 0.9, 0.08)  # "Now it does."
    offset = int(HOOK * rate)
    for i, value in enumerate(demo.score_samples(rate)):
        if offset + i < len(samples):
            samples[offset + i] += value * 0.6
    install = HOOK + CHAT
    demo.tone(samples, install + 1.5, 1320, 0.15, 0.06, decay=10)  # copy click
    for j, f in enumerate((523.25, 659.25, 783.99)):
        demo.tone(samples, install + 3.0 + j * 0.06, f, 1.0, 0.05)  # connected
    for j, f in enumerate((392.0, 493.88, 587.33, 783.99)):
        demo.tone(samples, TOTAL - END + j * 0.12, f, 2.4, 0.06)
    return samples


def main():
    out = Path(sys.argv[1])
    frames = out / "x-frames"
    frames.mkdir(parents=True, exist_ok=True)
    only = [float(a) for a in sys.argv[2:]]
    times = only or [i / FPS for i in range(int(TOTAL * FPS))]
    for i, t in enumerate(times):
        frame_at(t).save(frames / (f"t{t:05.2f}.png" if only else f"{i:04d}.png"))
    if not only:
        demo.write_wav(out / "x-score.wav", score_samples())


if __name__ == "__main__":
    main()
