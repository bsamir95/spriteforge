# SpriteForge 0.6 hazırlığı — nəzarətli referans redaktəsi

**Status:** inkişaf namizədi; package 0.5.0 olaraq saxlanılır. Bu mərhələ avtomatik material tanıma, tam 3D rekonstruksiya və ya premium bədii keyfiyyət iddiası deyil. Yeni public MCP aləti əlavə edilməyib.

Baza `b17b611`, ayrıca `work/reference-06-readiness-pro`. Əvvəlki işlər ehtiyat Git bundle-dan SHA256 və git bundle verify ilə yoxlanaraq bərpa edilib. Main, push və buraxılış yoxdur.

## Tapılan real zəifliklər və düzəlişlər

| Problem | Həll | Sübut |
|---|---|---|
| Flatten edilmiş PNG-də ortaq kontur rəngi materiala yanlış aid edilir | `reference_segmentation.preview/apply` seçimli `sharedColorPolicy: "residual"`. Hər hissə üçün açıq reviewed RGB swatches tələb olunur; ortaq rəngdə seed qəbul edilmir, rəng traversal-dan da çıxarılır. Köhnə local davranış default qalır. | Üç orijinal assetdə 383 false-positive aradan qalxdı. |
| İki müstəqil səth üçün ayrıca boz kateqoriya layı tələb olunur | `material_relief.preview/apply` seçimli `guidePlaneMaskIds`: 2–8 ayrı target maska, overlap/missing/unused/stale fail-closed. Grayscale guide metodu qorunur. | Qəsr 140+120 maska pikseli, 195 hündürlük nümunəsi. Səhv dəyişiklik 30→0; 75 doğru gradient pikseli qalır. Əlavə plane label layı 1→0. |
| 2× itkisiz şəbəkə tapılması daha düzgün 4× native bərpa variantını gizlədir | `pixel_refinement.approx_grid_*` seçimli `includeExactAlternatives` və exact alternative scale metadata. İstifadəçi açıq şəkildə loss-aware variantı seçir; default exact-first saxlanılır; təsdiq və fingerprint məcburidir. | Su zanbağı, qamış, zindan və istixana: 8755 native canvas pikseli cəmi, 0 fərqli RGBA. 4× nəzarətli böyütmə + 2×2 RGB səhv klasteri; təbii AI renderi deyil. |
| Reference Studio-dan material maska/relyef alətinə keçid dolayıdır | Edit mərhələsində kontekstual Material Brush Studio qısa yolu. 35 əvvəlki marşrut saxlanır. | EN1440/AZ390/RU1024 real brauzer, seçim, preview, tətbiq, Undo və mode dəyişdirmə. |
| npm paketi README-nin vizual istinadlarını daşımırdı | Yalnız curated native PNG/GIF qalereya paketə daxil edilib; hər iki README lokal image linki tarball testində yoxlanır. Böyük pilot ZIP/arxiv/dataset daxil deyil. | Runtime büdcə 8 MiB sıxılmış / 16 MiB açılmış həddən aşağıdır. |
| Yeni referans alətlərinin bir hissəsi CI-yə daxil edilməmişdi | Ayrı Ubuntu 24.04 `reference-readiness` job; optional Python 3.12 venv, native/OpenCV, real Chromium routes; nəticə və log artefaktı. Adi npm runtime Python asılılığından azaddır. | Gate lokal icra olunur; GitHub remote CI nəticəsi yalnız push-dan sonra məlum olacaq. |

## Material ayrılmasının dürüst ölçülməsi

Ground truth öncədən müəllif layer ownership + material rəng rolu ilə hazırlanıb; alət yalnız flatten olunmuş raster və istifadəçi işarələrini görür. Ortaq kontur rəngi unknown hesab olunur (avtomatik mənalı ad verilmir).

| Obyekt | Əvvəl TP / FP | Yeni TP / FP | Əvvəl → yeni coverage |
|---|---:|---:|---:|
| Şüşəli istixana | 1387 / 270 | 1174 / 0 | 43.03% → 36.43% |
| Taxta-metal darvaza | 524 / 113 | 524 / 0 | 100% → 100% |
| Mamırlı ağac | 308 / 0 | 308 / 0 | 100% → 100% |
| Cəmi | 2219 / 383 | 2006 / 0 | 54.72% → 49.47% |

Dəqiqlik 85.28%→100%, amma coverage azalır. Bu 3 local holdout-un ölçüsüdür, universal göstərici deyil. İstixananın şüşəsi ayrıca 33.76%, taxta hissəsi 41.63% əhatə olunur. Təhlükəsiz olmayan hissə source layer-də qalır; bu, istifadəçinin manual işi hələ çoxdur deməkdir. Növbəti real alət problemi: bir-birindən ayrı eyni material hissələrini reviewed, opt-in seçmək, incorrect material spill olmadan əhatəni artırmaq.

## Python-un konkret işi

