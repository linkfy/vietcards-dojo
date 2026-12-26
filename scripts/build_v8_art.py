#!/usr/bin/env python3
"""Build cohesive v8.0 visual assets using pure PIL (zero numpy) from existing AI anime art."""
import math
import os
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageOps

IMG_ROOT = "/home/antigravity/vietcards/public/assets/images"
OUT_CARDS = f"{IMG_ROOT}/cards"
OUT_SUB = f"{IMG_ROOT}/subbosses"
os.makedirs(OUT_CARDS, exist_ok=True)
os.makedirs(OUT_SUB, exist_ok=True)


def load_rgba(rel_path):
    return Image.open(f"{IMG_ROOT}/{rel_path}").convert("RGBA")


def radial_bg(size, inner_rgb, outer_rgb):
    im = Image.new("RGBA", (size, size))
    px = im.load()
    cx = cy = (size - 1) / 2.0
    max_d = math.hypot(cx, cy)
    for y in range(size):
        for x in range(size):
            t = min(1.0, math.hypot(x - cx, y - cy) / max_d)
            t = t ** 1.15
            r = int(inner_rgb[0] * (1 - t) + outer_rgb[0] * t)
            g = int(inner_rgb[1] * (1 - t) + outer_rgb[1] * t)
            b = int(inner_rgb[2] * (1 - t) + outer_rgb[2] * t)
            px[x, y] = (r, g, b, 255)
    return im


