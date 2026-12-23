# Pilot13 — müstəqil modular native runtime QA

Təkrar:

    CHROMIUM=/path/to/chromium node scripts/fixtures/asset-production/check-modular-building-runtime.js sample/asset-production-pro/pilot13-buildings output/pilot13-modular-qa
    node --test tests/component-assembly.test.js tests/modular-assembly.test.js

Fixture üç fərqli 128×112 native tikili reseptini 13 ayrı orijinal editable
module arxivindən yeni layihədə bərpa edir (Hawthorn cottage, barn, shop;
6/4/6 redaktə olunan layer). Heç bir hazır tikili PNG-si qrunt kimi istifadə
olunmur: PNG yalnız müstəqil per-layer raw RGBA kompozitorunun nəticəsini
generatora qarşı müqayisə etmək üçündür. Eyni SQLite project/version-də SDK,
CLI, compact/lean MCP preview PNG və reviewed fingerprint eynidir. Hər
assembly yalnız bir commit, independent layer ID-ləri və native pivot/anchor
metadata; mənbə editable arxivləri byte-exact qalır. Locked art palette
mühafizə olunur. Layihə import-dan sonra həm assembly resepti, həm nəticə
pikseli, həm native scene və iki engine ZIP-i dəqiq təkrar olunur.

Actual 640×448 native Blob47 scene, 280 hüceyrə. Üç propun [64,100] ankeri
və 92×28 native footprint-i iki offset düzbucağına bölünür (64×28 + 28×28).
Bütün 286 720 scene pikselləri ayrıca RGBA oracle ilə yoxlanılır.
Godot 4.8 headless real runtime: 6 fiziki prop rectangle, 2 bloklanan terrain
cell, 4 dünya sərhədi, 3 prop + player Y-sort və anchor. Traversable opaque
canopy probe Godot-da tapılmadı; Godot graphical framebuffer yoxlanılmayıb.
Phaser 4.0.0 Chromium real Canvas: bütün 286 720 terrain framebuffer
pikselləri, 280 native cell ID, üç tikili üzərində 12 görünən opaque framebuffer
nümunəsi, birinci tikilinin 2/2 fiziki footprint-i, ön/arxa traversalı
və pixel-level Y-sort uğurludur. Bütün browser request-lər localhost.
Əvvəlki component assembly (3 test) və yeni modular assembly (3 test) ayrıca
6/6 keçdi. Bu texniki sübutdur, səhnə bədii balı deyil.
