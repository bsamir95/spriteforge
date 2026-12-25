# Terrain World → Scene Editor: proyeksiyalı qraf səhnəsi
**25 dekabr 2026 — ayrıca `work/terrain-scene-bridge-pro`, baza 14de8f94.** Bu, iki ayrı işlək xəritə modelini birini digərinə məcburi çevirmədən bir redaktə axınına gətirən ilk vertikal mərhələdir.

## Həll edilən real boşluq

Əvvəl Terrain World yüksəklik, qıvrım çay/göl, rampalar, körpülər və qraf marşrutlarını yaradırdı; Scene Editor isə yalnız 32px native tilemap qəbul edirdi. İkili grid kolliziyasını Terrain World-ün proyeksiyalı rastrına tətbiq etmək yanlış idi: dünya məntiqi koordinatları ilə görüntü koordinatları fərqlidir (`originY`), rampanın hündürlüyü və suyun piksel marşrutu ayrıca qorunmalıdır.

Yeni, açıq **proyeksiyalı qraf səhnəsi** rejimi eyni `scene.stage.preview/save/export` əməliyyatlarının `scene.worldGraph` seçimi ilə işləyir. Köhnə tilemap rejimi və manual/terrain-class collision alətləri toxunulmadan qalır. Yeni generator, yeni MCP komanda ID-si və avtomatik model çevrilməsi yoxdur.

## İstifadə

1. Terrain World-də original resepti yoxlayın və **Dünya surətini saxla**. **Saxlanmış dünya səhnəsini aç** düyməsi yalnız göstərilən reseptin saxlanmış fingerprint-i ilə uyğun olduqda aktivdir.
2. Scene Editor-da bağlı qraf dayağı seçin. Ya siyahıdan məntiqi xana seçin, ya da proyeksiyalı xəritənin üzərində klikləyib ən yaxın bağlı dayağı seçin. Başlanğıc nöqtəsi ağ halqalı yaşıl marker, seçilən dayaq sarı halqa ilə görünür.
3. Kitabxanadan statik dekor seçib bağlı sıfır hündürlüyündə yerləşdirin. Dekorlar rasterin görünən sərhədini keçə bilməz və proyeksiya ehtiyatı yüksəkliklə üst-üstə düşərsə rədd olunur. Mövcud native şəkillər istifadə edilir, mənbə lay/kadr dəyişmir. Bu dekor qatına real toqquşma əlavə edilmir.
4. Səhnəyə ad verin, saxlayın və yenidən açın. Saxlanmış dünya resepti, proyeksiyalı dayaq, mənbə prop ID-ləri, məntiqi spawn və sərhədlər portable layihədə qalır.
5. Statik Godot və Phaser qraf səhnəsini ixrac edin. **Godot-da su animasiyası** seçilərsə mövcud altı kadr dünya-su mühərriki qoşulur; Phaser düyməsi açıq izahla bloklanır. Phaser-də animasiyalı dünya hələ mövcud deyil.
6. Native tilemap səhnəsinə qayıtmaq üçün **Tilemap səhnə redaktorunu aç**. Bu rejimlərin collision qaydaları eyniləşdirilmir.

SDK/MCP yeni alət əlavə etmir:

```json
{
  "scene": {
    "mapId": "saved-terrain-world-id",
    "worldGraph": {"waterMotion":true},
    "spawn":[2,12],
    "props":[{"assetId":"existing-prop-id","x":272,"y":408}],
    "blocked":[]
  }
}
```

`spawn` sıfır indeksli məntiqi qraf xanasıdır; prop `x,y` isə önbaxışda göstərilən bağlı sıfır səviyyəli dayağın tam **proyeksiyalı** piksel nöqtəsidir. `graph.nodes` məntiqi `x,y`, `pixel`, `level`, `connected` qaytarır. Önbaxışda gələn normallaşmış `result.scene` və `expectedVersion` ilə saxlayın; source `binding` dəyişdirilməməlidir. SDK/MCP/CLI/REST eyni prepare/export kodunu çağırır.

## Mənbənin dürüst qorunması

Saxlanmış `worldSource.recipe` eyni renderer ilə yenidən hesablanır; ölçü, source PNG SHA və actual raster byte-ları uyğun olmalıdır. Mənbə raster əl ilə dəyişibsə istifadəçiyə yeni rəsm kimi keçirmək əvəzinə resepti açıb yenidən ayrıca dünya surəti saxlamaq təklif edilir. Qraf səhnəsi `binding` ilə dörd fingerprint bağlayır: canonical terrain PNG, normalized resept, mövcud engine graph və piksel routing mask. PNG eyni qalsa belə recipe/graph/routing fingerprint dəyişməsi əvvəlki səhnədə səssiz qəbul edilmir.

Səhnə saxlanmış mənbə dünyaya və prop assetlərə real sərt istinad edir. Selected portable export dünyanı, prop-ları, canonical binding-i və əlaqələri götürür; mənbə silinməsi qarşısında mövcud dependency qoruması saxlanır. Səhnə cache-i ilə yeni prop görünüşü fərqlənibsə saxlanmış səhnənin runtime/portable export-u rədd olunur; yenidən açıb aktual görüntünü nəzərdən keçirmək və saxlamaqla düzəlir. Import/export preflight 48 səhnə/16MP replay hüdudu saxlayır.

