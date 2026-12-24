# Yerli personaj animasiyalarının oyun mühərrikində sınağı

`verify.mjs` artıq ixrac olunmuş **eyni personaj** üçün `godot.zip` və `phaser.zip` paketlərini qəbul edir. Sınaq SpriteForge renderer-i və oyun paketini dəyişmir.

```sh
node sample/character-native-interaction-pro/runtime/verify.mjs /tmp/merged /tmp/merged/runtime
```

- Godot 4.8: paketdəki `spriteforge.gd` loader-i və həqiqi `AnimatedSprite2D`; 120 Hz sabit mühərrik zamanında hər klipin bir tam dövrəsi və ya sonu müşahidə olunur.
- Phaser 4: Chromium-da paketin `spriteforge.js` loader-i və həqiqi sprite animasiyaları; hər kadrın faktiki frame callback-i, atlas regionu və aktiv texture frame-i yoxlanır. `GODOT` və `CHROMIUM` mühit dəyişənləri başqa binarilərə yönəldilə bilər.
- Atlas və animasiya manifesti iki ixracda bayt səviyyəsində eyni olmalıdır. Hər klipin loop vəziyyəti, kadr sırası, mənbə indeksləri, frame müddətləri və hadisə mövqeləri eyni olmalıdır.
- Native 32×32 Dig, Water, Plant, Harvest, Fish və Chop hadisə kadrları faktiki Phaser Canvas renderindən çıxarılır; bütün tam örtülü (alpha 255) piksellər atlasla müqayisə edilir. 4× görüntü eyni native screenshot-un nearest-neighbor böyüdülməsidir. Nəticələr `events/` qovluğundadır.
- `summary.json` dəqiq ZIP/atlas/manifest hash-lərini və nəticələri saxlayır. İki mühərrikin detallı sübutları `runtime-proof.json` və `phaser-runtime-proof.json` fayllarıdır.

Bu yoxlama animasiyanın kadr hadisəsini düzgün oxuduğunu sübut edir. Toxumun xəritəyə əkilməsi, məhsulun inventara verilməsi, balığın tutulması və ağacın kəsilərək dünya obyektinin dəyişməsi bu sınağın əhatəsinə daxil deyil.
