# İnsan olmayan anatomiyanın sınağı — toyuq və ceyran

Bu pilot yeni şəkil generatoru deyil. Mövcud `blank-asset-benchmark` layihələrini açır, ekrandakı pikseli və redaktə olunan layı yoxlayır, ayrıca dondurulmuş neytral kadrdan həqiqi bağlanmış skelet diaqnostikası qurur. Orijinal arxivlərə yazılmır.

## Orijinal hərəkət

| Nümunə | İstiqamət | Kadr / klip | Lay-rol ölçümü | Qismən örtülmə |
|---|---:|---:|---:|---:|
| Toyuq | 4 | 36 / 12 | 108 | 53 |
| Ceyran | 4 | 40 / 8 | 160 | 100 |

Bütün 268 ölçü üçün müstəqil JavaScript topmost piksel sahibliyi, native layın SHA256-sı və Python nəticəsindəki native/görünən piksel sayı eynidir. Bu nümunələrdə elan edilmiş qruplarda itmiş lay namizədi aşkar edilmədi. Lakin laylar birgə çəkilmiş ayaqları, qanadları, baş-boyun/quyruğu əhatə edir. Orijinal animasiyalarda skelet və hərəkətə bağlı sümük nöqtəsi yoxdur. Buna görə ayrı ayağın dizinin yeri, dörd ayaqlı real yeriş, ağırlıq və yerə fiziki təmas **təsdiqlənməyib**. Alət `declared-pixel-parts` kimi nəticə verir: semantic tanıma və avtomatik təmas inferensiyası yoxdur.

## Bağlanmış neytral kadrın diaqnostikası

Sağ görünüşdəki mövcud 1× rəsm yerində qalır. Eyni native piksel vuruşları yenilənən laylara ayrılır, kölgə sümüyə bağlanmır. Sümük nöqtələri əvvəlki orijinal əl ilə yazılmış sağ görünüş reseptindəki bud-diz-hock-dırnaq və toyuğun ayaq/dırnaq xətlərindən götürülüb. Bağlanmış hissələrin rəngi, ölçüsü və kompoziti orijinalla **byte-exact**. Portable arxivi təzədən açanda da eynidir.

| Nümunə | Sümük / bağlı lay | Neytral namizəd | Qoparılmış ayaq | Silinmiş ayaq | Örtülmüş ayaq |
|---|---:|---:|---|---|---|
| Toyuq | 7 / 4 | 0 | 4.123 piksel oynaqdan uzaq | `empty-source` | `occluded`, 0 namizəd |
| Ceyran | 19 / 7 | 0 | 8 piksel oynaqdan uzaq, 4 piksel gövdə boşluğu | `empty-source` | `occluded`, 0 namizəd |

Qoparma və silmə yalnız diaqnostik nüsxədəki bir ayağa tətbiq olunur. Örtülmə nəzarətində yeni lay məhz həmin ayağın yerində kompozitdən eyni rəngləri çəkir; bütün kompozit **dəqiq eyni** olsa da ayağın görünən pikseli 0 olur. Alət bunu itmiş ayaq və ya avtomatik yanlış oynaq kimi bildirmir: məsafə ölçümü məlum deyil. Bu, real örtülmənin səhv namizəd yaratmaması üçün vacibdir.

Neytral kadrlar rig-in və native pikselin əlaqəsini yoxlayır. Hər aşağı sümük üçün ayrı ətraf rəsmi yoxdur; birdən çox sümük nöqtəsi bəzi laylarda bir native ayağı təsvir edir. Skeletin bu rest nümunəsinə bağlanması orijinal yerişin avtomatik rig-ə çevrilməsi deyil. Ceyranın ön/arxa ayaqlarının foreshortening görünüşü ayrıca bədii problem kimi qalır. Əlflər, orklar, divlər və fantaziya canlıları üçün eyni alətdə ayrıca müəllif tərəfindən elan edilmiş rol/oynaq quruluşu seçilə bilər; bu pilot onları avtomatik tanımır.

## Təkrar

```sh
SPRITEFORGE_PYTHON_ANALYSIS=1 SPRITEFORGE_PYTHON_EXECUTABLE=/path/to/python \
  node sample/animation-anatomy-pro/native-animal-pilot.mjs output/native-animal-verified
SPRITEFORGE_TEST_PYTHON=/path/to/python node --test tests/python-native-animal-anatomy.test.js
```

Python olmadan eyni mənbə, piksel sahibliyi, rig və portable yoxlaması işləyir:
```sh
node sample/animation-anatomy-pro/native-animal-pilot.mjs output/native-animal-baseline --no-python
```

Çıxışda `*-controls-1x.png` / `*-controls-4x.png` (soldan sağa neytral, qoparılmış, silinmiş ayaq), `*-rest-rig-4x.png` (solda native rəsm, sağda eyni rəsm üzərində deklarativ sümük nöqtələri: mavi uzaq ayaq, narıncı yaxın ayaq, yaşıl gövdə/baş/quyruq), iki ayrıca redaktə oluna bilən diaqnostik `.spriteforge` layihəsi və `native-animal-anatomy-proof.json` var. Vizual qəbul hələ insan tərəfindən verilməlidir.
