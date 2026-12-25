# Yeni lisenziyalı material namizədləri (research-only)

Üç müstəqil müəllifin orijinal, CC0 və generativ AI istifadə edilmədiyini göstərən əsas müəllif səhifələri yoxlanılıb. Faktiki free download-dan əldə olunmuş source PNG-lər SHA ilə qeyd olunub:

- [Crumpaloo RPG](https://crumpaloo.itch.io/gagw): 92 dəqiq cloth, 150 metal etiketli opaque pixel; 151 unknown opaque.
- [Newc42 Medieval Fantasy Items](https://newc-42.itch.io/medieval-fantasy-16-x-16-pixel-art-items): 34 metal blade pixel, 115 unknown. 16×16 original, source crop byte-exact.
- [Wonki Son Rocks](https://wonki-son.itch.io/free-top-down-rocks-packs): source 4× enlarged image, geri çevirmə/yenidən 4× nearest exact. 4 qaya crop, 1 019 reviewed stone core, 293 unknown opaque, 392 partial; bu **yalnız diaqnostik**, strict native admission manifestindən kənardadır. Böyük original sheet-də 6232 partial-alpha native pixels. Onu native source-original kimi qəbul etmirik.

5 strict train-intake namizəd (2 müəllif, 276 reviewed opacity və 266 unknown opaque pixel) mövcud frozen manifestlə qarışdırılmır; 4 rock diagnostic ayrıca. Şəkil maskalarını yalnız aydın native sahələrdə əl ilə reviewed formalarla qeyd etdik. Köhnə 68 ilə exact RGBA duplicate 0; bu, bütün semantik near-duplicate riski yox demək deyil. Lisenziya qeydləri manifestdə; no transfer to runtime, no automatic training, no copyrighted third-party game extraction.

Həqiqi provenance/label preflight: native intake 5/5 və 2/2 source files, RGBA crop exact, admission fail (44 blocker). Tarixi 68 + candidate 5 = 73 şəkil, 23 989 reviewed pixel, 10 065 unknown opaque. Cloth üçün 1→2, metal üçün 1→2 müəllif (min 64 reviewed pixel/author/class); metal 2-ci namizəd Newc42 cəmi 34 olduğu üçün hələ eligible müəllif deyil. Train dominant share cloth 100%→96.69%, metal 97.96%→91.10%; daş hələ 0. 36 blocker qalır. Historical holdout artıq açılıb və **yeni blind test deyil**. Heç bir model yenidən fit edilməyib. Ceramic üçün aydın lisenziyalı yeni insan artwork mənbəsi bu sınaqda yetərli tapılmadı; AI-generated alternativ qəbul edilmədi.

Təkrar: repository kökündə
    python -B sample/material-candidate-intake-dec25/prepare.py
    python -B sample/material-candidate-intake-dec25/prepare-native-manifest.py sample/material-candidate-intake-dec25
    python -B scripts/material-learning/coverage-preflight.py --manifest sample/material-candidate-intake-dec25/native-manifest.json --out output/data-coverage/intake-audit.json --require-ready

3 coverage fail gözlənilir, integrity pass. Yeni balanslı independent müəllif materialı və təzə validation/test data olmadan fit/production qoyulmur.

## Əlavə sınaq: 0x72

Dördüncü müstəqil müəllif [Robert / 0x72](https://0x72.itch.io/16x16-dungeon-tileset), müəllif səhifəsi CC0 və dəyişiklik/paylaşma/kommersiya istifadəsini açıq bildirir. Orijinal ZIP hash 4749333cf50b35c025d889bc9ae63e61b101c5f1d226ce742bdc6106a01cf984. 4 native source member dəqiq: daş column 162, carved gargoyle 80, cloth flag 63, metal grating 47; 1086 unassessed opaque. Heç bir resample və partial-alpha label yoxdur. Su və qarışıq hörgü hissəsi naməlum saxlanıb. Öz mənbə və maskalar ayrıca, `0x72-review.png` actual native board.

Yekun strict intake: **9 real şəkil, 3 müəllif, 628 reviewed pixels** (242 stone, 155 cloth, 231 metal) və 1352 unassessed opaque. 4 Wonki rock hələ diagnostic-only. Tarixi + yeni coverage audit **77 şəkil / 14 mənbə / 10 müəllif / 24 341 reviewed, 11 151 unassessed opaque**. Train stone 0→1 eligible müəllif; cloth və metal 1→2; metal dominant share 97.96%→89.50%, cloth 100%→94.54%. 37 admission blocker (daş kateqoriyasının single-author dominance warning-i indi ayrıca yaranır); bu sayın artması rəsm keyfiyyəti azalması demək deyil, ölçən qaydanın daha çox qüsuru aşkar etməsidir. Yeni validation/test yoxdur. `all-native-candidates.json` snapshot, `intake-audit-9.json` və `combined-audit-77.json` integrity pass/gate fail. Model fit edilməyib.
