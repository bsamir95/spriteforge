# Pilot11 — native səhnə, sakit material, əl ilə tayl seçimi

## Məqsəd və məhdudiyyət

10 işlik Environment Production Pro planının ilk üç prioriteti. Stardew Valley, Fields of Mistria və Kenmi Cute Fantasy RPG vizual meyardır; heç bir üçüncü tərəf pikseli generatora daxil edilməyib. Əvvəlki `work/terrain-macro-pilot` (`d421ee8`) və `work/asset-production-pro` (`41ff168`) saxlanıldı. Yeni iş `work/environment-production-pro` branch-indədir. Main, GitHub və itch.io dəyişdirilməyib.

## 1. Native səhnədə ayrıca əyri cığır

- Native 32px Blob47 xəritəsinin üstünə, prop və player rendering-in altına `scene.pathOverlay:{assetId,layerId}`. Yalnız eyni ölçülü, bir rastr kadrı olan saxlanmış continuous path asset seçilir; şəffaf fon və normal qat tələb olunur. İstifadəçi qatın faktiki redaktə edilmiş piksellərini görür, resept məcburi yenidən işlədilmir. Qatın görünmə/opacity parametri saxlanır.
- UI-də ölçüyə uyğun mənbə seçimi, canlı mini önizləmə, save/reopen, silmə/Undo; Azərbaycan, ingilis və rus dilləri. İstinad edilən qat/asset silinmədən qorunur. Saxlanmış layihə və real PNG/ZIP sınağı.
- Godot və Phaser mövcud native atlas/tilemap və collision məlumatından əlavə **ayrıca** `path-overlay.png` yükləyir. Yanlış ölçü və metadata etibarlı səhnə kimi açılmır; Phaser aydın xəta göstərir. Cığır yalnız vizual qatdır, avtomatik collision və native tile keçidi yaratmır. Bu seçim əvvəlki səhnə formatını dəyişdirmir.
- Actual 640×448 Alder Glade: 21 orijinal native obyekt, 21 ayrıca collision düzbucağı, 43 102 dəyişən cığır pikseli, 303 şəffaf olmayan prop pikseli cığır üstündə qorunur; native mapa bir əl ilə seçilmiş tile da saxlanıldı. Source/blocked/spawn və portable yenidən açılma yoxlanıldı. SDK, CLI, compact/lean MCP eyni preview və Phaser ZIP qaytardı. Ayrı real runtime fixture: Godot 4.8-də 280 native TileMapLayer xanası, 42 398 görünən yol pikseli və bütün alpha, mövcud collision və canopy traversal keçdi; Phaser 4 browser Canvas 286 720 framebuffer pikseli, 2 417 yol üstü prop pikseli tam dəqiq. Yanlış ölçü/metadata hər iki mühərrikdə rədd edildi. Tiled üçün yol overlay runtime iddiası yoxdur.
- Müstəqil art qiymətləndirməsi: ilk kompozisiya 7.8/10 → evin girişinə birləşən feeder, qaya və ağac qruplarından sonra **8.1/10**. Yalnız səhnənin bu nümunəsidir, Stardew səviyyəsi iddiası deyil. Hələ iri miqyasda 32px tekstura ritmi hiss olunur.

## 2. Sakit native material ailələri

Dörd material, hər birinə iki ayrı 32×32 forma: daş, çınqıl, qum və loam torpaq. Hamısı SpriteForge `draw.pixel_runs` əməliyyatı ilə yaradılıb, PNG və editable arxiv mövcuddur. Mənbələr eyni 2px kənar bandına malikdir. Əvvəlki Pilot10 çəmən və cığır mənbələri toxunulmazdır.

- 8 materialın bütün yüksək-kontrast piksel faizi ≤2.15%. Modal RGB-dən 15 daxilində 92.77–99.80%. Bu texniki ölçüdür, sənət balı deyil.
- İki material cütündə hər biri 400 seam yoxlaması, 0 uyğunsuzluq. 1024×1024 native atlas xəritəsində eyni material qonşu cütlərində çox yaxın təkrar (≤30 fərqli piksel): fon 1085/1085→298/1085, ön 90/92→27/92. İki variant say və sxem eyni olduğundan bu saylar eynidir, görüntülər fərqlidir.
- 640×448 continuous path eyni həndəsə/alpha ilə iki ayrı material cütünün görünüşünü sınayır. 8 archive+portable exact. Müstəqil vizual QA **7.5/10** (sakit material bazası); 32px cadence tam aradan qalxmayıb.

## 3. Əl ilə vizual tayl seçimi

Saxlanmış/native authored 32px Blob47 map-də `tilemap.set_variant` bir xanada `tileId` seçir, `null` avtomatik seçimə qaytarır. Eyni material və neighbor mask-a aid valid canonical/alternate ID-lərdən başqa seçim rədd edilir. UI inspector real tayl swatch-larını göstərir. `variantOverrides` sparse, canonical row-major schema; boş olduqda köhnə map forması eyni qalır. Qonşu paint ilə dəyişən 3×3 sahədə stale override atılır, uzaqdakı seçimlər qorunur. Undo və save/export/import/portable, Tiled GID, Godot və Phaser manifest və atlas metadata-sı yoxlanıldı. Native procedural və başqa grid ölçülərinə manual override dəstəyi elan edilmir.

## Referanslar və növbəti istiqamət

[Stardew Valley](https://www.stardewvalley.net/media/), [Fields of Mistria](https://www.fieldsofmistria.com/presskit), [Kenmi](https://kenmi-art.itch.io/cute-fantasy-rpg). Native layer prinsipinə görə [Godot TileMaps](https://docs.godotengine.org/en/stable/tutorials/2d/using_tilemaps.html), seçilə bilən terrain variant qaydası üçün [Tiled Terrains](https://docs.mapeditor.org/en/latest/manual/terrain/).

Növbəti iş: material-aware keçidlər və **daha sakit çox-tayllı tekstura/supertexture** və ya çəkili variant paylanması; sonra ağac/qaya/kol ailələri və dekor qruplaşdırması. Tək assetin daha çox detalı deyil, səhnənin bütöv oxunaqlılığı. Böyük professional su və elevation işi park edilmiş branch-dədir, əvvəlki bəyəndiyimiz suya toxunmuruq.

## Təkrar işə salma

```sh
node scripts/fixtures/asset-production/replay-path-scene.js output/pilot11-scene
node scripts/check-path-scene-mcp.js output/pilot11-scene
node scripts/fixtures/asset-production/quiet-material-extensions.js output/quiet-extension
CHROMIUM=/path/to/chromium node scripts/check-scene-path-overlay-browser.js output/overlay-browser
CHROMIUM=/path/to/chromium node scripts/check-tile-variant-overrides-browser.js output/variant-browser
CHROMIUM=/path/to/chromium node scripts/fixtures/asset-production/check-scene-path-overlay.js output/native-engine-proof
```

## Yekun regresiya

Birləşdirilmiş icra kodunda 459/459 test keçdi, 0 uğursuz, 0 skip, 0 timeout (266 952 ms). Actual browser, native engines, portable scene və compact lean MCP ayrıca yoxlanıldı.
