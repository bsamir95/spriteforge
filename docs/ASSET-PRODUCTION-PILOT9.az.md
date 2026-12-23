# Pilot 9 — təbii material sərhədi və ağıllı terrain fırçası

## İstiqamət
Əvvəlki Pilot8 (@d1b8d23) qorundu. Məqsəd yeni material nümunələrinin sayını kor-koranə artırmaq yox, mövcud 47 maskalı authored terrain axınını yaxşılaşdırmaqdır. Rampalar olan əvvəlki terrain branch-i birləşdirilməyib.

## Hazır olanlar
- **Təbii material sərhədi.** İstəyə bağlı 1–3 güc, toxum, materialdakı mövcud HEX rəngləri əsasında qrup yönləndirilməsi, seyrək birpiksellik təmas vurğusu. Dörd ortaq piksel kənarı, foreground/background komponentlərinin əlaqəsi və bütün masklar qorunur. Əvvəlki seçim olmadan eyni nəticə dəyişmir.
- **Fırça.** 1/3/5 xana diamond fırçası, çək/sil, 4-qonşulu əlaqəli sahənin doldurulması/silinməsi, bir stroke → bir Undo, faktiki seçilmiş atlas ID-si və mask yoxlaması. UI və tilemap.paint eyni həndəsədən istifadə edir.
- **Fərqli materialda sınaq.** 3 orijinal ot + 3 daşlı torpaq variantı, native 32px, redaktə olunan qatlar, ortaq kənarlar, palitra. Səhra nümunəsində əvvəlki 15 prop, anchor, collision və spawn qorundu; meşə yeni 30×22 xana xəritəsində sınaqdan keçdi.
- **Qoruma.** Yadda saxlanmış authored atlas öz baked PNG-sini və `authored.boundary` metadata-sını saxlayır; metadata əvvəlki materialları geriyə yaratmır. Import və recolor real piksel bütövlüyünü yoxlayır.

## Həqiqi nəticə
| Ölçü | Səhra | Meşə |
|---|---:|---:|
| Native xəritə | 18×14 | 30×22 |
| Keçid şəkilləri | 47 | 47 |
| Atlas uyğunluq yoxlaması | 420 | 420 |
| Tikiş xətası | 0 | 0 |
| Dəyişmiş material kənarı pikselləri | 1 336 | 4 176 |
| Dəyişmiş səhnə pikselləri | 1 068 | — |

Müstəqil QA hər iki xəritəni əvvəl/sonra atlasdan piksel-piksel rekonstruksiya etdi: **111 360 qonşu kənar piksel müqayisəsi tam eyni**, seçilmiş cell ID-ləri və material maskları eynidir; bütün 55 aktiv tile-ın dörd kənarı əvvəl/sonra eynidir. Tam material taylları və varianları dəyişmədi. Dəyişiklik yalnız keçid rolundadır. Əvvəlki səhra səhnəsi toxunulmamış qalıb.

Sintetik iki rəngli stress yoxlamasında 47 mask × 9 parametr kombinasiyası keçid və komponent bütövlüyünü saxladı. Sərhədin uzun eyni istiqamətli hissələri 246→24 pikselə düşdü (strength2); əvvəlki daha dişli prototipdə perimetr +24% idi, finalda +5,45%. Bu texniki ölçüdür, sərbəst dünya əyrisi göstəricisi deyil.

Meşə materialı ardıcıl vizual təkmilləşdirilib; 2→3 baza forma seçimi ilə yaxın təkrar ot 30,08→15,13%, yol 26,19→19,05% (ayrıca 24×24 meşə sınağı, 30px daxili fərq həddi). Səhra 8,1/10 bütöv səhnə öz səviyyəsində qalır; meşə terrain 7,8/10 subyektiv qiymətləndirilib. Əvvəlki material və rənglər qorunur. Daha güclü parametrin hər zaman yaxşı görünməsi iddia edilmir.

## Real sınaqlar
- UI Chromium: natural boundary, guide və accent sahələri, səhv giriş, preview-də yazılma olmaması, paint, save, ZIP import/export, Azərbaycan dilində 390px idarələr. Native meşə və səhra fırça sınaqları, real mobil toxunma; UI və API hash eyni. Köhnə klassik terrain brauzer testi keçdi.
- SDK, CLI və compact/lean MCP: eyni real meşə PNG-si, atlas, metadata, xəritə, radius/fill nəticəsi və ZIP.
- Godot 4.8: 252 səhra native hüceyrəsi, real oyunçu hərəkəti, 15 prop və 17 collision sahəsi, Y-sort. 660 meşə hüceyrəsi; bütün 47 Terrain Connect maskı, 9 çəkili alternativ; native raster sınağı. Phaser 4.0 Chromium səhra: 258 048 terrain framebuffer pikseli və 60 prop pikseli eyni; fiziki collision, hərəkət, Y-sort. Tiled iki paketin GID/JSON və piksel rekonstruksiyası; native Tiled GUI yoxlanılmayıb.
- Native portable layihə save/reopen və ZIP roundtrip hər iki mühitdə eyni.

## Hələ həll edilməyən əsas boşluq
32px şəbəkəsinin **makro kvadrat pillələri** qalır. Bu mərhələ tayl daxilindəki sərhədi yumşaldır; sərbəst spline/curved brush və ya dual-grid terrain deyil. Ayrı hüceyrənin konkret artwork variantını əllə kilidləmək mövcud portable modeldə dəstəklənmir; avtomatik seçilən mask/ID-ni yoxlamaq olur. Xarici mühərrik fırçaları SpriteForge-un deterministik paylamasını təkrarlamaya bilər. Premium bədii səviyyə barədə iddia edilmir.

**Növbəti ən dəyərli iş:** istifadəçinin orijinal teksturaları ilə daha kiçik həndəsi şəbəkə və ya fasiləsiz əyri raster overlay arasında real A/B; native TileMap ixracı və redaktə/collision ilə uyğunluğu ayrıca qəbul meyarına çevirmək. Park edilmiş sərbəst trail kodunun həndəsəsi faydalı başlanğıcdır, onun raster-only məhdudiyyəti nəzərə alınmalıdır.

İstinad (qayda və texniki yanaşma, heç bir üçüncü tərəf rəsm pikseli götürülməyib): [SLYNYRD Top Down Tiles](https://www.slynyrd.com/blog/2019/8/27/pixelblog-20-top-down-tiles), [Top Down Tiles Part 2](https://www.slynyrd.com/blog/2023/3/26/pixelblog-43-top-down-tiles-part-2), [Tiled Terrain sənədi](https://doc.mapeditor.org/en/stable/manual/terrain/).

## Təkrar icra
```sh
node scripts/fixtures/asset-production/replay-terrain-variations.js sample/asset-production-pro/pilot8-terrain-variants output/pilot8-proof
node scripts/fixtures/asset-production/replay-organic-boundaries.js sample/asset-production-pro/pilot9-forest-materials output/pilot9-proof output/pilot8-proof
node scripts/check-authored-multibase-mcp.js --organic
CHROMIUM=/path/to/chromium node scripts/check-authored-boundary-browser.js sample/asset-production-pro/pilot9-forest-materials output/pilot9-browser
CHROMIUM=/path/to/chromium node scripts/check-terrain-brush-browser.js output/pilot9-brush --organic
```
