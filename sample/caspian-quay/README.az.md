# Caspian Quay · SpriteForge

**Bir sahil, iki işıq.** Xəzərdən ilhamlanan uydurma liman: əhəngdaşı ev, külək qülləsi, balıq köşkü, yelkənli qayıq, taxta körpü, daş hasar, zeytun, fənər, saxsı və xalça. Bu, tarixi rekonstruksiya deyil və Green Valley üçün xüsusi paket deyil.

## Vizual müqayisə

| İstinad | Onlardan öyrənilən | Caspian Quay-ın qərarı |
|---|---|---|
| [Cainos · Top Down Village](https://cainos.itch.io/pixel-art-top-down-village) | Səhnədə obyektlər eyni perspektiv və material dili ilə bir-birinə oturur. | Tək ikon əvəzinə 22 yerləşdirməli sahil səhnəsi. Lampalar və köşk insan ölçüsünə istinad verir. |
| [Mana Seed · Iconic Homestead](https://seliel-the-shaper.itch.io/iconic-homestead) | Divar, dam və pəncərə materialı dəyişsə də, eyni dünya kimi oxunur. | Qumdaşı, şirli firuzəyi detal, parça və taxta üçün ortaq rəng rolları. Gündüz və alaqaranlıqda siluetlər eynidir. Üç fərqli modul fasad həmin dili bölüşür; tam modular tikinti kataloqu iddiası yoxdur. |
| [Time Fantasy · Farm & Fort](https://finalbossblues.itch.io/time-fantasy-farmandfort) | Paket bir mühit hekayəsi danışır və uyğun əlavə əşyalar gətirir. | Qayıq, balıq köşkü, körpü və saxsı eyni liman hekayəsini göstərir. Yaşayan dünya üçün su və personaj hərəkəti ayrıca mərhələdir. |
| [Aseprite · Indexed color](https://aseprite.org/docs/color-mode/) | Piksel art üçün ölçülən palitra və ayrıca şəffaf indeks. | Mənbə rol əsaslı indeksləndirilib; iki palitranın rənglərindən və binar alfadan kənara çıxmadığı yoxlanılır. |

**Glass Harbor haqqında düzəliş:** 95/100 iş axını meyarlarına aiddir, vizual səviyyə balı deyil. Glass Harbor texniki test olaraq qalır, vitrin üçün yox. Buradakı vizual keyfiyyəti faizlə qiymətləndirmirik. Caspian Quay bir istiqamətdir, tam kommersiya paketi deyil: növbəti vizual fərq təkrarlanan su səthindən çıxmaq, sahilin enişini dərinləşdirmək və məkanın ölçüsünü göstərən personaj əlavə etməkdir. Hələ istifadəçi sınağı və ictimai təqdimat edilməyib.

## Modullu pilot

- **Customs House, Rope Warehouse, Dye Shop:** eyni tikinti qaydalarından üç müxtəlif siluet. Hər biri SpriteForge-da beş redaktə olunan qatdır: kölgə, divar, dam, qapı/pəncərələr və talvar/işarələr. Customs House-un damı söndürülüb bir Undo ilə bərpa olunaraq piksel nəticəsi yoxlanılıb. Reusable ZIP kompozit PNG verir; qatları saxlamaq üçün `.spriteforge` faylını aç.
- **7 əhəngdaşı variantı:** fərqli səth, çat və ləkələr, eyni 32×32 sərhədlər. Hamısı xəritədə seçilib və Blob47 sərhəd yoxlamasında 0 uyğunsuzluq var. Su bu mərhələdə dəyişməyib.
- **Fərqli bina:** `facades.json`-ı kopyala və `roof` (teal/steps/canvas), `wall` (limestone/clay), `floors` (1/2), `height` (62–112), 2–5 `face` gözü (arch/door/shutter/open/blank) və `awning` dəyərlərini seç. Sonra `python sample/caspian-quay/draw.py output/my-quay --facades my-facades.json` işlət. Bu, yeni quruluş çıxarır; tətbiqdə universal fasad konstrukturu deyil. SpriteForge paketinin qurma skripti nümunə üçlüyünün adlarını gözləyir; başqa reseptin PNG nəticəsini Studio-da idxal etmək olar.

## Paketi açmaq

- **SpriteForge:** `Project → Open editable project`, gündüz və ya alaqaranlıq `.spriteforge` faylını seç. `Environment → Scene Editor` altında **Caspian Quay** səhnəsini aç. Elementlər və 32×32 terrain xəritəsi dəyişilə bilir.
- **Godot:** uyğun `*-godot.zip` faylını çıxart, içindəki `project.godot` faylını aç. Burada hərəkət və toqquşmalar yoxlanılıb; oyun personajı iddiası deyil, Godot-un sınaq fiqurudur. Müstəqil oyun binarı və Unity bu paketdə sınaqdan keçməyib.
- **Oyunda istifadə:** hər palitra üçün reusable ZIP-də 12 şəffaf PNG və metadata var. Palitra dəyişməsi bu pilotda mənbə reseptindədir; istənilən layihədə qlobal bir klik funksiyası iddiası deyil.

Bütün şəkillər original piksel koordinatları ilə yazılıb. Üçüncü tərəfin paketindən şəkil kopyalanmayıb. Bu, promptla bu dizaynı avtomatik çıxaran funksiya iddiası deyil.

**Təqdimat üçün bir cümlə:** SpriteForge is a 2D game-asset studio. Build and edit sprites, assemble a map, and take both into your game engine. Caspian Quay is the proof, not a mock-up.

## Təkrar qur

```sh
python -m unittest discover -s sample/caspian-quay -p test_facades.py
python sample/caspian-quay/draw.py
node scripts/build-caspian-quay.js
SPRITEFORGE_BROWSER_PATH=/path/to/chromium node scripts/check-caspian-quay-browser.js
SPRITEFORGE_SCENE_RUNTIME_ONLY=1 node scripts/check-scene-godot.js output/caspian-pixels/day/caspian-day-godot.zip
SPRITEFORGE_SCENE_RUNTIME_ONLY=1 node scripts/check-scene-godot.js output/caspian-pixels/dusk/caspian-dusk-godot.zip
```

## Tək səhnə: Caspian Fish Market

Bu ayrıca **gündüz, 384×256 px, 1×** redaktə nümunəsidir. Əvvəlki demo və üslub müqayisəsi dəyişməyib. Daş meydan kadrın kənarından davam edir; sahildə daş bənd, yaş xətt və suya çıxan taxta iş körpüsü var. Balıq köşkü, yeşiklər və torlar bir iş sahəsinə yığılıb; qayıq körpüyə iplə bağlıdır. İki tikilinin beş qatı müstəqildir. Suyun xətləri yerləşdirilən statik dekorlardır, animasiya deyil. Qayığın yerini dəyişsəniz, ipi də ayrıca köçürün.

- `python sample/caspian-quay/market.py output/caspian-market`
- `node scripts/build-caspian-market.js`
- `SPRITEFORGE_BROWSER_PATH=/path/to/chromium node scripts/check-caspian-market-browser.js`
- `SPRITEFORGE_SCENE_RUNTIME_ONLY=1 node scripts/check-scene-godot.js output/caspian-market/caspian-market-godot.zip`

Scene Editor planı və Godot TileMapLayer redaktə oluna bilir. Atlasın `extendEdges` seçimi yalnız bu nümunə üçün aktivdir; köhnə xəritələrin kənarları dəyişmir. Köşkün və qayığın təsviri Style Family generatorunun yeni üslubları kimi təqdim olunmur.

**Gediş düzəlişi:** Körpünün girişində daş bənd kəsilib və taxta səth üstündə yalnız bir tam 32×32 xana açıqdır. Su xanaları hələ bağlıdır. Standart kvadratın yerinə həmin səhnə üçün 24×32 px liman işçisi əlavə edilib: 2 Idle, 4 Walk kadrı, sabit ayaq nöqtəsi. Sınaq personajının bir görünüşü var; ayrıca dörd istiqamətli set deyil. Su və qayıq statik qalır.
`node scripts/check-caspian-market-walk.js` ixrac edilmiş Godot səhnəsində meydandan körpüyə keçidi, kənar toqquşmasını və meydançaya qayıtmağı yoxlayır.
