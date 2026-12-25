# Redaktə olunan material qatlarının real mühərrikə ötürülməsi

Mənbə: eyni mərhələdəki `heldout-materials/apothecary-shelf-reviewed.sfasset.zip` nəzarətli orijinal diaqnostik obyekt. Yeni rəsm, AI material tanıma və ya bədii premium iddiası yoxdur. Mövcud Willow Market xəritəsinə 1× miqyasda yerləşdirilib. Anchor və collision footprint ölçüləri açıq şəkildə müəllif tərəfindən verilib. Default runtime oyunçu markeridir; yeni personaj deyil.

- 3 material/qalıq qatı eyni RGBA hash ilə portable project yenidən açıldıqda qorunub.
- 1,693 opaque piksel SpriteForge native scene-də dəqiq yerləşir; hər iki mühərrik PNG-si eynidir.
- Godot 4.8 real headless: native 120 TileMapLayer xanası, 14 prop maneəsi və 4 dünya sərhədi, 13 prop + player Y-sort, canopynin arxasından keçid. Headless render görüntüsü iddia edilmir.
- Phaser 4.0 real Chromium: yoxlanılan prop-0 footprint, ön/arxa keçid, framebuffer Y-sort, 52 prop nümunəsi. Python/OpenCV müstəqil olaraq tam viewport-dan 1,693 opaque RGBA pikselin **0 fərq** olduğunu ölçüb.

Təkrarlamaq üçün repo kökündə:

```sh
node scripts/reference-06-workflow/engine-placement.js "$OUT"
SPRITEFORGE_SCENE_RUNTIME_ONLY=1 GODOT=godot node scripts/check-scene-godot.js "$OUT/godot.zip"
CHROMIUM=/path/to/chromium node scripts/check-phaser-scene-browser.js "$OUT/phaser.zip" "$OUT/phaser-runtime" "$OUT/godot.zip"
python scripts/reference-06-workflow/verify-engine-placement.py "$OUT"
```

`OUT` boş bir qovluq olmalıdır. Python optional analiz mühitində OpenCV və NumPy tələb edir. Əsas redaktor üçün Python şərt deyil.
