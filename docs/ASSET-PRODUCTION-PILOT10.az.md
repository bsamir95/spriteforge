# Pilot 10 — sakit tekstura, fasiləsiz əyri cığır

## Qərar və scope

Pilot9-un 32px TileMap və terrain sistemi olduğu kimi qorundu. Yeni `work/terrain-macro-pilot` branch-i əvvəlki `41ff168` commitindən ayrıldı; əsas branch və əvvəlki asset production branch-ı dəyişdirilmədi. Köhnə park edilmiş terrain layihəsindən yalnız sınaqdan keçmiş Chaikin həndəsə prinsipi götürüldü; rampalar birləşdirilmədi.

Məqsəd kvadrat makro pillələrini azaltmaq və istifadəçi üçün daha sakit, az kontrastlı, təkrarı az görünən dünya pikseli materiallarından real yol yaratmaqdır. Native Blob47 atlası, 16px incə şəbəkə raster araşdırması və yeni fasiləsiz yol eyni 640×448 dünya, 13 nöqtə, iki qollu 97 toxumlu reseptlə müqayisə edildi. Ölçü 1px→1px saxlanır, teksturalar miqyaslanmır.

## Faktiki həndəsi müqayisə

| Yol həndəsəsi | P95 xətası | İdeal maskla IoU |
|---|---:|---:|
| 32 px bağlı legacy grid | 14,77 px | 67,56% |
| 16 px bağlı raster təcrübəsi | 7,62 px | 81,80% |
| Fasiləsiz actual SDK strength1 | 1 px | 98,34% |

Ölçü mənbə yolunun müstəqil piksel maskına qarşı aparılıb. FoV və render edilmiş material eyni ölçüdədir, bu rəqəmlər vizual keyfiyyət balı deyil. 16px daha dəqiq olsa da makro pillələri aradan qaldırmır; əsas sistemə native 16px dəstəyi elan olunmur. Fasiləsiz variant qovşaqlı, dəyişən enli, əyri yol yaradır. 42 398 görünən yol pikseli, 706 sakit kənar dəyişməsi, yalnız 1 topoloji riskli dəyişiklik süzgəcdən keçmədi; bir bağlı yol və dörd fon sahəsi qorundu.

## Sakit art qaydası

Altı orijinal, 32px native material (3 çəmən və 3 loam yol) SpriteForge raster əməliyyatları ilə yaradılıb. Eyni məcburi 2px xarici zolaq və layihə palitrası. Variantların sayını artırmaq əvəzinə, bəzi detalları azaltdıq, B daşının mövqeyini dəyişdirdik, C-ni demək olar açıq saxladıq.

Eyni 640×448 grid-də köhnə meşə materialı ilə final sakit material müqayisəsi (modal bazadan fərqli piksellər):
- Ot: 29,58% → 10,62%.
- Yol: 37,05% → 15,35%.

Final dünya əyri yolunda, 3px içəri seçilən same-material sahələrdə dominant RGB-dən >25 məsafəli yüksək kontrastlı yol pikselləri 2,09%-dir. Köhnə meşə nümunəsində 12,6% idi; eyni xəritə deyil, ayrıca müqayisə kimi oxunmalıdır. Sakit sahələr (RGB məsafə ≤15) final yolun 94,44%-ni təşkil edir. Bu, yalnız bu material cütü üçün ölçüdür. Müstəqil vizual qiymət **8,4/10**, yalnız əyri yol/tekstura nümunəsi üzrə. Yeni şəkil ayrıca tam oyun səhnəsi deyil.

## Alət

- Mühit → Əyri cığır studiyası: native source seçimi, maksimum üç əlavə tekstura/hər material, idarə nöqtəsini drag/tap, rəqəm, en, yeni qol, draft Undo, preview, ZIP, copy save.
- SDK/CLI/MCP/REST ortaq `terrain.path.preview/save/export` nüvəsi. İstəyə bağlı 0–2 sakit kənar gücü, palitradan təmas rəngi; mən strength1/no contact seçdim.
- Mənbə PNG-ləri və resept portativ layihədə pinned snapshot. Mənbə sonradan redaktə olunsa belə əvvəlki reseptin bərpası dəyişmir. Yeni cığır nüsxədir; əvvəlki rastr dəyişmir. Adi layer PNG export faktiki rəssam düzəlişini saxlayır; path resepti onu geriyə uydurmur.
- ZIP: `ground.png`, `path.png` (binar şəffaf), `composite.png`, `path.json`. Səhra flagstone/sand materialında da eyni route PNG və ZIP yaradıldı; yol alpha maskı meşə ilə tam eyni, material pikselləri həqiqətən fərqli.
- 32–1024px canvas, 128 nöqtə, 32 milyon proyeksiya limiti; qeyri-şəffaf/uyğunsuz kənar, təkrar art, palitra, hash, yanlış koordinat və hədd əleyhinə yoxlama.

## Həqiqi sınaq

- Native SDK 640×448 preview, save, bir Undo/Redo, həndəsə nüsxəsi, orijinal qatlar və materialların eyni qalması; portable project reopen eyni; PNG/JSON ZIP dəqiq. Müstəqil mask və bütün RGB pikselləri yoxlanılıb.
- CLI və compact/lean MCP: exact PNG, layer hash və deterministik ZIP (manifest sırası da eyni). 
- Real Chromium: 1440px UI-də drag, kliklə qol, en dəyişikliyi, draft Undo, ZIP, save, pinned replay, yeni nüsxə və project Undo. Azərbaycan dilində 390px mobil actual touch və render. 6 native materialla; köhnə two-base-tiles və klassik Tileset Creator sınaqları da keçib.
- Godot 4.8 headless: iki native Sprite2D teksturası, nearest filter, RGBA qat birləşməsi dəqiq. Phaser 4.0 Chromium Canvas: **286 720 real framebuffer pikseli** ixrac olunmuş composite ilə tam eyni. Bunlar raster qat import sınaqlarıdır; gameplay collision və native TileMap deyil.

## Növbəti məqsəd

Əyri cığır Layer-i Scene Editor-a native terrain üzərində görüntü qatı kimi əlavə etmək (art və collision ayrılıqda), üstə görə prop/collision və export. Əl ilə per-cell tile art seçimi və native 16px/dual-grid ayrı versiyalı layihədir. Müxtəlif istifadəçinin terrain yaratmasına yararlı, sakit və aydın materiallar əsas prioritet olaraq qalır.

İstinad yanaşması: [Godot TileSets](https://docs.godotengine.org/en/stable/tutorials/2d/using_tilesets.html), [Tiled Terrains](https://doc.mapeditor.org/en/stable/manual/terrain/), [Jess Hammer dual-grid demo](https://github.com/jess-hammer/dual-grid-tilemap-system-godot). Heç bir üçüncü tərəf asset pikseli kopyalanmayıb.

## Təkrar

```sh
node scripts/fixtures/asset-production/replay-continuous-path.js sample/asset-production-pro/pilot10-quiet-materials output/pilot10-path
node scripts/check-continuous-path-mcp.js
CHROMIUM=/path/to/chromium node scripts/check-raster-path-engines.js output/pilot10-path/quiet-woodland-path.zip output/path-engine-proof
CHROMIUM=/path/to/chromium node scripts/check-curve-path-browser.js output/curve-browser
```

Ətraflı müstəqil QA: `tests/fixtures/terrain-macro-qa/README.az.md`. İstifadə təlimatı: `docs/CURVE-PATH-STUDIO.az.md`.
