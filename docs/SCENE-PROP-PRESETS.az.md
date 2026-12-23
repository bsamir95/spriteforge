# Təkrar istifadə olunan prop ailəsi və fırça presetləri

Prop fırçası səhnədə mövcud olan nümunədən asılı olmadan eyni layihənin kitabxanasındakı statik obyektləri seçmək üçün nəzərdə tutulur. Preset şəkil generatoru deyil: orijinal, redaktə edilən asset-lərə istinad edir, onların native piksel ölçüsünü saxlayır və yerləşdirmə qaydalarını təkrar istifadə edir.

## İş axını

1. Kitabxanada uyğun üslub və dünya miqyasına malik 1–8 fərqli forma seçin.
2. Hər birinin yerə təmas nöqtəsini (native anchor) və istəyə bağlı toqquşma düzbucaqlılarını yoxlayın. Ağacın tacını deyil, gövdənin yerə oturan hissəsini əsas götürün. Qaya üçün faktiki yer tutumunu seçin.
3. Ad, fırça radiusu, minimum anchor məsafəsi, yerləşdirmə sayı, seed, yaxın eyni-variant məsafəsi və icazə verilən terrain sinfini saxlayın.
4. Eyni layihədə başqa xəritəyə keçin, preset-i seçin, fırça izini çəkin və önizləmədə nəticəni qiymətləndirin. Ancaq bundan sonra səhnəni saxlayın.
5. Səhnədəki yeni yerləşdirmələri bir Undo ilə geri qaytarın. Preset və səhnə ayrıca saxlanır; bir səhnənin geri alınması başqa səhnənin layout-unu dəyişməməlidir.

## Məhsul sərhədləri

- Preset rəng, perspektiv və piksel sıxlığını özü təyin etmir. Eyni üslubda olan ailə yaradın və `quality.review_prop_kit` ilə ölçü/palitra uyğunluğunu ayrıca yoxlayın.
- Terrain sinifləri xəritənin real 0/1 grid məlumatıdır; bunların su, ot və ya yol olması hər xəritənin qaydasından asılıdır. Səhnəyə məxsus icazə verilmiş hüceyrələri global preset-in içində saxlamayın.
- Şəkil və ya dayaq məlumatı dəyişdikdə, əvvəlki yerləşdirmə müqaviləsinə kor-koranə etibar etməyin. Dəyişiklikləri yenidən nəzərdən keçirin.
- Bu mərhələdə preset-in daşınması bütöv `.spriteforge` layihə arxivi ilə eyni asset ID-ləri və piksel məlumatı əsasında edilir. Başqa müstəqil layihəyə yalnız preset-i import edib fərqli asset-lərə avtomatik bağlama dəstəyi iddia edilmir.
- Mövcud səhnə həddi 32 prop-dur. Native anchor məsafəsi toqquşmanı və görüntülərdə bütün çətirlərin örtüşməməsini eyni məna daşımır: hər yeni yerləşdirmənin vizual qiymətləndirilməsi vacibdir.

## MCP, SDK, CLI və REST

Core alətlər `scene.prop_brush_preset.save/list/get/delete/preview` adlanır. Saxlama və silmə ayrıca layihə revision-u yaradır. Siyahı, oxuma və önizləmə yazmayan əməliyyatlardır.

```js
const { result: { preset } } = await studio.call('scene.prop_brush_preset.save', {
  name: 'Meşə ailəsi',
  members: [
    { assetId: 'alder-a', anchor: [32, 72], collision: { width: 10, height: 12 } },
    { assetId: 'alder-b', anchor: [32, 72], collision: { width: 12, height: 10 } }
  ],
  settings: {
    radius: 60, requestedCount: 5, minSpacing: 48,
    seed: 42, maxNeighborDistance: 110, allowedTerrain: ['0']
  }
})
const draft = await studio.call('scene.prop_brush_preset.preview', {
  presetId: preset.id, assetId: 'saved-scene-id', points: [[120, 160], [220, 160]]
})
// Əvvəlcə draft.result.data PNG və yerləşdirmə hesabatını nəzərdən keçirin.
// Sonra mövcud scene.stage.save, expectedVersion: draft.version ilə saxlayın.
```

Nümunədəki ID-lər və anchor-lar izah üçündür; faktiki asset-lər və native metadata seçilməlidir. Hazır preset `ready`, dəyişmiş `stale`, silinmiş üzv `missing` kimi görünür. Yenilənmə yalnız istifadəçi preset-i təkrar saxladıqdan sonra baş verir. Üzvlərin piksel surətləri yaradılmır; cari şəkil və metadata izləri ilə bağlılığı saxlanılır.
