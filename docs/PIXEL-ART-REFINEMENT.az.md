# Pixel Art Refinement Studio — mərhələ 1: Unzoom

Məqsəd: kənardan gələn dəqiq tamölçülü nearest-neighbor böyüdülmüş piksel-artın orijinal native torunu bərpa etmək, yeni bədii təsvir yaratmaq deyil.

## Hazır olan iş

Reference Studio → Recover native pixel grid. PNG və JPEG faylı analiz edilir. 2×–16× tamölçülü kvadrat tor namizədləri, hər oxda phase, crop, görünən piksel və rəng sayı göstərilir. Bir neçə dəqiq miqyas mümkündürsə seçimi istifadəçi etməlidir. Heç biri avtomatik seçilmir. Əsaslı şəbəkə dəlili yoxdursa (foto/JPEG sıxışdırması, qarışıq ölçü, səs-küy), əməliyyat imtina edir, orijinala toxunmur.

Dəqiq vahid rəngli RGBA blokları geri bərpa edilir. Yalnız şəffaf padding kəsilə bilər. Yarı-şəffaf vahid bloklar olduğu kimi saxlanılır. Bu hələ perceptual lossy unzoom, semantik rəsm və ya palitra kvantlaşdırması deyil. Preview və reviewed fingerprint dəqiq source + lattice + layihə revision-u bağlayır; stale preview qəbul olunmur. Nəticə ayrıca yeni editable asset-dir, bir Undo. Mənbə fayl dəyişmir, rəng snapping tətbiq edilmir.

## Həqiqətən sınaqdan keçdi

- 9/9 son Windows fokus test: 5 core, 3 public API/transport, 1 statik browser route.
- İki asimmetrik shape × NN2/3/4/5/8/12, şəffaf padding və off-grid phase, opaque crop rəddi, qarışıq grid/partial alpha, native JPEG və səs-küy; exact RGBA.
- SDK, CLI və compact/lean MCP eyni native PNG, bir image cavabı; review, stale/invalid seçim, Undo/Redo və portable reopen.
- Actual Edge desktop 1440 və Azərbaycan dilində 390. Mənbə və nəticə üçün ayrıca zoom, explicit radio seçimi, preview read-only, bir revision editable copy, Undo, etibarsız gradient abstain.
- Real SpriteForge Pilot18 araba: 307×245 input (4× nearest-neighbor və qeyri-bərabər şəffaf padding), native crop 72×51 qaytarıldı. 4×/2× harmonic namizədlər, 4× açıq seçildi. Əsl cropped native RGBA ilə tam eyni. Source 1× və result 4× ekranda eyni vizual piksel ölçüsüdür.

## Planın qalan mərhələləri

1. Grid recovery hazırdır (dəqiq, itkisiz subset). Approximate şəkillər üçün confidence, residual maskaları və əl ilə crop/phase review sonrakı iş.
2. Adaptiv rəng azaltma, perceptual distance və pin edilən accent rənglər; material rollarını və alpha-nı qoruma, bütün animasiya kadrları üçün vahid palitra. Dithering default söndürülür. Bütün kadrlar üçün total unique RGB ≤ N; project locked palette uyğunluğu, preview delta.
3. Qarışıq tor/mixel, alpha anti-alias, şübhəli opaque edge blend və 4/8-neighbor isolated pixel diaqnostikası. Heç bir piksel sırf statistik şübhəyə görə avtomatik silinməməlidir.
4. Reversible import/refinement, originalı qoruyan edited copy; sprite-sheet frame alignment, pivot, timing, collision metadata. Mənbə yoxlaması və bir Undo.
5. Real, əvvəl görülməmiş assetlər, actual native 1× vizual baxış, UI/MCP/SDK/CLI parity və performans ölçmələri. Texniki bərpa peşəkar keyfiyyətli art generasiya etməklə eyni şey deyil.
6. Optional generative provider ayrıca mərhələ; istifadəçi API açarı olmadan lokal deterministic alətləri işlədə bilməlidir. Mövcud ev generatorunu qorumaq, daha çox şablon ev çəkməmək.

Referans: https://www.pixellab.ai/docs/tools/unzoom-pixelart ; https://www.pixellab.ai/docs/options/color

## Mərhələ 2 — adaptiv vahid palitra

