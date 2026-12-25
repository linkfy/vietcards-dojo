#!/usr/bin/env python3
import asyncio
import os
import sys
import edge_tts

OUT_DIR = "/home/antigravity/vietcards/public/assets/audio"
os.makedirs(OUT_DIR, exist_ok=True)

FEMALE_VOICE = "vi-VN-HoaiMyNeural"
MALE_VOICE = "vi-VN-NamMinhNeural"

ITEMS = [
    # --- 36 WORD CARDS ---
    ("card_xin_chao.mp3", FEMALE_VOICE, "Xin chào"),
    ("card_cam_on.mp3", FEMALE_VOICE, "Cảm ơn"),
    ("card_toi.mp3", FEMALE_VOICE, "Tôi"),
    ("card_ban.mp3", FEMALE_VOICE, "Bạn"),
    ("card_co.mp3", FEMALE_VOICE, "Có"),
    ("card_khong.mp3", FEMALE_VOICE, "Không"),
    ("card_nuoc.mp3", FEMALE_VOICE, "Nước"),
    ("card_ca_phe.mp3", FEMALE_VOICE, "Cà phê"),
    ("card_muon.mp3", FEMALE_VOICE, "Muốn"),
    ("card_an.mp3", FEMALE_VOICE, "Ăn"),
    ("card_uong.mp3", FEMALE_VOICE, "Uống"),
    ("card_pho.mp3", FEMALE_VOICE, "Phở"),
    ("card_banh_mi.mp3", FEMALE_VOICE, "Bánh mì"),
    ("card_sua_da.mp3", FEMALE_VOICE, "Sữa đá"),
    ("card_bao_nhieu.mp3", FEMALE_VOICE, "Bao nhiêu"),
    ("card_tien.mp3", FEMALE_VOICE, "Tiền"),
    ("card_cho_toi.mp3", FEMALE_VOICE, "Cho tôi"),
    ("card_mot.mp3", FEMALE_VOICE, "Một"),
    ("card_hai.mp3", FEMALE_VOICE, "Hai"),
    ("card_ngon.mp3", FEMALE_VOICE, "Ngon"),
    ("card_rat.mp3", FEMALE_VOICE, "Rất"),
    ("card_nhieu.mp3", FEMALE_VOICE, "Nhiều"),
    ("card_xin_loi.mp3", FEMALE_VOICE, "Xin lỗi"),
    ("card_hieu.mp3", FEMALE_VOICE, "Hiểu"),
    ("card_di.mp3", FEMALE_VOICE, "Đi"),
    ("card_o_dau.mp3", FEMALE_VOICE, "Ở đâu"),
    ("card_thang.mp3", FEMALE_VOICE, "Thẳng"),
    ("card_re_phai.mp3", FEMALE_VOICE, "Rẽ phải"),
    ("card_hom_nay.mp3", FEMALE_VOICE, "Hôm nay"),
    ("card_cay.mp3", FEMALE_VOICE, "Cay"),
    ("card_thich.mp3", FEMALE_VOICE, "Thích"),
    ("card_hoc.mp3", FEMALE_VOICE, "Học"),
    ("card_tieng_viet.mp3", FEMALE_VOICE, "Tiếng Việt"),
    ("card_ten_la_gi.mp3", FEMALE_VOICE, "Tên là gì?"),
    ("card_nhe.mp3", FEMALE_VOICE, "Nhé"),
    ("card_duoc.mp3", FEMALE_VOICE, "Được"),

    # --- 24 SENTENCE FUSION RECIPES ---
    ("phrase_xin_chao_ban.mp3", FEMALE_VOICE, "Xin chào bạn!"),
    ("phrase_cam_on_ban.mp3", FEMALE_VOICE, "Cảm ơn bạn!"),
    ("phrase_khong_co.mp3", FEMALE_VOICE, "Không có."),
    ("phrase_ca_phe_sua_da.mp3", FEMALE_VOICE, "Cà phê sữa đá."),
    ("phrase_bao_nhieu_tien.mp3", FEMALE_VOICE, "Bao nhiêu tiền?"),
    ("phrase_rat_ngon.mp3", FEMALE_VOICE, "Rất ngon!"),
    ("phrase_khong_cay.mp3", FEMALE_VOICE, "Không cay."),
    ("phrase_di_thang.mp3", FEMALE_VOICE, "Đi thẳng."),
    ("phrase_cam_on_rat_nhieu.mp3", FEMALE_VOICE, "Cảm ơn rất nhiều!"),
    ("phrase_toi_khong_hieu.mp3", FEMALE_VOICE, "Tôi không hiểu."),
    ("phrase_toi_muon_an.mp3", FEMALE_VOICE, "Tôi muốn ăn."),
    ("phrase_toi_muon_uong.mp3", FEMALE_VOICE, "Tôi muốn uống."),
    ("phrase_cho_toi_mot_pho.mp3", FEMALE_VOICE, "Cho tôi một phở."),
    ("phrase_cho_toi_hai_banh_mi.mp3", FEMALE_VOICE, "Cho tôi hai bánh mì."),
    ("phrase_pho_rat_ngon.mp3", FEMALE_VOICE, "Phở rất ngon!"),
    ("phrase_hom_nay_toi_hoc.mp3", FEMALE_VOICE, "Hôm nay tôi học."),
    ("phrase_toi_muon_uong_ca_phe.mp3", FEMALE_VOICE, "Tôi muốn uống cà phê."),
    ("phrase_toi_thich_an_pho.mp3", FEMALE_VOICE, "Tôi thích ăn phở."),
    ("phrase_cho_toi_mot_ca_phe_sua_da.mp3", FEMALE_VOICE, "Cho tôi một cà phê sữa đá."),
    ("phrase_cho_toi_mot_pho_nhe.mp3", FEMALE_VOICE, "Cho tôi một phở nhé."),
    ("phrase_toi_thich_hoc_tieng_viet.mp3", FEMALE_VOICE, "Tôi thích học tiếng Việt."),
    ("phrase_toi_khong_an_cay.mp3", FEMALE_VOICE, "Tôi không ăn cay."),
    ("phrase_xin_loi_toi_khong_hieu.mp3", FEMALE_VOICE, "Xin lỗi, tôi không hiểu."),
    ("phrase_hom_nay_ca_phe_rat_ngon.mp3", FEMALE_VOICE, "Hôm nay cà phê rất ngon!"),

    # --- TONE TRAP MINIMAL PAIRS (distinct audio for every word) ---
    ("trap_ma_ngang.mp3", FEMALE_VOICE, "ma"),
    ("trap_ma_sac.mp3", FEMALE_VOICE, "má"),
    ("trap_ma_huyen.mp3", FEMALE_VOICE, "mà"),
    ("trap_ma_nga.mp3", FEMALE_VOICE, "mã"),
    ("trap_ma_nang.mp3", FEMALE_VOICE, "mạ"),
    ("trap_ma_hoi.mp3", FEMALE_VOICE, "mả"),

    ("trap_ban_sac.mp3", MALE_VOICE, "bán"),
    ("trap_ban_nang.mp3", MALE_VOICE, "bạn"),
    ("trap_ban_huyen.mp3", MALE_VOICE, "bàn"),

    ("trap_co_ngang.mp3", FEMALE_VOICE, "cô"),
    ("trap_co_sac.mp3", FEMALE_VOICE, "cố"),
    ("trap_co_hoi.mp3", FEMALE_VOICE, "cổ"),

    ("trap_da_sac.mp3", MALE_VOICE, "đá"),
    ("trap_da_nga.mp3", MALE_VOICE, "đã"),
    ("trap_da_hoi.mp3", MALE_VOICE, "đả"),

    ("trap_ba_ngang.mp3", FEMALE_VOICE, "ba"),
    ("trap_ba_huyen.mp3", FEMALE_VOICE, "bà"),
    ("trap_ba_sac.mp3", FEMALE_VOICE, "bá"),

    ("trap_mo_ngang.mp3", MALE_VOICE, "mơ"),
    ("trap_mo_huyen.mp3", MALE_VOICE, "mờ"),
    ("trap_mo_hoi.mp3", MALE_VOICE, "mở"),

    ("trap_ca_ngang.mp3", FEMALE_VOICE, "ca"),
    ("trap_ca_sac.mp3", FEMALE_VOICE, "cá"),
    ("trap_ca_huyen.mp3", FEMALE_VOICE, "cà"),

    ("trap_la_ngang.mp3", MALE_VOICE, "la"),
    ("trap_la_sac.mp3", MALE_VOICE, "lá"),
    ("trap_la_huyen.mp3", MALE_VOICE, "là"),

    ("trap_di_ngang.mp3", FEMALE_VOICE, "đi"),
    ("trap_di_sac.mp3", FEMALE_VOICE, "đí"),
    ("trap_di_huyen.mp3", FEMALE_VOICE, "đì"),

    ("trap_bo_ngang.mp3", MALE_VOICE, "bo"),
    ("trap_bo_huyen.mp3", MALE_VOICE, "bò"),
    ("trap_bo_sac.mp3", MALE_VOICE, "bó"),

    ("trap_to_ngang.mp3", FEMALE_VOICE, "tơ"),
    ("trap_to_huyen.mp3", FEMALE_VOICE, "tờ"),
    ("trap_to_sac.mp3", FEMALE_VOICE, "tớ"),

    ("trap_dau_ngang.mp3", MALE_VOICE, "dâu"),
    ("trap_dau_huyen.mp3", MALE_VOICE, "dầu"),
    ("trap_dau_sac.mp3", MALE_VOICE, "dấu"),

    # --- 6 PROFESSOR BATTLE INTROS (gender-matched) ---
    ("prof_lan.mp3", FEMALE_VOICE, "Xin chào! Tôi là cô Lan. Hãy bắt đầu nhé!"),
    ("prof_minh.mp3", MALE_VOICE, "Chào bạn! Hôm nay bạn muốn ăn phở không?"),
    ("prof_mai.mp3", FEMALE_VOICE, "Hãy nghe kỹ thanh điệu và ghép câu cho đúng!"),
    ("prof_hung.mp3", MALE_VOICE, "Đường đi không dễ đâu. Bạn sẵn sàng chưa?"),
    ("prof_linh.mp3", FEMALE_VOICE, "Ở Huế, một sai lầm nhỏ sẽ phải trả giá!"),
    ("prof_bao.mp3", MALE_VOICE, "Rất tốt. Hãy cho ta thấy sức mạnh tiếng Việt của ngươi!"),
]

SEM = asyncio.Semaphore(5)

async def synth_one(filename: str, voice: str, text: str) -> tuple[str, bool, str]:
    out_path = os.path.join(OUT_DIR, filename)
    if os.path.exists(out_path) and os.path.getsize(out_path) > 1000:
        return (filename, True, "cached")
    async with SEM:
        for attempt in range(4):
            try:
                comm = edge_tts.Communicate(text=text, voice=voice, rate="-4%")
                await comm.save(out_path)
                if os.path.exists(out_path) and os.path.getsize(out_path) > 1000:
                    return (filename, True, f"{os.path.getsize(out_path)}B")
            except Exception as exc:
                await asyncio.sleep(0.8 * (attempt + 1))
                last_err = str(exc)
        return (filename, False, locals().get("last_err", "too small"))

async def main():
    results = await asyncio.gather(*(synth_one(f, v, t) for f, v, t in ITEMS))
    ok = [r for r in results if r[1]]
    fail = [r for r in results if not r[1]]
    print(f"Generated {len(ok)}/{len(results)} neural MP3 clips.")
    if fail:
        print("FAILURES:")
        for r in fail:
            print(" ", r)
        sys.exit(1)

if __name__ == "__main__":
    asyncio.run(main())
