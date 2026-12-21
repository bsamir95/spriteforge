# Reference Studio: eyni nəticəyə qədər seçim müqayisəsi

```sh
node scripts/check-reference-part-efficiency.js scripts/fixtures/reference-part-efficiency/fixture.json ./part-efficiency-proof
```

Qovluqda giriş PNG-ləri, əvvəlki və düzəlişdən sonrakı maskalar, piksel sayları, əmrlər və heşlər saxlanılır. Sınaq ayrıca müvəqqəti SQLite bazasında real SDK əmrlərini işlədir, layihənin cari bazasına toxunmur. Standart iki nümunə SpriteForge-da çəkilib. Fənər və tavanın hədəf hissəsi, toxunulmamalı pikselləri, lassonun nöqtələri və bələdçi xətti ilk təklif sorğusundan **əvvəl** dondurulub.

## Nəticə

Eyni qəbul həddi: **ən azı 95% dəqiqlik və 95% əhatə, üstəlik 0 qadağan edilmiş piksel**. Tam maskada artıq və çatışmayan piksel də sıfırdır. Yazma sayına ilkin seçimin saxlanması da daxildir; bələdçinin önizləməsi əlavə oxunuşdur.

| Nümunə | Yol | İlkin düzgün / hədəf | İlkin artıq (qadağan) | Giriş nöqtəsi | Qəbul həddinə yazma | Tam maskaya yazma (əlavə / silmə) |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Yağ fənəri | Lasso | 387 / 399 | 163 (131) | 16 | 15 | 34 (6 / 27) |
| Yağ fənəri | Bələdçi | Təklif vermədi: kənar toxum hələ əlçatan idi | — | 4 | — | — |
| Bürünc tava | Lasso | 340 / 347 | 169 (129) | 15 | 14 | 30 (6 / 23) |
| Bürünc tava | Bələdçi | 174 / 347 | 89 (89) | 4 | 29 | 39 (26 / 12) |

Qəbul anında fənər lassosu **95,09% dəqiqlik / 96,99% əhatə**, tava lassosu **95,77% / 97,98%**, tava bələdçisi isə **100% / 95,10%** verdi. Hər üçündə qadağan edilmiş piksel sayı sıfır oldu. Tam maskaya çatan üç yolun nəticəsi öz hədəf maskası ilə pikseldən-pikselə eynidir. Fənərdə bələdçi qaydaya uyğun imtina etdi; təkrar xətt və ya başqa alət gizlicə işlədilməyib.

## Nəyi demək olar?

Bu iki nəzarətli nümunədə bələdçi ilə ilkin giriş daha qısa oldu, amma eyni keyfiyyətə daha az əmrlə çatdığı **göstərilmədi**. Tavada bələdçi daha az artıq piksel qaytardı, lakin 173 düzgün pikseli buraxdı. Təkcə önizləmədən silmək bu çatışmazlığı həll etmir. Fənərdə isə operator sərhəd xəttini yenidən nəzərdən keçirməli idi.

Bu, insan sürəti və ya optimallıq sınağı deyil. Eyni bərpa qaydası hər iki yolda düzgün maskanı əvvəlcədən bilir, yalnız səhv piksellərin üzərində üfüqi/şaquli ardıcıl hissələri seçir və hər düzəlişi həqiqi `selection.paint_mask` əmri kimi saxlayır. İnsanın həmin səhvləri tapması, daha yaxşı lasso çəkməsi, rəng filtri tətbiq etməsi və ya birləşik fırça hərəkəti etməsi ölçülməyib. Hesabatda müddətlər yalnız eyni proses daxilində ayrı-ayrı SDK əmrlərinin divar saatı medianıdır. Lasso birbaşa yazır, bələdçi əvvəlcə oxuyur və təsdiqdən sonra yazır; onların nöqtələri və əmrləri eyni insan zəhməti vahidi deyil. Nümunələrə görə alqoritm və ya girişlər tənzimlənməyib.
