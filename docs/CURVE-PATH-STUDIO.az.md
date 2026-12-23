# Əyri cığır studiyası

**Mühit → Əyri cığır studiyası** ayrıca rastr iş axınıdır. Əvvəlki Tileset Creator və 32 px native TileMap dəyişmir.

1. Kitabxanada iki opaq, 32×32, qarşılıqlı kənarları uyğun materialı seçin: yol və fon. Hər birinə üçə qədər fərqli, eyni xarici kənara malik əlavə tekstura seçmək olar. Bunlar dünyada 1:1 piksel ölçüsündə nümunələnir.
2. Ölçünü, toxumu, nöqtələri (dünya pikselində X/Y) və hər nöqtənin 6–64 px enini təyin edin. Nöqtəni sürüşdürün və ya rəqəmi dəyişin; bir neçə qol birləşə bilər. Əyri önizləməsindən əvvəl görünən xətt nəzarət nöqtələrinin xəttidir, hazır yol deyil.
3. Kənar sifəti: klassik (0), təbii (1), güclü (2). Təbii sərhəd yalnız 1 px miqyasında korrelyasiyalı yüngül dəyişmədir; təsadüfi piksel səpintisi yoxdur. İstəyə bağlı təmas vurğusu əvvəlcədən yol palitrasında olan rənglə çəkilir. Güclü variant hər zaman yaxşı deyil.
4. Önizləməni təsdiqləyib **Yolun nüsxəsini saxla** və ya ZIP endirin. Önizləmə layihəni dəyişmir. Saxlama yeni iki rastr qatı (opaqlı fon və şəffaf yol) yaradır, bütün əvvəlki assetlər toxunulmazdır.
5. Saxlanmış yolu seçib studiyanı açın: qeyd edilmiş həndəsə və mənbə teksturaların nüsxəsi əsasında yenidən yaradın. Yeni nüsxə saxlanılır. Əl ilə çəkilmiş son rastr dəyişiklikləri həmin həndəsi reseptin bir parçası deyil; bu dəyişiklikləri ixrac etmək üçün adi PNG/asset ixracından istifadə edin.

## MCP, CLI, SDK

```json
{
  "recipe": {
    "width": 640, "height": 448, "seed": 97, "edgeStrength": 1,
    "paths": [
      [{"x": 8, "y": 344, "width": 42}, {"x": 215, "y": 245, "width": 36},
       {"x": 428, "y": 150, "width": 36}, {"x": 632, "y": 54, "width": 38}]
    ]
  },
  "baseTiles": {
    "foregroundAssetId": "track",
    "backgroundAssetId": "meadow",
    "foregroundVariantAssetIds": ["track-b", "track-c"],
    "backgroundVariantAssetIds": ["meadow-b", "meadow-c"]
  }
}
```

Eyni sxem: `terrain.path.preview`, `terrain.path.save`, `terrain.path.export`. Asset ID əvəzinə uyğun olaraq `foregroundPng`, `backgroundPng`, `foregroundVariantPngs`, `backgroundVariantPngs` base64 formaları istifadə edilə bilər. Saxlanılmış yolu yenidən qurmaq üçün `{assetId}` və istəyə bağlı yeni `recipe`; mənbə materiallar pinlənib, dəyişdirilmiş kitabxana mənbə faylı onun nəticəsini avtomatik dəyişmir. Bu, redaktə olunan rastrı yenidən yazmır.

ZIP faylları:
- `ground.png` fon.
- `path.png` binar şəffaf yol qatı.
- `composite.png` iki qatın piksel-dəqiq nəticəsi.
- `path.json` həndəsə, pinlənmiş materiallar, SHA-256 və validasiya.

32–1024px canvas, 1–16 qol, hər qol 2–32 nöqtə; ümumi maksimum 128 nöqtə. Proyeksiya işi əvvəlcədən limitlə yoxlanılır. Hər materialın kənarı, ölçüsü, alpha, fərqli variantlar, birgə palitra və aktiv locked palette qaydaları qorunur.

## Məhdudiyyət
Bu yol **native TileMapLayer və ya collision map deyil**. Godot və Phaser-də iki raster qat (nearest-neighbor, 1:1) kimi istifadə oluna bilər. Collision və terrain-nin oyun mühərrikində paint/re-edit imkanları ayrıca işdir. 16px incə şəbəkə müqayisəsi araşdırma nəticəsidir, istehsal tileset formatı deyil.

Ətraflı müqayisə: [Pilot10 müstəqil QA](../tests/fixtures/terrain-macro-qa/README.az.md).