def round_sprite(im, size, radius=14, border_rgb=None, border_w=2):
    s = im.resize((size, size), Image.Resampling.LANCZOS)
    mask = Image.new("L", (size, size), 0)
    d = ImageDraw.Draw(mask)
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=radius, fill=255)
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    out.paste(s, (0, 0), mask)
    if border_rgb:
        bd = ImageDraw.Draw(out)
        bd.rounded_rectangle([border_w // 2, border_w // 2, size - 1 - border_w // 2, size - 1 - border_w // 2],
                             radius=radius, outline=border_rgb + (255,), width=border_w)
    return out


def paste_shadowed(canvas, sprite, cx, cy, shadow_alpha=95):
    sw, sh = sprite.size
    x = int(cx - sw / 2)
    y = int(cy - sh / 2)
    alpha = sprite.split()[3]
    sh_layer = Image.new("RGBA", (sw, sh), (18, 10, 4, 0))
    sh_layer.putalpha(alpha.point(lambda a: int(a * shadow_alpha / 255)))
    sh_layer = sh_layer.filter(ImageFilter.GaussianBlur(3))
    canvas.alpha_composite(sh_layer, (x + 2, y + 4))
    canvas.alpha_composite(sprite, (x, y))


def draw_sparkle(draw, cx, cy, r, color=(255, 245, 190, 235)):
    pts = [
        (cx, cy - r), (cx + r * 0.25, cy - r * 0.25),
        (cx + r, cy), (cx + r * 0.25, cy + r * 0.25),
        (cx, cy + r), (cx - r * 0.25, cy + r * 0.25),
        (cx - r, cy), (cx - r * 0.25, cy - r * 0.25),
    ]
    draw.polygon(pts, fill=color)


def draw_lotus(draw, cx, cy, r, color=(201, 148, 62, 165)):
    for ang_deg in (-55, -28, 0, 28, 55):
        a = math.radians(ang_deg - 90)
        ex = cx + math.cos(a) * r
        ey = cy + math.sin(a) * r
        mx = cx + math.cos(a) * r * 0.55
        my = cy + math.sin(a) * r * 0.55
        perp_x = -math.sin(a) * r * 0.22
        perp_y = math.cos(a) * r * 0.22
        draw.polygon([(cx, cy), (mx + perp_x, my + perp_y), (ex, ey), (mx - perp_x, my - perp_y)], fill=color)


def build_master_blank():
    S = 256
    # Outer walnut wood frame
    canvas = Image.new("RGBA", (S, S), (58, 33, 16, 255))
    d = ImageDraw.Draw(canvas)
    # Subtle wood grain lines
    for i in range(0, S, 5):
        tone = 48 + (i * 7) % 18
        d.line([(i, 0), (i, S)], fill=(tone, int(tone * 0.57), int(tone * 0.28), 255), width=2)
    # Outer brass bevel
    d.rounded_rectangle([6, 6, S - 7, S - 7], radius=18, outline=(209, 158, 70, 255), width=4)
    d.rounded_rectangle([12, 12, S - 13, S - 13], radius=14, outline=(36, 18, 8, 255), width=2)

    # Luminous warm parchment interior (#fbf4e2) with subtle scroll texture blend
    scroll = load_rgba("bg_jade_scroll.webp").resize((S - 28, S - 28), Image.Resampling.LANCZOS)
    scroll = ImageEnhance.Color(scroll).enhance(0.25)
    scroll = ImageEnhance.Brightness(scroll).enhance(1.3)
    base_parch = Image.new("RGBA", (S - 28, S - 28), (251, 244, 226, 255))
    parch = Image.blend(base_parch, scroll, 0.14)
    mask = Image.new("L", (S - 28, S - 28), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, S - 29, S - 29], radius=12, fill=255)
    canvas.paste(parch, (14, 14), mask)

    # Inner double engraved rule & corner lotus flourishes
    d.rounded_rectangle([19, 19, S - 20, S - 20], radius=10, outline=(176, 124, 52, 220), width=2)
    d.rounded_rectangle([24, 24, S - 25, S - 25], radius=8, outline=(196, 148, 76, 130), width=1)
    for (lx, ly) in [(40, 42), (S - 40, 42), (40, S - 36), (S - 40, S - 36)]:
        draw_lotus(d, lx, ly, 12, (194, 138, 56, 135))
    # Subtle soft watermark in very center (low alpha so dark serif text pops AAA)
    d.ellipse([S // 2 - 48, S // 2 - 48, S // 2 + 48, S // 2 + 48], outline=(194, 138, 56, 65), width=2)

    out_path = f"{IMG_ROOT}/card_master_blank.webp"
    canvas.convert("RGB").save(out_path, "WEBP", quality=86, method=6)
    print("Saved", out_path, os.path.getsize(out_path))


def save_card(cid, canvas):
    # Subtle glossy inner rim matching other card illustrations
    d = ImageDraw.Draw(canvas)
    d.rectangle([0, 0, 159, 159], outline=(92, 55, 30, 140), width=2)
    path = f"{OUT_CARDS}/{cid}.webp"
    canvas.convert("RGB").save(path, "WEBP", quality=85, method=6)
    print(f"card {cid}.webp ({os.path.getsize(path)} B)")


def grid_positions(count, box_x0=28, box_x1=132, box_y0=28, box_y1=132):
    if count == 3:
        return [(80, 46), (48, 108), (112, 108)]
    if count == 4:
        return [(50, 50), (110, 50), (50, 110), (110, 110)]
    if count == 5:
        return [(80, 42), (42, 74), (118, 74), (56, 118), (104, 118)]
    if count == 6:
        return [(42, 54), (80, 54), (118, 54), (42, 106), (80, 106), (118, 106)]
    if count == 7:
        return [(42, 42), (80, 42), (118, 42), (42, 82), (80, 82), (118, 82), (80, 122)]
    if count == 8:
        return [(36, 46), (65, 46), (95, 46), (124, 46), (36, 110), (65, 110), (95, 110), (124, 110)]
    if count == 9:
        return [(x, y) for y in (42, 80, 118) for x in (42, 80, 118)]
    return [(80, 80)]


def build_new_cards():
    lantern = load_rgba("items/item_lantern.webp")
    coffee_it = load_rgba("items/item_coffee.webp")
    chili = load_rgba("items/item_chili.webp")
    freeze = load_rgba("items/item_freeze.webp")
    coin_rel = load_rgba("items/relic_luckyCoin.webp")
    amulet = load_rgba("items/relic_dragonAmulet.webp")
    chest = load_rgba("items/battle_chest.webp")
    bamboo = load_rgba("materials/bamboo.webp")
    gold_ing = load_rgba("materials/ingot_gold.webp")
    drag_ing = load_rgba("materials/ingot_dragon.webp")

    pho_c = load_rgba("cards/pho.webp")
    nuoc_c = load_rgba("cards/nuoc.webp")
    caphe_c = load_rgba("cards/ca_phe.webp")
    di_c = load_rgba("cards/di.webp")
    thang_c = load_rgba("cards/thang.webp")

    phin_b = load_rgba("village/bld_phin_cart.webp")
    scroll_b = load_rgba("village/bld_scrolls.webp")
    vmap = load_rgba("bg_village_map.webp")
    market_bg = load_rgba("bg_lantern_market.webp")
    dojo_bg = load_rgba("bg_dojo_hub.webp")
    hoian_bg = load_rgba("arena_hoian.webp")

    # --- 9 NUMBERS ---
    # ba (3)
    c = radial_bg(160, (255, 226, 175), (156, 48, 30))
    sp = round_sprite(lantern, 52, 12, (255, 224, 150), 2)
    for (x, y) in grid_positions(3):
        paste_shadowed(c, sp, x, y)
    save_card("ba", c)

    # bon (4)
    c = radial_bg(160, (238, 250, 232), (38, 118, 86))
    sp = round_sprite(coffee_it, 48, 11, (240, 214, 148), 2)
    for (x, y) in grid_positions(4):
        paste_shadowed(c, sp, x, y)
    save_card("bon", c)

    # nam (5) — 5 pink/gold lotus blooms
    c = radial_bg(160, (255, 236, 240), (62, 134, 108))
    d = ImageDraw.Draw(c)
    for (x, y) in grid_positions(5):
        draw_lotus(d, x, y + 8, 22, (255, 132, 168, 245))
        d.ellipse([x - 6, y - 3, x + 6, y + 9], fill=(255, 222, 92, 255))
        draw_sparkle(d, x + 12, y - 10, 6)
    save_card("nam", c)

    # sau (6)
    c = radial_bg(160, (255, 240, 182), (168, 104, 24))
    sp = round_sprite(coin_rel, 36, 10, (255, 235, 155), 2)
    for (x, y) in grid_positions(6):
        paste_shadowed(c, sp, x, y)
    save_card("sau", c)

    # bay (7) — 7 glowing lantern boats on bay
    c = hoian_bg.crop((100, 180, 640, 720)).resize((160, 160), Image.Resampling.LANCZOS)
    c = ImageEnhance.Color(c).enhance(1.15)
    d = ImageDraw.Draw(c)
    for (x, y) in grid_positions(7):
        d.polygon([(x - 14, y + 4), (x + 14, y + 4), (x + 9, y + 12), (x - 9, y + 12)], fill=(122, 66, 28, 255), outline=(255, 230, 168, 255))
        d.ellipse([x - 5, y - 8, x + 5, y + 3], fill=(255, 212, 76, 255), outline=(180, 66, 26, 255))
    save_card("bay", c)

    # tam (8)
    c = radial_bg(160, (226, 250, 214), (36, 102, 54))
    sp = round_sprite(bamboo, 30, 8, (214, 240, 164), 1)
    for (x, y) in grid_positions(8):
        paste_shadowed(c, sp, x, y)
    save_card("tam", c)

    # chin (9)
    c = radial_bg(160, (255, 214, 162), (144, 34, 24))
    sp = round_sprite(lantern, 34, 9, (255, 224, 138), 1)
    for (x, y) in grid_positions(9):
        paste_shadowed(c, sp, x, y)
    save_card("chin", c)

    # muoi (10) — tall stack of 10 golden coins
    c = radial_bg(160, (255, 244, 192), (148, 86, 18))
    d = ImageDraw.Draw(c)
    for i in range(10):
        yy = 128 - i * 10
        xx = 80 + (i % 2) * 3 - 1
        d.ellipse([xx - 34, yy - 8, xx + 34, yy + 10], fill=(214, 152, 26, 255), outline=(112, 66, 8, 255), width=2)
        d.ellipse([xx - 30, yy - 10, xx + 30, yy + 5], fill=(255, 222, 86, 255), outline=(188, 128, 18, 255), width=1)
    draw_sparkle(d, 44, 46, 10)
    draw_sparkle(d, 118, 38, 12)
    draw_sparkle(d, 122, 92, 8)
    save_card("muoi", c)

    # tram (100) — chest bursting with gold ingots
    c = radial_bg(160, (255, 242, 168), (120, 44, 16))
    paste_shadowed(c, round_sprite(gold_ing, 54, 10, (255, 232, 140), 2), 48, 52)
    paste_shadowed(c, round_sprite(gold_ing, 54, 10, (255, 232, 140), 2), 112, 54)
    paste_shadowed(c, round_sprite(chest, 92, 16, (255, 214, 106), 3), 80, 96)
    d = ImageDraw.Draw(c)
    for (sx, sy, sr) in [(32, 34, 8), (128, 32, 10), (80, 26, 11), (132, 118, 7)]:
        draw_sparkle(d, sx, sy, sr)
    save_card("tram", c)

    # --- 9 QUALITIES & SIZES ---
    # it (poco)
    c = radial_bg(160, (250, 244, 228), (112, 128, 110))
    d = ImageDraw.Draw(c)
    d.ellipse([26, 30, 134, 138], outline=(255, 255, 255, 180), width=2)
    paste_shadowed(c, round_sprite(pho_c, 42, 10, (220, 194, 140), 2), 80, 86)
    save_card("it", c)

    # lon (grande)
    c = radial_bg(160, (255, 232, 170), (168, 74, 24))
    paste_shadowed(c, round_sprite(pho_c, 122, 18, (255, 226, 120), 3), 80, 80)
    d = ImageDraw.Draw(c)
    draw_sparkle(d, 22, 26, 10)
    draw_sparkle(d, 138, 30, 9)
    save_card("lon", c)

    # nho (pequeño)
    c = radial_bg(160, (230, 244, 252), (56, 98, 136))
    d = ImageDraw.Draw(c)
    d.ellipse([44, 44, 116, 116], fill=(255, 255, 255, 55), outline=(255, 255, 255, 190), width=2)
    paste_shadowed(c, round_sprite(nuoc_c, 40, 10, (190, 232, 255), 2), 80, 82)
    save_card("nho", c)

    # nong (caliente)
    c = radial_bg(160, (255, 220, 146), (178, 38, 22))
    paste_shadowed(c, round_sprite(caphe_c, 88, 16, (255, 196, 112), 2), 70, 90)
    paste_shadowed(c, round_sprite(chili, 56, 12, (255, 226, 130), 2), 116, 48)
    d = ImageDraw.Draw(c)
    for (sx, sy) in [(44, 34), (66, 26), (88, 36)]:
        d.arc([sx - 8, sy - 14, sx + 8, sy + 14], 200, 350, fill=(255, 244, 214, 230), width=3)
    save_card("nong", c)

    # lanh (frío)
    c = radial_bg(160, (218, 248, 255), (28, 92, 164))
    paste_shadowed(c, round_sprite(freeze, 104, 18, (210, 248, 255), 3), 80, 82)
    d = ImageDraw.Draw(c)
    for (sx, sy, sr) in [(28, 32, 9), (132, 36, 10), (34, 130, 7), (128, 124, 8)]:
        draw_sparkle(d, sx, sy, sr, (224, 252, 255, 245))
    save_card("lanh", c)

    # re (barato)
    c = radial_bg(160, (226, 255, 228), (22, 124, 78))
    green_coin = ImageEnhance.Color(coin_rel).enhance(0.9)
    tint = Image.new("RGBA", green_coin.size, (52, 210, 126, 95))
    green_coin = Image.alpha_composite(green_coin, tint)
    paste_shadowed(c, round_sprite(green_coin, 88, 20, (174, 255, 204), 3), 80, 82)
    d = ImageDraw.Draw(c)
    draw_sparkle(d, 122, 42, 11, (222, 255, 226, 250))
    save_card("re", c)

    # dat (caro)
    c = radial_bg(160, (255, 234, 250), (118, 34, 122))
    paste_shadowed(c, round_sprite(gold_ing, 74, 12, (255, 224, 128), 2), 54, 102)
    paste_shadowed(c, round_sprite(drag_ing, 78, 12, (238, 198, 255), 2), 104, 66)
    d = ImageDraw.Draw(c)
    draw_sparkle(d, 40, 38, 10)
    draw_sparkle(d, 128, 118, 9)
    save_card("dat", c)

    # tot (bueno)
    c = radial_bg(160, (255, 248, 204), (24, 122, 92))
    paste_shadowed(c, round_sprite(amulet, 104, 20, (255, 226, 122), 3), 80, 82)
    d = ImageDraw.Draw(c)
    draw_sparkle(d, 30, 34, 10)
    draw_sparkle(d, 132, 34, 10)
    draw_sparkle(d, 80, 18, 11)
    save_card("tot", c)

    # dep (bonito)
    crop_lotus = vmap.crop((40, 145, 360, 465)).resize((160, 160), Image.Resampling.LANCZOS)
    crop_lotus = ImageEnhance.Color(crop_lotus).enhance(1.25)
    d = ImageDraw.Draw(crop_lotus)
    draw_lotus(d, 80, 100, 34, (255, 136, 178, 235))
    draw_sparkle(d, 40, 40, 10)
    draw_sparkle(d, 124, 48, 9)
    save_card("dep", crop_lotus)

    # --- 9 DAILY LIFE ---
    # mua (comprar)
    c = radial_bg(160, (255, 238, 196), (186, 86, 30))
    paste_shadowed(c, round_sprite(chest, 78, 14, (255, 224, 140), 2), 96, 88)
    paste_shadowed(c, round_sprite(coin_rel, 56, 14, (255, 236, 155), 2), 48, 62)
    d = ImageDraw.Draw(c)
    d.polygon([(58, 72), (82, 62), (76, 82)], fill=(255, 232, 128, 255), outline=(92, 46, 12, 255))
    save_card("mua", c)

    # ban_v (vender)
    c = radial_bg(160, (255, 240, 206), (156, 76, 26))
    paste_shadowed(c, phin_b.resize((118, 118), Image.Resampling.LANCZOS), 80, 82)
    save_card("ban_v", c)

    # nha (casa)
    c = radial_bg(160, (236, 248, 224), (48, 106, 68))
    paste_shadowed(c, scroll_b.resize((124, 124), Image.Resampling.LANCZOS), 80, 84)
    save_card("nha", c)

    # cho (mercado)
    crop_mk = market_bg.crop((110, 120, 680, 690)).resize((160, 160), Image.Resampling.LANCZOS)
    crop_mk = ImageEnhance.Color(crop_mk).enhance(1.18)
    save_card("cho", crop_mk)

    # gan (cerca)
    c = radial_bg(160, (228, 246, 232), (38, 118, 92))
    hb = scroll_b.resize((72, 72), Image.Resampling.LANCZOS)
    paste_shadowed(c, hb, 52, 84)
    paste_shadowed(c, hb, 108, 84)
    d = ImageDraw.Draw(c)
    d.line([(66, 36), (94, 36)], fill=(255, 228, 118, 255), width=5)
    d.polygon([(58, 36), (70, 28), (70, 44)], fill=(255, 228, 118, 255))
    d.polygon([(102, 36), (90, 28), (90, 44)], fill=(255, 228, 118, 255))
    save_card("gan", c)

    # xa (lejos)
    crop_far = vmap.crop((160, 0, 660, 500)).resize((160, 160), Image.Resampling.LANCZOS)
    d = ImageDraw.Draw(crop_far)
    d.line([(30, 140), (130, 28)], fill=(255, 230, 130, 240), width=4)
    d.polygon([(134, 22), (120, 28), (129, 40)], fill=(255, 230, 130, 255))
    save_card("xa", crop_far)

    # nhanh (rápido)
    c = radial_bg(160, (218, 252, 246), (22, 92, 140))
    d = ImageDraw.Draw(c)
    for yy in (32, 58, 84, 110, 134):
        d.line([(8, yy), (74, yy)], fill=(128, 252, 240, 220), width=4)
    paste_shadowed(c, round_sprite(di_c, 96, 16, (150, 252, 244), 2), 98, 80)
    save_card("nhanh", c)

    # cham (lento)
    c = radial_bg(160, (238, 246, 224), (72, 108, 66))
    paste_shadowed(c, round_sprite(thang_c, 88, 18, (214, 236, 168), 2), 80, 82)
    d = ImageDraw.Draw(c)
    # Minimal peaceful spiral shell accent
    d.arc([16, 16, 62, 62], 0, 300, fill=(248, 232, 168, 215), width=3)
    save_card("cham", c)

    # ngay_mai (mañana)
    crop_sun = dojo_bg.crop((140, 20, 680, 560)).resize((160, 160), Image.Resampling.LANCZOS)
    d = ImageDraw.Draw(crop_sun)
    d.ellipse([48, 28, 112, 92], fill=(255, 222, 92, 235), outline=(255, 252, 220, 255), width=3)
    for ang in range(0, 360, 45):
        a = math.radians(ang)
        d.line([(80 + math.cos(a) * 38, 60 + math.sin(a) * 38),
                (80 + math.cos(a) * 52, 60 + math.sin(a) * 52)], fill=(255, 244, 174, 220), width=3)
    save_card("ngay_mai", crop_sun)


def build_subboss_portraits():
    specs = [
        # (id, src_file, flip, hue_tint_rgb, frame_rgb)
        ("sub_an",    "player_trainer.webp", True,  (60, 150, 120),  (46, 148, 110)),
        ("sub_thu",   "prof_lan.webp",       True,  (95, 175, 130),  (78, 168, 120)),
        ("sub_nam",   "hero_saigon.webp",    True,  (210, 128, 52),  (196, 110, 38)),
        ("sub_vy",    "hero_lantern.webp",   True,  (218, 92, 54),   (204, 72, 38)),
        ("sub_khang", "prof_minh.webp",      True,  (214, 164, 48),  (198, 148, 32)),
        ("sub_ngoc",  "prof_mai.webp",       True,  (230, 180, 72),  (212, 158, 52)),
        ("sub_hai",   "prof_hung.webp",      True,  (42, 138, 156),  (32, 124, 144)),
        ("sub_yen",   "hero_lantern.webp",   False, (56, 164, 176),  (38, 140, 156)),
        ("sub_duc",   "hero_dragon.webp",    True,  (178, 52, 48),   (168, 42, 40)),
        ("sub_hoa",   "prof_linh.webp",      True,  (192, 68, 98),   (174, 52, 82)),
        ("sub_quang", "hero_monk.webp",      True,  (56, 98, 164),   (44, 82, 148)),
        ("sub_phuc",  "prof_bao.webp",       True,  (138, 98, 206),  (124, 84, 188)),
    ]
    for sid, src, flip, tint_rgb, frame_rgb in specs:
        im = load_rgba(src)
        if flip:
            im = ImageOps.mirror(im)
        # Zoom slightly for distinct disciple crop
        w, h = im.size
        pad = int(min(w, h) * 0.08)
        im = im.crop((pad, 0, w - pad, h - pad)).resize((256, 256), Image.Resampling.LANCZOS)
        # Gentle regional grade
        tint = Image.new("RGBA", (256, 256), tint_rgb + (52,))
        im = Image.alpha_composite(im, tint)
        im = ImageEnhance.Contrast(im).enhance(1.06)
        # Engraved regional subboss frame
        d = ImageDraw.Draw(im)
        d.rectangle([0, 0, 255, 255], outline=frame_rgb + (255,), width=10)
        d.rectangle([10, 10, 245, 245], outline=(244, 212, 134, 235), width=3)
        # Small corner seal crest
        draw_lotus(d, 224, 34, 14, (244, 212, 134, 220))
        out_path = f"{OUT_SUB}/{sid}.webp"
        im.convert("RGB").save(out_path, "WEBP", quality=84, method=6)
        print(f"subboss {sid}.webp ({os.path.getsize(out_path)} B)")


if __name__ == "__main__":
    build_master_blank()
    build_new_cards()
    build_subboss_portraits()
    print("DONE v8.0 art composites!")
