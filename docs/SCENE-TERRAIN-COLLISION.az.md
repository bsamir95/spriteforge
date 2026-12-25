# Scene Editor — relyefə bağlı toqquşma

## Həll olunan qüsur

Əvvəl 32px Tileset Creator xəritəsinin 0/1 sinifləri dəyişəndə səhnənin PNG-si yeniləndiyi halda, Scene Editor-un əl ilə saxlanılan `blocked` siyahısı dəyişmirdi. Quru sahə suya çevrilsə, oyunçu orada yarana və ya suyun üstündən keçə bilərdi. Köhnə səhnələrdə bu əl ilə idarəetmə qəsdən saxlanılır; avtomatik miqrasiya yoxdur.

## Yeni opt-in iş axını

1. Tileset Creator-da xəritəni saxlayın. Scene Editor-u açın.
2. **Relyef toqquşması** hissəsində xəritənin həqiqi materialına baxaraq, keçilməz sinfi açıq şəkildə seçin: 0 və ya 1. Grass–water generatorunda 0 su, 1 otdur; idxal olunan xüsusi materiallar özbaşına tanınmır.
3. **Relyef xanasını keçilən et / ləğv et** aləti ilə körpü və digər təsdiqlənmiş keçid xanalarını qeyd edin. Bu istisna relyef dəyişdikdə də saxlanılır. Körpünün rəsmi ayrıca yerləşdirilən prop-dur; avtomatik şəkil tanıma yoxdur.
4. **Əl ilə bağlanan xananı dəyiş** aləti ilə başqa maneələr əlavə edin. Əl ilə bağlanmış xana ilə keçid istisnası eyni anda mövcud ola bilməz. Eyni xana üzərində birini seçmək digərini ləğv edir.
5. Oyunçunun başlanğıcını keçilən yerə qoyun, önizləyin, saxlayın. Qırmızı × keçilməz, yaşıl ○ keçid istisnasıdır. Səhnə etibarsızdırsa Save/Export bloklanır. Sonradan xəritəni dəyişmək oyunçunun başlanğıcını bağlayarsa bütün dəyişiklik geri qaytarılır.
6. `Manual cells only` rejiminə qayıtmaq avtomatik qaydanı və keçid istisnalarını cari draft-dan çıxarır; əl ilə bağlanmış xanalar saxlanılır.

SDK/MCP/CLI/REST-də mövcud `scene.stage.preview`, `scene.stage.save`, `scene.stage.export` alətləri:

```json
{
  "scene": {
    "mapId": "existing-tileset-map",
    "spawn": [0, 1],
    "props": [],
    "blocked": [[4, 0]],
    "terrainCollision": {"blockedClass": "0", "passable": [[2, 1]]}
  }
}
```

Mövcud `blocked` yalnız əl ilə yazılmış qadağalardır. Törəmə `effectiveBlocked` əlavə sahə kimi opt-in önizləmə/saxlama/ixrac və prop fırça/variasiya cavabında qaytarılır; köhnə cavab forması dəyişmir. Godot və Phaser manifestinin `blocked` sahəsində isə faktiki hesablanmış siyahı var. Bu siyahı səhnə metadata-sına təkrar yazılmır. Keçid istisnası yalnız relyef xanasına aiddir, obyektin ayrıca collision footprint-ini ləğv etmir.

## Texniki yoxlama

- Eyni 0/1 grid resolver-i UI, Scene Editor, prop brush, native carry/field və dependency graph istifadə edir. `linkedTerrainExport` opt-in xəritənin rasterini saxlanmış tile atlası ilə müqayisə edir; əl ilə raster düzəlişi və ya köhnə generic autotile mənbəyi təsdiqlənməmişsə qayda qəbul edilmir.
- Relyef paint/fill, bağlı səhnələr və collision eyni tranzaksiyada. Yanlış spawn, etibarsız istisna, qorunan və dəyişdirilmiş scene cache əvvəlki kimi atomik rədd; Undo/Redo, seçilmiş portable arxiv və engine output parity.
- 19/19 fokus: 3 yeni SDK/transport testi, 6 linked paint testi, 3 prop brush, 3 prop variant, 4 frozen workflow/discovery. 7 mövcud schema-da yalnız optional sahə əlavə edildi (+2709 dəqiq full descriptor baytı, 374/19 alət sayı saxlanıldı).
- Chromium desktop EN1440 və mobil AZ390: blocked spawn/Save guard, körpü istisnası, manual block, save/open exact, qaydanı söndürmək, overflow yox. Sübut şəkilləri `sample/scene-terrain-collision-pro`.
- Mövcud Pilot21 east–west körpünün 100×42 native PNG-si dəyişdirilmədən istifadə edildi. Bütöv 4×5 grid-də su sütunu 2, yeganə keçid [2,1], ayrıca manual qadağa [4,0]. Native Godot 4.8 TileMapLayer həqiqi CharacterBody2D şərqə 120.60px, qərbə 120.60px, bağlanmış suya yaxınlaşanda 42.999px məsafədə dayandı. Phaser 4 gerçek Arcade physics şərq (142.5,48), qərb (17.5,48), bağlı su (59,16), `tile-0` kontaktı. Hər ikisinin manifestində eyni dörd qadağan edilmiş xana vardı. Godot test harness ayrıca skriptdir, production adapter dəyişdirilməyib.

Reproduksiya:

```sh
node --test --test-concurrency=2 tests/scene-terrain-collision.test.js tests/workflow-discovery-independent.test.js tests/scene-linked-terrain-paint.test.js tests/scene-prop-brush.test.js tests/scene-prop-variants.test.js
SPRITEFORGE_BROWSER_PATH=/path/to/chromium node scripts/check-scene-terrain-collision-browser.js output/collision-browser
SPRITEFORGE_BROWSER_PATH=/path/to/chromium GODOT=godot node scripts/check-scene-terrain-collision-runtime.js output/collision-runtime
```

## Sərhəd

Bu vahid render grid-də (32px, maksimum 32×32) bütöv xana toqquşmasıdır. Sahil pikseli, maili relyef, navmesh və dinamik waterfall collision deyil. Dünya elevation graph ilə Scene Editor hələ vahid data model yoxdur. Godot içərisində TileMap-i əl ilə dəyişmək əvvəl yaradılmış collision manifestini avtomatik yeniləmir; SpriteForge mənbə xəritəsini dəyişib yeni export etmək lazımdır. Rəsmin vizual keyfiyyətinə yeni premium bal verilmir. İş ayrıca lokal branch-da saxlanılır, main/push/release yoxdur.
