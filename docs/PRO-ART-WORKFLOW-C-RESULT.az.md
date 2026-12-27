# SpriteForge — personajın vizual anatomiyası və yaradıcı iş axını, mərhələ C

**26 dekabr 2026.** Baza `8e5bfb175ef005c862a287de915a2efab52b5f31` (1049/1049), birləşdirilmiş kod `edc7d5b279088830a5d24ae028c5c69b6765b2e6`. Yeni branch `work/pro-art-workflow-c`. Məqsəd Samirin konkret tənqidi: insanın üzünü, qol-əl, boyun, ayaq, miqyas və ümumi bədii görünüşünü yaxşılaşdırmaq; mövcud alətlərlə gerçək yaradıcı iş; xırda piksel dəyişikliklərini irəliləyiş kimi təqdim etməmək. Hazır nəşr 0.6.0-rc.1 dəyişməyib.

## 1. İnsan personajı — real bədii inkişaf

Slynyrd [top-down character](https://www.slynyrd.com/blog/2019/10/21/pixelblog-22-top-down-character-sprites), [top-down animation](https://www.slynyrd.com/blog/2025/3/24/pixelblog-55-top-down-character-animation) və [Saint11 pixel art](https://saint11.art/blog/pixel-art-tutorials/) ümumi forma, proporsiya, siluet, perspektiv prinsipləri. Üçüncü tərəf art/kod köçürülməyib. Mövcud skeleton və rəsm alətləri ilə iki yeni original native master yaradılıb:

| Native art | Ölçü | Görünüş və nəticə | Müstəqil bədii qiymət |
|---|---|---|---:|
| Köhnə insan neutral | əvvəlki compact | Sərt üz, bağlı olmayan çiyin, yan gövdə çox dar, ayaq forması qeyri-təbii | 6.9 (daha köhnə) / 7.2 (əvvəlki rebuild) |
| Yeni compact | 32×32 canvas, 28 px görünən | 4 neutral view, baş-boyun, manjet→əl və daha balanslı siluet; native yeniden çəkilib, iri variantdan resize deyil | **7.5/10** |
| Yeni adult | 32×48 canvas, 40 px görünən | 4 neutral view; yetkin baş/boyun, ayrı qollar və əllər, bədən həcmi daha yaxşı; əlavə pixel budget var | **7.8/10** |
| Adult əl işarəsi | 7 non-loop frame | Frontal qol qaldırma/işarə; body/head/other arm/legs exact sabit | **7.5/10** |

Hər view 17 bones/16 editable layers (baş, saç, boyun, torso, upper/forearm, hand, leg/boot). Hazır parent/chain mexanizmləri qorunub; rest joint həmin art-a uyğun explicit qoyulub. Köhnə 36 source frame dəqiq saxlanıb. Adult 5 clips/11 frames real Godot4.8 + Phaser4 playback; compact 4 neutral atlas crop + portable/SDK exact. Python NumPy/OpenCV 15 native PNG alpha, 4-connectivity, geometry, rəng və GIF timing yoxlayıb. 20/20 legacy focus. Birləşdirilmiş checkout replay 4+7 adult və 4 compact view dəqiq keçdi.

**Səhnədə doğru miqyas:** Willow Market 1×: köhnə ~26px, compact28px, adult40px. Compact orta fiqur qapı/obyekt miqyasına daha uyğun görünür. Adult ayrı ölçü profili, default replacement deyil. Mövcud compact master staticdir; onun full walk/run/pickup/fishing/attack animasiyaları bu işdə hazır sayılmır. Qalıq bədii qüsur: compact ayaq/bot duruşu pilləli və bir az asimmetrik, yan ayaqlar üst-üstə, əlin ovuc/thumb həcmi kiçik, göz və üz ifadəsi sərt, kamera dərinliyi məhdud. Adult gesture qolu qaldıranda ovuc rigid, dirsək qutuvari. Heç biri 8.5 həddi deyil, reward yoxdur.

## 2. GPT ImageGen referansını SpriteForge-a yerləşdirmək

Samirin birbaşa tələbi ilə built-in GPT ImageGen iki orijinal transparent turntable ref yaratdı: eye-level yetkin və daha yığcam pixel-like alternative. Bunlar hazır native oyun sprite deyil. Actual source provenance və iki orijinal PNG qorunub (repo source-only proof). Grid inspect exact və approximate bütün 8 view üçün etibarlı lattice tapa bilmədi (abstention). Orijinal source cropları və reference.prepare vasitəsilə:

- Eye-level variant: 32×48 canvas, 18×44 ön/arxa və 10×44 yan.
- Compact: 24×32 canvas, 13×28 ön və 12×28 digər baxışlar.
- 8 editable neutral view portable reopen, native geometry/alpha sampled-native ilə 0 fərq. Source-shared 32-color namizəd mean OKLab×100 1.10–1.25; hazır Woodland locked RGB palette 5.70–7.43 və gözlə yanlış (sarı/narıncı dəri, bənövşəyi vest). Məcburi recolor bədii qəbul deyil.
- Real Willow Market 384×320, eyni tile32 və pixel density, eyni dayaq xətti y156. Köhnə native + compact AI-derived + tall AI-derived, 987/987 yerləşdirilən görünən piksel exact; kənarda 0. Source scene/style untouched. Tall qapı ölçüsünə uyğun deyil, compact daha münasibdir, lakin camera eye-level qalır. Müstəqil AI-derived compact 7.5, tall 7.2 (native original art deyil).
- Compact ön görünüşün bir görünən qolu manual iki-layer split və bone binding. 5 kadr 0/-10/-18/-10/0, neutral exact, torso unchanged, rotation bir raster pixel itkisi 246→245; hər frame single connected. 5/5 Godot/Phaser atlas/duration və portable exact (engine runtime playback deyil). Gesture bədii 7.2/10, kiçik qol işarəsi, tam əl yelləmə və ya universal rig deyil.
- 36/36 focused legacy tests. Root da birləşdirilmiş checkout-da compact 4 prepared PNG-lərin byte-exact replay və 5 kadr arm proof-u təsdiqlədi. Scene project editable .spriteforge ayrıca istifadəçiyə verildi.

Nəticə: GPT-dən gələn şəkli redaktə olunan native art kimi yerləşdirmək və görünən hissəni bağlamaq mümkündür. Mövcud flat rasterdən gizli qol/ayaqları, arxa tərəfi və dəqiq top-down perspektivini avtomatik çıxarmaq mümkünlüyü sübut edilmədi. External visual reference yol göstərir, native master və bədii redaktəni əvəz etmir.

## 3. Praktiki yeni iş axınları (generator əlavə edilmədən)

| İş | Real sınaq | Məhdudiyyət |
|---|---|---|
| Cross-asset raster reuse | Native 112×104 6 layer lodge-dan 22×23 window patch (484 visible piksel) 60×64 yeni native facade-ın editable detail layer-inə köçürüldü. 22 transparent hole, biri içində əvvəlki target piksel; başqa laylar/source/selection exact. Real EN1440/AZ390, overlap/stale/locked palette/protected reject, bir atomic Undo/Redo. 13/13 fokus; independent 255 alpha levels exact. | Same-project page-local clipboard, explicit X/Y; no system clipboard; target occupied pixels/linked/rig/vector/protected/masks guard; max100 rectangle atomic batch. Orijinal raster layer qorunur. |
| Semantic terrain motif stamp | Native 512×512, 16×16 grid, iki destination klik, 24 dəyişən xana; 5 disconnected component→1 58-cell road network; 256 canonical cells, 0 seam, atlas unchanged, compatible pin retained/invalid pruned, two linked scenes atomic Undo. 18/18 fokus, real EN/AZ browser, SDK/CLI/REST/compact MCP, real Godot TileMapLayer və Phaser runtime. | Grid motif structured roads üçün, 16×16 motif və 16 origins bound, UI review ≤512 map, transparent skip vs erase explicit. Scene art **6.6/10**: kvadrat/equal-width yol, təbii meşə yolu üçün əvvəlki curved terrainPath daha uyğundur. Yeni procedural art generator deyil. |

Mövcud tool-lar reusable workflow.batch/render.preview/canvas.read_region/canvas.write_region və tilemap.paint. Yeni MCP tool ID **0**; terrain.paint-də additive opt-in motif union, old numeric 0/1 exact; frozen schema/oracle qorunur. Cross-asset clipboard yalnız editor code və mövcud tools.

Müstəqil QA: motif final 8/8 (4 yeni + 4 frozen), əlavə duplicate/identical overlap/skip footprint/approved no-op/blocked/undo; cross-raster 2/2 + 255 alpha values independent. Birlikdə 10/10 focused və real EN1440/AZ390 hər iki workflow. Raw source/protection untouched. Premium art iddiası yoxdur.

## 4. Növbəti istiqamət (real ehtiyaca görə)

1. **Compact human hərəkət:** yeni 28px master-a ilk olaraq 4-direction walk/run; natural hip/knee/arm swing, baş/üz sabitliyi, əl-əşya əlaqəsi və native scene-də bədii QA. Yeni skelet və generator yaradılmamalıdır.
2. **Reference-to-native:** geometry/material-aware manual guide və reusable component bölgüsü, gizli ətraf avtomatik uydurulmasın. AI vizual daima editable insanın yaratdığı layer/rig iş axınına daxil edilməlidir.
3. **Tileset:** motif reuse struktur yol üçün; natural curved trails mövcuddur. Növbəti real böyük ehtiyac native animated tile müəllifliyi və actual Tiled/Godot/Phaser export, istifadəçiyə native frame-lərdən hazırlanması.
4. Real ilk istifadəçi, Windows/macOS/Edge, SQLite history delta testləri açıqdır. Versiya yalnız qəbul meyarı ilə. Məqsədimiz pulsuz, yerli, əl ilə və AI-assisted redaktə olunan alət kimi üstünlükdür; ödənişli redaktorları artıq keçmişik iddiasını vermirik.

Ətraflı sənədlər repo-dadır: `HUMAN-NATIVE-VISUAL-MASTER.az.md`, `REFERENCE-CHARACTER-FIT-PILOT.az.md`, `PRO-CROSS-ASSET-RASTER-REUSE.az.md`, `sample/terrain-motif-pro/README.az.md`.

## 5. Yekun inteqrasiya və paket yoxlaması

- Dəqiq `edc7d5b279088830a5d24ae028c5c69b6765b2e6` commitində optional Python və Chromium/tileset route aktiv tam `npm test`: **1055/1055**, 0 xəta, 0 skip, 0 cancelled, 479710.916 ms. Əvvəlki 1049 qorunub, altı yeni test daxil edilib.
- Təmiz source ZIP 15,846,550 B, 1893 files, SHA256 `fe604a43e88ef9bd418dd5bbaa167c5db81ade3b3907f391c4398892f83e40f2`: 17/17, actual MCP/Godot/Phaser scene export, exact repack.
- Runtime npm tarball 7,024,042 B packed, 12,551,221 B unpacked, 580 files: təmiz npm install, iki native sample, SDK/CLI/MCP/HTTP editor, Godot/Phaser packages, interactive Quick Start PASS.
- Sınaqlar Linux bulud mühitində həqiqi Chromium və Godot4.8/Phaser4 ilə icra edilib. Yeni Windows/macOS CI və müstəqil fiziki cihaz/real istifadəçi testləri hələ açıqdır. Version/push/main/release yoxdur.
