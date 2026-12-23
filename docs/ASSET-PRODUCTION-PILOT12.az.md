# Pilot12 — sakit material keçidləri və cığırı qoruyan dekor fırçası

10 işlik planın 4–6-cı istiqaməti. Pilot11 `f559bde` toxunulmazdır; iş `work/environment-production-pilot12` ayrıca branch-indədir. Push/main/release yoxdur. Üçüncü tərəfin piksel artı köçürülməyib.

## 4. Material-aware kontakt profili

Native `baseTiles.boundary.contactProfile` seçimi ilə hər iki materiala ayrıca palitra rəngi və işıq/kölgə yönü, ümumi `nw/ne/sw/se` işıq bucağı və `sparse/balanced` sıxlıq. Köhnə `contact` alternativ olaraq saxlanılır; yeni profil olmadan eyni nəticə. Materialın real palitra rəngi, lokal normal və qruplaşdırılmış 1px kontur vurğusu; kənar tikiş zonası, 4-bağlılıq və role mask dəyişmir. Su və əvvəlki su palitrası toxunulmazdır.

26×18 real daş–çınqıl / torpaq–qum xəritələri: balanced profil 987/1008 pikseli dəyişdi; map ID-ləri eyni, tikiş 0. Müstəqil visual QA kontakt üçün **7.8/10** (ilk 7.5); makro grid həndəsəsinin problemi qalır. Bütün 47 mask və alternativlər 4 işıq bucağı × 2 sıxlıq ilə yoxlanıldı. Native UI, arxiv və MCP/SDK/REST ortaq schema.

## 5. Seçimli sakit variasiya paylanması

`baseTiles.distribution:'quiet'`, `variantWeights:{foreground:[1,3,3],background:[1,3,3]}`. 1–4 mənbə/rol, hər çəkidə 1–8, siyahılar əsas və real alternativlərə uyğun. Çəkilər nisbi prioritetdir, dəqiq faiz deyil. Aşağı çəkili aksentlər 8 qonşuluqda bir-birinə toxunmur; rənglər, atlas, role mapping, manual pin və native 32px world miqyası dəyişmir. Keçid slotları köhnə seçim qaydasında qalır. Default `neighbor` qorunub, quiet seçimlidir.

1024×1024 real Pilot10 yol/çəmən xəritələrində:

| Ölçü (yol materialı) | Köhnə neighbor | Balanslı quiet | Çəkili quiet |
|---|---:|---:|---:|
| 32px yaxın eyni tayl | 17.64% | 16.55% | 29.08% |
| 64px məsafə eyni tayl | 32.92% | 25.24% | 36.79% |
| Yüksək kontrast piksel | 2.26% | 2.28% | 1.76% |

Çəkili rejimdə çəməndə yüksək kontrast 0.43→0.32%; 2 variantlı [1,3] kombinasiya həddən artıq təkrar yarada bilər. Ona görə 3 və daha çox yaxşı authored variant tövsiyə edilir. Balanslı rejim təkrarın 64px komponentini azaldır, çəkili rejim diqqət çəkən detalı azaldır; **bütün təkrarlar aradan qalxmayıb**. Multi-tile supertexture daha böyük ayrıca işdir. Vizual QA materialın 7.5/10 qiymətini dəyişmədi. Real 30 prop səhnəsi A/B-də sağ daha sakitdir, fərq cüzidir və bal artırılmayıb. Eyni prop/pivot/collision/spawn/path və manual tayl qorunub; portativ A/B nüsxəsi əvvəlki geniş 12 MB decoded project həddi altında fokuslanmış nüsxə kimi saxlanıb. Mənbə `.spriteforge` faylı dəyişdirilməyib.

## 6. Native undergrowth və path-safe prop brush

Dörd orijinal, editable native 20–30px prop: qıjı, ot topası, sarı çöl çiçəyi, alçaq kol. Eyni miqyas, upper-left işıq, məhdud palitra, 4 fərqli siluet, pivot, binary alpha və müstəqil editable/portable restore. Yalnız kol istəyə bağlı balaca collision footprint alır.

