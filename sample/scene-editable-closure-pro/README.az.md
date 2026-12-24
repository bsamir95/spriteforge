# Redaktə olunan seçilmiş layihə paketi — real səhnə sınağı

Bu sınaq əvvəlki 405 kadr / 62 kliplik təsdiqlənmiş native personajı mövcud iki faktiki səhnənin mənbə arxivinin yalnız yaddaşdakı surətində əvəz edir. Səkkiz istiqamət eyni asset ID-ləri ilə qorunur; başqa asset, xəritə, prop, style və scene qaydası dəyişmir. Əvvəlki mənbə faylları və branch-lər toxunulmazdır.

```sh
node sample/scene-editable-closure-pro/fixture-closure-proof.mjs /tmp/scene-closure-proof --save-portables
```

- Seçilmiş səhnənin (əkin E/R və üçistiqamətli daşıma F, ayrı-ayrı) canlı dependency qrafını müstəqil hesablama.
- Açıq `project.export_file {assetIds:[sceneId]}` çağırışı: saxlanan və çıxarılan asset ID-ləri, tələb olunan content-addressed blob-lar, tam metadata və Style Profile müqayisəsi.
- Tam layihə və daha kiçik seçilmiş paket eyni native preview PNG və əvvəl sınaqdan keçmiş Godot/Phaser ZIP-lərini dəqiq ixrac etməlidir.
- Təkcə personaj seçildikdə bütün səkkiz görünüş, 405 kadr və 62 klipli eyni iki mühərrik paketi bərpa edilməlidir.
- Source project versiyası dəyişməməlidir. Seçilmiş paket ayrıca layihə kimi yenidən açılır.

18 MB portable və 12 MB raw mövcud hədlər dəyişdirilmir. `--save-portables` test nəticələrini ayrıca çıxarır; mənbə arxivlərə yazmır. Bu iş yeni oyun mexanikası əlavə etmir və əvvəlki mühərrik sınağını bayt səviyyəsində qoruyur.

## Faktiki nəticə

| Seçim | Asset sayı (tam → seçilmiş) | Portable bayt (tam → seçilmiş) | Azalma |
| --- | ---: | ---: | ---: |
| Native E/R sahəsi | 144 → 70 | 17 830 635 → 14 996 915 | 15,89% |
| Üç istiqamətdə daşıma səhnəsi | 141 → 68 | 17 811 276 → 14 978 861 | 15,90% |
| Yalnız personaj | 126 → 56 | 14 335 834 → 12 173 722 | 15,08% |

Hər iki səhnənin PNG önizləməsi və hər iki oyun mühərriki arxivi əvvəlki frozen sübutun SHA256 dəyəri ilə tam eynidir. Tək personaj paketində 405 native kadr / 62 klip tam eynidir. Bütün saxlanan editable asset metadata və unikal blob-lar, style, source head/undo/redo və tam layihə arxivi dəyişməyib.

`evidence/closure-fixture-proof.json` saxlanan və çıxarılan bütün assetlərin ID/ad/ölçü/kadr siyahısını və hash-ləri saxlayır. `evidence/field-selected.spriteforge` aşağıdakı daha yeni 420 kadr sınağının seçilmiş torpaq səhnəsidir; tam orijinal layihə öz yerində qalır. 405 kadr sınağının üç seçilmiş nümunəsi yuxarıdakı icra ilə təkrar yaranır.

## 420 kadr / 64 klip — həqiqi hədd sınağı

Sol istiqamətli belləmə və suvarma əlavə edildikdə yeni actor və əvvəlki səhnə ayrı-ayrı normal portable import ilə yaddaşdakı test layihəsinə açılır. Yalnız eyni səkkiz istiqamət asset ID-si bu təhlükəsiz test layihəsində yeni redaktə olunan actor ilə əvəz edilir. Bu, həddi keçən canlı redaktə layihəsini təmsil edən fixture quruluşudur; heç bir məhsul qaydasını keçmir və limit dəyişdirmir.

| Seçim | Tam portable ölçü / nəticə | Seçilmiş portable ölçü | Qalan seçilmiş portable boşluq |
| --- | ---: | ---: | ---: |
| Native E/R sahəsi | 18 201 400 / **rədd** | 15 367 680 | 2 632 320 |
| Üç istiqamətli daşıma | 18 182 041 / **rədd** | 15 349 626 | 2 650 374 |
| Yalnız personaj | 14 706 599 / keçdi | 12 544 487 | 5 455 513 |

Hər iki səhnənin standart tam arxiv ixracı həqiqətən mövcud **18 MB** limitində rədd edilir. Seçilmiş arxivlər həqiqətən ixrac olunur və ayrıca layihə kimi açılır. Native önizləmələr və əvvəlki iki mühərrik səhnə paketləri frozen SHA256 ilə tam eynidir. Yeni actor-un 64 klip / 420 kadr hər iki mühərrik paketi seçilmiş layihədə eyni qalır. Raw arxiv 12 MB həddi dəyişməyib.

Əvvəlki 405 native RGBA kadr hər iki mühərrik atlasında tam eynidir; 62 klipin sabit adı, kadr müddəti, event, indeks, anchor və digər istifadə olunan metadata qorunur. Atlas rect-lərinin yerləşməsi və yalnız miqrasiya üçün saxlanan sıra-asılı `legacyName` alias-ları (44) yeni kliplərdən sonra dəyişə bilər; onlar sabit runtime klip adı deyil. Bütün digər köhnə actor assetləri və rig dəyişməyib. Sol üzrə 7 Dig + 8 Water native klip əlavə olunub, yalnız ön/sol/sağ istiqamətləri mövcuddur; əvvəlki E/R səhnə gameplay ön/sağ olaraq qalır.

```sh
node sample/scene-editable-closure-pro/fixture-next-actor-proof.mjs /tmp/new-420-actor /tmp/scene-closure-420 --save-portables
node sample/scene-editable-closure-pro/fixture-preserved-actor-proof.mjs /tmp/old-405-actor /tmp/new-420-actor /tmp/scene-closure-420
```

`evidence/next-actor-closure-proof.json`, `evidence/preserved-405-proof.json` və `evidence/field-selected.spriteforge` bu son sınağın sübutlarıdır. Seçilmiş field nümunəsinin SHA256: `6084db2822753a81910c0da1bac10afa4cf2853dda644ea1931aaef77db738a7`.
