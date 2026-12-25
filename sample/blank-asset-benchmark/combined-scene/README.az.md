# Rustwater — qala və bataqlıq bağı (mövcud pilot assetlərinin vahid native səhnəsi)

Yeni rəsm, retouch, rəng çevrilməsi, preset generatoru yoxdur. Final blank benchmark arxivləri — qala, istixana, örs, söyüd, tozağacı və 5 göl dekoru — eyni 32px native miqyasda SDK ilə restore edilib. Mənbə palette, RGBA və arxiv hash-ləri qorunub. Mövcud wetland tileset ZIP-i import edilərək atlas **byte-exact** saxlanıb, yalnız 20×14 (640×448) tilemap genişləndirilib. Qalan açıq sahə qəsdən doldurulmayıb; bütün assetləri eyni səhnəyə yığmaq məqsəd deyil.

14 prop, 52 manual blocked water cell, 13 collision footprint. Qala 105×33 və istixana 76×21 source collision rectangle-ləri adi prop API-də 64px/integers limitinə uyğun, lazım gəldikdə 1px overlap edən 4 dəqiq düzbucaqlıya bölünüb. Dəqiq integer pixel union archive collision-a bərabərdir; source rectangle böyüdülməyib/kiçildilməyib. Örs və tozağacının tək/odd ölçüləri eyni qayda, söyüdün 14×8 collision-u dəyişməyib. Manual water blocks-dan fərqli olaraq decor-ların collision-u yoxdur. Kənar tile keçidi su görünüşünə düşdüyünə görə iki artıq fence səhnədən çıxarılıb.

- Native screenshot `garden-native.png`.
- Portable project `garden.spriteforge` açılır, scene, map, bütün selected source asset RGBA eynidir.
- Terrain 47 mask / 256 combination, 420 seam pair / 0 seam. Mövcud rev4 authored generic foreground/background; yeni arbitrary multi-material semantikası iddia edilmir.
- `garden-godot.zip`, `garden-phaser.zip` faktiki SDK scene export; manifest native origin/collision/blocked və source PNG RGBA uyğunluğunu yoxlayır.
- **Phaser actual browser full runtime PASS**: 4.0.0 Canvas 60fps, sərbəst hərəkət, manual su collision, qala dörd native footprint ilə fiziki kontakt, ön/arxa traversal, world bounds və framebuffer Y-sort, 56 opaque pixel sample (4/prop) müstəqil Godot manifest preview ilə müqayisə, 286720 terrain pixels; bütün sorğular local.
- **Godot 4.8 actual runtime PASS**: 280 native TileMapLayer hüceyrə, CharacterBody2D 13 prop anchor +20 yoxlanılan su tile +4 world edge (37 kontakt), 14 prop və marker/player Y-sort, görünən canopy arxasında 47+px traversal. Full secondary terrain edit fixture konkret adjacency/endpoint tapmadığı üçün dayandı; pond sahəsində path endpoint yoxdur. Rəsmi runtime-only rejim ayrıca uğurla icra edilib. Bu fərq `runtime-status.json` və orig log-larda saxlanır.

## Vizual qiymətləndirmə (bal verilmir)

Qala və greenhouse bir-birinə uyğun native miqyasda, willow/pond decor oxunaqlıdır. Bununla belə, eyni palitra bütün assetlərin bədii eyni səviyyədə olduğunu sübut etmir. Böyük palçıqlı sahədə memarlıq obyektləri bir-birindən ayrı görünür; ritmik, eyni tile texturası və grid pond sərhədi məhdud görünüş yaradır. Bağ dizaynında ayrıca yol və torpaq/çəmən çoxmateriallı keçid, natural prop grounding və composition işi tələb olunacaq, lakin yeni art/generator bu reuse pilotunun məqsədi deyil. Premium və ya tamamlanmış gameplay səhnəsi deyil; actual context/engine sınağıdır.

Təkrar:

`node scripts/blank-asset-benchmark/combined-scene-pilot.js`

`CHROMIUM=/tmp/chromium node scripts/check-phaser-scene-browser.js sample/blank-asset-benchmark/combined-scene/garden-phaser.zip /tmp/sf-garden-phaser sample/blank-asset-benchmark/combined-scene/garden-godot.zip`

`SPRITEFORGE_SCENE_RUNTIME_ONLY=1 GODOT=godot node scripts/check-scene-godot.js sample/blank-asset-benchmark/combined-scene/garden-godot.zip`

Mənbə arxivlər və nüvə dəyişdirilməyib. GitHub push/merge yoxdur.
