# Material Data Pro: konkret növbəti istiqamət

## Niyə?

Son V3 native holdout üçün qəbul dəqiqliyi 76,02%, əhatə 38,91% idi; validation-only retrieval 92,87%, lakin əhatə 10,30%. Bu, bütün obyektləri tanıyan modelin hazır olmadığını göstərirdi. Əsas problem az və oxşar təlim ailələri, materialın yalnız lokal rəng/tekstura ilə qarışması, üslub və loqika arasındakı fərqdir.

## Faktiki yeni sınaq (25 dekabr 2026)

İki ayrı mənbə, seçilmiş native PNG-lər:
- [Crawl Stone Soup CC0 art export](https://github.com/crawl/tiles), Nov-2015: 17 nümunə/17 ailə yalnız train. Yeni parça, metal, daş, bitki və out-of-scope glass/crystal/leather.
- [DawnLikeAtlas](https://github.com/tommyettinger/DawnLikeAtlas), DragonDePlatino, DawnBringer, Tommy Ettinger; CC BY 4.0: 18 nümunə/14 ailə yalnız test (tam başqa müəllif/üslub). Bu sınaq açıldıqdan sonra həmin mənbə artıq yeni blind holdout deyil.

`sample/material-data-pro/manifest.json`: source commit, lisenziya, dəqiq PNG SHA, ailə və annotasiya qaydaları **təlimdən əvvəl** ayrıca commit edildi (738c3da). Qaranlıq ümumi kontur, kölgə, qarışıq/şübhəli material və qismən alpha naməlum saxlanılıb. Potted plant-da yalnız vizual təsdiqlənən yaşıl yarpaq pikselləri etiketlənib. V3 test faylları bu təlimə daxil edilməyib. V3 train + yeni Crawl train; V3 validation əvvəlki kimi. Təlim seçimləri və threshold validation-dan, xarici test model seçimindən ayrı.

| Ölçü | Əvvəlki V3, eyni yeni DawnLike test | Yeni məlumatla təlim |
|---|---:|---:|
| Qəbul edilən proqnozların dəqiqliyi | 31,73% | 27,56% |
| Əhatə | 53,00% | 29,03% |
| Raw material accuracy | 30,04% | 26,54% |
| Raw macro F1 | 29,92% | 28,22% |
| Məlum out-of-scope səhv qəbulu | 66,67% | 19,05% |

Yeni əlavə train 5652, test 1327 etiketli pixel (material + out-of-scope); testdə əlavə 794 opaque piksel naməlumdur, doğru kimi sayılmayıb. Yeni validation 84,12%/47,84%; qəbul gate-i (85% dəqiqlik, 40% əhatə, macro F1 70%, hər sinif recall 40%, unknown false accept ≤10%, müstəqil ailə dəstəyi) **keçmədi**. Hər iki model həmin yeni üslubda zəifdir. Daha çox data özü-özlüyündə kifayət etmir. Yeni model daha çox imtina etməyi öyrənsə də səhv etiketləmədə faydalı ümumi irəliləyiş yoxdur. V3 və yeni çəkilər tədqiqatdır, runtime-a qoşulmur.

Əlavə train ailə dəstəyi (native + external): taxta 10, daş 10, bitki 10, parça 9, metal 7, keramika **1**. Test: taxta 3, daş 3, bitki 3, parça **1**, metal 2, keramika **1**. Bunlar minimum say yox, real başlanğıc. Eyni qabın rəng/detal variantları bir ailə sayılıb. Mühüm zəiflik: yeni sintetik fixture deyil, müxtəlif real keramika ailələri lazımdır. Daş və parçada yeni holdout accepted recall 0%-dir.

## Məlumatı necə artırırıq?

1. **Birinci prioritet:** keramika (qab, kasa, nimçə, kirəmit, vaza, fincan, çini, çaydan, saxsı kərpic və s.) üçün ən az 10 müstəqil təlim ailəsi; hazır 1 ailə yetərli deyil. Fərqli yaradıcılardan, ən azı üç vizual üslub. Digər boşluqlar: metal +3–5 ailə, parça +2–4 ailə, qarışıq əşyalar (metal taxta alət, parça geyim, keramika/bitki). Bu minimum pilot hədəfi, hazır data deyil.
2. **Reviewed masks:** `review-masks/` hər source üçün native RGBA maska və katalog saxlayır. 35 maska piksel səviyyəsində export/import eyni; SpriteForge-da native açılıb redaktə/Undo təsdiqlənib. Asan düzəliş: maskanın PNG-sini import et, yalnız katalogdakı 7 dəqiq RGB rəngdən istifadə et; naməlum hissə transparent. Source orijinalı dəyişmə.
3. Yeni user-reviewed maskanı manifestdə `reviewMask` kimi (path, mask SHA256, source SHA256, aydın reviewNote) qeyd et. Native ölçü, dəqiq rəng, binary alpha, source şəffaflıq və hash uyğunluğu yoxlanılır. Maskanın rəngi sadəcə təlim etiketi, oyun assetinin rəngi deyil. Model proqnozunu ground truth kimi qəbul etmə.
4. **Ayrı obyekt və ayrı müəllif/üslub** qrupları. Eyni sheet, recolor, sprite variantları və animasiya kadrları bir split-də. Yeni model üçün DawnLike nəticəsini tuning-də istifadə etmək olar yalnız əvvəldən açılmış diagnostic kimi; yeni test üçün başqa müəllifin/pack-in tam yeni ailələri kilidlənməlidir.
5. **Növbəti model:** yalnız pixel RGB və 3×3/7×7 local xüsusiyyətləri deyil, material regionunun ümumi shape/measure, texture və obyekt kontur kontekstini öyrənən kiçik segmentasiya modeli. Əvvəl train/validation-dan seçilən branch variantları; yeni untouched source test. Bu, təsdiqlənmiş implementasiya deyil, növbəti real eksperimentin texniki seçimi.
6. **Guided practical workflow:** mövcud user-seed Reference Studio (əvvəl 95,67%/84,62% 5 mixed holdout) hazırda faktiki faydalı seçimdir. Bu etibarlılıq başqa stilə zəmanət deyil; yeni materiallarda seed/uncertainty yoxlaması lazımdır. Keyfiyyət gate-i keçənə qədər auto model runtime-a əlavə edilmir və avtomatik düzəliş edilmir.

## Təkrar istehsal

```sh
node scripts/material-learning/extract.js output/material-learning/data-v3 scripts/material-learning/manifest-v3.json
python -B scripts/material-learning/external-data-pilot.py output/material-learning/data-v3 output/material-learning/external-pilot
python -B scripts/material-learning/prepare-review-masks.py output/material-learning/edits
SPRITEFORGE_TEST_PYTHON=/path/to/python node --test tests/material-data-pilot.test.js
```

Mövcud raw PNG-lərdən üçündə strict Node PNG parser trailing bytes gördü; `native-copies/` onları yalnız RGBA piksel eyni qalmaqla yeni PNG-yə kodladı. Source bytes, orijinal lisenziya və attribution saxlanılıb, native pixels matching SHA. `prepare-native-copies.py` yalnız explicit seçilmiş üç fayl üçün işlədir, hazır nüsxəni overwrite etmir.

Təlim iki dəfə təkrarlandı: weights/evaluation JSON byte-exact eyni, mask katalogu 35/35 roundtrip. 8 fokus test (V1/V2/V3, retrieval, yeni source/data/real optional Python/Editor) keçdi, 0 fail. npm tarball 5 436 648 B (sənədlərdən əvvəl), external dataset/weights runtime-a daxil deyil. Yeni source-only research olduğundan tam reqressiya bu addımda yenidən run edilməyib; əvvəlki 812 test keçmiş baseline qorunur.

Lisenziyalar və mənbələr: [LICENSES](../sample/material-data-pro/LICENSES.md). Yeni branch `work/material-data-pro`, parent `69967fe`. Push/main/release yoxdur.
