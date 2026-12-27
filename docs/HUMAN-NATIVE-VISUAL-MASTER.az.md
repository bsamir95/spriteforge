# Native insan — anatomik vizual master və ölçü müqayisəsi

**Baza:** `8e5bfb1`. Məqsəd yeni generator/rig sistemi yox, SpriteForge-un hazırkı fırça, raster layer, FK və cel imkanları ilə təbii insan formasını daha dəqiq çəkməkdir. Əvvəlki 26px native natural-anatomy master-in 36 kadrı və köhnə style olduğu kimi qorunur.

## Nə çəkildi

İki ayrı, orijinal, integer-pixel master. Heç bir reference şəklin pixeli götürülməyib, heç bir avtomatik resize, tracing, palette recolor və ya yeni runtime generator yoxdur. `art.mjs` və `compact-art.mjs` müəllifin əl ilə müəyyən etdiyi native piksel klasterləridir; `draw.stroke` ilə mövcud SpriteForge canvas/lay-a işlənir.

| | Compact gameplay ölçüsü | Böyük adult alternativi |
|---|---:|---:|
| Canvas | 32×32 | 32×48 |
| Faktiki görünən hündürlük | 28px | 40px |
| Ground anchor | [16,29] | [16,44] |
| Native pixelScale / tileSize | 1 / 16 | 1 / 16 |
| İstiqamətlər | 4 neutral | 4 neutral |
| Hərəkət | yoxdur, static master | frontal əl işarəsi, 7 kadr |
| Hər view | 17 bone, 16 layer | 17 bone, 16 layer |

Hazır insan skeletinin eyni parent/binding topologiyası, 4 FK/IK chain və mövcud alətləri istifadə olunub. Yeni, müəllif anatomiyasına uyğun rest joint mövqeləri. Baş, saç, boyun, torso/vest, hər iki bud/baldır/çəkmə, üst qol, ön qol və əl ayrı editable layer-dir. Material rəngləri məhdud olan native palette; yarımşəffaf/mixel yoxdur.

40px görünüşdə daha çox detal və daha yetkin bədən nisbəti mümkündür, lakin bu, eyni ölçüdə olan köhnə personajdan “pikselləri daha yaxşı çəkir” iddiası deyil. Frontal əl qaldırma/işarəsi ayrıca çəkilmiş üst qol, ön qol və əl cels + FK pose ilə, 7 native kadr, 180/110/145/110/170/120/180ms, non-loop. Bədən, baş/boyun, hər iki ayaq və digər əl bütün hərəkətdə piksel-piksel sabitdir.

Compact master böyük master-dən kiçildilməyib; baş/üz və çiyin/dirsək/əl/bud/çəkmə **32×32 native grid-də yenidən çəkilib**. Daha dar rolled sleeve, ayrı manjet/əl, aydın saç və boyun keçidi, 28px body. Compact animasiyalar hələ hazırlanmamışdır; static master-ı bütün motion package-ə ötürmək ayrıca bədii və texniki sınaq tələb edir.

## İstinad və bədii qərar

- [Slynyrd — Top Down Character Sprites](https://www.slynyrd.com/blog/2019/10/21/pixelblog-22-top-down-character-sprites): native tile ölçüsü ilə şəxs nisbəti və dörd görünüşün təsdiqi.
- [Slynyrd — Top Down Character Animation](https://www.slynyrd.com/blog/2025/3/24/pixelblog-55-top-down-character-animation): view-lar arasında həcm müqayisəsi, qısa rotation inspection, əvvəl neutral modelin düzəldilməsi.
- [Saint11 — Pixel Art Tutorials](https://saint11.art/blog/pixel-art-tutorials/): qollar/ayaqların sadə oxunan silueti və hərəkətin fazaları.
- İki yeni orijinal AI concept yalnız forma/nisbət müzakirəsi üçündür; həddindən artıq realist eye-level təsviri və böyük başlı compact referansı native oyun spritesheet-i kimi qəbul etmədik.

Müstəqil 1×/4× review: **köhnə neutral 7.2**, böyük neutral **7.8**, böyük əl işarəsi **7.5**, compact neutral **7.5/10** (yalnız öz scope-u). Üz, boyun, çiyin və örtülü/ayrı əl daha aydın, böyük variantda əlavə pixel budget fərqi var. Compact 1× görünüşdə hələ baş barmaq/əl mitten forması, ayaqların bir az açıq duruşu və side overlap qalır; premium 8.5/reward yoxdur.

Faktiki köhnə Willow Market 384×320 native xəritə üzərində üç personaj **eyni Y-baseline**, eyni 1× piksel ölçüsü ilə göstərilib: köhnə sol, compact orta, böyük sağ. Qapı və tikili ölçüsünə **28px compact** daha uyğundur; 40px variant köhnə xəritədə iri görünür. Təsvir native kompozisiyadır, yeni playable scene/engine gameplay iddiası deyil. İri alternativ yalnız uyğun ölçü profili olan layihə üçün saxlanır. Köhnə master-ı dəyişdirmirik və avtomatik yeni default təyin etmirik.

## Faktiki sübutlar

- `proof/turntable-{1x,4x}.png`, `proof/old-new-{1x,4x}.png`, `proof/signal-{1x,4x}.gif`: adult native 4 neutral + 7 frame native əl işarəsi. Source 36 frame exact; portable re-open və SDK render 11/11 exact. Godot və Phaser atlas region / duration exact, ayrıca faktiki Godot 4.8 və Phaser 4 playback **5 klip / 11 kadr** hər mühərrikdə keçdi. Godot/Phaser real loglar.
- `proof/compact-turntable-{1x,4x}.png`, `proof/compact-old-new-{1x,4x}.png`, `proof/compact-scene-scale-{1x,2x}.png`: kompakt native 4 neutral, directional sheet 4/4 atlas rect exact, portable export/reopen və SDK 4/4. Əvvəlki 36 və iri master 11 kadr dəyişilməz. `compact-editable.spriteforge` və `visual-master.spriteforge` ayrı editable layihələr.
- `proof/python-proof.json`: optional Python OpenCV ilə **15 native PNG**-də 4-neighbor connected silhouette, exact RGB hash/binary alpha/native bounds; actual signal GIF 7 frame duration (centisecond rounding). Rotation GIF-lər yalnız 4 neutral view vizual yoxlama preview-dur, gameplay turn animation deyil.
- Fokus legacy reqressiya: 20/20 keçdi, 0 fail/skip (mövcud optional Python motion və anatomy testləri daxil). Actual engines logları `proof/`-da. Bütün bədii nəticələr ayrıca human review tələb edir.

```sh
SF_VISUAL_HUMAN_RUNTIME=/tmp/sf-human-visual-runtime node sample/human-native-visual-master/replay.mjs
node sample/human-native-visual-master/replay-compact.mjs
python3 sample/human-native-visual-master/verify-native.py
CHROMIUM=/tmp/chromium node sample/character-native-interaction-pro/runtime/run-phaser.mjs /tmp/sf-human-visual-runtime/phaser.zip /tmp/sf-human-visual-runtime/phaser
```

Godot ZIP-ni scratch `pack/` qovluğuna çıxar, `generic-proof.json` və mövcud `sample/character-animation-original-pro/scene/verify-clips.gd` verifier ilə headless import və actual animation playback işlə. Python üçün Pillow, NumPy, OpenCV optional mövcud Python mühiti. Bu source-only pilotdur; yeni production generator/tool və ya dəyişən versiya yoxdur.