Reference Studio → Adaptive shared palette. Aktiv standalone raster asset və seçilən bütün kadrların kompozit RGBA-sı üzərində deterministik OKLab medoid seçimi. 2–64 rəng, eyni RGB bütün kadrlar üçün eyni nəticə; təkrar kadrlar histogramı ağırlaşdırmır. Açıq seçilən pin rənglər və qorunan regionun görünən rəngləri dəyişmir. Kilidli layihə palitrası yalnız icazəli rənglərə xəritələnir. 256×256 aktiv canvas, 4 MP frame işi, 8192 müxtəlif görünən RGB sərhədi; həddi keçərsə açıq imtina. Alpha kanalı, ölçü və geometriya qorunur; tam şəffaf RGB canonical edilir. Dithering yoxdur. Yeni rəng rampı, avtomatik material tanıma və üslub generasiyası iddiası yoxdur.

Preview dəyişmiş rəng və piksel sayı, mean/P95/max OKLab×100, rəng xəritəsinin ən çox dəyişən 16 sətrini və eyni zoom-da A/B göstərir. Preview layihəyə yazmır. Reviewed fingerprint+revision, bir Undo ilə ayrıca editable raster copy; animation/layer/rig bake açıq qəbul tələb edir, orijinal rig toxunulmur. Kadr duration, tag/event/SFX, clip order, anchor/pivot, collision, nine-slice və resolved gameplay boxes/sockets qorunur. Linked tileset/scene/directional set/parametric construction bu alətdə düzəldilmir.

Vizual QA: 4 əvvəlcədən seçilmiş native nümunə × 2 variant (pinli/pinsiz). Herbalist 27→20, farmstead 30→22, ağac 16→12, daş cığır 9→7; bütün alpha və canvas ölçüləri eyni. Daş cığırda pinsiz 2 sərhəd pikseli dəyişdi, altı sərhəd rəngi pinləndikdə 0; bu, single tile yoxlamasıdır, autotile atlas uyğunluğu iddiası deyil. Həddən aşağı palitra bədii keyfiyyəti pisləşdirə bilər: araba 20→8 sınağında metal təkərdə soyuq ton itdi; bu variant vizual qəbul edilməyib. Əldə edilən alət gücləndirilmiş istifadəçi nəzarətidir, sırf rəng azaltma bədii keyfiyyət balı deyil. Real desktop 1440 / AZ390 brauzer: araba A/B və 6 kadr campfire vahid palitra, source və layihə palitrası toxunulmaz, copy/undo və native kadr render təsdiqlənib.

## Mərhələ 3 — native piksel diaqnostikası və seçilmiş təmizləmə

Reference Studio → Inspect pixel defects. Dəqiq yarı-şəffaf RGBA piksel sayı, 4/8-qonşulu kiçik komponent, qarışıq tor və mümkün opaque blend işarələri ayrı göstərilir. Son ikisi evristikdir, bədii səhv barədə sübut deyil. Blended/mixel marker avtomatik silmə əməliyyatı deyil; 4-qonşulu test əl ilə görünüş üçün ayrıca saxlanılır, çünki diaqonal xətt yanlış izolyasiya oluna bilər. Yalnız explicit seçilmiş native indekslərə remove-partial, make-opaque, remove-isolated (8-connected) tətbiq edilir. Qorunan piksel olan kiçik 8-bağlantılı komponent izolə təmizləmədən bütöv çıxarılır. Digər piksel RGBA, o cümlədən şəffaf RGB, raw raster-də dəyişmir. Əməliyyat atomikdir, fingerprint və version sonrasında ayrıca editable copy və bir Undo. MCP default 256 namizəd/kateqoriya, UI 4096-ya qədər tələb edə bilir, saylar tamdır.

Müstəqil normal qeydiyyatlı 9/9 fokus sınaq (node --test tests/pixel-refinement-diagnostics.test.js tests/pixel-diagnostic-tools.test.js), SDK/CLI/compact lean MCP same PNG, eyni native layer və portable reopen. EN1440 və AZ390 browser real authored cart-a açıq süni sınaq qüsurları əlavə edilir; pointer/tap ilə yalnız seçilən speck silinir, qorunan shadow və qalan speck saxlanılır. Herbalist ikinci real sınaq: 165 orijinal yarı-şəffaf kölgə + 5 diaqonal pestle pikseli + 1 highlight qorundu. İki süni qüsur ayrıca seçilib təmizləndi, ground truth RGBA tam bərpa edildi. Bu kontrollu sınaqdır; arbitrary AI şəkillərində hansı detalın istənilən olduğunu alət özü bilmir.