Runtime ZIP-də original `world.png`, `routing-mask.png`, qraf `runtime.json` (yalnız `startNode` əlavə olunur), ayrıca şəffaf `scene-overlay.png`, yerləşdirilmiş native `prop-i.png`, `scene.json` resept/binding/anchor məlumatı və exact kompozit `preview.png` var. Godot motion olduqda original `world-motion.png/json` və mask eyni qalır. Mövcud dünya runtime şablonları parametrlə overlay/spawn daxil edir; yeni string-patch runtime generatoru yoxdur. Köhnə standalone Godot/Phaser/Tiled və su-motion fayllarının baza SHA manifesti ayrıca regression ilə qorunur.

## Məhdudiyyətlər — bu mərhələ nə deyil

- Tam sərbəst hərəkət səhnəsi, native TileMap, autotile atlas, Wang, pixel collider və ya navmesh deyil. Terrain World-ün öz **qraf addımları**, ramp və körpü marşrutu işləyir.
- Mövcud qraf sınaq markerini istifadə edir. Custom personaj Idle/Walk, animasiyalı prop, manual collider, carry, field, prop brush/variant, scene-style, path overlay burada qadağandır; bunları native tilemap səhnəsi dəstəklədiyi yerdə ayrıca istifadə etmək mümkündür.
- Statik dekor qatı proyeksiyalı terrain üstündədir; test marker həmişə dekor üstündə görünür. Yüksəklikdə dekor, hündür prop occlusion, fiziki collider və dərinlik sırası növbəti müqavilədir. Art istiqamətinə (sahil, ramp, qaya və palitra) toxunulmayıb, premium bal verilmir.
- Su animasiyası yalnız hazır Godot route runtime ilə; Phaser statik. Tiled standalone raster-route export əvvəlki kimi qalır, səhnə overlay-ləri üçün Tiled engine adapter əlavə olunmayıb.
- Version 0.5.0 provisional, main/push/release yoxdur.

## Təkrar yoxlama

```sh
node --test --test-concurrency=2 tests/scene-world-graph.test.js tests/scene-stage.test.js tests/scene-terrain-collision.test.js tests/scene-linked-terrain-paint.test.js tests/scene-prop-brush.test.js tests/scene-prop-variants.test.js tests/workflow-discovery-independent.test.js tests/terrain-world.test.js tests/world-water-motion.test.js
SPRITEFORGE_BROWSER_PATH=/path/to/chromium node scripts/check-world-scene-browser.js output/world-scene-browser
SPRITEFORGE_BROWSER_PATH=/path/to/chromium GODOT_BIN=godot node scripts/check-world-scene-runtime.js output/world-scene-runtime
```

Native və UI/routing sübutları `sample/terrain-scene-bridge-pro/` altındadır. User tərəfindən seçilməmiş yeni artwork yoxdur; əvvəlki native `meadow-tuft` və `cattail-reeds` nümunələri dəyişmədən yerləşdirilir.

## 25 dekabr — faktiki qəbul dəlili

- **42/42 fokus**: 4 yeni graph-səhnə testi + 38 əvvəlki Scene Stage, bağlı scene paint, collision, prop brush/variant, standalone world, su-motion və frozen MCP testləri. 0 fail/skip. Dəqiq output sample/terrain-scene-bridge-pro/focus-tests.txt. 374 tam / 19 compact alət saxlanır, 4 mövcud schema-ya reviewed optional graph sahəsi və təsvirlərin dəqiq artımı +1987 B (compact startup dəyişməyib).
- Mixed world 640×520 proyeksiya, məntiqi 640×448, originY=72, 280 dayaq, 403 link, 1 bağlı körpü. Exact original native terrain/routing/graph, ayrı transparent prop qatı, source bindings, explicit spawn, bir undo/redo və seçilmiş portable import keçdi; tamper edilmiş spawn/routing binding, source raster və stale prop eksportu rədd olundu. Bütün əvvəlki standalone Godot/Phaser/Tiled və Godot water-motion fayl SHA-ları exact.
- Browser real Chromium EN1440/AZ390: Terrain World save → open graph scene, connected spawn və mövcud prop yerləşdirməsi, motion/Phaser gate, save/reopen exact, hər iki ZIP download və köhnə native tilemap Scene Editor-a qayıdış; horizontal overflow yoxdur. Dəlillər board/dialog screenshot + browser report.
- Godot 4.8 native runtime: seçilmiş [2,12] məntiqi spawn → [80,472] proyeksiyalı actor, overlay texture actual PNG raw RGBA exact. Water animation 6 frame [1,2,3,4,5,0], actual cycle 724ms (native 120ms/frame), 806 graph addım, 123 qadağan edge, 1 ramp, 308 körpü gediş-gəliş addımı.
- Phaser 4 real Chromium canvas: 564/564 opaque overlay pixel actual framebuffer exact kompozit; eyni spawn, 154 klaviatura ilə körpü addımı, existing route verifier 806/123/1/308. Runtime report və native scene screenshot, selected editable scene.spriteforge daxildir. Bu vizual prop-klip və ya tam oyun animasiyası claim deyil.
- İlk inkişaf testlərində test fixture API sahəsi və compact tool adı səhv yazılmışdı; düzəlişlərdən sonra real transport keçdi. Aralıq paralel test zamanı in-memory SDK əvvəlki schema, yeni CLI subprocess sonrakı binding schema ilə yüklənmişdi; sabit source ağacda təkrar tam fokus **42/42**.

Əlavə commit-sonrası dependency/portable regression: project-dependencies, project-file və project-selection-export-independent 9/9, 0 fail/skip. Ayrı test qrupudur (42+9 = 51 unikal fokus); sample/terrain-scene-bridge-pro/portable-focus.txt.
