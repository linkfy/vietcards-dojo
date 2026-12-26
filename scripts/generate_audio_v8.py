#!/usr/bin/env python3
"""Generate 63 new Vietnamese neural TTS MP3 clips for VietCards Dojo v8.0."""
import asyncio
import os
import edge_tts

OUT_DIR = "/home/antigravity/vietcards/public/assets/audio"
os.makedirs(OUT_DIR, exist_ok=True)

FEMALE = "vi-VN-HoaiMyNeural"
MALE = "vi-VN-NamMinhNeural"

ITEMS = [
    # --- 27 NEW WORD CARDS ---
    ("card_ba.mp3", FEMALE, "Ba"),
    ("card_bon.mp3", FEMALE, "Bốn"),
    ("card_nam.mp3", FEMALE, "Năm"),
    ("card_sau.mp3", FEMALE, "Sáu"),
    ("card_bay.mp3", FEMALE, "Bảy"),
    ("card_tam.mp3", FEMALE, "Tám"),
    ("card_chin.mp3", FEMALE, "Chín"),
    ("card_muoi.mp3", FEMALE, "Mười"),
    ("card_tram.mp3", FEMALE, "Trăm"),
    ("card_it.mp3", FEMALE, "Ít"),
    ("card_lon.mp3", FEMALE, "Lớn"),
    ("card_nho.mp3", FEMALE, "Nhỏ"),
    ("card_nong.mp3", FEMALE, "Nóng"),
    ("card_lanh.mp3", FEMALE, "Lạnh"),
    ("card_re.mp3", FEMALE, "Rẻ"),
    ("card_dat.mp3", FEMALE, "Đắt"),
    ("card_tot.mp3", FEMALE, "Tốt"),
    ("card_dep.mp3", FEMALE, "Đẹp"),
    ("card_mua.mp3", FEMALE, "Mua"),
    ("card_ban_v.mp3", FEMALE, "Bán"),
    ("card_nha.mp3", FEMALE, "Nhà"),
    ("card_cho.mp3", FEMALE, "Chợ"),
    ("card_gan.mp3", FEMALE, "Gần"),
    ("card_xa.mp3", FEMALE, "Xa"),
    ("card_nhanh.mp3", FEMALE, "Nhanh"),
    ("card_cham.mp3", FEMALE, "Chậm"),
    ("card_ngay_mai.mp3", FEMALE, "Ngày mai"),

    # --- 18 NEW SENTENCE FUSIONS ---
    ("phrase_rat_tot.mp3", FEMALE, "Rất tốt!"),
    ("phrase_rat_dep.mp3", FEMALE, "Rất đẹp!"),
    ("phrase_rat_re.mp3", FEMALE, "Rất rẻ!"),
    ("phrase_rat_dat.mp3", FEMALE, "Rất đắt!"),
    ("phrase_rat_lon.mp3", FEMALE, "Rất lớn!"),
    ("phrase_rat_nho.mp3", FEMALE, "Rất nhỏ!"),
    ("phrase_khong_nhieu.mp3", FEMALE, "Không nhiều."),
    ("phrase_nha_gan.mp3", FEMALE, "Nhà gần."),
    ("phrase_cho_xa.mp3", FEMALE, "Chợ xa."),
    ("phrase_di_nhanh.mp3", FEMALE, "Đi nhanh!"),
    ("phrase_di_cham.mp3", FEMALE, "Đi chậm."),
    ("phrase_ca_phe_nong.mp3", FEMALE, "Cà phê nóng."),
    ("phrase_nuoc_lanh.mp3", FEMALE, "Nước lạnh."),
    ("phrase_cho_toi_ba_ca_phe.mp3", FEMALE, "Cho tôi ba cà phê."),
    ("phrase_toi_muon_mua_pho.mp3", FEMALE, "Tôi muốn mua phở."),
    ("phrase_ngay_mai_di_cho.mp3", FEMALE, "Ngày mai đi chợ."),
    ("phrase_pho_nong_rat_ngon.mp3", FEMALE, "Phở nóng rất ngon!"),
    ("phrase_cho_toi_muoi_banh_mi.mp3", FEMALE, "Cho tôi mười bánh mì."),

    # --- 12 SUBBOSS INTROS ---
    ("sub_sub_an.mp3", MALE, "Chào bạn! Tôi là An. Hãy đếm cùng tôi nhé!"),
    ("sub_sub_thu.mp3", FEMALE, "Xin chào! Uống nước hay cà phê nào?"),
    ("sub_sub_nam.mp3", MALE, "Nóng hay lạnh? Chọn nhanh lên nhé!"),
    ("sub_sub_vy.mp3", FEMALE, "Nhiều hay ít? Ở chợ này phải nhanh!"),
    ("sub_sub_khang.mp3", MALE, "Đèn lồng lớn hay nhỏ? Nghe kỹ nào!"),
    ("sub_sub_ngoc.mp3", FEMALE, "Rẻ hay đắt? Bạn có muốn mua không?"),
    ("sub_sub_hai.mp3", MALE, "Nhà gần hay chợ xa? Đi thẳng nhé!"),
    ("sub_sub_yen.mp3", FEMALE, "Biển rộng lắm! Hôm nay hay ngày mai?"),
    ("sub_sub_duc.mp3", MALE, "Đi nhanh hay đi chậm? Cẩn thận đấy!"),
    ("sub_sub_hoa.mp3", FEMALE, "Huế rất đẹp! Bạn có thích học không?"),
    ("sub_sub_quang.mp3", MALE, "Mười, trăm! Kiến thức là sức mạnh!"),
    ("sub_sub_phuc.mp3", MALE, "Sáu thanh điệu! Chuẩn bị cho thử thách!"),

    # --- 6 DRAGON LEAGUE INTROS ---
    ("league_lan.mp3", FEMALE, "Không còn gợi ý đâu! Cho tôi thấy bản lĩnh của bạn!"),
    ("league_minh.mp3", MALE, "Ở Giải Đấu Rồng, một giây chậm là thua!"),
    ("league_mai.mp3", FEMALE, "Ánh sáng đèn lồng chỉ soi cho người nhớ rõ!"),
    ("league_hung.mp3", MALE, "Không bản đồ, không gợi ý! Vượt qua vịnh lớn nào!"),
    ("league_linh.mp3", FEMALE, "Hoàng cung Huế thử thách trí nhớ tuyệt đối của ngươi!"),
    ("league_bao.mp3", MALE, "Đỉnh cao tiếng Việt! Hãy đánh bại sức mạnh Rồng thật sự!"),
]

SEM = asyncio.Semaphore(6)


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
                await asyncio.sleep(0.8 * (attempt + 1))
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
