# Yerli toxum səpmə — ön görünüş

32×32 yerli kanvas, əvvəlki təsdiqlənmiş stilizə edilmiş personaj, [16,28] dayaq. 7 yeni kadr, `plant`, `down`, bir dəfəlik klip. 4 mövcud tipli IK zənciri, bədən eyni 16 lay, əlavə iki müstəqil redaktə olunan lay: Seed pouch (toxum kisəsi), Planting seed (toxum/yer işarəsi). Əvvəlki 9 kadrda yeni laylar gizlidir və boşdur.

Fazalar: hazır → toxumu götür → uzan → çömbələrək toxumu səp → toxum torpağa düşür → dikəl → hazır. 4-cü yeni kadrda `plant_seed` (sıfırdan 3, aktivin 12-ci indeksi): uzadılan açıq ovuca qonşu görünən parlaq toxum [27,28], [27,30] torpaq işarəsi, sonrakı iki kadrda yer sabitdir. Bu hüceyrələr gələcək oyun hadisəsi üçün yerli vizual dəlildir; hazırda dünya torpağını dəyişdirmir.

Qəbul: 102 mənbə assetinin metadata-sı eynidir, 9 əvvəlki kompozit və 144 ayrı lay renderi eynidir. 7/7 kisə tutuşu, 3 görünən toxum-ovuc kontaktı, 3 yer işarəsi kadrı, 1 hadisə, iki çəkmə maskası bütün kadrlarda sabit, IK ən böyük xəta 3.56×10⁻¹⁵, uzunluq xətası 2.23×10⁻¹⁵. Sərhədə ən kiçik məsafə 1 piksel (torpağa düşən toxumun yer işarəsi), kəsilmə yoxdur. 7 kadrın PNG/JSON atlası və Godot ixrac PNG-si, müddətlər və hadisə tam eynidir.

Vizual müstəqil baxış: ilkin 7.5/10, yenilənmiş 7.8/10 — buraxma kadrında dirsək və əl daha aydın uzanır, yerli açıq barmaqlar və parlaq toxum niyyəti daha yaxşı oxudur; 32px-də toxum təbii şəkildə kiçikdir; kisə bir qədər iri görünür. Premium vizual iddiası yoxdur. Əlavə istiqamətlər, təkrar istifadə edilə bilən runtime hədəfi və müxtəlif toxum materialları açıqdır. Layları dəyişdirmək üçün portativ layihə, nümayiş üçün yerli 1× və nearest-neighbor 4× PNG/GIF var.

```sh
node sample/character-native-interaction-pro/plant-front/replay.mjs
node sample/character-native-interaction-pro/plant-front/independent-check.mjs
python sample/character-native-interaction-pro/plant-front/presentation.py
```
