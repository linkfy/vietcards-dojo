#!/usr/bin/env python3
"""Generate 24 neural Vietnamese TTS MP3 clips for VietCards Dojo v8.2."""
import asyncio
import os
import edge_tts

OUT_DIR = "/home/antigravity/vietcards/public/assets/audio"
os.makedirs(OUT_DIR, exist_ok=True)

FEMALE = "vi-VN-HoaiMyNeural"
MALE = "vi-VN-NamMinhNeural"

ITEMS = [
    # --- 6 SPECIALIST INTROS ---
    ("spec_spec_tones_hanoi.mp3", MALE, "Một dấu sai là đổi nghĩa! Nghe kỹ ba, bà và bá nhé!"),
    ("spec_spec_vowels_saigon.mp3", FEMALE, "Phở hay phố? Ăn hay an? Phân biệt nguyên âm thật kỹ nhé!"),
    ("spec_spec_market_hoian.mp3", MALE, "Bạn là người thân, bán là trao đổi! Đừng nhầm thanh điệu ở chợ!"),
    ("spec_spec_dd_halong.mp3", MALE, "Đi, dì hay gì? Nghe rõ phụ âm đ và d trước khi ra khơi!"),
    ("spec_spec_hoinga_hue.mp3", FEMALE, "Thanh hỏi, thanh ngã, thanh nặng! Đây là thử thách khó nhất!"),
    ("spec_spec_sixtones_bao.mp3", MALE, "Sáu thanh điệu hòa quyện! Hãy chứng minh đôi tai bậc thầy!"),

    # --- 18 MINIMAL-PAIR TRAP MP3s (6 new TRAPS x 3 options) ---
    ("trap_dd_di.mp3", MALE, "đi"),
    ("trap_dd_di_huyen.mp3", FEMALE, "dì"),
    ("trap_dd_gi.mp3", MALE, "gì"),

    ("trap_ov_pho.mp3", FEMALE, "phở"),
    ("trap_ov_pho_sac.mp3", FEMALE, "phố"),
    ("trap_ov_pho_o.mp3", MALE, "phó"),

    ("trap_hn_cua.mp3", FEMALE, "của"),
    ("trap_hn_cu_nga.mp3", MALE, "cũ"),
    ("trap_hn_cu_nang.mp3", FEMALE, "cụ"),

    ("trap_uv_tu_horn.mp3", MALE, "tư"),
    ("trap_uv_tu.mp3", MALE, "tu"),
    ("trap_uv_tu_huyen.mp3", FEMALE, "từ"),

    ("trap_av_an_breve.mp3", FEMALE, "ăn"),
    ("trap_av_an_circ.mp3", MALE, "ân"),
    ("trap_av_an.mp3", MALE, "an"),

    ("trap_nr_nha_huyen.mp3", FEMALE, "nhà"),
    ("trap_nr_nha_nga.mp3", MALE, "nhã"),
    ("trap_nr_nha_hoi.mp3", FEMALE, "nhả"),
]

SEM = asyncio.Semaphore(5)


async def synth(filename, voice, text):
    out_path = os.path.join(OUT_DIR, filename)
    if os.path.exists(out_path) and os.path.getsize(out_path) > 1000:
        return (filename, True, "cached")
    async with SEM:
        for attempt in range(3):
            try:
                comm = edge_tts.Communicate(text, voice)
                await comm.save(out_path)
                if os.path.exists(out_path) and os.path.getsize(out_path) > 1000:
                    return (filename, True, f"{os.path.getsize(out_path)}B")
            except Exception as err:
                if attempt == 2:
                    return (filename, False, str(err))
                await asyncio.sleep(0.9 * (attempt + 1))
    return (filename, False, "empty")


async def main():
    results = await asyncio.gather(*(synth(f, v, t) for f, v, t in ITEMS))
    ok = [r for r in results if r[1]]
    bad = [r for r in results if not r[1]]
    print(f"GENERATED {len(ok)}/{len(ITEMS)} MP3s")
    if bad:
        print("FAILED:", bad)
        raise SystemExit(1)


if __name__ == "__main__":
    asyncio.run(main())