`scene.prop_brush.preview` və saxlanılan brush preset settings üçün `avoidPathOverlay:true`: faktiki görünən path raster alpha üzərində anchor və footprint yoxlanılır, ağacın canopy-si təbii olaraq yolun üstündən keçə bilər. Hidden/zero-opacity yol qorunmur, live rastr dəyişiklikləri dərhal görünür, `false`/köhnə çağırış əvvəlki nəticə. Mövcud prop-ları silmir və collision yaratmır. Native UI-də eyni seçim, actual desktop drag/AZ390 touch, preview/Undo/Save.

Alder Glade 640×448: əvvəlki 21 prop üstünə 5 məqsədyönlü brush stroke ilə 9 native bitki (30 prop ümumi); orijinal cığır, mövcud prop və collision dəyişməyib. Səhnədə yalnız 1748 piksel (0.610%) görünən dəyişiklik; vizual QA **8.1→8.4/10**. Bu bir scene üzrə qiymətdir, bütöv kommersiya səviyyəsi deyil. Daha çox sıxlıq lazım deyil.

## Müstəqil real native engine QA

3 material cütü × 3 xəritə × 4 paylanma rejimi = 36 real 1024×1024 xəritə; hərəsində 1 048 576 atlasdan müstəqil rekonstru edilmiş RGBA piksel və 1984 actual map join yoxlandı. 392 legitim mask rolu cütü, variant kombinasiyası ilə track/meadow 642, digər ikisi 574 atlas join: 0 seam. İki variantlı [1,3] rejimində 32px eyni tayl 29.6→80.9%, aşağı çəkili variant ~10%; bu seçim sakit, lakin çox təkrarlı ola bilər, default deyil.

Godot 4.8 headless: actual 1024 native TileMapLayer hüceyrə, 47 Terrain Connect mask, 9 uyğun weighted tile entry, dörd rolda variasiya real seçildi. Godot brush scheduler SpriteForge ilə eyni deyil. Phaser Chromium actual 1 048 576 native framebuffer pikseli və 1024 runtime tile ID tam dəqiq, player hərəkət və mövcud blocker. Tiled JSON GID exact; native Tiled tətbiqi burada açılmayıb. Əlavə müstəqil path-safe brush test (live raster edit, hidden/partial alpha, offset footprint, canopy overhang, preset, portable) keçdi. [Müstəqil sübutlar](../tests/fixtures/pilot12-material-engine-qa/README.az.md).

## İstifadə / təkrar

```sh
node scripts/fixtures/asset-production/replay-material-contact-profiles.js output/material-contacts
node scripts/check-quiet-distribution.js sample/asset-production-pro/pilot10-quiet-materials output/quiet-distribution
node scripts/fixtures/asset-production/woodland-undergrowth.js output/undergrowth
node scripts/fixtures/asset-production/replay-path-scene.js output/pilot11-scene
node scripts/fixtures/asset-production/replay-woodland-undergrowth.js output/pilot11-scene output/pilot12-woodland
node scripts/fixtures/asset-production/compare-quiet-scene.js output/pilot12-woodland output/pilot12-scene-distribution
CHROMIUM=/path/to/chromium node scripts/check-material-distribution-browser.js output/material-ux
SPRITEFORGE_BROWSER_PATH=/path/to/chromium node scripts/check-path-safe-prop-brush-browser.js output/path-brush
CHROMIUM=/path/to/chromium GODOT=godot node scripts/fixtures/asset-production/check-material-scene-quality.js output/pilot12-technical
```

İstinad: [Stardew Valley media](https://www.stardewvalley.net/media/), [Fields of Mistria press](https://www.fieldsofmistria.com/presskit), [Kenmi](https://kenmi-art.itch.io/cute-fantasy-rpg), [Tiled Terrain](https://docs.mapeditor.org/en/latest/manual/terrain/), [Godot TileMaps](https://docs.godotengine.org/en/stable/tutorials/2d/using_tilemaps.html). Növbəti 7–10: tikili ailələri, su/elevation keyfiyyəti (park edilmiş rampaları zorla birləşdirməmək), occlusion/collision and engine, ikinci fərqli səhnə və bütöv vizual QA. Əsas qalan iş: geniş təbii tekstura və planlı sərhədlər; yalnız yeni tool sayını artırmamaq.

## Yekun regresiya

Birləşdirilmiş icra kodu 465/465 test keçdi, 0 failure/skip/timeout (237 901 ms). Sonradan əlavə edilən müstəqil test ayrıca 1/1 keçdi: ümumilikdə 466 sınaq, 0 uğursuz. Bütün icra kodu bu tam sınaqda idi.