`scripts/reference-06-readiness/verify-native-evidence.py` NumPy + OpenCV ilə real PNG-lərdən 18 material maska müqayisəsi, 4 grid recovery, 3 relief müqayisəsi aparır. JS report rəqəmləri müstəqil oxunmuş RGBA/alpha nəticələrinə uyğun gəlib; training və model deployment yoxdur. Runtime optional `python_analysis` plugin-i hazırdır, mövcud CLI/MCP/REST/SDK testləri açıq interpreter ilə yoxlanır. JS ilə yaxşı həll olunan əsas redaktə alətləri səbəbsiz Python-a daşınmır.

## İstifadə qaydası

- Reference Studio → Prepare/reference; approximate grid dialog-da loss-free şəbəkə varsa əvvəl onu nəzərdən keçir. Mənbənin daha yüksək miqyasda olduğunu bilirsənsə alternative review seç, native preview müqayisə et, açıq şəkildə loss qəbul et.
- Select pixels → Separate marked material parts: ad və seed-ləri özün seç, hər material üçün dəqiq icazəli rənglər göstər, shared-color residual seçimini aktivləşdir. Overlay-də atanmış və qalan sahəyə bax. Editable copy saxla.
- Edit asset → Material Brush Studio: material maskalarını saxla; relyefdə authored height qatını seç və named masks rejimində ən az iki ayrı maska işarələ. Preview və Apply ayrı əməliyyatlardır; overlap və çatışmayan maska daxil olduqda commit rədd olunur.

## 0.6 qəbuluna qalan real işlər

1. Xarici və yeni yaradılmış müxtəlif 6+ müstəqil asset ailəsi, lisenziya/provenance, əvvəlcədən qapalı target/protected mask və manual müqayisə. Məqsəd material precision ≥95%, coverage ≥85% (hər ailə üzrə), abstention və unsupported FP ayrıca. Bu hədəflər hələ keçilməyib; hazırkı istixana coverage 36.43%.
2. Həcmi/forma: explicit guide/plane/projection işləyir, amma yeni mürəkkəb obyektin gizli səthini və kameranı avtomatik müəyyən edən həll yoxdur; görünən müstəvilər üçün ground truth, non-planar refusal, silhouette/holes/pivot 100% qoruma.
3. Project Style DNA: yeni referans və native obyektin 1× kontekstdə real görünüşü, palette/scale/shadows; təkcə rang uyğunluğu premium keyfiyyət sayıla bilməz.
4. Optional Vision: mock/loopback transport təsdiqlənir, canlı provider keyfiyyəti API açarı olmadan təsdiqlənmir. Provider istəyə bağlı; offline manual və deterministic fallback əsasdır.
5. Ən azı bir real ilk dəfə istifadəçi, köhnə layihələrin reopen, clean npm/source install, Godot/Phaser sample və exact candidate cross-platform CI. 0.6 nömrəsi yalnız qəbul nəticəsi və Samirin təsdiqindən sonra dəyişdirilməlidir.

Sübutlar: `sample/reference-06-readiness/`, `sample/material-relief-mask-plane-pilot/`, [müstəqil audit](REFERENCE-06-READINESS-AUDIT.az.md). Qəbul testi: `SPRITEFORGE_TEST_PYTHON=/path/to/venv/bin/python node scripts/check-reference-06-readiness.js`.

## Yekun faktiki yoxlamalar (25 dekabr)

- Tam `npm test` (optional Python və Chromium açıq): **940 test, 939 uğurlu, 0 uğursuz, 1 şərti Tileset route skip**, 382.89 s. Eyni şərti test ayrıca route check-də 4/4 keçdi. Beləliklə **940 fərqli test uğurludur**, iki dəfə sayılmır.
- Yeni gate: **14/14 addım**, 230 fokus test (hamısı pass, skip yoxdur), 11 real Chromium iş axını, Python health və müstəqil PNG ölçmə. 230 tam dəstin tərkibindədir. SDK/CLI/REST/MCP frozen registry 4/4, 372 default public tool və 19 compact startup qorunur.
- Təmiz npm runtime install + Chromium Quick Start uğurlu: 5 958 981 sıxılmış / 9 870 695 açılmış bayt, 480 fayl (yekun bu hesabatdan əvvəl). Optional Python həqiqətən işləyir, default deaktivdir; Godot/Phaser ZIP-ləri yaradıldı. Bu run ayrıca real mühərrik playback deyil.
- Müstəqil audit və hər üç düzəliş üzrə actual SDK/CLI/MCP, reversibility, UI; EN/AZ/RU düzəliş sınaqları. Loopback mock vision provider təsdiqlənib, canlı model deyil.
- Kod commit `2a9e947`, CI və paket docs `3d2626c`. Dörd branch-dan ibarət checkpoint ayrıca bare repository-də restore və fsck keçib. Yekun loglar `sample/reference-06-readiness/regression/`.
- 0.6 qəbulunun texniki hissəsi güclənib; istixana coverage və universal material tanıma, bədii keyfiyyət, first-use və exact post-push CI açıq qalır. GitHub-a push, main merge və buraxılış edilməyib.
