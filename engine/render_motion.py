#!/usr/bin/env python3
"""
Code-Driven Motion Graphics Renderer (Track 2 — No After Effects)
Renders real 30fps MP4 videos with kinetic typography, eased animations,
animated progress bars, Hebrew RTL support, and synthesized background audio.
"""

import argparse
import json
import math
import os
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
from bidi.algorithm import get_display
from PIL import Image, ImageDraw, ImageFont

FONT_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
FONT_REG = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
FONT_MONO = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf"

THEMES = {
    "editorial": {
        "bg": (246, 243, 236),
        "surface": (235, 230, 220),
        "dark_card": (20, 21, 20),
        "text": (20, 20, 19),
        "muted": (110, 105, 98),
        "accent": (217, 93, 57),
        "green": (52, 211, 153),
    },
    "terminal": {
        "bg": (16, 18, 17),
        "surface": (26, 29, 27),
        "dark_card": (11, 12, 12),
        "text": (244, 242, 236),
        "muted": (150, 155, 148),
        "accent": (224, 107, 71),
        "green": (74, 222, 128),
    },
    "kinetic": {
        "bg": (18, 17, 16),
        "surface": (34, 31, 29),
        "dark_card": (26, 24, 22),
        "text": (250, 248, 244),
        "muted": (176, 168, 158),
        "accent": (232, 93, 52),
        "green": (56, 189, 248),
    },
    "blueprint": {
        "bg": (13, 27, 42),
        "surface": (24, 45, 68),
        "dark_card": (8, 18, 30),
        "text": (232, 244, 255),
        "muted": (136, 174, 208),
        "accent": (56, 189, 248),
        "green": (74, 222, 128),
    },
    "studio-red": {
        "bg": (14, 14, 14),
        "surface": (28, 28, 28),
        "dark_card": (220, 38, 38),
        "text": (255, 255, 255),
        "muted": (168, 168, 168),
        "accent": (239, 68, 68),
        "green": (250, 204, 21),
    },
    "magazine": {
        "bg": (252, 251, 247),
        "surface": (240, 237, 229),
        "dark_card": (20, 20, 20),
        "text": (18, 18, 18),
        "muted": (105, 102, 96),
        "accent": (180, 83, 9),
        "green": (22, 163, 74),
    },
}


def ease_out_cubic(t: float) -> float:
    t = max(0.0, min(1.0, t))
    return 1.0 - (1.0 - t) ** 3


def ease_in_out_cubic(t: float) -> float:
    t = max(0.0, min(1.0, t))
    return 4 * t * t * t if t < 0.5 else 1 - ((-2 * t + 2) ** 3) / 2


def has_hebrew(text: str) -> bool:
    return any("\u0590" <= ch <= "\u05ff" for ch in text)


from PIL import Image, ImageDraw, ImageFont, features as pil_features

HAS_RAQM = pil_features.check("raqm")


def shape_text(text: str) -> str:
    if has_hebrew(text) and not HAS_RAQM:
        return get_display(text)
    return text


def wrap_text(draw: ImageDraw.ImageDraw, text: str, font: ImageFont.FreeTypeFont, max_width: int) -> list[str]:
    words = text.split()
    if not words:
        return []
    lines = []
    current = words[0]
    for w in words[1:]:
        test = f"{current} {w}"
        bbox = draw.textbbox((0, 0), shape_text(test), font=font)
        if bbox[2] - bbox[0] <= max_width:
            current = test
        else:
            lines.append(current)
            current = w
    lines.append(current)
    return lines


