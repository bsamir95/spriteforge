# Misli Meşə — material rollarının diaqnostik auditi

Baza `89ca305`, ayrıca source-only `work/pro-style-world-audit-f`. Yeni runtime aləti, schema, generator və avtomatik recolor yoxdur. Məqsəd müxtəlif bina, ağac, prop, terrain və insanın eyni layihə profilində təkcə ümumi rəng üzvlüyünü deyil, **açıq təyin olunmuş material laylarının** rəng müqaviləsini yoxlamaqdır.

## Profil yoxlanışı

[Misli Meşə profili](../sample/pro-style-world-f/style-profile.json): 42/42 unikal RGB, locked, 32 tile/worldScale, 1 native pixelScale, three-quarter kamera və yuxarı-sol işıq deklarasiyası. Bütün 18 material rampında dörd müxtəlif RGB mövcud palette daxilindədir; OKLab L qaranlıqdan işığa ciddi artır. Heç bir ramp və ya palette rəngi dəyişdirilməyib.

Mövcud `style_profile.preview/apply` explicit review/fingerprint ilə profili bir project revision-da tətbiq edir. Əvvəlki rastr və metadata toxunulmaz qalır. Bu qəsdən belədir: yeni profil köhnə pikselləri spontan yenidən rəngləmir və köhnə kameranı avtomatik çevirmir.

## Real alət boşluğu və nəzarətli təkrar sınaq

`quality.review_style_pack` yalnız görünən composite RGBA-nın ümumi palette üzvlüyünü, alpha, explicit bounds, deklarasiya olunmuş perspektiv və işığı yoxlayır. `role` label material rənglərinin bölgüsünə təsir etmir; `hiddenLayers: not-audited` açıq policy-dir. Buna görə profile daxilində olan ağac rənginin səhvən qar materialına verilməsi texniki ümumi palette yoxlamasından keçə bilər.

Bu faktik kontrollu fixture ilə təkrarlandı (bədii asset deyil):

- 16×16, 3 editable layer: doğru daşın 4 rəngi; qarın 4 rəngi + yanlış wood rəngi + istifadəçinin açıq icazə verdiyi outline; əvvəlki gizli guide-da 1 çəhrayı palette-xarici piksel.
- Real profil apply-dan əvvəl və sonra composite və hər üç isolated layer PNG byte-for-byte eyni; asset metadata da eyni.
- Mövcud global style-pack: palette **match**, 0 kənar görünən composite piksel. Açıq material role auditi: 11 görünən isolated-layer pikseldən 8 doğru material, 1 icazəli outline, 2 role-xarici (bunlardan 1 global palette-xarici gizli guide). Bu, ümumi palette yoxlamasının yanlış nəticə verdiyini deyil, onun **başqa scope** yoxladığını göstərir.
- 3/3 layer audit rows portable reopen exact, actual SDK, CLI və compact lean MCP eyni layer preview və global style QA. 2/2 fokus test, 0 failed/skipped; yanlış rol, layer, palette-xarici accent və duplicate layer/frame scope fail-closed. Raw source dəyişməyib.

Tam dəlil: [controlled-proof.json](../sample/pro-style-world-f/audit/controlled-proof.json).

## Source-only təkrar istifadə

`scripts/style-world-material-audit-f.mjs` manifest daxilində istifadəçinin review etdiyi asset/layer adı və ya ID, 1–4 explicit material rolu, maksimum 12 palette daxilində accent rəngi, frame seçimi (və ya allFrames) tələb edir. Project profile faktiki export ilə exact eyni olmalıdır. Bir run 1500 layer-frame və 16 megapiksel həddindədir, version pin və source SHA dəyişməz saxlanır.

```json
{
  "project": "path/to/proof.spriteforge",
  "profile": "sample/pro-style-world-f/style-profile.json",
  "entries": [
    {
      "assetName": "Winter cottage",
      "layerName": "Reviewed snow cap",
      "materials": ["snow"],
      "accents": ["#232932"],
      "allFrames": true
    }
  ]
}
```

```sh
node scripts/style-world-material-audit-f.mjs role-manifest.json proof.json
node --test tests/style-world-material-audit-f.test.js
```

Misal manifest format nümunəsidir, həmin asset/layer adının konkret layihədə mövcud olması iddia edilmir. Adlar tam və birmənalı seçilməlidir. Hər rol, layer və frame üçün RGBA SHA, görünən/opaque/partial sayı, role/explicit accent/kənar rəng sayı, kənar rənglərin dəqiq histoqramı qaytarılır. Heç bir piksel dəyişmir, art balı təyin edilmir.

**Məhdudiyyət:** `render.preview(layerId)` isolated placed layer-dir, native mask/pose tətbiq olunur, visibility və opacity tək-layer preview-də nəzərə alınmır. Buna görə gizli editable layer-in görünən rasteri yoxlana bilir, lakin maskalanmış və canvas xaricində qalan xam blob pikselləri yoxlanmır. Qarışıq layer-də bir neçə rolun palitra birliyi ölçülür; konkret material sərhədlərinin semantik düzgünlüyü infer edilmir. Qəsdən saxlanan guide ayrıca unknown/diagnostic ola bilər və production art səhvi adlandırılmamalıdır. Boş layer match deyil, unknown. Palette xaricində olmaqla material ramp xaricində olmaq ayrı göstəricilərdir; explicit accent auditin ört-basdır vasitəsi olmamalıdır.

## F qəbul qaydası

1. Hər yeni native asset həmin tam profile, tile/world/pixelScale metadata və authored anchor ilə işləməlidir. Actual source layers/frames, portable reopen və public engine export ayrıca yoxlanır.
2. Global palette və per-role ramp auditləri ayrı. Eyni materialın ağac, bina, prop və insan üzərində rəngi üçün actual native layer sübutu; qəsdən çoxmateriallı laylar explicit etiketlənir. İşıq, depth, perspektiv və stil metadata avtomatik təsdiq deyil.
3. Real xəritədə 32 tile, 1× pixel və 28px görünən kompakt insan/ölçülü qapı/ayrı tree silhouettes; perspektiv, material oxunaqlılığı və kontur keyfiyyəti müstəqil native 1× və nearest closeup baxışı. Bir materialın rəngini kor-koranə daraltmaq əvvəlki F-dən əvvəlki dəmirçi pilotunda dam noise artımı yaratmışdı.
4. Mövsüm eyni trunk/branch forması və root/foot anchor-ını saxlayır, amma qış qarının yuxarı səthə yığılması, yarpaq sıxlığı/budağın görünməsi ayrı geometry və ya editable lay olmalıdır; yalnız hue variantı mövsüm deyil. Fərqli ağac formaları və bina memarlığı üçün eyni konstruksiya generatorunu zorla təkrar etmək lazım deyil.
5. Animasiya üçün stable root/baseline, dəqiq kadr/time/phase və all-frame native palette/role QA; scene render, actual Godot/Phaser playback və collision ayrı dəlildir. [Slynyrd top-down trees](https://www.slynyrd.com/blog/2023/5/22/pixelblog-44-top-down-trees), [graphical projections](https://www.slynyrd.com/blog/2018/3/14/pixelblog-3-graphical-projections-1) bədii prinsip referanslarıdır, pixel kopyalama deyil.

Bu proof rəng/siluet/məkan harmoniyasının özünü yaratmır. Dəqiq material role mismatch-lərini developer-ə göstərir; normal iş axınında source artın qorunması və user-controlled material düzəlişləri əsasdır. Main/push/release yoxdur.
