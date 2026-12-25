# Reference Studio 0.6 — ortaq material rənglərinin təhlükəsiz ayrılması

## Tapıntı və düzəliş

Mövcud reference_segmentation, dəqiq markerlər və istəyə bağlı material swatch siyahıları əsasında 4-connected geodezik məsafə ilə hissələri ayırır. Köhnə davranışda eyni rəngin bağlı adası ancaq həmin ada daxilində müxtəlif part ownership yarananda qeyri-müəyyən sayılırdı. Eyni RGB iki materialın siyahısında açıq şəkildə verilsə belə, yaxın markerdən əlçatan ortaq kontur pikselləri bir materiala yanlış aid edilə bilirdi.

Opt-in sharedColorPolicy: residual rejimi əlavə edilib. Hər hissə üçün istifadəçinin təsdiqlədiyi allowedColors tələb olunur. İki və daha çox hissədə açıq şəkildə təkrarlanan RGB heç bir hissəyə aid edilmir və keçid/yol kimi istifadə olunmur. Ortaq rəng başlanğıc marker ola bilməz: daha aydın material nümunəsi istənilir. Qoruma, başqa lay örtüyü, alpha və explicit exclusion prioritetləri qalır. Ortaq rəngə görə qalan piksellər ayrıca sayılır; source/marker, part və residual piksellərinin hesabı eyni qaydadadır. Köhnə local default və fingerprint müqaviləsi qorunub; yeni policy öz review fingerprint-inə bağlanır.

UI-da default söndürülmüş **Ortaq rəngləri bölüşdürmə** seçimi var. Hər part rənglə məhdudlaşdırılmadıqda preview düyməsi aktiv olmur, izahlı xəbərdarlıq göstərilir. Ortaq RGB-lərin siyahısı və residual piksel sayı görünür; seçim dəyişəndə əvvəlki Save review ləğv edilir. Bu sadəcə daha ehtiyatlı əl ilə idarə edilən bölüşdürmədir; unknown materialı model tərəfindən avtomatik tanımaq deyil.

## Həqiqi, əvvəldən hazır original asset sınaqları

Mənbə: Blank Asset Benchmark-da ayrıca laylar kimi çəkilmiş original istixana (glass/timber), hasar darvazası (cedar/metal hardware), driftwood (timber/moss, su residual). Segmentation yalnız flattened PNG üzərində işləyib; original editable archive ayrı workspace-də açılıb və ground truth üçün görünən layer ownership + müəllifin açıq material rol rəngləri istifadə edilib. Ortaq kontur pikselləri hər iki materialdan kənar (unknown) sayılıb. Seed coordinates və material swatch-lar əvvəlcədən sabitdir; namizəd nəticəyə uyğun dəyişdirilməyib. Xarici assetlər, training və yeni görsəl material yoxdur.

| Material | Marker-only precision/recall | Legacy + swatch precision/recall | Yeni opt-in precision/recall |
|---|---|---|---|
| İstixana şüşə | 65.13% / 68.83% | 84.50% / 43.52% | 100% / 33.76% |
| İstixana taxta | 54.75% / 24.79% | 82.14% / 42.09% | 100% / 41.63% |
| Darvaza taxta | 88.75% / 55.91% | 81.80% / 100% | 100% / 100% |
| Darvaza hardware | 9.47% / 100% | 100% / 100% | 100% / 100% |
| Driftwood taxta | 99.41% / 57.73% | 100% / 100% | 100% / 100% |
| Driftwood yosun | 30.91% / 100% | 100% / 100% | 100% / 100% |

İstixanada 270, darvazada 113 yanlış kontur təyinatı aradan qaldırılıb. Yeni rejim istixanada 369, darvazada 154 ortaq kontur pikselini residual saxlayır. Driftwood (ortaq rəng yoxdur) regressiya vermir. Bütün 3 real namizəd yalnız təsdiq edilmiş material rənglərində 0 FP çıxardı, lakin istixanada şüşənin böyük hissəsi hələ bölüşdürülmür. Mürəkkəb, bir-birindən ayrı panel sahələri üçün 6 markerin limiti və ortaq konturun təhlükəsiz barrier olması recall-a təsir edir. Bu nəticə materialı tanıma dəqiqliyi deyil; əvvəlcədən rəssam tərəfindən təsdiq edilmiş swatch/marker-lərin təhlükəsiz istifadə edilməsidir.

Müqayisə PNG-lərində soldan sağa original, marker-only overlay, legacy reviewed swatches overlay, yeni opt-in overlay. Truth PNG-lər müstəqil müəllif laylarının semantik rol sübutudur. 3× müqayisədə istixanada hələ bölüşdürülməmiş dam panelləri aydın görünür (rəsmə dəyişiklik deyil).

## İcra sübutu

- node scripts/reference-06-readiness/material-segmentation.js — 3 actual SDK flattened source, read-only preview, separate editable layer copy, source/composite exact və bir Undo; 0 tətbiq olunan rəng/alpha dəyişikliyi. report.json-dakı counts və original hashes.
- node --test tests/reference-segmentation.test.js tests/reference-segmentation-adversarial.test.js tests/reference-segmentation-shared-color.test.js — əvvəlki 11 + yeni 3 test uğurlu. Shared seed, incomplete allowlists, guard priority, isolated part, stale cross-policy fingerprint, real fence SDK/CLI/compact MCP parity.
- CHROMIUM=/tmp/chromium node scripts/check-seeded-segmentation-browser.js sample/reference-06-readiness/material-segmentation/browser sample/blank-asset-benchmark/architecture/fence-gate.png sample/reference-06-readiness/material-segmentation/fence-browser-recipe.json — EN1440 və AZ390 Chrome faktiki browser PASS. Explicit policy off/on, review invalidation, exact source/part copy, Undo, default flat-field abstention/barrier, no page overflow and no browser errors.

**Qəbul:** texniki, backward-compatible idarə olunan təhlükəsizlik rejimi kimi PASS. Generalized material recognition, mürəkkəb panel coverage və avtomatik premium visual output kimi qəbul edilməyib. Bədii bal verilməyib, production asset dəyişdirilməyib.
