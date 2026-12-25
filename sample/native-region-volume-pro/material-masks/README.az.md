# Named material mask — explicit görünən üst lay mülkiyyəti

Konkret boşluq: material_masks.preview mövcud/default contribution qaydasında composite-dən seçilən layları çıxarıb müqayisə edir. Seçilmiş üst görünən layın rəngi altdakı layın rəngi ilə eyni olduqda, mask bu pikseli belə seçimdən çıxarır. Bu əvvəlki konservativ müqavilənin hissəsidir; dəyişdirilmədi. Ancaq hazır layı redaktə etmək istəyən rəssam üçün sahənin bütöv seçilməsinə mane olur. Ən böyük real nümunə söyüdün tacıdır: 669 piksel itir.

Eyni tool-a opt-in ownership: topmost parametri əlavə edilib. Yalnız istifadəçinin göstərdiyi normal, uyğunlaşmış statik raster layın görünən, tam opaque və composite ilə exact RGBA pikselləri seçilir. Üstdə başqa layın hər hansı faktiki örtüyü varsa (yarı şəffaf, eyni rəng, offset, raster mask), piksel konservativ çıxarılır. Gizli lay və effective frame order düzgün nəzərə alınır. Seçilmiş rənglər, 4-connected seeds, boolean seçim, qorunan sahə, version/fingerprint/save/activate müqavilələri qalır. Köhnə default response və fingerprint dəyişmir. Yeni mülkiyyət rejimi xüsusi fingerprint ilə pinlənir.

## Həqiqi native lay sübutu

Mənbə: Blank Asset Benchmark-ın 3 original editable archive nümunəsi; SDK read-only preview, müstəqil ground truth (seçilmiş layın opaque pixel-i + üst laylarda 0 coverage). Hər bir test həmin layın rənglərinin tam siyahısını istifadə edir. Bu lay mülkiyyətidir, semantic material classification deyil (məsələn, istixananın roof layında şüşə və taxta trim birlikdə ola bilər). Mükəmməl semantic material tanıma iddia olunmur.

| Orijinal lay | Köhnə contribution | Topmost | FN / FP |
|---|---:|---:|---|
| İstixana damı | 1994 / 2088 (95.50%) | 2088 / 2088 | 0 / 0 |
| Zindanın döymə səthi | 148 / 150 (98.67%) | 150 / 150 | 0 / 0 |
| Söyüdün əsas tacı | 1338 / 2007 (66.67%) | 2007 / 2007 | 0 / 0 |

Müqayisə PNG-ləri soldan sağa: original, contribution overlay, topmost overlay, bərpa edilmiş owner pixels (narıncı). Narıncı mask texniki ölçüdür, assetdə rəng dəyişiklik deyil. Mənbə PNG, workspace revision, metadata və laylar dəyişməyib. report.json exact SHA, rənglər, mask metrics, output paths.

Test əmrləri:
- node scripts/native-region-volume-pro/material-mask-ownership.js
- node --test tests/material-mask-ownership.test.js
- node --test tests/material-mask-ownership.test.js tests/material-masks.test.js tests/material-mask-capacity-parity.test.js tests/material-mask-refinement.test.js tests/material-brush.test.js tests/material-regions.test.js

Son fokus suite 23/23 keçdi. Yeni 4 test əməliyyatın holes/same-RGB/yarı şəffaf üst örtük/offset/hidden/protection/multi-layer/seeds/mask/frame order davranışını, stale cross-mode fingerprint, real 3 assetdə exact PNG, editable və portable round trip, controlled paint və Undo, SDK/CLI/compact MCP parity ilə yoxlayır. Heç bir real artwork üzərində yeni rəngləmə qəbul edilməyib.

Açıq məhdudiyyət: flatten edilmiş RGB-dən məlum olmayan materialı tanımaq, mesh/animasiya/yarı şəffaf target semantic region və ground-truth material alt-sahələrinin avtomatik ayrılması bu modun məqsədi deyil. Namizəd alət mövcud semantic labels/mixed material/ramp seçimlərindən ayrı şəkildə, yalnız məlum authored layer ownership üçün işləyir.
