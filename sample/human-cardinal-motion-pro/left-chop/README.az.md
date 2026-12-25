# Native sol profil: odun kəsmə

87 kadr/15 klipli sol personajın portativ arxivi ayrıca nüsxələndi. 8 fazalı sağ odun kəsmə müəllif nümunəsinin alət və odun cue pikselləri, kadr müddəti, hadisə, 5px sərt tutuş koordinatları sol dünya istiqamətinə uyğun çevrilir. Bədən rastrı güzgülənmir: yerli sol artist modeli, əvvəlki skeletin fərqli əl ofsetləri, sol IK, çiyin və döş profilinin yerli kadr cels-ləri istifadə edilir. 32×32 proporsiya standartına uyğun əvvəlki baş və ayaq həcmi, ayaqların yerli dayaq sırası qorunur.

8 yeni kadr: hazır → geri çəkmə → yığılma → yelləmə → ağac cue təması → hərəkətin davamı → bərpa → hazır. İki əl görünən alət üzərində olmalıdır; son hazır və ilk hazır kadrlar eynidir. Baltanın isti taxta sapı RGB #b58e56, #e7c589, #493238; metal başı #444352, #929ba0, #d1d7d2, #606c75. Bu palitra sağ nümunədən qorunur. Bütün piksellər ayrı redaktə olunan laylarda, bədən üstündə tutuş layları və odun cue-su ayrıca yerləşir. 87 əvvəlki kompozit və 87×24 izolə qat renderi toxunulmazdır. Hadisə təkcə 5-ci kadrda (klip indeksi 4) `chop_wood`.

Nəticə bədii baxışda hərəkətin istiqaməti və baltanın bədən ətrafındakı yolu aydın oxunur, təmas fazasında uzaq ovuc kiçikdir. Bu 32×32 sınaq premium qəbul və dünya ağacının fiziki kəsilməsi, inventar/odun mexanikası, ağacın toqquşma modeli deyil.

Repo kökündə təkrar icra:
```sh
node sample/human-cardinal-motion-pro/left-chop/replay.mjs
node sample/human-cardinal-motion-pro/left-chop/independent-check.mjs
GODOT=/usr/local/bin/godot CHROMIUM=/tmp/chromium node sample/character-native-interaction-pro/runtime/verify.mjs output/human-cardinal-left-chop output/human-cardinal-left-chop/runtime
```

İzolyasiya edilmiş pilotda girişlər ayrıca `input/left-chop/source.spriteforge` və `input/left-chop/donor.spriteforge` idi; birinci və ikinci parametr kimi verilə bilər. Mövcud sağ müəllif texniki sübutu `sample/character-native-interaction-pro/chop-right/proof.json` rol/timing istinadıdır. Native və hər iki mühərrik nəticələri, portativ bərpa və izolə qat yoxlaması sübutlarda saxlanılır.
