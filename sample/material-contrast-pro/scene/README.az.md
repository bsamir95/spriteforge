# Willow — yalnız qəbul edilmiş native qaya variantı
Eyni 384×320, 32px xəritə, üslub və əvvəlki 12 obyekt. Baza Willow layihəsinə əvvəlcədən library player təyin edilməyib; A/B müqayisəsinin hər ikisində əvvəlki Willow runtime sübutundakı eyni 32×32 farmer istifadə olunub. Yeni qaya A/B səhnələrində eyni koordinat (240,219), mövcud qayanın 20,25 anchor-u və 28×17 footprint-i ilə yoxlanılıb. Mənbə variantının orijinalı SDK vasitəsilə ayrıca redaktə olunub; səhnə sübutunda həmin nəticənin PNG-si unmodified import edilir. Bu runtime yoxlamasıdır, redraw alqoritmi deyil.

13 obyektli səhnədə yeni qaya üçün 768 görünən piksel Phaser 4 real native framebuffer-də tam eynidir. İstifadəçinin fiziki ArrowDown hərəkəti anchor toqquşmasında y=205.5-də dayanıb. Hər iki engine export PNG-si eyni, portable reopen eyni. Orijinal xəritə, üslub, prop-lar, A/B actor-u və baza layihə faylı dəyişməyib.

Vizual: yeni qaya mövcud daşlarla uyğun görünür; çatlaq çiyin detalı silueti fərqləndirir, böyüdülmüş yaxın görüntüdə təpə hissəsinin qapaqvari sərhədi tam ideal deyil. Mangrove rədd edildi və səhnədə yoxdur; xarici sarkofaq rəng sınağı da səhnəyə yerləşdirilməyib.

Təkrar:
```sh
node sample/material-contrast-pro/scene/prove.mjs . sample/material-contrast-pro/scene/candidates.json /tmp/sf-material-scene
CHROMIUM=/tmp/chromium node sample/material-contrast-pro/scene/check-phaser.mjs . /tmp/sf-material-scene
```
`rock-phaser-native.png` faktiki runtime screenshot-dur; `ab-native.png` SpriteForge native preview müqayisəsi.

Godot 4.8 headless actual runtime eyni final ZIP ilə exit=0: 120 native redaktə olunan terrain xanası, 13 prop + player Y-sort, 14 prop anchor toqquşması, 4 dünya sərhədi, örtük arxasından keçid. Godot ekran görüntüsü yoxdur, headless sınaqdır; runtime jurnalı əlavə olunub. Godot replay üçün yuxarıdakı skriptin yaratdığı `godot.zip`-i açıb `godot --headless --editor --path <qovluq> --import` və `godot --headless --path <qovluq> --audio-driver Dummy -- --verify` işlədilir.
