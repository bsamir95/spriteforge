# Native terrain variasiyaları — müstəqil QA

## Ölçmə üsulu

`repetition.py` yalnız 32×32 native PNG-dəki həqiqi piksel məlumatından istifadə edir; SpriteForge generatorunu və tile ID seçmə alqoritmini import etmir. Material üçün yalnız xəritə sərhədində olmayan, səkkiz qonşusu da eyni material olan bütöv daxili xanalar seçilir. Məcburi eyni 1px kənar lentini qiymətləndirmədən çıxarmaq üçün içəridəki 30×30 RGBA pikselləri müqayisə edilir. H/V yaxın qonşular, diaqonallar, 2–4 xana uzaqlıqda H/V/diaqonal təkrarlar ayrıca ölçülür.

Eyni piksel hash-i olan cüt dəqiq təkrardır. Fərqli olan 30×30 piksellərin payı ≤3% olduqda "yaxın təkrar" (near-repeat) sayılır. Bu hədd keyfiyyət balı deyil; məqsəd azsaylı piksel sürüşməsi olan hash-fərqli, amma vizual eyni variantları nəzərə almaqdır. Nəticə ID-lərin sayından deyil, faktiki rəsmdən gəlir.

## Son D variantı: 4 qum / 3 daş səthi

| Xəritə / material | Daxili xana sayı | Yaxın H/V təkrar, əvvəl → sonra | H/V orta fərqli piksel |
|---|---:|---:|---:|
| Karvan həyəti / qum | 76 | 100% → 22.22% | 0 → 5.06% |
| Karvan həyəti / daş | 21 | 100% → 4.35% | 0.41 → 33.59% |
| 32×32 tam qum | 900 | 100% → 14.02% | 0 → 5.45% |
| 32×32 tam daş | 900 | 100% → 17.64% | 0.49 → 29.00% |
| 32×32 qarışıq / qum | 309 | 100% → 16.86% | 0 → 5.27% |
| 32×32 qarışıq / daş | 260 | 100% → 16.16% | 0.49 → 29.57% |

Köhnə daşın 3 fərqli hash-i olsa da, fərqli variantların minimum daxili piksel fərqi cəmi 0.44%, ortalama 0.74% idi. Yeni daşın minimumu 33.22%-dir. Qum əvvəllər 1 motif idi, 4 motifin minimum fərqi indi 4.22%-dir. Böyük xəritələrdə qum lag2/3/4 dəqiq təkrar təxminən 23.5–28.7%, daşda 32–37%. Kiçik səhnədə nümunə az olduğundan uzaq məsafə rəqəmləri daha dəyişkəndir. C-yə nisbətən D qumda tam/qarışıq xəritədə yaxın təkrarı azaltdı, kiçik həyətin birbaşa adjacency nəticəsi isə 18.52%-dən 22.22%-ə yüksəldi; həmin kiçik xəritədə 2–4 xana lag təkrarları 18–25%-ə düşdü. "Hər yerdə sıfır təkrar" iddia edilmir.

Dörd xəritədə əvvəl/sonra PNG və atlas SHA-256, hər bir tile ID-dən çıxan həqiqi tile RGBA ilə xəritə pikselinin byte-bə-byte eyniliyi, bütün materiallar və qanuni Blob47 maskları müstəqil qaydada doğrulandı. **411 136 faktiki qonşu kənar piksel müqayisəsi eyni** çıxdı. Nəticə `actual-proof-metrics-d.json`-da saxlanılıb. Bu, müşahidə olunan xəritələrdə olan join-lərdir, bütün mümkün texnologiya/material kombinasiyaları iddiası deyil.

## Vizual A/B

Native final D karvan həyətində daşın sərhəd ritmi və iri-xırda slab formaları əvvəlki identik sütunlardan daha təbii görünür. Qumda D kiçik qranul ləkələrinin sıxlığını yumşaldır; C-dən fərq kiçik, amma gözə daha sakit görünür. Mövcud prop-lar, material rəngi və kölgələr dəyişmir. Əvvəlki 7.2 terrain → 7.8, 7.8 səhnə → 8.1 subyektiv qiyməti əsaslı görünür; D C-dən sonra əlavə süni bal artımı yaratmır. Kvadrat Blob47 makro pillələri, bəzi eyni sərhəd motifləri və məhdud sayda terrain variantı qalır. Premium səviyyə və ya bütün növ teksturalarda eyni keyfiyyət zəmanəti verilmir.

## Ayrı adversarial yoxlama

`check-adversarial.mjs` final inteqrasiya olunmuş core üzərində ölçüsü 32×32 / 31×27 olan altı xəritəni (tam qum, tam daş, qarışıq, zebra, checkerboard, qeyri-bərabər stress) yoxladı: bütün mask/terrain ID-ləri, PNG tile rekonstruksiyası, **369 152** müşahidə olunan kənar piksel müqayisəsi eyni. İki və dörd variant sayları, yeddi əlavə slot həddi, beş etibarsız input (eyni tile, artıq variant, uyğun olmayan kənar, alpha, ölçü) atomik rədd. Əvvəlki native preview, atlas və map metadata 3648b53 baseline proof ilə tam eyni. Real .sfasset ZIP bərpası və asset-ID ilə çağırış PNG input ilə eynidir; paint / full preview dəqiq eyni, uzaq xanalar dəyişməyib, Undo/Redo keçib; Tiled GID və Wang məlumatı, ZIP import, dəyişilmiş distribution metadata rəddi, portable layihə açılışı keçib.

Bu yoxlamada ayrıca əvvəldən mövcud olan xəta tapıldı: 3648b53-da bir 1024×1024 rasterli (32×32 tile map) layihənin export-u 5.9MB olsa da, import zamanı 5 592 408 simvolluq düzgün Base64 blob üzərində köhnə təkrarlanan regex stack overflow verirdi. Regex-in özü ayrı testdə də eyni xətanı təkrarladı. Bounded canonical Base64 yoxlama düzəlişindən sonra iki 32×32 map-lı native layihənin export/import-u və PNG/map replay dəqiq keçdi. Limit artırılmayıb.

## Təkrar icra
Repository kökündə (pilot8 replay fixture çıxış qovluğunu öz yolunuza uyğunlaşdırın):

```sh
python tests/fixtures/native-terrain-variants-qa/check-proof.py /tmp/sf-pilot8-proof sample/asset-production-pro/pilot7-terrain/desert-tileset.zip /tmp/repetition-report.json
node tests/fixtures/native-terrain-variants-qa/check-adversarial.mjs "$PWD" /tmp/spriteforge-native-variants-qa
```

`check-proof.py` Python Pillow istifadə edir. `check-adversarial.mjs` köhnə xəritəni dondurulmuş kiçik JSON `legacy-mixed-proof.json` və native PNG hash-i ilə yoxlayır. Bu müstəqil QA engine-in real GUI/running render-i əvəz etmir; Godot/Phaser runtime/UI nəticələri ayrıca təsdiqlənməlidir.
