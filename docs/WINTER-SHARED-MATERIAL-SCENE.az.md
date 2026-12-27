# Winter Hearth — iki editable prop ilə ortaq qar materialı sınağı

Bu optional Stage E səhnə namizədi yeni generator, terrain və ya runtime deyil. Məqsəd əvvəlki tam native qış xəritəsini qoruyaraq iki ayrı mənbə asset-in eyni qar rampası və 1× piksel sıxlığı ilə həqiqi səhnədə işləməsini yoxlamaqdır.

Əvvəlki `release-06-winter-pilot/replay.mjs` mövcud Northwind prop portable + manifest + layout ilə yenidən icra olundu: 107 native frame reopen exact, 25 prop, 12 smoke frame, 36 winter traveler frame. Tarixi native scene PNG piksel səviyyəsində əvvəlki committed PNG ilə exact. Tarixi terrain və səhnə dəyişdirilmədi.

Namizəddə yalnız cedar woodshed placement-i Hearthstone snow house ilə, bir wind-pine placement-i yarpaqsız snow oak ilə əvəzlənir. Digər 23 prop (o cümlədən animasiyalı chimney smoke) saxlanır. House əvvəlki actual Willow Scene Editor proof-da yoxlanmış [42,84] scene anchor ilə path-ə oturur; öz native asset anchor/pivot/collision metadata dəyişmir. 66×18 local collision scene-də iki bitişik 32+34px footprint ilə eyni həndəsədə təmsil olunur. Oak [38,76] native anchor, 10×12 footprint. Hər iki asset orijinal editable archive-dan restore edilir, piksel dəyişmədən, layları flatten etmədən.

Orijinal qış style profile-də 40 rəng var. Optional profile həmin rənglərə 7 review edilmiş Northwind snow ramp rəngini əlavə edir (47 unlocked rəng). House və oak ayrı material qatları həmin snow role-larından istifadə edir. Ancaq bütün map-in sərt palitra uyğunluğu iddia edilmir: house görünən 27, oak 8 və bütün composited scene 97 RGB rəngi bu 47-rəng profilindən kənardır. Bu son rəqəmdə composited shadow/alpha qarışıqları da iştirak edə bilər; heç bir avtomatik recolor aparılmayıb.

**Vizual dürüst nəticə:** qarlı örtük materialı eyni səhnədə uyğundur; yarpaqsız palıdın silueti iynəyarpaqlılardan aydın fərqlənir. Yeni sağdakı evin fasad kontrastı, tünd konturu və ornamental detal dili tarixi lodge-dan daha sərtdir. Tam vahid üslub kimi qəbul edilmir, ilkin scene default olaraq qalır; premium/reward iddiası yoxdur. Yalnız placement düzəldildi, əlavə pixel/recolor işi yoxdur.

`proof/historical-candidate-native.png` — solda əvvəlki, sağda optional iki prop səhnəsi, real native 1×. `proof/candidate-native.png` — 512×384. `proof/proof.json` native hash, 23 untouched props, source preservation və palette məhdudiyyətləri. Hər iki scene və yeni iki asset editable project export/reopen-da exact; real SDK Godot və Phaser paketlərində native prop PNG, scene manifest, atlas/map/tileset eynidir. Runtime/oyun-mühərriki playback bu yeni candidate üçün **icra edilməyib**.

Təkrar icra (inteqrasiya branch-də reviewed tree archive mövcud olduqdan sonra):

```sh
node sample/release-06-winter-pilot/replay.mjs output/winter-base \
  sample/release-06-winter-props/northwind-props.spriteforge \
  sample/release-06-winter-props/manifest.json sample/release-06-winter-pilot/layout.json
node sample/winter-shared-material-scene/replay.mjs \
  output/winter-base/winter-hearth-editable.spriteforge \
  sample/tree-snow-material-cohesion/candidate.sfasset.zip output/winter-shared
```

`output/winter-shared/combined-winter.spriteforge` hər iki scene-i və editable prop-ları ehtiva edir. Böyük regenerasiya olunan 8 MB portable archive repository-yə təkrar əlavə edilməyib. Source-only replay, native PNG və JSON sübutu saxlanılıb.
