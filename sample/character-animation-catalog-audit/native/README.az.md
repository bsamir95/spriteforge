# Native müəllif personajlarının animasiya auditi

Bu audit generator kataloqundakı 37 standart/extended klipi hazırkı hər native personajda mövcud saymır. Faktiki portativ mənbə layihələri və təsdiqlənmiş directionSet ID-ləri yoxlanıb; donor/test nüsxələri sayılmayıb.

| Mənbə | İstiqamət sayı | Kadr | Faktiki kliplər |
| --- | ---: | ---: | --- |
| 32px herbalist | 8 | 72 | idle, walk |
| 16px compact | 8 | 40 | idle, walk |
| Cəngavər | 8 | 72 | idle, walk |
| Ork | 8 | 72 | idle, walk |
| Qadın | 8 | 72 | idle, walk |
| 32px crate grip/socket | 1 (ön) | 15 | idle, walk, crate-lift |
| 16px crate grip/socket | 1 (ön) | 9 | idle, walk, crate-lift |
| Əvvəlki V3 worker | 4 | 104 | idle, walk, run, water |
| Əvvəlki original worker | 4 | 104 | idle, walk, run, water |

560 real kadr, 50 istiqamət asset-i, 118 faktiki klip. 18 mühərrik paketi (Godot və Phaser hər mənbəyə), 1120 atlas kadrının RGBA bayt yoxlaması — **0 fərq**; 236 klip metadata yoxlaması, loop, istiqamət, playback sırası, müddət, event, anchor, pivot və oyun socket/hitbox metadata tam eynidir. Portativ layihə təkrar export/import sonrası bütün 560 kadrın native RGBA, frame/skeleton/clips/gameSockets eynidir; mənbələrin layihə hash və daxili vəziyyəti dəyişməyib.

0 boş kadr, 0 yarı-şəffaf piksel, 0 səkkiz-qonşuluq ayrılan siluet. 16 kadr sərhədə toxunur: 32px herbalist, knight, orc və woman-da hər birinin down-left raw 1/2 və down-right raw 5/6 kadrında alt çəkmə Y31. Kənara toxunma kəsilmə olduğunu sübut etmir; əvvəlki qəbul edilmiş reframe saxlanıb. Əvvəlki original worker-in left water 14/15 kadrında 4-qonşuluqla nazik diaqonal spout hissələri ayrı [277,2,1], 8-qonşuluqda bağlıdır; V3 versiyada daha oxunaqlıdır. Təqdimat: historical-water-left-comparison-4x.png.

518 skeletal poza kadrı; 112 nonzero oynaq fırlanma kadrı; 114 aktiv IK hədəfi kadrı; maksimum faktiki IK xəta ~1.0×10⁻⁸ px, >0,5 px olan yoxdur. 24 oyun socket kadrı yalnız iki ön grip nüsxəsində, 46 event kadrı (40 tarixi worker +6 grip). Bu rəqəmlər yeni 8-yön personajlarının hazır olmayan run/attack/jump/farming və s. kliplərinin mövcudluğu demək deyil. İstiqamət/klip boşluqları hər mənbə üçün native-audit.json-da ayrı yazılıb.

Native grid fayllarında hər sıra bir istiqamət/klipdir; sıra xəritəsi müvafiq *-proof.json gridRows sahəsində. Godot/Phaser paketinin həqiqi runtime playback yoxlaması ayrıca aparılır; bu alt audit yalnız faktiki export metadata/atlas və portativ reopen-dir. Bədii qəbul iddiası yoxdur.

Təkrar icra:
    node sample/character-animation-catalog-audit/native/audit.mjs
    python sample/character-animation-catalog-audit/native/check_packs.py
