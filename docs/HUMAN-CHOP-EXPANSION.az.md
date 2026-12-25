# Native insan animasiyası — ağac kəsmə sınağı

Əvvəlki redaktə olunan 334 native kadr/58 klip paketini dəyişdirmədən alətlərdən istifadə etdik. Yeni ön və sol kliplərin hər biri 8 native kadrdır. Sağ klip əvvəlki təsdiqlənmiş native mövcud klipdir; yenidən çəkilməyib. Ön görünüşdə birəlli kiçik balta ilə şaquli zərbə, sol/sağ baxışda ikiəlli balta. Bunlar fərqli iş üsullarıdır, eyni ikiəlli balta animasiyasının tam 4 istiqamətli seti deyil.

| İstiqamət | Native kadr | Klip |
|---|---:|---:|
| Ön | 109 | 18 |
| Sol | 95 | 16 |
| Sağ | 95 | 16 |
| Arxa | 51 | 10 |
| Cəm | 350 | 60 |

- Müstəqil arxiv müqayisəsində 334/334 əvvəlki piksel kompoziti, 58/58 klip, 8 406/8 406 ayrı lay renderi və əvvəlki rig/kadr metadatası eynidir.
- Ayrı ön: 101 əvvəlki kadr, 2 828 lay, 8/8 görünən dominant əl–balta sapı; dəstək əli tələb edilməyən birəlli animasiyadır. Sol: 87 əvvəlki kadr, 2 088 lay, 16/16 iki əl–sap təması. Sağ mövcud 16/16. Hər üçündə hadisə 4-cü indeksdə yalnız görünən metal kənar və yerli odun nişanı təmasında baş verir. 24/24 native kadrda hər iki çəkmənin rastrı sabitdir, 0 kənar kəsilmə/şəffaflıq qarışıqlığı; explicit palitra rolları ilə faktiki görünən sahiblik xəritəsi yoxlanıb.
- Godot 4.8 və Phaser actual browser: hər biri 60 klip, 358 oynatma halı; Godot sınaq yoxlayıcısının atlası fayldan oxuma xəbərdarlığı var. Bu release build/collider sınağı deyil.
- Arxa chop: altı alternativ əl hədəfi həqiqi IK-də mümkün olsa da apex siluetində qol başın arxasında qeyri-aydın qalır; bu mərhələdə saxlanılmadı. Arxa qutu daşıma auditi: 50 piksellik qutudan təmaslı 7 vəziyyətdə cəmi 3–5 görünən piksel, iki vəziyyətdə hər iki əl örtülür. Görünməni saxtalaşdırmadıq. Real ağac zərbə/tullanma/loot fizikası yoxdur.

Bədii baxış: ön, sol və sağ zərbənin silueti oxunur; ön baltanın kiçik ölçüsü və birəlli davranışı sağ/sol ikiəlli alətlə tam vahid deyil, arxa qalıb. Premium və bitmiş dörd istiqamətli set kimi qiymətləndirilməyib. Məqsəd mövcud skelet, lay, FK/IK, timeline və native drawing alətlərini real sınaqdan keçirməkdir, yeni generator yaradılmadı.

## Fayllar
human-cardinal-editable.spriteforge — 4 view editable ümumi paket; cardinal-common-clips.zip — 10 ortaq klip (chop yalnız üç view olduğu üçün burada yoxdur); godot.zip / phaser.zip — engine export; preservation-proof.json — əvvəlki paketlə dəqiq müqayisə; front-chop/ və left-chop/ ayrı editable arxiv və sübutlar. Üç native önizləmə ilə əvvəlki sağ klip müqayisəsi ayrıca verilir. Branch work/human-animation-next. Xəritə animasiyası work/living-map-pro istiqamətində ayrıca gedir. Push/main yoxdur.
