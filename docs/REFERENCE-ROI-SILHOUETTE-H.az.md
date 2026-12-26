# H — əl ilə məhdudlaşdırılmış bağlı forma təklifi

Baza `12d7915`, ayrıca `work/pro-reference-region-review-h`. Yeni MCP tool ID-si, məcburi Python/model asılılığı və avtomatik material/obyekt tanıma yoxdur.

## Əvvəlki real boşluq

Mövcud `material_regions.preview mode:connected` bütün görünən rastrda bağlı komponentləri tapır, lokal ROI-ni nəzərə almır. `reference_part.preview withinSelection:true` isə rəng ailəsi üzrə böyüyür və müxtəlif rəngli bütöv forma hissələrini parçalayır. `reference_component.capture_selection` seçilmiş sahənin bütün təhlükəsiz piksellərini, o cümlədən ayrıq, başqa obyektə məxsus pikselləri götürür. Əl lasso və düzəlişlər qalır.

48×40 orijinal mexaniki diaqnostik çarx: 313 px çarx, 265 px ona bağlı karkas, 12 px ayrıca bolt (590 görünən px). Əvvəlki variantlar: qlobal bağlı sahə 578 px (çarx+karkas), ROI-də rəng ailəsi 33 px (10,54% çarx coverage), bütün ROI capture 325 px (313 doğru, 12 yanlış bolt; 96,31% precision). ROI + forma əlaqəsi funksiyası yox idi.

## Mövcud alətin genişlənməsi

`reference_part.preview/select` üçün seçimli `connectivity:"silhouette"` və `withinSelection:true`. Rəngləri qruplaşdırmadan yalnız cari seçimin içində istənən başlanğıc pikselin 4-qonşulu, tam opaque, görünən komponentini götürür. Başqa ayrıq komponentləri özbaşına daxil etmir. Çoxlu rəng seed-ləri və material nümunələri bu rejimdə əlçatan deyil; adları insan özü qoyur. Mövcud negative mark, nonpainting boundary, polygon add/subtract, dar bağlantı, çox geniş sahə, alpha və protection/overlap qaydaları saxlanılır. Böyük bağlı sahəni semantik element kimi təqdim etmir; ROI bütövlükdə doludursa belə nəticə yalnız insanın verdiyi seçimdir.

Preview read-only, matching fingerprint və cari version ilə `select` yalnız canvas selection-u dəyişir. Əvvəlki `capture_selection` → `multi_preview/apply` ilə ayrı editable laylar, qalıq və exact composite əldə edilir. Köhnə çağırışlarda parametr yoxdur, köhnə fingerprint/contract eynidir. 2×54 B optional schema və 227 B description artımı; frozen MCP input oracle yeni sahənin çıxarılması ilə əvvəlki müqaviləni eynilə yoxlayır.

## Faktiki diaqnostik nəticə

- ROI shape 313/313 çarx, 0 səhv, 0 itki; karkas 265/265. Native source ilə 2 ayrılmış lay+12 px qorunan bolt qalıq layer-i exact.
- Mənbə PNG, qorunan sahənin overlay-i, composite eyni; bir multi-apply revision/Undo, portable reopen hər iki ayrılmış lay exact.
- Negative mark çarxın bağlı nöqtəsinə düşəndə, böyük whole-object ROI, qorunan/həssas alpha kənarı, köhnə fingerprint və uyğun olmayan rəng rejimləri reject/abstain.

## Müstəqil dondurulmuş holdout (başqa agentin yeni, orijinal formaları)

ROI və seed-lər yalnız native source vizualı əsasında **həqiqət maskalarına baxılmadan** seçilib; sonra müstəqil QA agenti müqayisə etdi. Alqoritm hədləri bu nəticələrə uyğun yenilənməyib.

| Hissə | Köhnə rəng ailəsi | Yeni ROI forma rejimi |
|---|---|---|
| Rope winch çarxı | 0/23 doğru | Unwanted mark bağlıdır, abstain |
| Apothecary ön pəncərə | 100% precision / 15,87% coverage | 76,36% / 100%, 39 divar px səhv |
| Apothecary yan pəncərə | 100% / 20,20% | 73,33% / 100%, 72 divar px səhv |
| Trellis yarpaqları | 100% / 12,99% | Unwanted mark bağlıdır, abstain |

Müsbət: iki təhlükəli bağlı sərhəddə nəticə tətbiq edilmir. Lakin pəncərələrin bütöv ROI-si dolu divar da daşıyır; yeni rejim **semantik material/obyekt maskası deyil**. Heç bir holdout namizədi tətbiq edilməyib; dəqiq əl polygon/baryer/lasso daha uyğun. Bədii bal, training reward, universal recognition yoxdur.

## Sübut və replay

`sample/pro-reference-intelligence-h/region`: native source, 4 sütun source / qlobal connected overlay / köhnə ROI rəng overlay / yeni forma overlay, editable contact, 64 KiB ayrıca portable nüsxə, QA browser report və independent holdout maskaları. Frozen choices həm source yoluna, həm ROI/seed verilənlərinə bağlıdır; bu benchmark-da bütün source fayllarının həqiqət ölçüsü ayrıca QC müəllifinin dəlilidir.

```sh
node --test tests/reference-part-roi-silhouette-h.test.js tests/reference-part.test.js tests/reference-guided.test.js tests/reference-multi-component.test.js tests/workflow-discovery-independent.test.js
node scripts/reference-region-h-proof.mjs
node scripts/reference-region-h-holdout.mjs
CHROMIUM=/path/to/chromium node scripts/check-reference-roi-silhouette-h-browser.js
```

38/38 fokus (0 fail, skip, cancelled), son əlavə qoruma overlay sınaqları 3/3; real SDK/CLI/compact lean MCP exact PNG/mask/JSON və frozen registry. Actual Chromium EN1440/AZ390 2/2: ROI seçilməyincə deaktiv, 33 →313 px maska, re-preview, dəqiq captured mask, seçim Undo, overflow/pageerror yoxdur. Linux bulud, fiziki telefon/Windows/macOS və ayrıca tam regression yoxlanmayıb. Main/push/release yoxdur.
