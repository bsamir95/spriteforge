# Reviewed minority detail — idarə olunan bərpa sübutu

Mənbə-only pilotdur. Yeni model, avtomatik rəsm, mükafat və ya premium nəticə deyil. Python yalnız opt-in tədqiqat skripti kimi işə düşür, runtime/registry dəyişmir.

Mövcud native grid alətləri artıq tam dəqiq və təxmini strict-majority bərpa verir. Bu pilot müəllif pixelini **bilərək seçilmiş konkret mənbə koordinatından** saxlayır. Mənbə RGBA, majority RGBA, crop, palitra, reviewer işarələri hash ilə bağlanır. Təyin edilməyən hüceyrələr toxunulmaz qalır. Qorunan, seçimli, gizli və ya çoxqatlı raster qəbul edilmir.

## Sınaq

Hər üç qovluqda `controlled-source.png` orijinal native ağac/qaya/su qabı pikselinin 5× nearest-neighbor böyütməsi və məqsədli korlanmasıdır. İki orijinal detal hüceyrəsində 14 səhv və 11 düzgün mənbə nümunəsi, ayrıca bir mərkəz nöqtəsində təsadüfi noise nəzarəti var. İşarələr agent tərəfindən bilinən orijinal əsasında əl ilə seçilib; yeni tanınmayan AI şəkli üçün bu işarələrin avtomatik tapılması yoxlanılmayıb.

`compare-native.png` və `compare-6x.png` sütun sırası: **orijinal native crop → nearest neighbor → mövcud majority → açıq reviewer işarəli azlıq rəngi**.

| Asset | Native crop | NN xəta | Majority xəta | Reviewed xəta |
|---|---:|---:|---:|---:|
| Old oak | 60×70 | 3 | 2 | 0 |
| Split granite | 36×25 | 3 | 2 | 0 |
| Copper watering can | 41×34 | 3 | 2 | 0 |
| Cəmi | 6494 piksel | 9 | 6 | 0 |

Alfa dəyişiklikləri 0. Altı işarəli detal bərpa edildi, üç noise istisna edildi; başqa piksel dəyişmədi. Kontrol mənbəyinə geri böyüdülmüş mismatch majority-də hər asset üçün 23, reviewer nəticəsində 29-dur. Bu mühümdür: reviewer niyyəti majority-ni üstələyir, input itkisini azaltmaq iddiası yoxdur. Əsl orijinal ground truth məlum olan sınaq üçün dəqiq nəticədir; naməlum AI rasterinin dəqiq bərpası, orijinal qatlar/anchor/padding/collision rekonstruksiyası deyil. Copy cropped və müstəqil redaktə olunan bir raster qatıdır.

`candidate.sfasset.zip` faktiki SpriteForge SDK ilə yaradılmış redaktə olunan nüsxədir. Exact reopen, Undo, orijinal və majority dəyişməməsi, stale/hash, duplicate/outside, single noise, partial alpha, harmonik ambiguity və ties, qorunan/gizli/işğal olunmuş raster rəddi: **4/4 test keçdi** (3 əsas + 1 müstəqil SDK nəzarəti). Python opt-in verilmədikdə bu testlər ötürülür. 6× vizual fərq çox kiçikdir, premium score verilməyib.

Təkrarlamaq:
```sh
SPRITEFORGE_TEST_PYTHON=python3 node --test tests/python-detail-preservation*.test.js
SPRITEFORGE_TEST_PYTHON=python3 node scripts/python-detail-preservation/pilot.js output/python-detail-preservation
```

Nəticənin PNG pikselləri eynidir; ZIP-də UUID və zaman dəyişə bilər. Giriş hash-ləri, crop, RGBA hash-ləri və dəqiq metriklər `report.json` faylındadır.
