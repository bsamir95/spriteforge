# Native məhsul yığımı — ön görünüş

7 unikal native 32×32 kadr, 1080 ms: hazır, əyil, uzan, tut, çıxart, qaldır, əldə saxla.
Mənbə təsdiqlənmiş stilizə edilmiş ön actor, dayaq [16,28]. Skeleton bone offsetləri və 4 IK chain eyni native nisbətdədir. Yüksəklik dəyişəndə sinə görünüşü native piksel klasterləri ilə qısalır; ayaqların dayaq mövqeyi və ayrı boot bitmapləri sabit qalır.

`harvest` non-loop, direction `down`. `harvest_grasp` yalnız 4-cü kadrda (zero-based 3). O vaxta qədər bitki world layer-də eyni piksellərlə sabitdir. Kontakt kadrında eyni bitmap eyni koordinatlarda held layer-ə keçir; hər kadrda yalnız bir fiziki məhsul obyektinin layı aktivdir. Son kadrda məhsul əldə qalır, yox olmur; oyun inventory, bitki böyüməsi və yenidən əkmə mexanikası bu pilotun hissəsi deyil.

`Harvest planted turnip` və `Harvest held turnip` ayrıca redaktə olunan native laylardır. İlk 9 source kadr, 144 isolated əvvəlki layer renderi və bütün 8 orijinal actor asseti exact qorunur. Independent reimport və sheet PNG/JSON yoxlanıb: 0 yanlış pre-grasp əl əlaqəsi, 4 görünən held palm kontaktı, 1 real transfer event, məhsulun rəng/forma bitmapində dəyişmə yoxdur, rig uzunluq drift 2.22e-15.

Vizual: 7.5/10 scope-lu pilot; crouch, uzanma və əldə ağ-bənövşəyi şalğam oxunaqlıdır. 4× görüntü nearest-neighbor. Əyilmə yüksəkdir, 32 px crop lövhəsində xırda görünür; premium art və başqa istiqamət iddiası deyil. GIF bir dəfə oynayır, source non-loop ilə uyğun. `harvest.spriteforge` editable donor; Godot və sheet zip-ləri replay ilə yenidən çıxır (git-də ZIP yoxdur).

Təkrar:
```sh
node sample/character-native-interaction-pro/harvest-front/replay.mjs
node sample/character-native-interaction-pro/harvest-front/independent-check.mjs
python sample/character-native-interaction-pro/harvest-front/presentation.py
```
