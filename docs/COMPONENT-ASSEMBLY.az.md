# Redaktə edilən komponent qruplarının yığılması

`component_assembly.preview` və `component_assembly.apply` ayrı müəllif
qatlarını yeni redaktə edilən nüsxədə qrup şəklində təkrar istifadə etmək
üçündür. Məsələn, bir ağacın tac qatlarını başqa eyni ölçülü ağaca əlavə
etmək, ya da eyni qaya nüsxəsinin kiçik qırıq parçasını fərqli yerə qoymaq.

Mövcud `layer.duplicate` tək qatı eyni assetdə kopyalayır,
`layer.update` həmin qatın yerini dəyişir. `component_reshape` isə sütun
və ya sıra təkrarı ilə seçilmiş komponenti uzadır. Bu kiçik alət onların
əvəzi deyil: bir neçə müəllif qatının **öz piksel məlumatı və qat ardıcıllığı
ilə** başqa/ehtiyat assetdə yoxlanılmış, atomik təkrar istifadəsidir.

## Qaydalar və nümunə

- Hər iki asset eyni native kətan ölçüsündə (maksimum 256×256),
  eyni piksel/dünya miqyası və perspektivdə olmalıdır.
- Görünən, statik normal blend raster qatlar. Maskalı, vektor, rig,
  attachment və frame override olan assetlər dəstəklənmir.
- 1–8 qat seç; alət verilən siyahı sırası yox, mənbənin real aşağıdan yuxarı
  qat ardıcıllığını saxlayır. `dx`, `dy` tam piksel sürüşməsidir.
  `insertIndex` aşağıdan başlayır (0 ən aşağı); göstərilməsə ən yuxarı.
- Ölçü dəyişdirilmir, rənglər remap olunmur, yarı şəffaf piksel də kəsilmir.
  Kilidli palitra, orijinal kətan və qorunan hədəf pikselləri dəyişmir.
- Önizləmə üçün cari `expectedVersion`; saxlamada həmin versiya və
  `fingerprint` tələb olunur. Mənbə/target orijinalları qalır. Yeni qatlar
  ayrıca redaktə edilə bilən ID-lər alır. Bir Undo yeni nüsxəni silir.
- Pivot, anchor və collision avtomatik dəyişmir. Yeni siluet üçün bunları
  müəllif yoxlamalıdır (`metadataReviewRequired:true`).
- Yalnız komponent qrupunu **əlavə edir**; bu mərhələdə qat silmə, avtomatik
  əvəzləmə və ya yeni forma generasiyası yoxdur.

```json
{
  "assetId": "wind-tree",
  "sourceAssetId": "twin-tree",
  "layerIds": ["crown", "crown-detail"],
  "dx": 2,
  "dy": 2,
  "insertIndex": 2,
  "name": "Yeni taclı ağac",
  "expectedVersion": 12
}
```

Əvvəl `component_assembly.preview` çağır; əvvəl/sonra native PNG,
qat yerləşmələri və fingerprint gəlir. Baxışdan sonra eyni parametrlərə
fingerprint əlavə edib `component_assembly.apply` çağır. MCP-də iki
vizual PNG ayrıca qaytarılır; SDK, CLI və REST eyni nəticəyə malikdir.

Real müəllif ağac və qaya layihələri ilə axının sübutu:
`scripts/check-component-assembly-art.mjs tree.spriteforge rock.spriteforge output-dir`.
Müəllifin ayrı tac qatları digər ağaca sürüşdürülüb, qayanın ön qırıq
qatı isə öz nüsxəsinə ayrı mövqedə əlavə edilib. Bu **iş axını sübutudur**,
variantın premium bədii keyfiyyətinin təsdiqi deyil.
