"""Build the Argus explainer-film Bloodshot project.

Rendered output is kept outside the repository for review and upload. Run from
any directory; the project JSON and relative assets resolve beside this file.
"""
import json
import logging
import math
from pathlib import Path
from typing import Any, Sequence

LOGGER = logging.getLogger(__name__)
logging.basicConfig(level=logging.INFO, format="%(message)s")

W, H = 1920, 1080
FPS = 60
FRAMES = 4740  # 79 seconds
BG = "#07131B"
PANEL = "#0D2635"
PANEL2 = "#123245"
PANEL3 = "#102A39"
LINE = "#244656"
CYAN = "#72D3E8"
CYAN2 = "#9AEBFA"
WHITE = "#F4FAFC"
MUTED = "#9CB6C4"
DIM = "#628494"

def keys(pairs: Sequence[tuple[int, float | int]], ease: str = "smooth") -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for i, (t, v) in enumerate(pairs):
        k = {"at": t, "value": v}
        if i < len(pairs) - 1:
            k["ease"] = ease
        out.append(k)
    return out

def scene_op(dur: int, fin: int = 20, fout: int = 20, peak: float = 1.0) -> list[dict[str, Any]]:
    return keys([(0, 0), (fin, peak), (dur - fout - 1, peak), (dur - 1, 0)], "smooth")

def circle(cx: float, cy: float, r: float) -> list[list[Any]]:
    k = 0.5522847498307936 * r
    return [["M", cx + r, cy],
            ["C", cx + r, cy + k, cx + k, cy + r, cx, cy + r],
            ["C", cx - k, cy + r, cx - r, cy + k, cx - r, cy],
            ["C", cx - r, cy - k, cx - k, cy - r, cx, cy - r],
            ["C", cx + k, cy - r, cx + r, cy - k, cx + r, cy]]

media = {"bg": {"type": "solid", "color": BG}}
clips = []
next_track = 0

