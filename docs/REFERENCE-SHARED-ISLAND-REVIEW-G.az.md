# G — Ortaq rəngli ayrı sahələrin əl ilə təsdiqi

Baza `dbb594f8`, budaq `work/pro-reference-guided-segmentation-g`. Yeni alət ID-si və məcburi asılılıq yoxdur. Mövcud `reference_segmentation.preview/apply` genişləndirilir.

## Boşluq və sərhəd

Əvvəlki təhlükəsiz `sharedColorPolicy: "residual"` iki hissənin elan etdiyi eyni RGB-ni həmişə qalıqda saxlayır. Exclusive disconnected review belə RGB-ni ayırmağa imkan vermir. Bu, düzgün təhlükəsizlik qaydasıdır; amma eyni RGB fərqli məkanlarda metal karkasa, şüşə haşiyəsinə və başqa obyektə aid ola bilər. İstifadəçi əvvəlki manual capture vasitələrinə keçməli olurdu. Yeni seçim həmin konkret, dəqiq sahəni hazırkı guided preview içində ayrıca təsdiqləməyə imkan verir. Bu semantik seqmentasiya deyil; əsl materialı avtomatik təyin etmir.

İstinad: [scikit-image random walker](https://scikit-image.org/docs/stable/api/skimage.segmentation.html#skimage.segmentation.random_walker) marker-lər və fəaliyyətsiz piksel anlayışını; [OpenCV floodFill](https://docs.opencv.org/4.13.0/d7/d1b/group__imgproc__misc.html) 4 qonşuluq və mask-only yanaşmasını göstərir. Tək-tək pikselin semantik mənası həmin alqoritmlərdən belə çıxmır. Mövcud JS integer geodeziya və mask/extraction core-u saxlanıb; Python/ML modelləri məcburi edilməyib və üçüncü tərəf kodu köçürülməyib.

- `disconnectedReview.sharedAssignments: []` şərti ilə eyni RGB-li, 4-qonşulu, yalnız təhlükəsiz qalıq adaları göstərilir. Mənbə rəngini elan etmiş namizəd hissələrin indeksləri verilir, avtomatik etiket verilmir.
- `sharedAssignments: [{id, partIndex}]` hər adanı bir hissəyə **əl ilə** təyin edir. Birbaşa exact mask dəyişir, yenidən geodezik yayılma yoxdur. Yeni preview, cari version, fingerprint və `approved:true` olmadan tətbiq yoxdur.
- Bütün namizədlərin birgə limiti 128, seçilməmiş və göstərilməmiş sahələr qalıqda. Sahə eyni RGB ilə birləşən müxtəlif materialları ehtiva edə bilər; yalnız bütün sahə doğru olduqda təsdiqləmək, əks halda baryer/əl maskası istifadə etmək lazımdır.
- Protected, translucent, obscured, overlap və exclusion guard-ları, source SHA/version/seeds/allowedColors fingerprint binding, yanlış label/ID/duplicate cap rejection, residual və exact composite yoxlaması saxlanılıb. Köhnə optional sahə çıxarıldıqda əvvəlki iki giriş tam SHA oracle ilə eynidir: 257 B ×2 schema, 134 B description artımı; köhnə alət ID-ləri və compact startup eynidir.

## Faktiki müstəqil native test

Əvvəlki mərhələ F-də başqa agentin yaratdığı **Iron lantern post**, 40×66, 894 görünən px. G alqoritmi üçün çəkilməyib. Strict mode-da 2 seed, dəqiq material swatch siyahıları; sonra 6 açıq manual shared anchor (101 px) və 1 əvvəlki exclusive region (40 px). Həqiqət yalnız review qərarından sonra orijinal layer visibility ownership ilə müqayisə edildi.

| Hissə | Əvvəl TP/FP/FN | Sonra TP/FP/FN |
|---|---:|---:|
| Dəmir | 298 / 2 / 288 | 381 / 2 / 205 |
| Şüşə material qrupu | 34 / 0 / 74 | 92 / 0 / 16 |
| Ümumi | 332 / 2 / 362 | 473 / 2 / 221 |

Coverage 47,84% → 68,16%; precision 99,40% → 99,58%. FP iki qalır; universal semantik doğruluq iddiası yoxdur. 334 → 475 assigned, 419 residual. Mənbə/composite PNG byte-exact, bir revision/Undo; portable reopen mənbə və editable copy exact. Qorunan, xarici rəngli, şəffaf və yanlış label nümunələri ayrıca fail-closed. 928 shared adadan 128 göstərilə bildi, 800 qalıqda.

## GPT referansının dürüst sınağı

Yekun əvvəlcədən hazırlanmış 80×72 greenhouse native source, 3086 görünən piksel, 40 rəng. İki ehtimal hissəsi və iki seed: 130 assigned (4,21%). 600 review namizədi, 128 göstərilir, 472 omitted. İki manual vertical-frame sahə (32 px) seçildikdə 162 assigned (5,25%), 2924 residual. Burada material truth yoxdur; bu **istehsala qəbul edilən avtomatik ayrılma deyil**, apply edilməyib. Mürəkkəb GPT vizual üçün geniş əl maskası daha uyğun görünür. Bədii bal və reward yoxdur.

[Nəticə və replay şəkilləri](../sample/pro-reference-intelligence-g/segmentation/proof.json): native müqayisə source / strict overlay / reviewed overlay; real EN1440 və AZ390 browser screenshot-ları. Form/perspektiv/çəkilmə keyfiyyəti dəyişmir, gizli geometriya bərpa edilmir.

## Replay

```sh
node --test tests/reference-segmentation*.test.js tests/workflow-discovery-independent.test.js
node scripts/reference-shared-island-g-proof.mjs
CHROMIUM=/path/to/chromium node scripts/check-shared-islands-g-browser.js
```

26/26 fokus (0 fail, skip, cancelled), public SDK/CLI/compact lean MCP exact PNG+JSON parity, historical frozen schema/discovery. Actual EN1440/AZ390 Chromium 2/2: 9 px glass shared island selection, yenidən preview tələbi, deselect, mark dəyişəndə reset, exact composite, Undo, horizontal overflow yoxdur. Linux bulud mühitində browser viewport; fiziki telefon/Windows/macOS və tam suite bu ayrıca budaqda yoxlanmayıb. Main/push/release yoxdur.
