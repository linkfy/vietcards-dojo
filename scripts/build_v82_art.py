#!/usr/bin/env python3
"""Build 6 specialist boss portraits for VietCards Dojo v8.2 (pure PIL, zero numpy)."""
import math
import os
from PIL import Image, ImageDraw, ImageEnhance, ImageOps

IMG_ROOT = "/home/antigravity/vietcards/public/assets/images"
OUT_SPEC = f"{IMG_ROOT}/specialists"
os.makedirs(OUT_SPEC, exist_ok=True)


def load_rgba(rel_path):
    return Image.open(f"{IMG_ROOT}/{rel_path}").convert("RGBA")


def draw_seal_emblem(draw, cx, cy, r, accent_rgb, inner_rgb):
    draw.ellipse([cx - r, cy - r, cx + r, cy + r], fill=inner_rgb + (235,), outline=accent_rgb + (255,), width=2)
    pts = []
    for i in range(6):
        ang = math.radians(i * 60 - 90)
        pts.append((cx + math.cos(ang) * r * 0.62, cy + math.sin(ang) * r * 0.62))
    draw.polygon(pts, outline=accent_rgb + (245,), width=2)
    draw.ellipse([cx - r * 0.2, cy - r * 0.2, cx + r * 0.2, cy + r * 0.2], fill=accent_rgb + (255,))


def build_specialists():
    specs = [
        # (id, src_file, flip, tint_rgb, frame_rgb, inner_rgb)
        ("spec_tones_hanoi",  "hero_monk.webp", False, (48, 66, 138),   (44, 60, 128),  (26, 36, 82)),
        ("spec_vowels_saigon","prof_mai.webp",  True,  (24, 132, 92),   (22, 118, 82),  (16, 76, 54)),
        ("spec_market_hoian", "prof_minh.webp", False, (164, 42, 34),   (152, 36, 30),  (92, 22, 18)),
        ("spec_dd_halong",    "prof_hung.webp", False, (22, 108, 146),  (20, 96, 132),  (12, 58, 82)),
        ("spec_hoinga_hue",   "prof_linh.webp", False, (108, 42, 138),  (96, 36, 126),  (58, 20, 76)),
        ("spec_sixtones_bao", "prof_bao.webp",  False, (32, 26, 46),    (46, 36, 62),   (22, 16, 32)),
    ]
    for sid, src, flip, tint_rgb, frame_rgb, inner_rgb in specs:
        im = load_rgba(src)
        if flip:
            im = ImageOps.mirror(im)
        w, h = im.size
        pad = int(min(w, h) * 0.06)
        im = im.crop((pad, 0, w - pad, h - pad)).resize((256, 256), Image.Resampling.LANCZOS)
        tint = Image.new("RGBA", (256, 256), tint_rgb + (58,))
        im = Image.alpha_composite(im, tint)
        im = ImageEnhance.Contrast(im).enhance(1.1)
        im = ImageEnhance.Color(im).enhance(1.08)

        d = ImageDraw.Draw(im)
        # Double-engraved specialist frame
        d.rectangle([0, 0, 255, 255], outline=frame_rgb + (255,), width=12)
        d.rectangle([12, 12, 243, 243], outline=(244, 210, 122, 245), width=3)
        d.rectangle([17, 17, 238, 238], outline=inner_rgb + (220,), width=2)

        # Corner tone brackets
        for (cx, cy, dx, dy) in [(22, 22, 1, 1), (233, 22, -1, 1), (22, 233, 1, -1), (233, 233, -1, -1)]:
            d.line([(cx, cy), (cx + dx * 18, cy)], fill=(255, 224, 134, 240), width=3)
            d.line([(cx, cy), (cx, cy + dy * 18)], fill=(255, 224, 134, 240), width=3)

        # Specialist hexagonal seal crest top-right
        draw_seal_emblem(d, 218, 38, 17, (255, 222, 124), inner_rgb)

        out_path = f"{OUT_SPEC}/{sid}.webp"
        im.convert("RGB").save(out_path, "WEBP", quality=85, method=6)
        print(f"specialist {sid}.webp ({os.path.getsize(out_path)} B)")


if __name__ == "__main__":
    build_specialists()
    print("DONE v8.2 specialist portraits!")
