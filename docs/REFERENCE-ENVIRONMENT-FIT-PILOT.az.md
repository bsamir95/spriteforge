# Referansdan oyun miqyasına: ağac və bina pilotu

Baza: `405f7c3`; ayrı `work/pro-reference-environment-fit`. Runtime kodu, schema, default palitra və generator dəyişməyib. Məqsəd orijinal AI referanslarını mövcud SpriteForge əməliyyatları ilə hazırlayıb həqiqi səhnədə yoxlamaqdır, avtomatik native çəkim və ya hazır modul bina sistemi iddiası deyil.

## Mənbə və hazırlama

İki ayrıca GPT ImageGen orijinal PNG (hər ikisi 2172×724 RGBA) pilotun [mənbə qovluğundadır](../sample/pro-reference-environment-fit/). Üç bina (kottec, anbar, dəmirçi) və dörd ağac (enli tac, ağcaqayın, əyilmiş şam, meyvəli ağac) ayrı manuel crop sahələri. Source hash-ləri, ölçüləri, alpha histogram və hər crop sərhədi `fit-proof.json`-da. İki mənbənin SHA dəyişməyib. Ağac sheet-də 1 571 767 yarımşəffaf piksel, cəmi 217 tam opaque piksel var; 128 alpha həddi 324 941 piksel saxlayır, 180 həddi 318 158. 128 seçimi native preview-də görünən boz halo yaratmadı, amma semantik seqmentasiya deyil. Heç birində exact/approx grid aləti yüksək etibarla mənbə gridini müəyyən etmədi (7/7 abstain). Ölçülər açıq şəkildə seçilib, aspect ratio saxlanıb, nearest neighbor və native 1× raster istifadə edilib. Həqiqi original grid recovery, kamera konversiyası və gizli hissələrin bərpası iddia edilmir.

## Palitra: real limit və dürüst müqayisə

7 native görünən rəng birliyi 17 685 RGB. Mövcud `pixel_refinement.palette_preview` 8192 distinct RGB təhlükəsizlik limitinə görə birbaşa qrupu rədd edir. Limit artırılmayıb: hər statik source ayrı 64 rəngə read-only preview edilir; bunların 32 rənglik birgə preview-si çıxarılır; sonra həmin palitra ayrı staging layihəsinə verilir və mövcud `reference.prepare_preview/asset` açıq fingerprint/version ilə hər PNG-ni ayrı redaktə olunan raster aktiv kimi yaradır. Əlavə 64-rəng preview PNG-ləri saxlanır; onlar source əvəzinə istifadə edilmir. `reference-assets.spriteforge` staging-də mənbə sample, 64-rəng variantları və yeddi ayrı prepared draft saxlanır; 7/7 portable exact reopen. Bu, semantic qatlar deyil, tək raster laylarıdır.

Mənbə nearest native sample ilə 27 977 görünən piksel üzərində OKLab×100 çəkili orta rəng fərqi:
- mənbə əsaslı ortaq 32 rəng: **1,537**;
- köhnə Willow 28 rənginə birbaşa məcburetmə: **3,425**;
- Willow 28 rəng + seçilmiş 8 əlavə source ramp rəngi, **yalnız preview**: **2,934**.

Hər 7 aktivdə alpha dəyişməsi 0. Qrupu birbaşa 32 rəngə salmaq texniki limitə görə alınmadı; 64→32 staged yanaşmanın ayrıca vizual məhdudiyyəti var. Shared 32 pəncərə rənglərinin və ocaq parıltısının bir hissəsini yumşaldır. Köhnə palitraya birbaşa salmaq damlarda bənövşəyi və xallı tekstura yaradır; 28+8 sınağı azaldır, amma tam aradan qaldırmır. Mövcud palitraya toxunulmadı, extension tətbiq edilmədi. Yalnız bir məhdud sınaq, təkrar rəng döngəsi yoxdur. Keyfiyyət göstəricisi rəng fərqi deyil.

