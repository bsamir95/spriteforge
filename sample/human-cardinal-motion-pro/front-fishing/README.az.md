# Ön istiqamətdə native balıq tutma: atış və gözləmə

Mövcud native sağ istiqamətin çubuq palitrası və hərəkət müddətindən yararlanılıb, amma onun bədən və çubuq pikselləri güzgü ilə köçürülməyib. Ön istiqamətin öz native skeletində əl hədəfləri, ayrıca çubuq, misina və üzgəc cel-ləri əl ilə 32×32 koordinatlarla təsvir edilib. Alətlər: mövcud `skeleton.target`, `skeleton.pose`, `timeline.frame`, `timeline.cel`, `draw.stroke`, `timeline.layer_order` və `timeline.clip`. Yeni generator və yeni runtime API yoxdur.

Təkrar icra repository kökündə:

1. `node sample/human-cardinal-motion-pro/front-back/replay.mjs`
2. `node sample/human-cardinal-motion-pro/front-fishing/replay.mjs`
3. `node sample/human-cardinal-motion-pro/front-fishing/check.mjs`
4. `node sample/character-native-interaction-pro/runtime/verify.mjs output/human-cardinal-front-fishing`

84 əvvəlki kadr dəyişməyib; 7 atış və 4 gözləmə kadrı əlavə olunub. 11/11 görünən əl-çubuq, uc-misina və misina-üzgəc kontaktı. `fishing_cast` hadisəsi atış klipindədir. Laylar editable, Godot/Phaser atlas+metadata və portable reopen verifikasiya edilmişdir.

Native 1×/4× vizual baxışda çubuq atışda yuxarıdan aşağıya keçir, qabağa baxılan kamerada gözləmə zamanı isə perspektivə görə qısa görünür. Bu lokal 32px jestdir, uzaq misina fizikası, balıq, su, tutma və gameplay inteqrasiyası deyil. Reel klipi daxil edilməyib: ikinci əlin görünən real kontaktı ayrıca authoring tələb edir. Premium keyfiyyət iddiası edilmir.
