# Native taxta körpü (east–west)

100×42 canvas, görünən 96×38 piksel, alt mərkəz pivot/anchor (50,38), deck center local y21. 6 native editable qat (su kontak kölgəsi ayrıca 32% alpha), pilləsiz plank yolu, ayrı uzaq/yaxın relslər, dayaqlar. Heç bir external asset və ya AI şəkli istifadə edilməyib.

Mini town yerləşdirmə: world (480,289) → deck center (480,272), x432..528. Şəkildə prop collision yoxdur. Səhnə mühərriki ayrıca terrain walkability/bridge keçidini təsdiqləməlidir; PNG öz-özünə keçid deyil.

Editable ZIP restore, exact PNG, native anchor, qat sayı və kölgəsiz binary alpha yoxlanılıb. Deck local x4..95, y12..28 bütöv opaqdır. Undo dəqiq. Reproduksiya: draw-native-town-bridge.js output-dir, check-native-town-bridge.js eyni output-dir.