def add_clip(id: str, src: str, at: int, dur: int, rect: Sequence[float],
             transform: dict[str, Any] | None = None,
             effects: list[dict[str, Any]] | None = None, in_: int = 0) -> None:
    global next_track
    rect = [int(v) // 2 * 2 for v in rect]
    c: dict[str, Any] = {"id": id, "src": src, "track": next_track, "at": at, "in": in_, "duration": dur, "rect": rect}
    if transform:
        c["transform"] = transform
    if effects:
        c["effects"] = effects
    clips.append(c)
    next_track += 1

def text(id: str, text_: str, size: int, color: str, font: str = "ArialMT", align: str = "left",
         line_height: int | None = None, weight: str | None = None) -> None:
    m: dict[str, Any] = {"type": "text", "text": text_, "size": size, "color": color, "font": font, "align": align}
    if line_height:
        m["line_height"] = line_height
    if weight and font in ("system", "mono", "tabular"):
        m["weight"] = weight
    media[id] = m

def solid(id: str, color: str, radius: int = 0) -> None:
    media[id] = {"type": "solid", "color": color, "radius": radius}

def path(id: str, viewbox: list[int], commands: list[list[Any]], stroke: str, width: int,
         trim_end: list[dict[str, Any]] | None = None,
         trim_start: list[dict[str, Any]] | None = None, fill: str | None = None) -> None:
    m: dict[str, Any] = {"type": "path", "viewbox": viewbox, "commands": commands, "stroke": stroke, "stroke_width": width}
    if trim_end is not None:
        m["trim_end"] = trim_end
    if trim_start is not None:
        m["trim_start"] = trim_start
    if fill:
        m["fill"] = fill
    media[id] = m

def scene_text(id: str, text_: str, size: int, color: str, font: str, at: int, dur: int,
               rect: Sequence[float], align: str = "left", line_height: int | None = None,
               ty: int = 16, fin: int = 20, fout: int = 20, peak: float = 1.0) -> None:
    text(id, text_, size, color, font, align=align, line_height=line_height)
    add_clip(id, id, at, dur, rect, transform={
        "opacity": scene_op(dur, fin, fout, peak),
        "ty": keys([(0, ty), (fin + 6, 0)], "smooth")
    })

def scene_solid(id: str, color: str, radius: int, at: int, dur: int, rect: Sequence[float],
                ty: int = 18, fin: int = 20, fout: int = 20, peak: float = 1.0,
                extra: dict[str, Any] | None = None) -> None:
    solid(id, color, radius)
    tr: dict[str, Any] = {"opacity": scene_op(dur, fin, fout, peak), "ty": keys([(0, ty), (fin + 6, 0)], "smooth")}
    if extra:
        tr.update(extra)
    add_clip(id, id, at, dur, rect, transform=tr)

def label(id: str, text_: str, size: int, color: str, at: int, dur: int, rect: Sequence[float],
          align: str = "left", ty: int = 12, fin: int = 18, fout: int = 18) -> None:
    scene_text(id, text_, size, color, "Menlo-Regular", at, dur, rect, align=align, ty=ty, fin=fin, fout=fout)

def panel(id: str, color: str, radius: int, at: int, dur: int, rect: Sequence[float],
          ty: int = 0, fin: int = 18, fout: int = 18, peak: float = 1.0,
          extra: dict[str, Any] | None = None) -> None:
    scene_solid(id, color, radius, at, dur, rect, ty=ty, fin=fin, fout=fout, peak=peak, extra=extra)

def grid(prefix: str, x: int, y: int, cols: int, rows: int, cell: int, gap: int, at: int, dur: int,
         base: str = "#1C4254", wave: bool = True, wave_start: int = 100, wave_step: int = 34,
         wave_span: int = 64, peak: float = 0.62) -> None:
    # Static cells
    for r in range(rows):
        for c in range(cols):
            cid = f"{prefix}_c_{r}_{c}"
            solid(cid, base, 4)
            add_clip(cid, cid, at, dur, [x + c * (cell + gap), y + r * (cell + gap), cell, cell],
                     transform={"opacity": scene_op(dur, 16, 18)})
    # Wave highlights: one bar per row sweeping the row's cells.
    if wave:
        ww = cols * cell + (cols - 1) * gap
        for r in range(rows):
            wid = f"{prefix}_w_{r}"
            solid(wid, CYAN, 4)
            t0 = wave_start + r * wave_step
            op = keys([
                (0, 0),
                (max(0, t0 - 2), 0),
                (t0 + wave_span // 2, peak),
                (t0 + wave_span, 0),
                (dur - 1, 0),
            ], "smooth")
            add_clip(wid, wid, at, dur, [x, y + r * (cell + gap) + 1, ww, cell - 2], transform={"opacity": op})

# ---------- background ----------
add_clip("bg", "bg", 0, FRAMES, [0, 0, W, H], transform={"opacity": keys([(0, 0.2), (30, 1)], "smooth")})
media["wash"] = {"type": "gradient", "from": "#103447AA", "to": "#07131B00", "angle": 22}
add_clip("wash", "wash", 0, FRAMES, [0, 0, W, H], transform={"opacity": keys([(0, 0), (36, 1)], "smooth")})
media["vignette"] = {"type": "gradient", "from": "#07131B00", "to": "#020A10CC", "angle": 90}
add_clip("vignette", "vignette", 0, FRAMES, [0, 0, W, H])

# ---------- persistent chrome ----------
solid("chrome_line", LINE, 0)
add_clip("top_rule", "chrome_line", 0, FRAMES, [120, 108, 1680, 2], transform={"opacity": keys([(0, 0), (36, 0.9)], "smooth")})
add_clip("bottom_rule", "chrome_line", 0, FRAMES, [120, 986, 1680, 2], transform={"opacity": keys([(0, 0), (36, 0.9)], "smooth")})

solid("progress", CYAN, 0)
add_clip("progress", "progress", 0, FRAMES, [120, 107, 180, 3], transform={
    "opacity": keys([(0, 0), (40, 0.8)], "smooth"),
    "tx": keys([(0, 0), (FRAMES - 1, 1500)], "linear"),
})

text("eyebrow", "ARGUS / EXPLAINER", 20, CYAN, "Menlo-Regular")
add_clip("eyebrow", "eyebrow", 0, FRAMES, [120, 62, 700, 32], transform={"opacity": keys([(0, 0), (24, 1)], "smooth")})

text("topright", "VISION-MODEL E2E / SELF-HOSTED", 16, MUTED, "Menlo-Regular", align="right")
add_clip("topright", "topright", 0, FRAMES, [1170, 64, 630, 28], transform={"opacity": keys([(0, 0), (24, 0.95)], "smooth")})

text("footer_l", "DUKETOPCEO / ARGUS", 14, DIM, "Menlo-Regular")
add_clip("footer_l", "footer_l", 0, FRAMES, [120, 1000, 520, 24], transform={"opacity": keys([(0, 0), (24, 0.95)], "smooth")})

text("footer_r", "MEASURED 2026-09-30 / DOCS/EVALS", 14, DIM, "Menlo-Regular", align="right")
add_clip("footer_r", "footer_r", 0, FRAMES, [1120, 1000, 680, 24], transform={"opacity": keys([(0, 0), (24, 0.95)], "smooth")})

# =========================================================
# SCENE 1 - INTRO (0..780)
# =========================================================
A, D = 0, 780
label("s1_label", "HOW IT WORKS", 20, CYAN, A, D, [120, 200, 700, 30], ty=10)
scene_text("s1_title", "HOW ARGUS\nWORKS", 106, WHITE, "Arial-BoldMT", A, D, [120, 255, 1120, 240],
           line_height=116, ty=26, fin=24)
scene_text("s1_sub", "Record once.\nFingerprint every page.\nReplay free.", 42, MUTED, "ArialMT", A, D,
           [120, 535, 1000, 190], line_height=56, ty=20, fin=28)

# Browser + fingerprint scanner motif
panel("s1_browser", PANEL, 18, A, D, [1270, 230, 530, 540], ty=26, fin=24, fout=22)
panel("s1_browser_bar", PANEL2, 12, A, D, [1290, 252, 490, 48], ty=26, fin=28, fout=22)
for i, col in enumerate(["#5FAFC1", "#3F7C8F", "#285567"]):
    solid(f"s1_dot{i}", col, 6)
    add_clip(f"s1_dot{i}", f"s1_dot{i}", A, D, [1310 + i * 22, 270, 12, 12],
             transform={"opacity": scene_op(D, 24, 22), "ty": keys([(0, 26), (30, 0)], "smooth")})
panel("s1_url", "#0A1D29", 8, A, D, [1378, 262, 376, 28], ty=26, fin=30, fout=22, peak=0.95)

# Page wireframe lines
for i, (xx, yy, ww) in enumerate([(1310, 336, 210), (1310, 366, 160), (1310, 396, 190)]):
    solid(f"s1_line{i}", "#2A5061", 4)
    add_clip(f"s1_line{i}", f"s1_line{i}", A, D, [xx, yy, ww, 12],
             transform={"opacity": scene_op(D, 28 + i * 2, 22), "ty": keys([(0, 26), (34 + i * 3, 0)], "smooth")})
panel("s1_page_card", PANEL2, 10, A, D, [1310, 444, 238, 138], ty=26, fin=34, fout=22)
panel("s1_button", CYAN, 8, A, D, [1310, 620, 152, 44], ty=26, fin=38, fout=22, peak=0.95)

# Fingerprint grid inside browser (one image, one moving scan row)
media["s1_fp_grid"] = "assets/fingerprint_5x7.png"
add_clip("s1_fp_grid", "s1_fp_grid", A, D, [1584, 336, 140, 200], transform={
    "opacity": scene_op(D, 30, 22),
    "ty": keys([(0, 20), (38, 0)], "smooth"),
})
solid("s1_scanbar", CYAN, 4)
add_clip("s1_scanbar", "s1_scanbar", A, D, [1578, 334, 152, 16], transform={
    "opacity": keys([(0, 0), (56, 0), (80, 0.85), (320, 0.85), (356, 0), (D - 1, 0)], "smooth"),
    "ty": keys([(0, 0), (56, 0), (340, 184), (D - 1, 184)], "linear"),
})
label("s1_fp_label", "FINGERPRINT", 14, CYAN, A, D, [1576, 566, 180, 24], ty=0, fin=34, fout=22)
label("s1_web_label", "PAGE", 14, MUTED, A, D, [1310, 688, 150, 24], ty=0, fin=40, fout=22)

# =========================================================
# SCENE 2 - PROBLEM (780..1500)
# =========================================================
A, D = 780, 720
label("s2_label", "01 / THE PROBLEM", 20, CYAN, A, D, [120, 200, 800, 30], ty=10)
scene_text("s2_title", "Every run pays\nthe model.", 86, WHITE, "Arial-BoldMT", A, D, [120, 255, 1020, 210],
           line_height=96, ty=24)
scene_text("s2_sub", "Even when nothing changed.", 44, MUTED, "ArialMT", A, D, [120, 480, 1000, 62], ty=18, fin=26)
scene_text("s2_bullets", "01   Flaky end-to-end tests\n02   Model calls on every run\n03   No price per run", 26, MUTED,
           "Menlo-Regular", A, D, [120, 610, 900, 170], line_height=54, ty=20, fin=30)

# Right stack of three runs hitting the same page
panel("s2_panel", PANEL, 20, A, D, [1180, 270, 620, 590], ty=24, fin=24)
labels = ["RUN 01", "RUN 02", "RUN 03"]
for i, lab in enumerate(labels):
    yy = 330 + i * 132
    panel(f"s2_row{i}", PANEL2, 12, A, D, [1210, yy, 560, 94], ty=24, fin=28 + i * 6, fout=22)
    label(f"s2_run{i}", lab, 16, CYAN, A, D, [1236, yy + 22, 130, 24], ty=0, fin=34 + i * 6, fout=22)
    # Mini page
    panel(f"s2_page{i}", "#0B202D", 8, A, D, [1372, yy + 20, 190, 54], ty=0, fin=36 + i * 6, fout=22)
    solid(f"s2_bar{i}", "#2A5061", 3)
    add_clip(f"s2_bar{i}", f"s2_bar{i}", A, D, [1388, yy + 36, 96, 8],
             transform={"opacity": scene_op(D, 40 + i * 6, 22)})
    label(f"s2_call{i}", "VISION CALL", 15, WHITE, A, D, [1590, yy + 34, 160, 24], ty=0, fin=40 + i * 6, fout=22)
    # Pulse that fires on each identical run
    solid(f"s2_pulse{i}", CYAN2, 7)
    add_clip(f"s2_pulse{i}", f"s2_pulse{i}", A, D, [1568, yy + 39, 14, 14], transform={
        "opacity": keys([
            (0, 0), (72 + i * 92, 0), (82 + i * 92, 0.95), (124 + i * 92, 0.75), (150 + i * 92, 0), (D - 1, 0)
        ], "smooth"),
        "ty": keys([(0, 0), (72 + i * 92, 0), (82 + i * 92, -4), (96 + i * 92, 0), (D - 1, 0)], "smooth"),
        "scale_x": keys([(0, 0.5), (82 + i * 92, 1.35), (126 + i * 92, 0.6), (D - 1, 0.6)], "smooth"),
        "scale_y": keys([(0, 0.5), (82 + i * 92, 1.35), (126 + i * 92, 0.6), (D - 1, 0.6)], "smooth"),
    })
label("s2_under", "SAME PAGE / SAME BILL", 18, MUTED, A, D, [1210, 756, 560, 30], align="center", ty=0, fin=48, fout=22)
label("s2_under2", "ILLUSTRATIVE FLOW", 14, DIM, A, D, [1210, 800, 560, 24], align="center", ty=0, fin=54, fout=22)

# =========================================================
# SCENE 3 - THE LOOP (1500..2400)
# =========================================================
A, D = 1500, 900
label("s3_label", "02 / THE LOOP", 20, CYAN, A, D, [120, 196, 800, 30], ty=10)
scene_text("s3_title", "Record once. Fingerprint. Replay.", 60, WHITE, "Arial-BoldMT", A, D, [120, 238, 1640, 76], ty=20, fin=22)

# Connector rail and travelling markers
solid("s3_rail", "#23475A", 0)
add_clip("s3_rail", "s3_rail", A, D, [150, 356, 1520, 3], transform={"opacity": scene_op(D, 24, 20, 0.9)})
solid("s3_marker", CYAN2, 4)
for i in range(3):
    m_at = A + 40 + i * 260
    m_dur = 280
    add_clip(f"s3_marker{i}", "s3_marker", m_at, m_dur, [150, 352, 10, 10], transform={
        "opacity": keys([(0, 0), (20, 1), (m_dur - 24, 1), (m_dur - 1, 0)], "smooth"),
        "tx": keys([(0, 0), (m_dur - 1, 1520)], "linear"),
    })

pxs = [150, 690, 1230]
# base panels
for i, x in enumerate(pxs):
    panel(f"s3_panel{i}", PANEL, 18, A, D, [x, 410, 440, 340], ty=20, fin=24 + i * 6, fout=20)
    # active wash overlays
    op_ranges = [(90 + i * 250, 90 + i * 250 + 230)]
    op_keys = [(0, 0)]
    for s, e in op_ranges:
        op_keys += [(max(0, s - 20), 0), (s + 20, 0.82), (e - 20, 0.82), (min(D - 1, e), 0)]
    op_keys += [(D - 1, 0)]
    solid(f"s3_glow{i}", "#124963", 18)
    add_clip(f"s3_glow{i}", f"s3_glow{i}", A, D, [x, 410, 440, 340], transform={"opacity": keys(op_keys, "smooth")})

# Stage header labels
stage_titles = ["01  RECORD", "02  FINGERPRINT", "03  REPLAY"]
stage_foot = ["BROWSER FLOW", "PER-PAGE SIGNATURE", "CACHE FIRST"]
for i, x in enumerate(pxs):
    label(f"s3_stage{i}", stage_titles[i], 22, CYAN, A, D, [x, 424, 392, 30], ty=0, fin=26 + i * 6, fout=20)
    label(f"s3_foot{i}", stage_foot[i], 14, MUTED, A, D, [x + 56, 706, 328, 24], ty=0, fin=40 + i * 6, fout=20)

# Stage 1 mini browser with cursor path
x0 = pxs[0] + 56
panel("s3_browser", "#0B202D", 10, A, D, [x0, 478, 328, 190], ty=0, fin=30, fout=20)
panel("s3_browser_top", "#163B4D", 10, A, D, [x0, 478, 328, 28], ty=0, fin=32, fout=20)
for i in range(3):
    solid(f"s3_bdot{i}", "#4E8FA3", 4)
    add_clip(f"s3_bdot{i}", f"s3_bdot{i}", A, D, [x0 + 14 + i * 14, 488, 8, 8], transform={"opacity": scene_op(D, 36, 20)})
for i, (dx, dy, ww) in enumerate([(28, 58, 118), (28, 82, 88), (28, 106, 104)]):
    solid(f"s3_bline{i}", "#2A5061", 3)
    add_clip(f"s3_bline{i}", f"s3_bline{i}", A, D, [x0 + dx, 478 + dy, ww, 8], transform={"opacity": scene_op(D, 38 + i * 2, 20)})
panel("s3_bbtn", CYAN, 6, A, D, [x0 + 28, 602, 98, 34], ty=0, fin=40, fout=20, peak=0.9)
# cursor dot
solid("s3_cursor", WHITE, 6)
add_clip("s3_cursor", "s3_cursor", A, D, [x0 + 148, 520, 12, 12], transform={
    "opacity": keys([(0, 0), (50, 0), (72, 1), (470, 1), (520, 0), (D - 1, 0)], "smooth"),
    "tx": keys([(0, 0), (90, 0), (190, -44), (310, -48), (380, -48), (D - 1, -48)], "smooth"),
    "ty": keys([(0, 0), (90, 0), (190, 42), (310, 60), (380, 60), (D - 1, 60)], "smooth"),
})
solid("s3_click", "#72D3E866", 18)
add_clip("s3_click", "s3_click", A, D, [x0 + 68, 592, 36, 36], transform={
    "opacity": keys([(0, 0), (296, 0), (312, 0.95), (350, 0), (D - 1, 0)], "smooth"),
    "scale_x": keys([(0, 0.5), (296, 0.5), (312, 1.1), (350, 1.65), (D - 1, 1.65)], "smooth"),
    "scale_y": keys([(0, 0.5), (296, 0.5), (312, 1.1), (350, 1.65), (D - 1, 1.65)], "smooth"),
})

# Stage 2 fingerprint grid (single image and moving scanner)
x1 = pxs[1] + 120
media["s3_fp_grid"] = "assets/fingerprint_6x5.png"
add_clip("s3_fp_grid", "s3_fp_grid", A, D, [x1, 502, 170, 140], transform={"opacity": scene_op(D, 32, 20)})
solid("s3_scan", CYAN, 4)
add_clip("s3_scan", "s3_scan", A, D, [x1 - 5, 498, 180, 16], transform={
    "opacity": keys([(0, 0), (174, 0), (198, 0.85), (450, 0.85), (486, 0), (D - 1, 0)], "smooth"),
    "ty": keys([(0, 0), (174, 0), (470, 124), (D - 1, 124)], "linear"),
})

# Stage 3 replay result
x2 = pxs[2]
scene_text("s3_zero", "$0.0000", 48, WHITE, "Arial-BoldMT", A, D, [x2 + 56, 510, 328, 62], align="center", ty=12, fin=38, fout=20)
label("s3_calls", "0 VISION CALLS", 18, CYAN, A, D, [x2 + 56, 584, 328, 28], align="center", ty=8, fin=48, fout=20)
label("s3_pass", "3 / 3 PASS", 16, MUTED, A, D, [x2 + 56, 624, 328, 26], align="center", ty=8, fin=58, fout=20)

scene_text("s3_caption", "A replay that matches the recorded page makes no model call and costs $0.", 34, WHITE, "ArialMT",
           A, D, [150, 800, 1620, 58], align="center", ty=16, fin=34)
label("s3_source", "SOURCE / ARGUS README / COST", 15, DIM, A, D, [150, 862, 1620, 24], align="center", ty=0, fin=44)

# =========================================================
# SCENE 4 - MEASURED PROOF (2400..3060)
# =========================================================
A, D = 2400, 660
label("s4_label", "03 / MEASURED PROOF", 20, CYAN, A, D, [120, 196, 900, 30], ty=10)
scene_text("s4_title", "Cold: $0.0014.\nWarm: 0 vision calls.", 68, WHITE, "Arial-BoldMT", A, D, [120, 240, 930, 190],
           line_height=82, ty=22)
scene_text("s4_body", "gemini-2.5-flash-lite on the 3-task fixture.\nCold: 3/3 pass, 6 vision calls. Warm: 3/3 pass, 0 vision calls.",
           28, MUTED, "ArialMT", A, D, [120, 462, 890, 120], line_height=40, ty=18, fin=28)

# Cold / warm cards
card_data = [
    ("s4_cold", 120, "COLD RUN", "$0.0014", "3/3 PASS / 6 CALLS", A + 50),
    ("s4_warm", 524, "WARM REPLAY", "$0.0000", "3/3 PASS / 0 CALLS", A + 96),
]
for cid, cx, lab, val, sub, cat in card_data:
    d = D - (cat - A)
    panel(cid, PANEL, 18, cat, d, [cx, 652, 396, 190], ty=22, fin=24, fout=20)
    label(cid + "_lab", lab, 16, CYAN, cat, d, [cx + 26, 674, 344, 24], ty=0, fin=30, fout=20)
    text(cid + "_val", val, 52, WHITE, "Arial-BoldMT")
    add_clip(cid + "_val", cid + "_val", cat, d, [cx + 26, 706, 344, 66], transform={
        "opacity": scene_op(d, 30, 20), "ty": keys([(0, 22), (32, 0)], "smooth")})
    label(cid + "_sub", sub, 16, MUTED, cat, d, [cx + 26, 786, 344, 26], ty=0, fin=38, fout=20)

label("s4_source", "SOURCE: DOCS/EVALS/2026-09-30.MD / MEASURED 2026-09-30", 14, DIM, A, D, [120, 880, 900, 26], ty=0, fin=54)

# Real PR review surface screenshot
panel("s4_img_panel", PANEL, 22, A, D, [1080, 210, 730, 738], ty=22, fin=26, fout=20)
label("s4_img_label", "REAL PR SURFACE / SEPARATE REVIEW RUN", 15, CYAN, A, D, [1110, 236, 670, 26], ty=0, fin=34, fout=20)
media["review_shot"] = "assets/argus-review-comment.png"
img_d = D
add_clip("s4_review_shot", "review_shot", A, img_d, [1105, 282, 680, 554], transform={
    "opacity": scene_op(img_d, 34, 20), "ty": keys([(0, 22), (42, 0)], "smooth")})
scene_text("s4_caption", "A separate review run: 3 findings, $0.000739.\nSource: docs/assets/hero-dark.png", 18, MUTED, "ArialMT",
           A, D, [1110, 856, 670, 64], line_height=25, ty=12, fin=44)

# =========================================================
# SCENE 5 - CACHE HIT FOOTAGE (3060..3660)
# =========================================================
A, D = 3060, 600
label("s5_label", "04 / REPLAY FROM CACHE", 20, CYAN, A, D, [120, 196, 900, 30], ty=10)
scene_text("s5_title", "A cache hit costs nothing.", 62, WHITE, "Arial-BoldMT", A, D, [120, 238, 1500, 78], ty=20)
scene_text("s5_sub", "The recorded checkout flow replays with no API key set.", 32, MUTED, "ArialMT", A, D,
           [120, 328, 1500, 48], ty=16, fin=26)

panel("s5_frame", PANEL, 20, A, D, [280, 430, 1360, 510], ty=22, fin=22, fout=18)
label("s5_frame_label", "ARGUS-REVIEWER RUN / RECORDED TERMINAL CAST", 14, CYAN, A, D, [310, 450, 1280, 24], ty=0, fin=30)
media["cache_cast"] = "assets/argus-cache-hit-60.mp4"
add_clip("s5_video", "cache_cast", A, D, [310, 494, 1300, 402], transform={
    "opacity": keys([(0, 0), (24, 1), (D - 34, 1), (D - 1, 0)], "smooth")})
label("s5_source", "SOURCE / ARGUS README / DOCS/ASSETS/DEMO/RUN-CACHE-HIT.GIF", 14, DIM, A, D,
      [310, 912, 1280, 24], ty=0, fin=46)

# =========================================================
# SCENE 6 - THE RULE (3660..4200)
# =========================================================
A, D = 3660, 540
label("s6_label", "05 / THE RULE", 20, CYAN, A, D, [120, 196, 900, 30], ty=10)
scene_text("s6_title", "Reproduce before blocking.", 72, WHITE, "Arial-BoldMT", A, D, [120, 238, 1650, 88], ty=22)
scene_text("s6_body", "Argus requests changes only for findings it reproduced in a sandbox; anything merely suspected stays advisory.",
           30, MUTED, "ArialMT", A, D, [120, 344, 1640, 82], line_height=43, ty=16, fin=28)

# Reproduced panel
panel("s6_left", "#0C3245", 20, A, D, [150, 470, 760, 332], ty=22, fin=26)
label("s6_left_label", "REPRODUCED", 18, CYAN, A, D, [190, 500, 480, 28], ty=0, fin=32)
scene_text("s6_left_title", "Request changes", 46, WHITE, "Arial-BoldMT", A, D, [190, 548, 620, 60], ty=16, fin=34)
scene_text("s6_left_body", "A finding that fails on head and passes on base\nis stamped reproduced.", 27, MUTED, "ArialMT",
           A, D, [190, 634, 680, 100], line_height=38, ty=14, fin=40)

# Reproduced stamp icon
path("s6_check_circle", [100, 100], circle(50, 50, 34), CYAN, 5, trim_end=keys([(0, 0), (48, 100)], "smooth"))
add_clip("s6_check_circle", "s6_check_circle", A + 30, D - 30, [812, 500, 68, 68], transform={"opacity": scene_op(D - 30, 18, 18)})
path("s6_check_tick", [100, 100], [["M", 32, 52], ["L", 45, 65], ["L", 70, 38]], CYAN2, 6,
     trim_end=keys([(0, 0), (42, 100)], "smooth"))
add_clip("s6_check_tick", "s6_check_tick", A + 62, D - 62, [812, 500, 68, 68], transform={"opacity": scene_op(D - 62, 18, 18)})

# Suspected panel
panel("s6_right", PANEL, 20, A, D, [1010, 470, 760, 332], ty=22, fin=34)
label("s6_right_label", "SUSPECTED", 18, MUTED, A, D, [1050, 500, 480, 28], ty=0, fin=40)
scene_text("s6_right_title", "Advisory", 46, WHITE, "Arial-BoldMT", A, D, [1050, 548, 620, 60], ty=16, fin=42)
scene_text("s6_right_body", "Anything merely suspected stays advisory.\nBlocking on every model suspicion trains a team\nto ignore the bot.",
           27, MUTED, "ArialMT", A, D, [1050, 628, 680, 116], line_height=37, ty=14, fin=48)

# Open ring icon
path("s6_hollow", [100, 100], circle(50, 50, 34), "#5B8598", 4, trim_end=keys([(0, 0), (44, 100)], "smooth"))
add_clip("s6_hollow", "s6_hollow", A + 46, D - 46, [1668, 500, 68, 68], transform={"opacity": scene_op(D - 46, 18, 18)})

label("s6_foot", "THE VERDICT IS WORTH READING BECAUSE IT IS REPRODUCED.", 15, DIM, A, D,
      [150, 842, 1600, 26], align="center", ty=0, fin=66)

# =========================================================
# SCENE 7 - CLOSE (4200..4740)
# =========================================================
A, D = 4200, 540
label("s7_label", "ARGUS / VISION-MODEL E2E", 20, CYAN, A, D, [120, 224, 900, 30], ty=10)
scene_text("s7_title", "CACHE HIT.\nZERO VISION CALLS.", 86, WHITE, "Arial-BoldMT", A, D, [120, 276, 1040, 220],
           line_height=98, ty=24)
scene_text("s7_sub", "Record once. Replay free. Heal only on drift.", 34, MUTED, "ArialMT", A, D, [120, 536, 1020, 52], ty=16, fin=30)

panel("s7_cmd", PANEL, 16, A, D, [120, 632, 940, 154], ty=18, fin=32)
label("s7_cmd1", "$ npm i -D argus-reviewer-e2e", 22, CYAN, A, D, [152, 658, 876, 30], ty=0, fin=38)
label("s7_cmd2", "$ npx argus-reviewer init", 22, WHITE, A, D, [152, 702, 876, 30], ty=0, fin=44)
label("s7_cmd3", "AGPL-3.0 / SELF-HOSTED / BYOK", 15, DIM, A, D, [152, 748, 876, 24], ty=0, fin=50)

scene_text("s7_links", "github.com/duketopceo/Argus\nluke-the-duke.com/projects/argus", 18, MUTED, "Menlo-Regular",
           A, D, [120, 832, 1000, 68], line_height=29, ty=12, fin=56)

# Closing fingerprint panel
panel("s7_fp_panel", PANEL, 24, A, D, [1140, 270, 640, 600], ty=24, fin=28)
label("s7_fp_head", "FINGERPRINT MATCH", 18, CYAN, A, D, [1192, 306, 536, 28], align="center", ty=0, fin=36)
media["s7_fp_grid"] = "assets/fingerprint_7x6.png"
add_clip("s7_fp_grid", "s7_fp_grid", A, D, [1270, 378, 240, 204], transform={
    "opacity": scene_op(D, 32, 20),
    "ty": keys([(0, 20), (40, 0)], "smooth"),
})
solid("s7_scan", CYAN, 4)
add_clip("s7_scan", "s7_scan", A, D, [1266, 373, 248, 18], transform={
    "opacity": keys([(0, 0), (42, 0), (62, 0.85), (330, 0.85), (366, 0), (D - 1, 0)], "smooth"),
    "ty": keys([(0, 0), (42, 0), (356, 186), (D - 1, 186)], "linear"),
})
label("s7_fp_foot", "0 VISION CALLS / $0.0000", 18, MUTED, A, D, [1192, 800, 536, 28], align="center", ty=0, fin=66)

project = {"version": 1, "rate": str(FPS), "size": [W, H], "media": media, "clips": clips}
out = Path(__file__).resolve().with_name('argus-explainer.json')
out.write_text(json.dumps(project, indent=2) + "\n")
LOGGER.info("%s %d media %d clips", out, len(media), len(clips))
