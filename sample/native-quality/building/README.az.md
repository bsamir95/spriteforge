# Hearthstone village provisions — orijinal native vitrin variasiyası

Mövcud Hearthstone workshop (96×96, 32px dünyada 1× piksel) adlı altı laylı orijinal SpriteForge assetinin qeyri-dağıdıcı dublikatı. Mənbə: `sample/scene-editable-closure-pro/evidence/field-selected.spriteforge`, dəyişdirilməyib.

- Eyni 28 rəngli layihə palitrası; üst-sol işıq, Three-quarter perspektiv.
- Dam və hörgüdə məqsədli seyrək native klasterlər, geniş vitrində rəf və meyvə qutusu, parça örtükdə lokal büküş və ayrı tünd alt səth, taxta taxıl nişanı.
- Altı əvvəlki lay byte-exact qorunur. Dörd yeni lay söndürüləndə köhnə görünüş piksel səviyyəsində tam bərpa olunur; Undo yenidən yeni görünüşü qaytarır.
- Canvas, alpha silueti, anchor/pivot, collision, pixel və world scale eynidir. Yeni görünüşün 975 native pikseli fərqlidir, 82 əməliyyat real SDK draw.stroke ilə icra edilib.
- `candidate.sfasset.zip`, portable `building.spriteforge`, `recipe.json` saxlanıb. A/B 1× və 4× yalnız nearest-neighbor display proof; heç bir xarici şəkil yoxdur.

Yoxlama:

```sh
node scripts/native-quality/building-pilot.js output/native-market-build
node --test tests/native-quality-building.test.js
```

Məhdudiyyət: bu fiziki footprint və dam geometriyasının yeni konstruksiyası deyil. Eyni binanın redaktə olunan kommersiya funksiyalı fasad variasiyasıdır. Çətirin yuxarı səthi hələ nisbətən planar, xırda vitrin məhsulları 1×-də az detallıdır. Müstəqil bədii və real səhnə baxışı olmadan premium bal verilmir.
