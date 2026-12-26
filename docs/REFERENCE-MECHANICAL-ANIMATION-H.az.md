# H — görünən reference hissələrindən redaktə olunan mexaniki animasiya

Məqsəd yeni generator yazmaq deyil. Mövcud Reference Studio part extract, layer stack, timeline linked cel, shared-pivot rotation, Scene Editor və Godot/Phaser export alətlərinin birlikdə işləməsini real yeni obyekt üzərində sınamaqdır.

## Real aşkar edilən cel problemi

`timeline.rotate_group` əvvəllər hədəf frame override-ı üzərinə yeni pixel blob yazırdı, amma köhnə `celLink` ID-ni saxlayırdı. Reproduction: source frame 0 və 1,2,3 rotor cels link edilmişdi. 1 və 2-yə 90°/180° bake etdikdən sonra eyni link altında fərqli pixel hash-lər yarandı. Sonra 1-ci frame-də bir manual pixel edit **source frame 0 və dəyişdirilməməli frame 3-ü də pozdu**. Bu, sırf metadata problemi deyil, real source artwork corruption idi.

Minimal reusable fix `a71c961`: yeni baked destination cel artıq linked pixel share deyil; yalnız destination link ayrılır, source və range xarici linklər, digər layer linkləri, placement/opacity override-ları qorunur. Yeni tool/schema yoxdur. 1 yeni regression əvvəlki kodda FAIL, dəyişiklikdən sonra PASS; 4 əvvəlki rotation/attachment/parts export sınağı ilə 5/5. Manual edit/Undo/Redo və portable reopen yoxlanıb.

## Original native pilot

72×64 original əl ilə qurulmuş winding station: taxta platforma/ayaqlar və kiçik spool, 5 relsli çarx, sabit rim-də işıq və qalınlıq, ön metal axle cap. GPT spinning-wheel reference-dəki mexaniki formalar yalnız ideya/məhdudiyyət kimi nəzərə alınıb; heç bir xarici asset və ya AI pixel kopyalanmayıb. Orijinal native source flattened PNG kimi import edilir, visible binary mask-lar ayrıca review olunur. Gizli səthlər bərpa edilmir.

Mövcud `reference_component.multi_preview/multi_apply` 3 explicit mask üzrə 328 moving spoke, 485 fixed rim, 49 front axle cap pikselini ayrılır; platforma/spool residual qatı kimi qalır. Original source, extracted composite və 4 isolated layer exact. Locked 42-rəng Misli Meşə profile, anchor [36,59], shared pivot [47,24], tileSize32/pixelScale1/worldScale32. Mənbənin gizli qatı, arxa çarx və mexaniki ilişmə uydurulmur.

`timeline.rotate_group` ilə 8 baked editable native cel 0°,45°,…315°; endpoint təkrar edilmədən loop. 110ms ×8 = 880ms **authored clip timing**. Cardinal 4 frame dəqiq native pixel permutation; diagonal 4 frame nearest-neighbor raster sampling səbəbindən 328 opaque spoke texeli 338 olur, brass marker 5→4 pixel, yəni arbitrary-angle rotation lossless deyil. Hər frame çarx silueti bağlıdır, brass marker görünür, rim və front axle sabit depth/occlusion ilə qalır. Sadə rigid bake; spool/stasionar rim fırladılmır, bütün mexanizmin fiziki simulyasiyası deyil.

Source 0 + 8 spin frame = 9 actual SDK/portable frame; 24/24 fixed layer-frame checks exact; bir baked cel-də manual edit digərlərinə və source-a keçmir, Undo exact. 8/8 GIF frame actual PNG ilə Python/Pillow RGBA exact, nearest 4× exact, 110ms müddət və loop encoded exact; Godot/Phaser generic engine export atlas crop/timing exact.

## Real scene və oyun mühərriki

Mövcud Misli Meşə rooted native scene-də optional dekorativ winding station x300,y375, anchor [36,59]; 1960 scene pixel yalnız əlavə prop bounding box-da dəyişdi. Əvvəlki terrain, scene və digər 11 prop eyni qalır. Animated `.sfasset` editable archive mövcud sistemdə static-only olduğuna görə əvvəlki F source-only portable union helper-ları ilə bütöv editable animated asset birləşdirilib (flatten və yeni import API deyil). Hər iki scene portable reopen exact. Godot/Phaser scene export paketində 8 native frame hash, manifest və asset anchor exact.

**Faktiki runtime:** Godot və Phaser hər biri real exported səhnədə 8 müxtəlif frame texture-ni avtomatik göstərdi, loop wrap müşahidə edildi, prop position/anchor/depth dəyişmədi. Phaser 4 və Godot native runtime probe `runtime-proof.json`; browser error yoxdur. Bu dekorativ animasiya sınağıdır, collider, su/rope physics və real clock dəqiqliyi iddiası deyil.

## Dürüst bədii nəticə

Müstəqil vizual QA forma **7.8/10**, actual scene fit **7.5/10**: native wheel və brass marker oxunur, sabit rim/hub material ramp uyğun qalır. Çarxın frontal dairəsi platformanın üç-rüblük yuxarı səthi ilə bir qədər fərqlənir, ground contact shadow zəifdir. Premium/reward deyil, əlavə xırda recolor/retouch edilmir.

Sübutlar `sample/pro-reference-mechanical-animation-h/`:
- `source.png`, `review-parts.png`, `review-mask-*.png`, `part-*.png`
- `spin-native.png` (native 1×), `spin-nearest-3x.png`, actual `spin-1x.gif` və `spin-4x.gif`
- `winding-station-editable.spriteforge` original source + editable animasiyalı part layers
- `scene-native.png`, `scene-native-closeup.png`, `phaser-native-runtime.png`
- `proof.json`, `python-proof.json`, `scene-proof.json`, `runtime-proof.json`

```sh
node sample/pro-reference-mechanical-animation-h/replay.mjs
python3 sample/pro-reference-mechanical-animation-h/verify-native.py
node sample/pro-reference-mechanical-animation-h/scene.mjs sample/pro-reference-mechanical-animation-h output/mechanical-runtime
SPRITEFORGE_BROWSER_PATH=/path/to/chromium node sample/pro-reference-mechanical-animation-h/runtime.mjs output/mechanical-runtime sample/pro-reference-mechanical-animation-h
node --test tests/rotation-group-linked-cels.test.js tests/rotation-group.test.js
```

Runtime output qovluğunda regenerasiya olunan `combined-mechanical.spriteforge` hər iki editable scene-i ehtiva edir; təkrar 15MB arxiv repo-ya əlavə edilməyib. Mənbələr və reseptlər reproducible. Main/release/version/push dəyişməyib.
