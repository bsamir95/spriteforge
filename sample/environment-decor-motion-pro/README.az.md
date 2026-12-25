# Featherbank — canlı dekor üzrə orijinal native pilot
Məqsəd: mövcud SpriteForge alətləri ilə yeni, qeyri-standart ətraf mühit dekoru çəkmək, redaktə etmək və real oyun mühərriklərində yoxlamaq. Yeni generator, nüvə/API, xarici şəkil köçürməsi yoxdur. 3658d71 bazasında ayrıca checkout.

## Müxtəlif referansların tətbiqi
- [RHS feather grass](https://www.rhs.org.uk/plants/58857/stipa-tenuissima/details): uzun nazik saplar, yumşaq dənli başlıqlar və bükülən yarpaq silueti.
- [Butterfly Conservation – mavi kəpənəklər](https://butterfly-conservation.org/sites/default/files/2020-05/Blue%20butterflies.pdf): çəmənlikdə aşağı uçuş, rəng və ölçü fərqləri.
- [Slynyrd — Wind Effects](https://www.slynyrd.com/blog/2021/7/16/pixelblog-33-wind-effects): ümumi kompozisiyanı pozmadan lokal hərəkət dövrü. Referansların öz pikselləri, sprite-ları və rəng cədvəlləri köçürülməyib.

## Yaradılmış native material
| Asset | Ölçü | Kadr | Hərəkət |
|---|---|---|---|
| Tufted feather grass | 32×32 | 8 (5 unikal, 3 qayıdan faza) | Sabit köklər, yumşaq üst hissə |
| Little blue meadow butterfly | 16×16 | 8 unikal | Kiçik qanad dövrü və 3px qapalı lokal uçuş qövsü |
| Brass garden wind bell | 32×40 | 8 unikal | Sabit dirək/hook, hərəkətli asqı və bürünc zəng |

Bütün 24 kadr boş canvas-dan native SDK `draw.stroke` və `workflow.batch` ilə çəkilib; təkrar fazalar və duration ayrıca müəllif seçimi. Palitra Rustwater profilindəki 28 rəng daxilində, 1x native sıxlıq, alpha 0/255. Feather grass alt 3 sətir, wind bell-in x=0–12 dirək sahəsi bütün kadrlarda bit-exact. PNG, GIF, APNG, frame ZIP, sprite-sheet ZIP, native editable project saxlanır. PNG cels export təkrar importdan sonra tam eynidir.

## Scene workflow
1. Portable project import et, authored wetland tileset-i seç.
2. Scene Stage preview/save ilə 6 prop yerləşdir (2/asset), hər birinə explicit clip və phaseMs ver.
3. Manual blocked water cells dəyişmir; yeni decorative props collision yaratmır, bütün anchor-lar passable native cell-dədir.
4. 3658d71 ilkin sübutunda statik brush üçün iki real fail-closed məhdudiyyət: animated asset qəbul etmir (“Choose a static prop sprite up to 256×256”), animated props olan səhnəni dəlişmir (“Static prop brush does not support scenes containing animated decorative props”). Bu boşluq gizlədilmir. İlkin pilotda mühərrik dəyişdirilməyib. Sonrakı static-brush uyğunluq patch-i ayrıca test olunur; arxiv ilkin davranışın tarixi sübutudur.
5. Eyni scene Godot və Phaser export olunur, portable restore PNG exact.

## Test nəticəsi
- Godot 4.8 actual process: 160 avtomatik kadr, bütün 6 instansiya 8/8 native frame, dövr təkrarı; 145 boundary nümunəsi, 1830 native Texture2D RGBA/anchor/Y-sort yoxlaması.
- Phaser 4.0.0 Chromium: bütün 6 animasiya real update döngəsində 8/8 kadr və wrap; 132 dəqiq timeline boundary, 1494 animation/depth/anchor yoxlaması; 72 real canvas opaque RGBA pikseli, local-only requests, 0 page error.
- Python müstəqil Pillow proof: 24 native frame, palette/alpha/bounds/stable base, dəqiq duration, 48 engine frame occurrence PNG hashes və RGBAları native mənbə ilə eyni.
- Native original asset source və wetland atlas SHA-256 dəyişməyib. `scene/runtime-crops-4x.png`: faktiki Phaser canvas-dan nearest-neighbor crop və 1x görünüş. `scene/scene-native.png`: SDK source snapshot. Runtime snapshot phase fərqli ola bilər.
- Mövcud statik atlas keyfiyyəti, çay/sahil və fəsil dəyişməsi pilotun scope-u deyil.

**Bədii sərhəd:** çəmən toplası həddindən artıq həndəsi və iri, bürünc zəng və dirək sadə siluetli, boş palçıq səhnəsi dekoru tam inandırıcı yerləşdirmir. Kəpənək əvvəlki 24×24 kəpənəkdən nəzərəçarpacaq kiçikdir və təbii ölçüyə daha yaxındır. Bu bir native workflow və kontekst sınağıdır; premium və ya 8.5+ bal iddiası, avtomatik fauna AI, dinamik fiziki külək, səs, interaktiv dəyirman və ya pathfinding yoxdur. Qəsdən yeni alət əlavə edilmir.

Təkrar:
```sh
node scripts/environment-decor-motion-pro/author.js
CHROMIUM=/tmp/chromium GODOT=/usr/local/bin/godot node scripts/environment-decor-motion-pro/runtime.js
python scripts/environment-decor-motion-pro/native-qa.py
```

Əlavə runtime crop: `CHROMIUM=/tmp/chromium node scripts/environment-decor-motion-pro/capture.mjs` sonra Python proof. `scene/bank-actual-phaser-4x.apng` və `scene/bank-actual-phaser-4x.gif` eyni bankda üç dekor növünün 12 real Phaser canvas phase screenshot-undan (100ms nümunə, 1.2s) yaradılıb. Native PNG crop-un nearest-neighbor 4x versiyasıdır. Fərqli klip periodlarına görə bütöv səhnə seamless loop iddiası yoxdur; animasiya GIF sınağı səssizdir.

## Sonrakı static brush uyğunluğu
İlkin 3658d71 artefaktı toxunulmazdır. Sonrakı minimal core/UI patch blanket scene rejection-u aradan qaldırır: **statik asset fırçası** mövcud live decor olan scene-də işləyir, animated asset fırçanın üzvü kimi əvvəlki kimi reject olunur. Artıq scene-də olan clip, phase, anchor, mövqe, mənbə PNG və engine manifesti dəyişmir. Variety, carry/field məhdudiyyəti olduğu kimi qalır. Fırça real animasiya çəkmir; yalnız statik placement edir.

- 19/19 focused core, 6/6 engine adapter regression.
- EN1440 desktop drag və AZ390 touch: live decor placement/move/phase + static brush preview/save/Undo, source 14 frame unchanged.
- Yeni Featherbank scene-də original shore-stone brush read-only preview: 1 statik prop, mövcud 6 animated prop exact, preview PNG parity. Köhnə scene hash post-patch da eynidir. Real Godot/Phaser proof təkrar keçdi.
- `brush-compatibility/report.json` post-patch nəticə; iki UI screenshot. Tarixi `scene/runtime-proof.json`-dakı `animatedBrushRejection` ilkin base-in scene rejection-udur; yeni replay `animatedMemberOnLiveSceneRejection` adından istifadə edir və ayrıca positive static member probe saxlayır.
