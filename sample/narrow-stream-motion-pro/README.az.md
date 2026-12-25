# Dar çayda hərəkət — texniki pilot

16 px enli şaquli çay əvvəlki 8 piksel üfüqi ardıcıllığı ödəmədikdə altı eyni kadr çıxarırdı. İki əvvəlki su rəsm reviziyasında da bu hal təsdiqlənib. Yeni ehtiyat mexanizm yalnız əvvəlki seçici heç bir dalğa tapmadıqda aktivləşir: müəllifin çay xəttinin yerli istiqamətinə uyğun dərin suda 4 piksel ardıcıllıq seçir, hər 16×16 bölgədə seyrək nümunələri deterministik saxlayır və altı kadrda dalğanı böyüdüb hərəkət etdirir, sonra söndürür. Yaxın sahilə və körpü/kölgə maskalarına dəymir. Ümumi səhnəyə uyğunlaşdırıldıqda bütöv hərəkət yolu maskada qalmazsa həmin dalğa rədd edilir. Heç bir uyğun görünən yol yoxdursa alət işləyən animasiya kimi yalan nəticə vermir.

- 16px şaquli, irəli və əks istiqamətlər, hər iki su rəsm reviziyası: 6 fərqli kadr və son–ilk keçidi yoxlanıb.
- 24 və 48px əvvəlki dalğalar və iki əsas qarışıq xəritənin atlas/maskaları: dəyişməz xam piksel heşləri ilə təsdiqlənib.
- Qıvrım 16px çay + körpü: 10 qısa dalğa, 40 namizəd piksel, hər kadr 11–16 real piksel dəyişikliyi; maska xaricində 0 dəyişiklik.
- SDK və real compact/lean MCP nəticələri eynidir, iş sahəsində mutasiya yoxdur.
- Godot 4.8 real headless icrası: 6 ardıcıl kadr, 717ms ölçülən dövr (nominal 720ms), körpüdən 256 gediş addımı; 152 terrain graph addımı. SDK/Godot dünya atlası və keçid maskası eynidir.
- Dərin su olmayan balaca göl animasiya alətindən açıq xəta alır; uydurma altı kadr yaradılmır.

## Təkrar icra

Node.js mühitində mövcud layihə asılılıqları quraşdırıldıqdan sonra:

```sh
node sample/narrow-stream-motion-pro/pilot.mjs output/narrow-stream
python sample/narrow-stream-motion-pro/proof.py output/narrow-stream
node --test --test-concurrency=2 tests/waterway-narrow-motion.test.js tests/waterway-motion.test.js tests/world-water-motion.test.js tests/world-motion-atlas.test.js tests/waterway-natural-art.test.js tests/waterway-bridge.test.js tests/world-waterfall.test.js
GODOT_BIN=/path/to/godot node scripts/check-world-motion-godot.js output/narrow-stream/world-recipe.json
```

Python yalnız müstəqil RGBA yoxlamasını və nearest-neighbor sübut şəklini hazırlayır, runtime hissəsinin məcburi asılılığı deyil. PNG, GIF, ZIP çıxışları `output/` altındadır. Saxlanılan `proof.json` xam piksel heşləri üzrə deterministik yoxlamadır.

## Məhdudiyyətlər

Bu konkret texniki düzəlişdir; yeni sahil rəsm sistemi deyil. Dar çayda hərəkət sakit və az piksellidir, premium bədii keyfiyyət kimi qiymətləndirilməyib. İstifadəçinin əvvəl bəyəndiyi təbii sahil, dayaz/dərin su, körpü, toqquşma və marşrut məlumatı dəyişdirilməyib. Godot hazır dünya atlasından real animasiya oynadır, ümumi redaktəolunan TileMap animasiyası deyil. Phaser dünya eksportunda hazırda statik xəritə qrupu var; bu pilot onu animasiyalı kimi reklam etmir. Dekorasiya səhnələrinin ayrıca animasiyalı qamış/kəpənək/sahil yuyulması, native mövsümi ağac variantları və qarlı materiallar mövcuddur, lakin bütün scene üçün material/forma/toqquşma uyğunlaşmalı mövsüm keçidi və həqiqi sahil animasiyası ayrıca açıq işlərdir.

Vizual prinsiplər üçün baxılan açıq veb mənbələr (heç bir kənar asset götürülməyib): [Slynyrd: su hərəkəti](https://www.slynyrd.com/blog/2018/10/12/pixelblog-10-water-in-motion), [Slynyrd: tekstura](https://www.slynyrd.com/blog/2018/2/15/pixelblog-2-texture), [Tiled animasiyalı tileset](https://doc.mapeditor.org/en/stable/manual/editing-tilesets/), [Godot TileSetAtlasSource](https://docs.godotengine.org/en/stable/classes/class_tilesetatlassource.html).
