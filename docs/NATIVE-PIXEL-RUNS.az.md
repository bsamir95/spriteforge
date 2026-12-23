# Yerli piksel detal əməliyyatları

İri formalar üçün mövcud `draw.stroke` poliqon, düzbucaqlı, ellips və xətt alətlərindən istifadə edin. Bir-birinə toxunmayan xırda detalları (məsələn, daşın çatları, taxta lifləri və ya işıq ləkələri) eyni əməliyyatda əlavə etmək üçün `draw.pixel_runs` uyğundur.

```json
{
  "assetId": "my-art",
  "layerId": "detail-layer",
  "runs": [
    {"x": 12, "y": 20, "length": 2, "color": "#bd8956"},
    {"x": 18, "y": 23, "length": 1, "color": "#744c34"},
    {"x": 23, "y": 24, "length": 2, "color": null}
  ]
}
```

Koordinatlar kətanın tam pikselləridir; `length` sağa doğru uzanan üfüqi sahənin enidir. Rəng RGB-dir, `null` isə silmə deməkdir. Mövcud seçim maskası kənar pikselləri kəsir; kilidli palitrada rəng adi 1-piksel fırça kimi palitraya uyğunlaşdırılır. Qorunan sahəyə toxunma, üst-üstə düşən sahələr və ya kətandan çıxan koordinatlar bütün əməliyyatı rədd edir. Əməliyyat bir dəfə geri qaytarıla bilir. Cari məhdudiyyət: statik, pozasız raster qat, 8192 sahə və cəmi 262144 piksel. Animasiyalı cels və rig-lər üçün mövcud `draw.stroke` aləti istifadə olunmalıdır. `layer.mask` görünüşü müəyyənləşdirir, seçim maskası isə yazılacaq pikselləri məhdudlaşdırır.

Bu, `canvas.write_region` kimi bütöv RGBA düzbucaqlısının dəyişdirilməsi deyil: yalnız göstərilən piksellər üçün niyyətli, oxunaqlı yerli əməliyyatlardır. Əsas fırçalar və köhnə reseptlər dəyişməyib.

**Ölçülmüş nümunə:** 64×64 yerli poliqon/düzbucaqlı üzərində 96 ayrı 1–2-piksel detal. Köhnə `workflow.batch` artıq bir API sorğusu idi, amma daxilində 96 rəsm əməliyyatı vardı. Yeni alət bir sorğu/bir əməliyyatdır. Eyni PNG və xam RGBA, eyni palitra davranışı; mətn sorğusu 13 565 baytdan 4 335 bayta endi. Lokal bir sınaqda təxminən 27,39 ms → 2,69 ms; bu, hər cihaz və layihə üçün sürət zəmanəti deyil. Əsas qazanc piksel səviyyəli dəqiqləşdirmələrin köçürülməsi və vahid geri qaytarılmasıdır.
