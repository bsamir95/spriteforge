# Terrain Landscape — 5 tapşırıq

Baza 31f3caa, 352/352 test. 23 dekabr 09:37 Bakı: saxlanmış tam Git bundle-dan bərpa olundu. Yeni iş branch-i `work/terrain-landscape-pro`; main və yayımlanan versiya dəyişdirilmir.

1. Vahid orijinal kənd terrain xəritəsi: yaşayış/əkin sahələri üçün məntiqli kompozisiya; real, istifadə edilən resept və ixrac.
2. Ot, torpaq, çınqıl, daş keçidləri: seçilə bilən yeni art reviziyası, köhnə piksellər və maskalar qorunur.
3. Şərq və qərb rampaları: yüksək/aşağı hüceyrə əlaqəsi, həqiqi proyeksiya və graph, native sınaq.
4. Şəlalə: doğrulanmış hündürlük fərqi, mənbə və hövzə; təhlükəsiz animasiya və ixrac. Dəstəklənməyən topologiya rədd olunur.
5. Yüksək yollarda proyeksiya, rampa ilə təhlükəsiz əlaqə; qarışıq xəritə sınaqları.

Referanslar: Stardew Valley rəsmi media (https://www.stardewvalley.net/media/), SLYNYRD top-down tiles (https://www.slynyrd.com/blog/2023/3/26/pixelblog-43-top-down-tiles-part-2), Kenmi Cute Fantasy (https://kenmi-art.itch.io/cute-fantasy-rpg). Heç bir oyun asseti köçürülmür.

Qəbul: native 1× piksel nəticəsi, deterministic seed, legacy hash, qadağan edilmiş overlap, source recipe save/reopen, Godot real graph/animation, bütöv regresiya, yoxlanmış tam Git ehtiyat nüsxəsi. UI real istifadəçi sınağı hələlik təxirə salınıb. Nəticə referansla eyni keyfiyyətdə deyilsə bu açıq yazılır. Bu mərhələ bağlandıqdan sonra Reference Studio prioritetdir.

## İnteqrasiya nəticəsi

1. **Kənd ərazisi**: 24×20 hüceyrə (768×640 dünya, 768×712 proyeksiya) Riverbend resepti. Daş meydan, qıvrımlı yol, əkin şırımları, çınqıl giriş, çay/göl və körpü, yüksəklikdə üç istiqamətli rampa. Kəndin real terrain planıdır; tikililər/prop layer-ləri və tam gameplay bu nümunəyə daxil deyil.
2. **Material**: seçimli `materialArt:'landscape'`, eyni dünya koordinatlarında torpaq/çınqıl/daş birləşmələri; `t` şumlanmış torpaq ayrıca fırçadır. Köhnə variantların pikselləri dəyişməyib.
3. **Relyef**: şərq/qərb `lateralRamps`, yüksək yanaşma və bir səviyyə aşağı quru çıxış, perpendikulyar keçid bloklanır. Cənub rampası dəyişməyib. Redaktorda istiqamət seçimi əlavədir.
4. **Şəlalə**: vahid Terrain World reseptində seçimli cənub grid şəlaləsi, real 1/2 səviyyə enişi, su mənbəyi və aşağı hövzə, iki qorunan hüceyrə, altı animasiya kadrı. Art revision 2 axın/foam. Native Godot 4.8: 724 ms dövr (hədəf 720ms), 202 qraf addımı/41 bloklu kənar. Organic/lateral şəlalə hələ yox; bu ayrıca grid relief fixture-dir.
5. **Yüksək yol**: eyni səviyyəli organic görünən proyeksiya səthlərinə çəkilir. Cənub, şərq, qərb rampalarının üst/aşağı ucu açıq marker və təsdiqlənmiş son səth sahibi ilə birləşir. Uçurum/su/slope üzərinə daşma rədd olunur. Kənddə üç rampa, 1516 qraf addımı, 158 bloklanmış kənar, 448 körpü piksel addımı real Godot-da keçdi.

Vizual qiymət: yol bağlantıları aydınlaşıb, materiallar daha təbii, tarla funksional görünür; hələ Stardew Valley kimi canlı tikililərlə dolu dünya deyil. Relyef cənub üzlü proyeksiyadır, şəlalə grid şəkillidir, hərəkət qrafı sərbəst fizika deyil. Canlı UI/Phaser və real yeni istifadəçi sınağı bu mərhələdə aparılmayıb. Əvvəlki görünüşün exact hash-ləri xüsusi müstəqil testlə qorunur.

**Yekun 09:48 Bakı:** 26c8a6c kod snapshot-ı tam Git arxivindən təmiz klonda `SPRITEFORGE_TILESET_ROUTE_CHECK=1 node --test --test-concurrency=3 tests/*.test.js` ilə yoxlandı: **370/370**, 0 uğursuz, 0 buraxılmış. Kənd xəritəsinin native Godot su animasiyası 723 ms dövr ilə, eyni 1516/448/3 marşrut sınaqları ilə keçdi. Müstəqil vizual QA üç rampanın yol bağlantılarını və əkin sahəsinin oxunaqlılığını təsdiqlədi. Native 1× PNG, altı kadrlıq GIF və şəlalə A/B görüntüləri saxlandı. Növbəti mərhələ Reference Studio; yeni işə keçməzdən əvvəl bu nəticələr və tam Git ehtiyat nüsxəsi qorunur.