![Native: source sample, shared 32, köhnə Willow 28](../sample/pro-reference-environment-fit/comparison-native.png)

![Native: yuxarı Willow 28, aşağı Willow 28+8 sınağı](../sample/pro-reference-environment-fit/extension-native.png)

## Real səhnə, müəlliflik və oyun ölçüsü

Real əvvəlki Willow Market, 384×320, tile 32, pixelScale 1, eyni terrain və mövcud Style Profile. İki ayrıca Scene Stage variantı:
- `all-seven`: bütün 7 müxtəlif referans-derived statik forma, əvvəlki quyu/tağ/qaya və iki statik personaj;
- `native-comparison`: əvvəlki native kottec və enli ağacla referans-derived binalar/ağaclar eyni xəritədə.

Görünən ölçülər: kottec 112×81, anbar 124×68, dəmirçi 124×84; enli ağac 72×68, ağcaqayın 41×70, şam 52×67, meyvəli ağac 62×54. Referans hazırlama alətində maksimum canvas 128 olduğuna görə geniş anbar nisbəti saxlanaraq 68px h olur; perspektiv/ölçü fərqi gizlədilməyib. Ayaq anchor və footprint əl ilə seçilib; böyük bina footprint iki hissəyə bölünüb, mask və collision avtomatik semantik infer edilməyib. Bütün yeni görünən rasterlər səhnə sərhədlərindədir. Şam ilkin səhnədə dəmirçi eyvanını örtürdü; bir dəfə aşağı sağa köçürülüb və köhnə qaya yeni variantda sola çəkilib. Köhnə source map, style və bütün əvvəlki aktivlər tam eyni qalıb.

![Bütün 7 forma, native oyun miqyası](../sample/pro-reference-environment-fit/all-seven-native.png)

![Köhnə native və yeni referans-derived birlikdə](../sample/pro-reference-environment-fit/native-comparison-native.png)

Səhnələr mövcud `scene.stage.preview/save/export` ilə quruldu. Hər iki Godot və Phaser export-da **24/24** prop raster RGBA exact, bunlardan **16/16** yeni import; metadata, hər prop SHA, native preview və terrain PNG exact, 2/2 portable scene reopen. Bu engine export payload sübutudur, actual canlı Godot/Phaser playback testi deyil. Editable scene context arxivi ~3,1 MB ayrıca handoff mümkündür; repository-də ikinci böyük arxiv/nəhəng 2× şəkillər saxlanmır (skriptlə təkrar yaradıla bilir).

Bədii məhdudiyyət: formalar xeyli fərqlənir və qapılar personaj ölçüsünə daha yaxın görünür, lakin camera hələ nisbətən eye-level, köhnə native qalın konturla yumşaq source material fərqlənir, ağac və bina ground contact/kölgə zəif, səhnə kompozisiyası çox sıra kimidir. Binalar hələ semantic modul deyil, AI rasterdən laylı native material və ya animasiya rekonstruksiyası edilməyib. Premium, production-ready asset və ya reward iddiası yoxdur.

## Təkrarlama və test

Tam source checkout-dan:
```sh
node scripts/reference-environment-fit.mjs
node scripts/reference-environment-scene.mjs
node --test tests/reference-import.test.js tests/reference-formats.test.js tests/group-adaptive-palette.test.js tests/adaptive-palette.test.js tests/pixel-grid-refinement.test.js tests/pixel-grid-approx.test.js tests/scene-stage.test.js
```

33/33 fokus test keçdi, 0 failed/skipped/cancelled. İki proof skripti də ayrıca native replay, source hash, group safety refusal, style/source preservation və portable/engine payload assertions ilə uğurla tamamlanıb. Təsadüfi asset ID-lər dəyişə bilər, rasterlər və ölçü dəlili eynidir. Git main/push/release yoxdur.
