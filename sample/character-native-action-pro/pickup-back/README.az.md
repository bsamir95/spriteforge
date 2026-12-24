# Arxa istiqamətdə yerdən götürmə və yerə qoyma — eksperimental pilot

Bu, 32×32 native arxa (`up`) istiqamətli mövcud personajın dublikatında iki qeyri-dövri klipdir. Mövcud 8 istiqamətli mənbə və əvvəlki 9 kadrın hər birinin piksel nəticəsi saxlanılıb. `replay.mjs` həqiqi SpriteForge Engine əməliyyatları vasitəsilə 7 götürmə, 5 yerə qoyma kadrını, iki əl və iki ayaq IK zəncirini, ayrıca 9×6 yeşik layını və kadr hadisələrini yaradır. Şəkil kompozitinin çevrilməsi yoxdur. Yeşik yerdə ayaq xəttindən qabaqda yerləşdirilib; götürülmədən əvvəl və buraxıldıqdan sonra yerdəki maskası eynidir. Arxa görünüşdə qutu və qabağa uzanan əllər bədəndən arxada qalır. Qutu 2 px ekranda sola yerləşdirilib, personaj yalnız əyilmə və qaldırma zamanı balans üçün azca yan çəkilir. Bu, ayrıca müəllifləndirilmiş proyeksiyadır, 3D həqiqətin sübutu deyil.

## Doğrulanmış texniki nəticə

- `floor-pickup.spriteforge`: asset `e8829d8b-9b8`; SHA256 `3d23aecdcd1110ab5517d248e7c432898606b15ca65eea54463230765a2b3158`.
- 21 kadr (köhnə 9 + yeni 12), 4 klip; 357 ayrı native lay renderi və portativ açılış, generic Godot/Phaser atlas eyniliyi yoxlanıb. Hər iki faktiki mühərrikdə (Godot AnimatedSprite2D, Phaser brauzer) 4 klip / 21 kadr generik animasiya playback sınağı keçdi. Bu, səhnədə obyekt fizikasının və istifadəçi girişinin yoxlanması demək deyil.
- 14/14 izolə edilmiş əl–yeşik təması və dəqiq qutuya nisbətən tutuş koordinatları. 24 izolə çəkmə maskası sabitdir.
- Proyeksiya zəncirinin maksimum uzunluq fərqi 2.22×10⁻¹⁵, IK həlli xətası 5.024×10⁻¹⁵. Yeni gövdə komponentinin ayrılması və kanvasdan kənara nümunə yoxdur.
- `independent-check.mjs` portativi yenidən açır, mənbə strukturunu, köhnə kompozitləri, sümükləri, ayaq maskalarını, qutu layını, klip PNG/metadata-nı və lay dərinliyini müstəqil yoxlayır.

## Vizual qəbul — keçməyib

Fiziki lay örtülməsi doğrudur, amma eyni ölçülü yeşiyin yalnız 5/14 tutulmuş əl təması real kompozitdə görünür; 2/12 kadrda yeşik tam örtülür. 3 tutulmamış görünən piksel qonşuluğu həqiqi tutuş deyil (çünki əllər və qutu proyeksiyada örtüşə bilər); bu, şüurlu şəkildə gizlədilməyib. `pickup-occlusion-diagnostic-4x.png` / `putdown-occlusion-diagnostic-4x.png` aşağı hissədə yalnız real Engine-də render edilmiş qutu layıdır, gameplay kompoziti deyil.

Tam ortalanmış 9×6 ilkin variant (9/12 tam örtülü, görünən təmas 0/14) rədd edilib. 13×8 variant da predmetin oxunaqlılığını yetərincə yaxşılaşdırmadı. `wide-crate-experimental-4x.png` yalnız 17×8 iri qutu ilə rədd edilmiş müqayisə şəklidir: əvvəlki götürmə kliplərinin obyekt ölçüsü ilə uyğun deyil, canonical paketə daxil edilmir. Son 9×6 variantda da əşya oyun miqyasında aydın oxunmadığından bu pilot eksperimental sübutdur, yekun professional animasiya deyil.

Real həll növbəti mərhələdə obyektin ayrı səhnə entity-si olması, təbii ekran dərinliyi və bütün istiqamətlərdə eyni ölçülü obyektə uyğun həqiqi tutuş bağlanması, yaxud əvvəlcədən aydın gameplay göstəricisi ilə qarşılıqlı əlaqə qurmaqdır. Qutunu zorla personajın üstündə çəkmək perspektiv pozuntusudur və tətbiq edilməyib. Qutu fizikasının və daşıma klipinin runtime icrası bu pilotda yoxdur.
