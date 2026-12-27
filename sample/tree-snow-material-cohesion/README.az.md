# Ağac və ev — ortaq qar materialı namizədi

Bu, ağac keyfiyyət balını yüksəltmək üçün rəng oyunu deyil. Müstəqil vizual baxışda orijinal qış ağacının qar rəngləri (Willow-ın köhnə bej və su rəngləri) ayrıca müəllifin hazırladığı Hearthstone evinin qar rolları ilə fərqlənirdi. İstifadəçinin eyni işıq/piksel sıxlığı/material üslubu məqsədinə görə ayrıca **namizəd layihə** hazırladıq.

- Orijinal ağacın 5 vəziyyəti, 28 rənglik Willow style profile və mənbə layihə olduğu kimi saxlanılıb. Portable mənbə iki ayrı layihəyə restore olunur; yalnız namizəd copy-də əvvəlki 28 rəng sırası + evin dəqiq 7 qar swatch-u əlavə edilir. Heç bir qlobal stil yenilənmir.
- Qış ağacında artıq müəllifin çəkdiyi ayrıca `Season material and fracture` layı bu vəziyyətdə yalnız qar pikselləridir. Ayrı gövdə, budaq və cast shadow laylarına toxunulmur. `draw.pixel_runs` ilə yalnız müəyyən edilmiş qar pikselləri mövcud `workflow.preview` / `workflow.batch` vasitəsilə redaktə edilir; bütün assetə `palette.replace_color` tətbiq edilmir.
- Mənbə layında yalnız 3 rol var. Qəsdən saxta dördüncü highlight yaratmırıq:
  - Qarın torpaq kontakt kölgəsi #47777c → #536b73 (45 piksel, hamısı y>=73).
  - Kölgəli qar #a4c7b8 → #88a8af (141 piksel).
  - İşıqlı qar #d1c5b0 → #d5e3e2 (210 piksel).
- Evin bütün 7 qar rəngi namizədin ortaq palitra ramp-ında saxlanır: #536b73, #65858f, #829fa8, #88a8af, #b1cbd0, #d5e3e2, #f0f1e6. Evin mövcud rəsm və layları dəyişməyib. Ev qış PNG-si öz native müəllif proof SHA ilə yoxlanılıb, piksellər yeni ağac layına köçürülməyib.
- Nəticə: 396 exact qar pikseli, 0 alpha/siluet fərqi, 0 qar maskından kənar fərq; digər 8 lay və 21 əvvəlki asset metadata/RGBA exact; 5 orijinal ağac vəziyyəti qorunur. Anchor [38,76], 76×82 canvas, iqlimdən asılı olmayan kök collision [33,70,10,12] yerli / 10×12 səhnə eyni. Eyni qış ağacı səhnəsində də 396 piksel dəyişir və 0 maskdan kənar fərq. Independent Pillow RAM/RGBA yoxlaması + portable reopen exact.
- `shared-snow-native.png`: yuxarıda əvvəlki qış ağacı ilə dəyişməz ev; aşağıda namizəd ağac ilə **eyni** ev, altında 7 swatch. Hər iki row actual native 1× assetlər, ev öz scene pivot [42,84] ilə, ağac öz anchor [38,76] ilə yer xəttinə hizalanıb. `shared-snow-4x.png`: nearest baxış. `winter-scene-ab-native.png`: original qış ağacı olan eyni yer, solda əvvəl, sağda namizəd. Bütün başqa assetlər toxunulmazdır.
- `candidate.sfasset.zip`: tək native editable namizəd, `candidate-tree-family.spriteforge`: 35 rənglik ayrı namizəd layihə (5 orijinal vəziyyət + namizəd + ortaq editable skeleton). Bunlar global default deyil. Səhnəli tam copy replay ilə yaranır. Native proof JSON və Python proof bu qapalı, konkret iş axınını təsdiqləyir. Yeni alət, model təlimi, yeni rəng seçimi və premium bədii bal yoxdur.

Təkrar:
```sh
node sample/native-tree-lifecycle-pro/replay.mjs output/native-tree-lifecycle
# Building weather proof source (native snow.png və proof.json) eyni repo-da olmalıdır.
node sample/tree-snow-material-cohesion/replay.mjs output/native-tree-lifecycle sample/building-weather-depth/proof output/tree-snow-material
python sample/tree-snow-material-cohesion/native-qa.py output/native-tree-lifecycle output/tree-snow-material
```
Bu yalnız style/material uyğunluğu namizədidir, avtomatik qlobal mövsüm sistemi və ya Godot/Phaser runtime sınağı iddiası deyil; əsas native ağac runtime proof ayrı mərhələdədir.
