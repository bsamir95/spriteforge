# Reusable ərazi naxışı: meşə yol qovşaqları

## Niyə bu alət lazımdır?

Mövcud `tilemap.paint` bir materialı nöqtə, radius, fasiləsiz xətt və ya fill ilə çəkir. Draft Tileset Creator xanasını əl ilə dəyişmək və prop/material stamp isə başqa əməliyyatlardır. Tiled Terrain Brush və Stamp Brush, həmçinin GameMaker Brush Builder qaydalarının faydalı tərəfi təkrar istifadə olunan **həndəsi seçimin** çevik yerləşdirilməsidir. Burada onların rəsm və ya kodu istifadə edilməyib; yalnız ümumi iş axını prinsipindən yararlanılıb:
- [Tiled — tile layer authoring](https://doc.mapeditor.org/en/stable/manual/editing-tile-layers/)
- [Tiled — terrain](https://doc.mapeditor.org/en/stable/manual/terrain/)
- [GameMaker — practical tile editor](https://gamemaker.io/en/blog/practical-guide-tiles)

Yeni MCP aləti və generator əlavə etmirik. Mövcud `tilemap.paint` input-un `terrain` sahəsi əlavə bounded obyekt qəbul edir:

```json
{"assetId":"saved-map","points":[[9,1],[9,9]],"terrain":{"motif":["..1..",".11..","11111","..11.","...1.","...1."]}}
```

- `1`: hədəf xəritənin foreground materialı; `0`: background-a sil; `.`: hədəf xana toxunulmaz.
- 1–16 sətir/sütun, 1–16 top-left yerləşdirmə. Tam düzbucaqlı footprint xəritə daxilində olmalıdır. Ziddiyyətli üst-üstə düşən yazılar, eyni origin, all-skip və uyğunsuz radius/fill/fasiləsiz stroke atomik rədd olunur. Yalnız saxlanmış, native 32px Tileset Creator map və uyğun atlas. Başqa map materialı istifadə olunanda 0/1 onun semantik rolunu bildirir, raster kopyalamır.
- Mövcud retile yalnız təsirlənən xanaları və birxanalı qonşularını yeniləyir. Eyni canonical mask/materialla uyğun qalan müəllif variant pin-ləri saxlanır və doğru region ilə yenidən kompozit olunur. Uyğunsuz mask pin-i ləğv edilir. Köhnə fırça davranışı olduğu kimi qalır.
- Mövcud `workflow.preview` addımı read-only rollback-də yoxlayır. Eyni `steps`, `reviewToken`, `expectedVersion` ilə `workflow.batch` bir Undo-da tətbiq edir. Nəticə ilə bağlı təsdiqlənmiş, stale və custom edilmiş səhnə, qadağan olunmuş spawn, resurs büdcəsi və digər linked-cache qoruyucuları saxlanır.

## UI

Saxlanmış 32px tilemap seç → Environment → Tileset Creator → Use selected tilemap layout → **Terrain motif stamp**. İki küncü seçərək düzbucaqlı semantik hissəni götür; background-un toxunulmaz `.` və ya həqiqi `0` silmə olması açıq seçimdir. İki və ya daha çox təyinatı xəritədə seç, öncədən yoxla, tətbiq et. Copy edilə bilən motif sətirləri saxlanır (modal daxilində; named preset kitabxanası deyil). Yeni map və atlas yaranmır, mövcud map və əlaqəli scene cache eyni revision-da yenilənir. UI-da max 512px hər tərəf sərhədi görünən şəkildə qorunur ki, review PNG 1× olsun; daha böyük map-də düymələr deaktivdir. API mövcud xəritə limitlərini saxlayır, 512px-dən böyük workflow review avtomatik kiçilə bilər.

## Orijinal native scene və nəticə

Map 16×16 / 512×512, 32px native grid. Köhnə 2-pixel edge uyğunluqlu quiet track/meadow authored material variantları istifadə edilir. Original road fork 5×6 seçildi və iki başqa sahəyə yerləşdirildi: origin [9,1] və [9,9]. 24 yeni semantik xana → 5 ayrı yol hissəsi (16/11/3/2/2) bir 58-xanalı 4-connected yol setinə çevrildi. İki origin klikində 24 fərdi terrain xana əməliyyatı yerinə yetirildi; ümumi klik sayı ölçüsü deyil. 256/256 canonical role/atlas cell native raster uyğunluğu, 0 seam, atlas hash exact, mövcud 15 dekor (8 unikal editable asset, 9 collision anchor), scene preview/PNG və portable reopen exact. Xarici bitmap və ya yeni rəng oyunu yoxdur.

- `map-before-after-native.png`, `scene-before-after-native.png`: solda əvvəl, sağda sonra, iki 512×512 native frame. Lossless PNG sıxılması; Pillow ilə RGBA bütün baytları dəqiq yoxlanılıb, board hash `proof.json`-da. Engine pack ZIP-lər və portable project replay ilə yaranır, repo-ya əlavə edilmir.
- `proof.json`, `godot-proof.txt`, `phaser-proof.json`, `browser-proof.json`: faktiki nəticə.
- Vizual qiymətləndirmə: yolun qovşaqları və şaxəsi aydın oxunur, 0 seam, sakit rənglər. Lakin pilləli 90° grid yolları, təkrarlanan tekstura ləkələri və seyrək/sadə kompozisiya mövcuddur. Müstəqil lead səhnə baxışı: **6,6/10** (eyni en, kvadratlaşmış yol və sadə kompozisiya). Bu, sürətli strukturlaşdırılmış **map authoring** aləti sınağıdır, premium art deyil; SpriteForge-un mövcud sub-tile qıvrım yol motorunu dəyişdirmir və onun əvəzi deyil. Reward yoxdur.

## Sınaqlar və reproduksiya

```sh
node sample/terrain-motif-pro/replay.mjs output/motif
SPRITEFORGE_BROWSER_PATH=/your/chromium node scripts/check-terrain-motif-browser.js output/motif-browser
node --test tests/terrain-motif-stamp.test.js tests/terrain-brush.test.js tests/tile-variant-overrides.test.js tests/scene-linked-terrain-paint.test.js tests/workflow-discovery-independent.test.js
node scripts/check-tileset-godot.js output/motif/tileset.zip
node scripts/check-scene-godot.js output/motif/godot.zip
SPRITEFORGE_BROWSER_PATH=/your/chromium node scripts/check-phaser-scene-browser.js output/motif/phaser.zip output/motif-phaser output/motif/godot.zip
```

18/18 fokus test, 0 fail/skip, SDK/CLI/REST/compact MCP parity, köhnə registry ID/order/annotation/output və legacy integer input exact, yalnız terrain union +199B və izah +113B. Real Chromium EN1440/AZ390 capture, native review exact, map apply/Undo və 512px həddi PASS; köhnə radius/fill/Undo/inspect browser sınağı da PASS. Godot 4.8 TileMapLayer 16×16/256 cell/55 tile, native Terrain Connect və scene.json byte equality, real CharacterBody2D 9 anchor +4 bound, 15 prop Y-sort/canopy. Phaser 4 actual Canvas free-walk, prop collision, ön/arxa traversal, dünya bounds, framebuffer Y-sort PASS. Bu açıq piyada meşə map-ında blocked terrain cell yoxdur; blocked-spawn atomik rədd ayrıca sınaqdır. Real Tiled proqramı açılmayıb, native TMJ gid-ləri yoxlanıb. Windows/macOS və ümumi regression bu iş budağında icra edilməyib.
