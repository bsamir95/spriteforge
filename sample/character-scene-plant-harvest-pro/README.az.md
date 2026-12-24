# Əkin və məhsul yığımı: Scene Editor interfeys yoxlaması

Mövcud üç istiqamətli torpaq pilotuna ayrıca, könüllü ön istiqamət əkin/yığım rejimi əlavə olunub. Sol/sağda yalnız mövcud belləmə və sulama qalır. T düyməsi bellənmiş torpağa toxum əkir; H əvvəlcədən yetişmiş məhsulu yığır. Personajın faktiki piksel təmas nöqtəsinə yaxınlaşması tələb olunur; avtomatik hərəkət, məhsul böyüməsi, avtomatik məhsul yığımı və inventar yoxdur.

İnterfeys yalnız uyğun 32×32 native, ön istiqamətli, birdəfəlik animasiya, hadisə və lay metadatası olduqda seçimi aktiv edir. Server önizləməsi isə faktiki RGBA, təmas və sahə uyğunluğunu yoxlayır. Toxum və məhsul örtükləri fərqli, müstəqil assetlərdir; mənbə personajına və materiallara dəyişiklik edilmir. Yetişmiş xanalar seçilən əkin xanalarının təkrarsız alt çoxluğudur. Boş, qismən və bütün uyğun xanaların seçilməsi mümkündür.

## Təkrarlama

```sh
CHROMIUM=/tmp/chromium node sample/character-scene-plant-harvest-pro/ui-cultivation.mjs <scene-cultivation.spriteforge> <output-dir>
```

Proqramın faktiki Playwright Chromium interfeysində EN1440 və AZ390 ölçülərində yoxlanılanlar: opt-in seçimi, tətbiq edilməmiş seçimin ixraca təsiri olmaması, iki istiqamətli rejimlə uyğunluq, söndürmə/yenidən aktiv etmə, yanlış xanaların rədd edilməsi, boş/bütün yetişmiş xanaların qəbulu, Godot/Phaser ZIP manifestləri, saxlanma/yenidən açılma, mənbə personajının dəyişməməsi və toxunuş hədəfləri.

- Plant fixture SHA256: `268cf9ae8428cbe7bdd1c91d7b0cbbc440160e0877668dd333d0fc7e587aba44`. Boş yetişmiş xana; 72 asılı asset. `plant-ui-proof.json` real sınaq sübutudur. İlk ekranlar interfeys mətninin uzun variantını, harvest ekranları daha qısa yekun variantını göstərir.
- Harvest fixture SHA256: `b2961a36b51d4c42d2a7ee2d3092bacb1a271462e90f31a06f7ef12ab69c4c61`. Bir seçilmiş yetişmiş xana; 72 asılı asset.
- `legacy-three-field-proof.json` əvvəldən mövcud olan 420 kadrlı üç istiqamətli sahə pilotunun dəyişmədən açılmasını və iki istiqamətli konfiqurasiya ilə uyğunluğunu təsdiqləyir.