## Mərhələ 4 — nəzarətli təxmini şəbəkə bərpası

Reference Studio → Review approximate pixel grid. Dəqiq Unzoom-dan ayrı alət; 2–16 tam şəbəkə və hər oxun phase namizədləri üçün çəkili RGBA keçid uyğunluğu, fərqli keçid koordinatlarının yetərli sayı, lokal sahələr və blokun sərt çoxluğu. Evristik confidence ehtimal deyil. Hər iki oxda ≥0.91 çəkili və güclü uyğunluq, yetərli lokal quadrant uyğunluğu, çoxluq hər blokda, görünən RGBA dəyişmə ≤8%, alpha dəyişmə ≤3%; dəqiq şəbəkə varsa dəqiq alətə yönləndirilir. Flat, ziddiyyətli/mixed grid, opaque crop, çox səs-küylü və qeyri-müəyyən source fail-closed. Harmonik alternativlər istifadəçi tərəfindən seçilir; source crop, eyni fiziki miqyaslı A/B, native 1×, RGBA/alpha/visibility dəyişmə və max kanal fərqi. Loss acknowledgement + fingerprint + project version; ayrıca editable draft bir Undo, palitraya məcbur edilmir.

Native herbalist: orijinal PNG nearest 4× böyüdülüb, asimmetrik şəffaf padding, 5 açıq nəzarətli süni RGBA qüsuru. 4× və 2× mümkün namizədlər; 4× əl ilə seçilir. Giriş 291×261, crop x29 y23 232×228, nəticə 58×57; 5/41552 görünən piksel (.012%), alpha 2, visibility 0, native RGBA orijinal kəsimlə tam eyni. Normal SDK preview/read-only, explicit loss, copy və Undo. 15/15 dəqiq+təxmini fokus core və normal SDK/CLI/compact lean MCP, real EN1440/AZ390 browser. Bu alət modellə yenidən çəkmir, arbitrary AI resize və antialias şəkillərini avtomatik bərpa etdiyini iddia etmir.

![Herbalist: orijinal, 20 rəng və pinlə qorunan 20 rəng müqayisəsi](images/native/refinement-palette-proof.png)

## Mərhələ 5 — bağlı iş axını, native asset və mühərrik sınağı

Bütöv iş axını: PNG/JPEG dəqiq və ya təxmini grid review → editable draft → diaqnostikada **Use current native asset** (yenidən fayl yükləmədən) → seçilmiş təmizləmə → vahid palitra → reusable PNG/JSON və editable asset/project ixracı. Cari asset üçün yalnız müstəqil birqatlı statik raster (mask, linked geometry və animasiya yox) qəbul edilir; source PNG current rendered və raw RGBA ilə tam uyğun olmalıdır. Pivot, anchor, collision, nine-slice, pixel/world/tile scale, perspektiv, style, license, static frame timing/tag/event/SFX və resolved gameplay sockets/boxes saxlanır. Source asset ID/version fingerprint-ə bağlanır. Fayl rejimi metadata icad etmir. UI EN1440/AZ390 cari asset → fayl dəyişimi, reviewed copy və Undo keçdi. 10/10 normal diagnostic tests və 2/2 SDK end-to-end/benchmark sınağı.

Actual Herbalist authored arxivindən 72×64 → 58×57 crop, dəqiq/təxmini grid bərpası, real 165 yarı-şəffaf kölgə qorunur, bir süni qüsur seçilib silinir, 27→20 rəng üç exact pin; 99 rəng pikseli dəyişir. Native son RGBA SHA `e88c19ac1e02d1f8a477feba99ecebe8fe66004e376df3a1d8c4a362712900f1`. PNG/JSON, reusable pack, editable ZIP və portable project reopen eyni nəticə. PNG artıq gameplay metadata daşımadığı üçün orijinal (35,59) pivot və (13,46,43,13) collision crop origin (7,5) ilə açıq köçürülür, (28,54) və (6,41,43,13); avtomatik metadata tanıma iddiası deyil.

