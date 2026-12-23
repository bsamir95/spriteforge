# Daş səthinin fasetləri (native piksel aləti)

`draw.stone_facets` hazır, müəllif tərəfindən çəkilmiş **daş formasının seçilmiş
səthini** işləyir. Bu boulder generatoru və ya material tanıma modeli deyil.
`draw.material_courses` nizamlı hörgü/taxta tikişi üçündür; faset alətində
müxtəlif ölçülü maili qaya müstəviləri və məhdud çatlar yaranır.
`material_ramp` mövcud rəngləri dəyişir, bu alət isə səthin daxilində
yeni ton qrupları qurur.

## İcra

1. Statik, şəffaf native raster obyekt çək. Kontur və xüsusi detallar
   ayrıca rənglərdə qalsın.
2. Daşın yalnız işlənəcək səthini seç. `baseColors` ilə seçimin daxilində
   boyanmasına icazə verilən dəqiq opaq rəngləri göstər.
3. Ən tünddən ən açıqa doğru 4 və ya 5 rənglik `ramp` ver.
4. Məsələn:

```json
{
  "assetId": "rock",
  "layerId": "surface",
  "baseColors": ["#8a8580"],
  "ramp": ["#51505b", "#6b6870", "#8a8580", "#ada49a", "#d1c5b0"],
  "scale": 16,
  "seed": 45,
  "light": "upper-left",
  "fractures": 1
}
```

`scale` 8–40 pikseldir: böyük qiymət daha az, daha iri müstəvi verir.
`seed` 0–2147483647, standart 0. İşıq sağ-üst və ya sol-üst ola bilər.
`fractures` 0 (çat yoxdur), 1 (az), 2 (bir qədər çox). Çatlar səth
sərhədində uyğun qısa əlaqəli qruplarla məhdudlaşır; hər obyektə mütləq
çat vermək tələb edilmir. Müəllif materialın özünü və işıq qaydasını seçir.

Alqoritm seçilmiş əlaqəli formaları maili kəsiklərlə iri müstəvilərə bölür;
tonlar müstəvinin işığa istiqaməti, müəllifin ilkin tonu və yerli işıq
istiqamətindən gəlir. Per-pixel təsadüfi rəng səs-küyü, daş-kərpic şəbəkəsi
və hazır siluet idxalı yoxdur. Konkav forma və boşluqların içində ayrı
əlaqəli hissələr ayrıca müstəvi kimi saxlanır.

Yalnız mövcud opaq rəng qrupunun daxili pikselləri işlənir. Bir piksel
kontur, boş şəffaf hissələr, seçimdən kənar piksellər, başqa rənglər,
gizlənmiş və qorunan sahələr dəyişmir. Palitra kilidlidirsə bütün verilən
rənglər palitrada mütləq mövcud olmalıdır. Bütün əməliyyat bir Undo
ilə geri götürülür. Maksimum 256×256 statik, normal blend, görünən raster.

Nəticələrin texniki metrikləri bədii qiymət deyil. Səth üçün uyğun ilkin
siluet, işıq istiqaməti, rəng palitrası və lazım gəldikdə əl ilə kənar
düzəlişi hələ rəssamın məsuliyyətidir. Xırda və artıq tamamlanmış daşlarda
aləti tətbiq etməmək daha düzgün ola bilər.

İstinad: [SLYNYRD Pixelblog 13 – Rocks](https://www.slynyrd.com/blog/2019/1/22/pixelblog-13-rocks):
daşın iti, bucaqlı forması, yerli materiala uyğun rənglər və iri piksel
qrupları. Heç bir xarici piksel istifadə edilməyib.