def draw_centered_lines(
    draw: ImageDraw.ImageDraw,
    lines: list[str],
    font: ImageFont.FreeTypeFont,
    center_x: int,
    start_y: int,
    fill: tuple[int, int, int],
    line_gap: int = 14,
) -> int:
    y = start_y
    for line in lines:
        shaped = shape_text(line)
        bbox = draw.textbbox((0, 0), shaped, font=font)
        w = bbox[2] - bbox[0]
        h = bbox[3] - bbox[1]
        draw.text((center_x - w // 2, y), shaped, font=font, fill=fill)
        y += h + line_gap
    return y


def draw_rounded_rect(draw, box, radius, fill, outline=None, width=1):
    draw.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=width)


def render_frame(
    frame_idx: int,
    total_frames: int,
    fps: int,
    width: int,
    height: int,
    spec: dict,
    theme: dict,
    fonts: dict,
) -> np.ndarray:
    t_sec = frame_idx / fps
    total_sec = total_frames / fps
    progress_total = frame_idx / max(1, total_frames - 1)

    img = Image.new("RGB", (width, height), theme["bg"])
    draw = ImageDraw.Draw(img)

    # Subtle animated accent bar at very top
    bar_w = int(width * progress_total)
    draw.rectangle([0, 0, bar_w, 8], fill=theme["accent"])

    # Subtle editorial corner brand & counter
    pad = int(width * 0.07)
    brand_text = spec.get("brand", "WAN2GP STUDIO · AUTO PIPELINE")
    draw.text((pad, int(height * 0.04)), shape_text(brand_text), font=fonts["mono_sm"], fill=theme["muted"])

    # Determine scene (4 scenes across duration)
    # Scene 0: Hook (0% - 25%)
    # Scene 1: Points / Stats (25% - 60%)
    # Scene 2: Live Batch Queue Visual (60% - 82%)
    # Scene 3: CTA Outro (82% - 100%)
    p = progress_total
    is_vertical = height > width

    if p < 0.25:
        local = ease_out_cubic(p / 0.12)
        scene_num = "01 / 04"
        draw.text((width - pad - 95, int(height * 0.04)), scene_num, font=fonts["mono_sm"], fill=theme["accent"])

        # Accent pill line
        line_len = int(90 * local)
        y_base = int(height * (0.28 if is_vertical else 0.22))
        draw.rectangle([width // 2 - line_len // 2, y_base - 36, width // 2 + line_len // 2, y_base - 29], fill=theme["accent"])

        # Big headline with slide-up
        y_offset = int((1.0 - local) * 45)
        hook = spec.get("hook", "5 סרטונים ביום. אפס קרדיטים.")
        lines = wrap_text(draw, hook, fonts["h1"], int(width * 0.84))
        next_y = draw_centered_lines(draw, lines, fonts["h1"], width // 2, y_base + y_offset, theme["text"], line_gap=18)

        # Sub-headline
        sub_local = ease_out_cubic(max(0.0, (p - 0.06) / 0.10))
        sub = spec.get("subtitle", "אוטומציית וידאו מלאה מקוד פתוח")
        sub_lines = wrap_text(draw, sub, fonts["body"], int(width * 0.78))
        draw_centered_lines(
            draw,
            sub_lines,
            fonts["body"],
            width // 2,
            next_y + 28 + int((1.0 - sub_local) * 25),
            theme["muted"],
            line_gap=12,
        )

        # Animated badge at bottom
        stat_text = spec.get("statBadge", "0 CREDITS · 100% LOCAL")
        bw = int(width * 0.62) if is_vertical else int(width * 0.42)
        bh = 62
        bx = (width - bw) // 2
        by = int(height * 0.74) + int((1.0 - sub_local) * 30)
        draw_rounded_rect(draw, [bx, by, bx + bw, by + bh], 16, fill=theme["dark_card"])
        draw_centered_lines(draw, [stat_text], fonts["mono_md"], width // 2, by + 18, theme["green"])

    elif p < 0.60:
        sp = (p - 0.25) / 0.35
        draw.text((width - pad - 95, int(height * 0.04)), "02 / 04", font=fonts["mono_sm"], fill=theme["accent"])

        sec_title = spec.get("pointsTitle", "איך המערכת עובדת")
        t_local = ease_out_cubic(min(1.0, sp / 0.18))
        y_top = int(height * (0.14 if is_vertical else 0.13))
        draw_centered_lines(draw, [sec_title], fonts["h2"], width // 2, y_top + int((1 - t_local) * 20), theme["text"])

        points = spec.get("points", [
            "כתיבת 5 פרקים ופרומפטים ב-2 דקות",
            "רינדור לילה סדרתי ב-Wan2GP ללא עלות",
            "מושן-גרפיקס מקוד ישירות ל-MP4",
        ])[:3]

        card_w = int(width * 0.84)
        card_h = int(height * (0.15 if is_vertical else 0.17))
        gap = int(height * 0.03)
        start_y = int(height * (0.27 if is_vertical else 0.28))

        for i, pt in enumerate(points):
            delay = i * 0.18
            ep = ease_out_cubic(max(0.0, min(1.0, (sp - delay) / 0.22)))
            if ep <= 0.01:
                continue
            cx = (width - card_w) // 2 + int((1.0 - ep) * 60)
            cy = start_y + i * (card_h + gap)
            draw_rounded_rect(draw, [cx, cy, cx + card_w, cy + card_h], 18, fill=theme["surface"])

            # Number chip
            chip_size = 54
            chip_x = cx + card_w - chip_size - 22 if has_hebrew(pt) else cx + 22
            chip_y = cy + (card_h - chip_size) // 2
            draw_rounded_rect(draw, [chip_x, chip_y, chip_x + chip_size, chip_y + chip_size], 12, fill=theme["accent"])
            num_str = f"0{i+1}"
            nb = draw.textbbox((0, 0), num_str, font=fonts["mono_md"])
            draw.text(
                (chip_x + (chip_size - (nb[2] - nb[0])) // 2, chip_y + (chip_size - (nb[3] - nb[1])) // 2 - 2),
                num_str,
                font=fonts["mono_md"],
                fill=(255, 255, 255),
            )

            # Text inside card
            text_max_w = card_w - chip_size - 70
            pt_lines = wrap_text(draw, pt, fonts["body_bold"], text_max_w)
            text_x_center = cx + (card_w - chip_size - 30) // 2 if has_hebrew(pt) else cx + chip_size + 36 + text_max_w // 2
            total_th = len(pt_lines) * 34
            draw_centered_lines(draw, pt_lines, fonts["body_bold"], text_x_center, cy + (card_h - total_th) // 2 - 4, theme["text"], line_gap=8)

    elif p < 0.82:
        sp = (p - 0.60) / 0.22
        draw.text((width - pad - 95, int(height * 0.04)), "03 / 04", font=fonts["mono_sm"], fill=theme["accent"])

        q_title = spec.get("queueTitle", "חמישה ביום · Wan2GP")
        draw_centered_lines(draw, [q_title], fonts["h2"], width // 2, int(height * 0.13), theme["text"])

        # Dark terminal queue window (Slide 6 homage!)
        win_w = int(width * 0.88)
        win_h = int(height * (0.46 if is_vertical else 0.56))
        wx = (width - win_w) // 2
        wy = int(height * (0.26 if is_vertical else 0.27))
        draw_rounded_rect(draw, [wx, wy, wx + win_w, wy + win_h], 20, fill=(19, 20, 19))

        # Window traffic lights
        for idx, col in enumerate([(239, 68, 68), (245, 158, 11), (34, 197, 94)]):
            draw.ellipse([wx + 22 + idx * 22, wy + 20, wx + 34 + idx * 22, wy + 32], fill=col)

        draw.text((wx + 100, wy + 17), "* Wan2GP · queue", font=fonts["mono_sm"], fill=(220, 220, 215))
        draw.text((wx + win_w - 220, wy + 17), "Wan2.1 · 14B", font=fonts["mono_sm"], fill=(130, 134, 130))

        episodes = spec.get("episodes", [
            "Ep 1 · The Last Cookie",
            "Ep 2 · Rain Day",
            "Ep 3 · Robot Rumble",
            "Ep 4 · Lost Balloon",
            "Ep 5 · Bedtime Song",
        ])[:5]

        row_start_y = wy + 72
        row_h = (win_h - 125) // 5
        for i, ep_name in enumerate(episodes):
            ry = row_start_y + i * row_h
            if i < 3:
                prog = 1.0
                status = "done"
                bar_col = theme["green"]
            elif i == 3:
                prog = 0.25 + 0.72 * ease_in_out_cubic(sp)
                status = f"{int(prog * 100)}%"
                bar_col = theme["accent"]
            else:
                prog = 0.0
                status = "queued"
                bar_col = (70, 74, 72)

            draw.text((wx + 24, ry), shape_text(ep_name[:22]), font=fonts["mono_xs"], fill=(230, 230, 225))
            bx1 = wx + int(win_w * 0.42)
            bx2 = wx + int(win_w * 0.80)
            by1 = ry + 6
            by2 = ry + 18
            draw_rounded_rect(draw, [bx1, by1, bx2, by2], 6, fill=(40, 43, 41))
            if prog > 0:
                fill_x = bx1 + max(10, int((bx2 - bx1) * prog))
                draw_rounded_rect(draw, [bx1, by1, fill_x, by2], 6, fill=bar_col)
            draw.text((bx2 + 14, ry), status, font=fonts["mono_xs"], fill=bar_col if prog > 0 else (120, 124, 120))

        # Footer inside queue window
        draw.text((wx + 24, wy + win_h - 36), "started 11:48 PM", font=fonts["mono_xs"], fill=(130, 134, 130))
        draw.text((wx + win_w - 250, wy + win_h - 36), "credits used: 0", font=fonts["mono_xs"], fill=theme["green"])

    else:
        sp = (p - 0.82) / 0.18
        ep = ease_out_cubic(min(1.0, sp / 0.45))
        draw.text((width - pad - 95, int(height * 0.04)), "04 / 04", font=fonts["mono_sm"], fill=theme["accent"])

        # Pulsing ring
        pulse = 1.0 + 0.04 * math.sin(t_sec * 8.0)
        cta_box_w = int(width * 0.82 * (0.9 + 0.1 * ep))
        cta_box_h = int(height * (0.34 if is_vertical else 0.48))
        cx = (width - cta_box_w) // 2
        cy = (height - cta_box_h) // 2
        draw_rounded_rect(draw, [cx, cy, cx + cta_box_w, cy + cta_box_h], 28, fill=theme["dark_card"])

        cta_title = spec.get("cta", "מוכן להפעיל את המערכת?")
        cta_lines = wrap_text(draw, cta_title, fonts["h2"], int(cta_box_w * 0.85))
        ny = draw_centered_lines(draw, cta_lines, fonts["h2"], width // 2, cy + int(cta_box_h * 0.24), (250, 248, 244), line_gap=14)

        cta_sub = spec.get("ctaSub", "Wan2GP + Code Motion Graphics · $0 Credits")
        btn_w = int(cta_box_w * 0.72 * pulse)
        btn_h = 58
        bx = (width - btn_w) // 2
        by = ny + 28
        draw_rounded_rect(draw, [bx, by, bx + btn_w, by + btn_h], 14, fill=theme["accent"])
        draw_centered_lines(draw, [cta_sub], fonts["mono_sm"], width // 2, by + 18, (255, 255, 255))

    # Bottom subtle progress bar
    draw.rectangle([pad, height - 28, width - pad, height - 24], fill=theme["surface"])
    draw.rectangle([pad, height - 28, pad + int((width - 2 * pad) * progress_total), height - 24], fill=theme["accent"])

    return np.array(img)


def generate_voiceover(spec: dict, out_mp3: str) -> float:
    """Synthesizes free Hebrew/English voiceover via edge-tts. Returns duration in seconds or 0 on skip/error."""
    voice = spec.get("voice", "none")
    if not voice or voice == "none":
        return 0.0

    script_text = (spec.get("voiceoverText") or "").strip()
    if not script_text:
        parts = [spec.get("hook", ""), spec.get("subtitle", "")]
        parts.extend(spec.get("points", [])[:3])
        parts.append(spec.get("cta", ""))
        script_text = ". ".join(p.strip() for p in parts if p and p.strip())

    if not script_text:
        return 0.0

    try:
        import asyncio
        import edge_tts

        async def _synth():
            comm = edge_tts.Communicate(script_text, voice=voice, rate="+6%")
            await comm.save(out_mp3)

        asyncio.run(asyncio.wait_for(_synth(), timeout=15))
        probe = subprocess.check_output(
            [
                "ffprobe",
                "-v", "error",
                "-show_entries", "format=duration",
                "-of", "default=noprint_wrappers=1:nokey=1",
                out_mp3,
            ],
            stderr=subprocess.DEVNULL,
        )
        return float(probe.decode().strip())
    except Exception:
        return 0.0


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--spec", required=True, help="Path to JSON spec file")
    parser.add_argument("--output", required=True, help="Output MP4 file path")
    parser.add_argument("--progress-file", default="", help="Optional JSON progress file")
    args = parser.parse_args()

    with open(args.spec, "r", encoding="utf-8") as f:
        spec = json.load(f)

    aspect = spec.get("aspect", "9:16")
    width, height = (720, 1280) if aspect == "9:16" else (1280, 720)
    fps = int(spec.get("fps", 30))
    duration = float(spec.get("duration", 8.0))

    vo_path = tempfile.mktemp(suffix=".mp3")
    vo_dur = generate_voiceover(spec, vo_path)
    has_vo = vo_dur > 0.2 and os.path.exists(vo_path)
    if has_vo:
        duration = max(duration, vo_dur + 0.8)

    total_frames = max(30, int(fps * duration))
    theme_key = spec.get("theme", "editorial")
    theme = THEMES.get(theme_key, THEMES["editorial"])

    scale = 1.0 if width == 720 else 1.1
    fonts = {
        "h1": ImageFont.truetype(FONT_BOLD, int(52 * scale)),
        "h2": ImageFont.truetype(FONT_BOLD, int(38 * scale)),
        "body_bold": ImageFont.truetype(FONT_BOLD, int(26 * scale)),
        "body": ImageFont.truetype(FONT_REG, int(25 * scale)),
        "mono_md": ImageFont.truetype(FONT_MONO, int(22 * scale)),
        "mono_sm": ImageFont.truetype(FONT_MONO, int(18 * scale)),
        "mono_xs": ImageFont.truetype(FONT_MONO, int(15 * scale)),
    }

    os.makedirs(os.path.dirname(os.path.abspath(args.output)), exist_ok=True)

    # Pipe raw RGB frames directly into FFmpeg + ambient beat (+ optional edge-tts voiceover mix)
    cmd = [
        "ffmpeg",
        "-y",
        "-f", "rawvideo",
        "-vcodec", "rawvideo",
        "-s", f"{width}x{height}",
        "-pix_fmt", "rgb24",
        "-r", str(fps),
        "-i", "-",
        "-f", "lavfi",
        "-i", f"aevalsrc=0.04*sin(2*PI*220*t)*exp(-mod(t\\,0.5)*5)+0.02*sin(2*PI*440*t):d={duration}",
    ]
    if has_vo:
        cmd.extend([
            "-i", vo_path,
            "-filter_complex", "[1:a]volume=0.45[bg];[2:a]volume=1.35[vo];[bg][vo]amix=inputs=2:duration=longest:dropout_transition=2[aout]",
            "-map", "0:v",
            "-map", "[aout]",
        ])
    cmd.extend([
        "-c:v", "libx264",
        "-preset", "veryfast",
        "-pix_fmt", "yuv420p",
        "-c:a", "aac",
        "-b:a", "128k",
        "-shortest",
        "-movflags", "+faststart",
        args.output,
    ])

    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)

    for i in range(total_frames):
        frame = render_frame(i, total_frames, fps, width, height, spec, theme, fonts)
        proc.stdin.write(frame.tobytes())
        if args.progress_file and (i % 6 == 0 or i == total_frames - 1):
            pct = int(((i + 1) / total_frames) * 100)
            with open(args.progress_file, "w", encoding="utf-8") as pf:
                json.dump({"progress": pct, "frame": i + 1, "totalFrames": total_frames}, pf)

    proc.stdin.close()
    err = proc.stderr.read()
    proc.wait()
    if os.path.exists(vo_path):
        try:
            os.unlink(vo_path)
        except OSError:
            pass
    if proc.returncode != 0:
        print(err.decode("utf-8", errors="ignore"), file=sys.stderr)
        sys.exit(proc.returncode)

    print(json.dumps({"status": "done", "output": args.output, "frames": total_frames, "voiceover": has_vo}))


if __name__ == "__main__":
    main()