Actual Godot 4.8 headless: 2 asset paketindən PNG/RGBA SHA, native texture 1:1 və nearest, pivot və collider nisbi mövqeyi (-22,-13,43,13) eyni, hər iki bədənə faktiki PhysicsRay hit, alt keçid açıq. Framebuffer görüntüsü deyil, real headless runtime sınağıdır. Təkrar icra:
```sh
node scripts/check-pixel-refinement-engine.js . output/refinement-engine-proof
godot --headless --path scripts/refinement-godot-project --script verify.gd -- /absolute/path/to/output/refinement-engine-proof/pack
```

Vision/generative provider: mövcud `provider.list`, `image.generate` (OpenAI/Images API/ComfyUI), reference_vision provider və review alətləri qorunur; yeni daxilolma üçün API açarı lazım deyil. İşləyən provider adapterləri yenidən yazılmayıb. Canlı model hesabı/API açarı ilə sınaq bu mərhələdə aparılmayıb. Pixel grid/palitra/selektiv təmizləmə arbitrary AI olunmuş şəkilləri peşəkar pixel-art kimi yenidən çəkmir. Güclü semantik/shape/perspective reconstruction və model fine-tuning ayrıca araşdırmadır.

Əlavə dəyişdirilməmiş native holdout diaqnostikası: ağac 4, herbalist 2, farmstead 5 mümkün opaque-blend mark, daş cığır 0; bütün 4 grid statusu abstain, mixel/izolə 8 sıfır. Herbalist-in 165 yarı şəffaf pikseli orijinal kölgədir. Heç bir mark avtomatik bədii qüsur kimi qəbul edilməyib; marker sadəcə insana yoxlama sahəsi göstərir.

Yekun regresiya: 38/38 final focused. Tam Linux 658 testdə 657 pass və bir köhnə HTTP socket close test infrastrukturu xətası; isolated əvvəlki transport testi 1/1 keçdi. Test harness keep-alive reuse qarşısı alınandan sonra normal tileset file 4/4 keçdi. Tam suite final test-only düzəlişdən sonra təkrar edilməyib. Bu, yalnız sınaqlar üzrə texniki qəbul, bədii “premium” balı və ya live AI provider təsdiqi deyil.

## H — açıq seçilən düzbucaqlı piksel toru

**İstifadə:** Reference Studio → Recover native pixel grid → lazım gələrsə «X/Y istiqamətlərində dartılmış piksel torlarını yoxla». Default kvadrat yoxlaması dəyişməyib. Məsələn, mənbə ixracında X üzrə 3×, Y üzrə 2× nearest böyütmə tətbiq edilibsə, əvvəlki kvadrat axtarış düzgün nisbətli nəticə verə bilmirdi. Yeni opt-in hər oxda 2–16 tamədəd miqyas namizədlərini yoxlayır, eyni rəngli RGBA blokları və bütün girişin dəqiq yenidən genişləndirilməsini təsdiqləyir; hər iki oxda ən azı 3 müxtəlif keçid koordinatı lazımdır. Kvadrat və harmonik alternativlər gizlədilmir, heç biri avtomatik seçilmir.

CLI, MCP, SDK: mövcud `pixel_refinement.grid_inspect`-ə `{data,includeRectangular:true}` verin. Namizəddə `scale` üfüqi X miqyası, varsa `scaleY` fərqli şaquli Y miqyasıdır. Kvadrat namizəddə `scaleY` yoxdur. Qaytarılan namizədi bütöv şəkildə `grid_preview`-ə cari `expectedVersion` ilə ötürün; sonra həmin namizəd, version və preview fingerprint ilə `grid_create_copy`. Yeni alət ID-si və yeni asılılıq yoxdur.

Bu, yalnız **bütün rasterdə eyni düzbucaqlı tam blokların mövcudluğunun** dəqiq sübutudur, müəllifin nəzərdə tutduğu dünya ölçüsü, kamera, fiziki proporsiya və ya orijinal miqyasının semantik tanınması deyil. Yerli qarışıq miqyas, qırıq blok, bir oxlu və ya səs-küylü təsvir imtina edir; bir piksel belə təxmin edilmir. Mənbə rəngləri, alpha və palitra dəyişdirilmir; nəticədə nativ kvadrat piksel və 1px pixelScale saxlanır.

[İki yeni orijinal native test və sınaq sübutu](../sample/pro-reference-intelligence-h/grid/README.az.md).
