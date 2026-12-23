# Pilot 8 — Təkrarlanmayan terrain teksturalarına doğru

## Məqsəd
SpriteForge müxtəlif oyun layihələri üçün eyni materialın orijinal variasiyalarını qəbul etməli, 32px Blob47 atlasında qonşu təkrarını azaltmalı və əvvəlki xəritələri pozmamalıdır. Bu mərhələ ümumi yaradıcılıq funksiyasıdır; Saffron Courtyard onun test nümunəsidir.

## Nəticə
- Hər material üçün əsas PNG/rəsm + ən çox 3 əlavə native tekstura. Ümumilikdə yeddi alternativ yuva; əl ilə çəkilmiş variantlar üstünlük təşkil edir. İstifadəçi uyğun kənarlı alternativlər əlavə edir. Uyğunsuz kənarlar, eyni raster, ölçü, alpha və palitra xətaları rədd edilir.
- Üslub və 32px piksel miqyası qorunur. 2 daş, 3 qum alternativi məhz SpriteForge SDK-nın redaktə olunan raster qatları ilə çəkilib; hazır üçüncü tərəf asseti yoxdur.
- Eyni toxum/koordinat və mask eyni variantı seçir. Yerli paylama qoşalaşmanın sayını azaldır; tam sıfır qonşu təkrarını məcburi etdikdə iki xana sonrakı təkrarlar artırdı, ona görə balanslı seçim saxlanıldı.
- Əlavə variant olmadan köhnə atlasın və xəritənin piksel/hash nəticəsi dəyişmir. Əlavə variantlar preview, save, paint, linked recolor, Undo, ZIP və portable layihədə saxlanılır.
- Köhnə 1024×1024 xəritəni açarkən Base64 regex-in yığın xətası verirdisə, bu indi aradan qaldırılıb. Kodlama, digest və ölçü limitləri saxlanılıb; pozulmuş arxiv atomik rədd edilir.

## Faktiki qiymətləndirmə

30×30 daxili RGBA piksellərinin 3%-dən az və ya bərabər hissəsi fərqli olan yatay/şaquli cütü yaxın təkrar saydıq. Yalnız səkkiz qonşusu da eyni material olan daxili xanalar ölçüldü. Bu bədii keyfiyyət balı deyil.

| Xəritə | Əvvəl | Sonra |
|---|---:|---:|
| 32×32 tam qum | 100% | 14,02% |
| 32×32 tam daş | 100% | 17,64% |
| Qarışıq xəritə, qum | 100% | 16,86% |
| Qarışıq xəritə, daş | 100% | 16,16% |

47 mask və 7 əlavə yuva daxil olmaqla 420 atlas tikiş yoxlaması, 0 xəta. Dörd əvvəl/sonra xəritənin müstəqil RGBA rekonstruksiyasında 411 136 kənar piksel müqayisəsi dəqiqdir. 15 prop, 17 collision sahəsi, doğulma yeri, əvvəlki səhnə dəyişməyib. Müstəqil vizual qiymət: terrain 7,2 → 7,8; tam səhnə 7,8 → 8,1/10. Qum daha seyrək və daşın iri-xırda formaları daha fərqlidir. Məhdud atlas, ortaq kənar motivi və 32px makro pillələr hələ görünür. **Premium səviyyə tam əldə olunmayıb.**

## Yoxlamalar
- UI: real Chromium 1440 və Azərbaycan dilində 390px alternativ seçimi; dörd yanlış giriş rədd edildi. Önizləmə yazmır; xəritə redaktəsi, saxlanma, ZIP export/import və hash eyniliyi.
- SDK, CLI, compact/lean MCP: native təsvir, metadata, xəritə və validasiya eyni.
- Godot 4.8 headless: 252 real TileMapLayer hüceyrəsi, 15 prop və 17 kolliziya, real hərəkət, Y-sort, canopy traversal, Terrain Connect yolu uzatdı. Phaser 4.0 Chromium: 258 048 terrain framebuffer pikseli Godot ixracı ilə tam eyni, 15 propun dayaq/dərinlik və 17 collision sahəsi, 60 görünən prop pikseli, karvansarayın üç fiziki düzbucaqlısı, real hərəkət, ön/arxa keçid və Y-sort yoxlandı. Xəritədə bloklanmış terrain hüceyrəsi yoxdur. Tiled struktur/GID və piksel rekonstruksiyası keçdi; native Tiled GUI burada yoxlanılmayıb.
- Müstəqil adversarial: altı böyük xəritə, invalid input, köhnə hash, Undo/Redo, linked variant, iki maksimum xəritəli portable arxiv sınağı. Xarici oyun mühərriklərinin brush seçimində SpriteForge-un öz paylanmasını təkrarlaması iddia edilmir.

## Təkrar istehsal
```sh
node scripts/fixtures/asset-production/desert-texture-variants.js output/native-variants
node scripts/fixtures/asset-production/desert-sand-quiet-variant.js output/native-variants
node scripts/fixtures/asset-production/replay-terrain-variations.js sample/asset-production-pro/pilot8-terrain-variants output/pilot8-proof
node scripts/check-authored-multibase-mcp.js
python tests/fixtures/native-terrain-variants-qa/check-proof.py output/pilot8-proof sample/asset-production-pro/pilot7-terrain/desert-tileset.zip
```
Ətraflı müstəqil nəticə: `tests/fixtures/native-terrain-variants-qa/README.az.md`. UI istifadəsi: `docs/TILESET-CREATOR.md`.

## Növbəti mənalı istiqamət
Kənarları uyğun olan daha geniş material ailələri və makro səviyyədə formaların təkrarını azaldan terrain fırçası; mövcud 47 maskı və istifadəçinin şəxsi teksturalarını qorumaq. Bu mərhələdə əsas funksiya istifadəyə hazırdır, sənət keyfiyyətinin yüksəldilməsi ayrıca ölçülərək aparılmalıdır.
