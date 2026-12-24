# Native əkin və məhsul yığımı pilotu

Mövcud 420 kadr/64 kliplik personaj, 32×32 torpaq və səhnə dəyişilməyib. Üç istiqamətli qazma/suvarma saxlanılır; yeni T (əkmə) və H (məhsul yığımı) yalnız **ön/down** istiqamətində, dəqiq native mövqedə işləyir. Bu sınaq başlanğıcdan saxlanılmış yetişmiş məhsulu yığır; bitkinin böyüməsi, vaxt sistemi, inventar və məhsulun sonrakı animasiyalarda əldə qalması bu mərhələyə daxil deyil. Balıqçılıq və ağac kəsmə gameplay ayrıca qalır.

## Redaktə edilə bilən material

`prepare.mjs` doğrudan mövcud personajın Planting seed (64-cü source frame, 3 görünən piksel) və Harvest planted turnip (67-ci source frame, 29 görünən piksel) native layer-lərini integer `[-8,-12]` qədər köçürüb ayrı 32×32 redaktə edilə bilən PNG asset-lər yaradır. Yeni rəng, resize və ya yenidən çəkim yoxdur. Hər piksel mənbə rəngi ilə eynidir; xananın 4 piksel genişliyindəki kənarı toxunulmazdır. Xananın local root-u [8,16], dünyada [104,144].

Orijinal xəritədə [3,4] yalnız boş, tam daxili və eyni torpaq kənarı olan xanadır; digər namizədlər obyektlərlə üst-üstə düşür. Buna görə iki ayrı sınaq səhnəsi saxlanılıb: əkmə üçün boş [3,4], yığım üçün başlanğıcda yetişmiş [3,4]. Xəritə, obyektlər və personaj eynidir. Bütün səhnələr üçün avtomatik yetişmə iddiası yoxdur.

- Əkmə hadisəsindən sonra 3 dünyəvi toxum pikseli torpaq overlay-inə keçir. Toxum native miqyasında kiçikdir və az nəzərə çarpır.
- Yığımdan əvvəl crop overlay dünyadadır, 3-cü indeksli `harvest_grasp` hadisəsində götürülür. Eyni məhsulun əlin olduğu native mövqe ilə mülkiyyət ötürülür.
- Altı bölünmüş actor/world kadrı yenidən birləşdiriləndə orijinal native RGBA tam eyni alınır. Digər səkkiz yeni kadrın actor RGBA-sı dəyişməyib.
- Məhsulun əvvəl/sonra görünüşü ayrıca oyun içində klaviatura ilə ərazidən uzaqlaşaraq yoxlanılıb. Hər iki tam görünən xananın 1,024 RGBA pikseli dəqiq müqayisə olunub. Kiçik toxum və personajın bəzi mövqelərdə crop-u örtməsi vizual limitdir.

## Təkrar hazırlama və sınaq

Repo kökündən:

```sh
node sample/scene-native-cultivation-pro/prepare.mjs /tmp/sf-cultivation
node sample/scene-native-cultivation-pro/combine.mjs /tmp/sf-cultivation
bash sample/character-scene-cultivation-pro/run-godot.sh /tmp/sf-cultivation/plant
bash sample/character-scene-cultivation-pro/run-godot.sh /tmp/sf-cultivation/harvest
node sample/scene-native-cultivation-pro/check-clear-harvest.mjs /tmp/sf-cultivation/harvest
```

Phaser/Chromium müstəqil sınağının nəticələri `evidence/phaser/`-dədir. Godot layer şəkilləri ayrı runtime layer təsviridir; Phaser native şəklində isə faktiki canvas readback saxlanılır. 4× şəkillər nearest-neighbor böyüdülməsidir. Açıq yetişmiş bitkinin əvvəl/sonra sınağı heç bir placement hook istifadə etmir; həqiqi ox düymələri və H ilə işləyir.

## Yekun yoxlamalar

- Godot və Phaser hərəsində **51 faktiki animasiya kadrı, 7 hadisə**: E→T→R, E→R→T və H. Əlavə keyboard-only yerimə sınaqları göstərir ki dəqiq root-a oyun daxilində getmək mümkündür.
- Godot-da import edilmiş PNG-nin şəffaf RGB sərhədlərinin dəyişdiyi aşkarlandı. Yeni rejimdə raw PNG oxunması ilə düzəldildi; son real runtime dəqiq RGBA ilə uğurla keçdi. 23 yanlış runtime manifest/PNG ssenarisi rədd edildi.
- Köhnə üç istiqamətli səhnə ZIP-ləri bayt səviyyəsində eynidir. Son cultivation Godot yenilənməsində yalnız `scene-main.gd` dəyişib, Phaser ZIP-ləri tam dəyişməyib. Bütün əvvəlki scene clip kadrlarının pikselləri və metadata-sı eynidir.
- Ortaq dependency closure iki səhnəni 73 assetlik bir layihədə **16,038,862 bayt portable, 10,573,952 bayt raw** saxlayır. Limitlər 18/12 MB dəyişməyib. Hər iki səhnə yenidən import ediləndə hər iki engine ixracı bayt-bayt eyni çıxır. Layihə: `evidence/scene-cultivation-combined.spriteforge`, SHA-256 `64876ba43050f45c26f98911624f2429f60707624d6d631dbeea9608d4a00e44`.
- Əkmə root ID `838a09b2-24c`; yığım root ID `9a696ae0-af1`. Təkrar hazırlama zamanı yeni asset ID-lər yaranacağı üçün portable SHA fərqli ola bilər. Dondurulmuş yekun nümunənin actual hash-ləri `combined-proof.json`-dadır.

Bu nəticə bədii premium səviyyə və tam ferma oyunu iddiası deyil. Native iş axını üçün yoxlanmış, redaktə edilə bilən məhdud prototipdir.
