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

`evidence/closure-fixture-proof.json` saxlanan və çıxarılan bütün assetlərin ID/ad/ölçü/kadr siyahısını və hash-ləri saxlayır. `evidence/field-selected.spriteforge` yalnız seçilmiş torpaq səhnəsinin redaktə olunan nümunəsidir; tam orijinal layihə öz yerində qalır. Digər iki seçilmiş nümunə yuxarıdakı icra ilə təkrar yaranır.
