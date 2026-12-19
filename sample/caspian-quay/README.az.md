# Caspian Quay · SpriteForge

**Bir sahil, iki işıq.** Xəzərdən ilhamlanan uydurma liman: əhəngdaşı ev, külək qülləsi, balıq köşkü, yelkənli qayıq, taxta körpü, daş hasar, zeytun, fənər, saxsı və xalça. Bu, tarixi rekonstruksiya deyil və Green Valley üçün xüsusi paket deyil.

## Vizual müqayisə

| İstinad | Onlardan öyrənilən | Caspian Quay-ın qərarı |
|---|---|---|
| [Cainos · Top Down Village](https://cainos.itch.io/pixel-art-top-down-village) | Səhnədə obyektlər eyni perspektiv və material dili ilə bir-birinə oturur. | Tək ikon əvəzinə 22 yerləşdirməli sahil səhnəsi. Lampalar və köşk insan ölçüsünə istinad verir. |
| [Mana Seed · Iconic Homestead](https://seliel-the-shaper.itch.io/iconic-homestead) | Divar, dam və pəncərə materialı dəyişsə də, eyni dünya kimi oxunur. | Qumdaşı, şirli firuzəyi detal, parça və taxta üçün ortaq rəng rolları. Gündüz və alaqaranlıqda siluetlər eynidir. Hələ onların modul tikinti genişliyi yoxdur. |
| [Time Fantasy · Farm & Fort](https://finalbossblues.itch.io/time-fantasy-farmandfort) | Paket bir mühit hekayəsi danışır və uyğun əlavə əşyalar gətirir. | Qayıq, balıq köşkü, körpü və saxsı eyni liman hekayəsini göstərir. Yaşayan dünya üçün su və personaj hərəkəti ayrıca mərhələdir. |
| [Aseprite · Indexed color](https://aseprite.org/docs/color-mode/) | Piksel art üçün ölçülən palitra və ayrıca şəffaf indeks. | Mənbə rol əsaslı indeksləndirilib; iki palitranın rənglərindən və binar alfadan kənara çıxmadığı yoxlanılır. |

**Glass Harbor haqqında düzəliş:** 95/100 iş axını meyarlarına aiddir, vizual səviyyə balı deyil. Glass Harbor texniki test olaraq qalır, vitrin üçün yox. Buradakı vizual keyfiyyəti faizlə qiymətləndirmirik. Caspian Quay bir istiqamətdir, tam kommersiya paketi deyil: kritik növbəti texniki/vizual fərq modul fasad/dam və sahil variantları, ayrı animasiyalı su və ölçünü göstərən xüsusi personajdır. Hələ istifadəçi sınağı və ictimai təqdimat edilməyib.

## Paketi açmaq

- **SpriteForge:** `Project → Open editable project`, gündüz və ya alaqaranlıq `.spriteforge` faylını seç. `Environment → Scene Editor` altında **Caspian Quay** səhnəsini aç. Elementlər və 32×32 terrain xəritəsi dəyişilə bilir.
- **Godot:** uyğun `*-godot.zip` faylını çıxart, içindəki `project.godot` faylını aç. Burada hərəkət və toqquşmalar yoxlanılıb; oyun personajı iddiası deyil, Godot-un sınaq fiqurudur. Müstəqil oyun binarı və Unity bu paketdə sınaqdan keçməyib.
- **Oyunda istifadə:** hər palitra üçün reusable ZIP-də 10 şəffaf PNG və metadata var. Palitra dəyişməsi bu pilotda mənbə reseptindədir; istənilən layihədə qlobal bir klik funksiyası iddiası deyil.

Bütün şəkillər original piksel koordinatları ilə yazılıb. Üçüncü tərəfin paketindən şəkil kopyalanmayıb. Bu, promptla bu dizaynı avtomatik çıxaran funksiya iddiası deyil.

**Təqdimat üçün bir cümlə:** SpriteForge is a 2D game-asset studio. Build and edit sprites, assemble a map, and take both into your game engine. Caspian Quay is the proof, not a mock-up.

## Təkrar qur

```sh
python sample/caspian-quay/draw.py
node scripts/build-caspian-quay.js
SPRITEFORGE_BROWSER_PATH=/path/to/chromium node scripts/check-caspian-quay-browser.js
SPRITEFORGE_SCENE_RUNTIME_ONLY=1 node scripts/check-scene-godot.js output/caspian-pixels/day/caspian-day-godot.zip
SPRITEFORGE_SCENE_RUNTIME_ONLY=1 node scripts/check-scene-godot.js output/caspian-pixels/dusk/caspian-dusk-godot.zip
```
