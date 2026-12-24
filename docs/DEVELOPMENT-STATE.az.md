# SpriteForge — inkişaf vəziyyəti və qərar jurnalı

Son audit: 2026-12-23. Bu sənəd bütün aktiv iş branch-lərinin vəziyyətini göstərir. Branch-in mövcudluğu onun main-ə birləşdirildiyi və ya release edildiyi demək deyil. Yeni tapşırıqdan əvvəl jurnal, mövcud kod və testlər yoxlanmalıdır.

## Məhsul məqsədi

SpriteForge müxtəlif oyunlar üçün redaktə edilən 2D pixel-art assetləri, animasiyalar, tayllar və səhnələr yaratmaq üçündür; yalnız Green Valley üçün deyil. Eyni native core UI, MCP, CLI və SDK vasitəsilə istifadə edilməlidir. Texniki testlər vizual qəbulun əvəzi deyil. Stardew Valley, Fields of Mistria və peşəkar asset paketləri keyfiyyət meyarıdır, onların pikselləri kopyalanmamalıdır.

## Branch xəritəsi (yoxlanmış commit-lər)

| Branch | Commit | Vəziyyət |
| --- | --- | --- |
| work/reference-vision-provider | 38bed13 | Vision-provider təklifi, review/geri qaytarma; canlı açarla yoxlanmayıb |
| work/terrain-pro-recovery | 31f3caa | Əvvəlki Terrain World: qıvrımlı yollar/çaylar, göl, körpü, altı kadr su animasiyası; 352 test əvvəlki hesabatda keçib |
| work/terrain-art-quality | 3ae4251 | Terrain Pro-nun sonrakı branch-i; şərq/qərb rampası və bədii keyfiyyət qəbul edilməyib; ayrıca saxlanılır |
| work/asset-production-pro | 41ff168 | Asset production əsasları |
| work/terrain-macro-pilot | d421ee8 | Native raster əyri yol, dəyişən en, editable konturlar, Scene Editor-a qədər sonrakı inteqrasiya |
| work/environment-production-pro | f559bde | Scene/path overlay, material variasiyaları və tile variant nəzarəti |
| work/environment-production-pilot12 | d458a95 | Woodland/prop və scene mərhələsi |
| work/environment-production-pilot13 | 0c8ec8c | Modular tikili və kənd pilotu |
| work/environment-production-pilot14 | 5d538a8 | Miqyas, grounding və daha yetkin tikili |
| work/environment-production-pilot15 | 88d114e | Footprint, dam və tikili konstruksiyası |
| work/drawing-engine-pilot16 | 517de24 | Native path, alpha-lock, shade ramp; 502 test |
| work/drawing-material-pilot17 | 57712d5 | Material mask/brush; 514 test |
| work/drawing-pro-pilot18 | f3c1dc1 | Editable contour, portable brush preset; 526 test |
| work/drawing-relief-pilot19 | 64b5b77 | Mask refinement, material relief, preset remap; 542 test |
| work/coherent-style-pilot20 | 1c9a6cb | Native style scene; texniki mənbə Pilot19 ilə eyni, Godot/Phaser sınağı. Vizual keyfiyyət 7.8/10 |
| work/pilot21-town-buildings | fdb7936 | 3 yeni fərqli editable tikili |
| work/pilot21-native-bridge | 2c31eff | Native taxta körpü və daşın uyğunlaşdırılmış variantı |
| work/pilot21-river | 93e823d | Statik Blob47 çay nümunəsi |
| work/pilot21-scene | 7ffaba3 | Mini Town fixture və runtime yoxlaması |
| work/mini-town-pilot21 | bc22397 | Birləşdirilmiş Pilot21; 5 tikili, 32 prop, 24×18 native xəritə. Godot/Phaser real keçid sınağı, 7.8/10 |
| work/development-ledger | bu sənədin commit-i | Aktiv davam nöqtəsi; funksional dəyişiklik deyil |

Əvvəlki Pilot19 tam 542/542 nəticəsinə istinad yalnız həmin istehsal kodu üçün doğrudur. Pilot20–21 dəyişiklikləri fixture və sənəddir; tam regresiya suite təkrar işləndirilməyib. Mini Town-da actual Godot və Phaser, portable reopen və deterministic PNG replay keçirilib. Phaser-də 87 yarı-şəffaf kölgə pikselində maksimum 1 kanal fərqi sənədləşdirilib.

## Təkrar edilməməli səhvlər

- **Çay:** 31f3caa/3ae4251-də ayrı qıvrımlı waterway mühərriki mövcuddur: core/waterway-*.js, core/terrain-world.js, public/terrain-world-panel.js və müvafiq testlər. Mini Town branch-i həmin mühərriki daxil etmir; sadə Blob47 çayı regresiyadır, yeni funksiyanı sıfırdan yazma. Köhnə branch-i müqayisə et, konfliktləri planla, əvvəl işləyən qıvrımlı sistemi uyğunlaşdır, müstəqil sınaq et. Köhnə rampaları kor-koranə köçürmə, bəyənilməyib.
- **Tikililər:** modular Building Constructor və generator saxlanılır. Samir pilot evlərin bədii üslubunu qəbul etmir; daha çox ev variantı hazırlamaq prioritet deyil. Generator nəticələri premium asset kimi təqdim olunmamalıdır.
- **Su:** kəskin pixel-art, əvvəlki dayaz/dərin sahil keçidləri qorunmalıdır. Süni parlaq diaqonal təkrarlar və boz bulanıq rampalar rədd edilib. Pilot21 su overlay namizədi buna görə seçilməyib.
- **Üslub:** eyni oyun piksel sıxlığı, perspektiv, işıq istiqaməti, material rampaları, prop və personaj miqyası. Məcburi ümumi palitra remap bütün bədii problemləri həll etmir. Kiçik detalların təsadüfi səs-küyə çevrilməsinə və təkrarlanan teksturalara yol vermə.
- **İnteqrasiya:** yeni işə başlamazdan əvvəl bütün müvafiq branch-ləri araşdır. Real fayl yoxdursa və ya branch farklıdırsa, əvvəlki funksiya yox sayılmamalıdır. Qorunan commit-lərin köhnə və yeni işlə əlaqəsi yoxlanmalıdır.
- **Vizual QA:** actual native 1× screenshot və müqayisə, obyektin silueti, perspektiv, rəng/kontrast, material oxunaqlığı; test sayı bədii bal deyil. 8.5/10 həqiqətən əldə edilməyibsə iddia etmə. Uğursuz namizədləri yenidən işləyib nəticəni dürüst bildirmək.
- **Git:** mərhələli commit, ayrı branch, push əvvəlində remote və local status yoxlanışı; force push, main merge və release yalnız ayrıca açıq icazə ilə. Mənbə və redaktə edilən səhnələr üçün yoxlanılmış şəxsi ehtiyat nüsxə; main və işləyən local layihəyə toxunma. Hər yeni mərhələdə bu jurnalı yenilə.

## Növbəti prioritet: Pixel Art Refinement Studio

PixelLab-in açıq sənədləri Pixelorama/Aseprite inteqrasiyasını, AI img generation, unzoom və rəng azaltma imkanlarını göstərir; onların xüsusi generativ modelinin daxili arxitekturasını bildiyimizi iddia etmirik. SpriteForge üçün API açarsız ilk vertikal axın:

1. Native grid diaqnostikası və **Unzoom**: həqiqi integer upscale aşkarla və bərpa et; qeyri-müəyyən mixel/qeyri-bərabər şəbəkədə confidence və marker ver, məcburi bərpa etmə. 1× native şəkillərə toxunma.
2. Adaptiv rəng azaltma: hədəf rəng sayı, seçilmiş layihə palitrası, material-aware remap və optional məhdud dithering. PNG alpha qorunsun; rəng itkiləri və preview müqayisəsi aydın olsun. Bütün seçilmiş animasiya kadrlarına ortaq palette; tile seam/pivot metadata qorunsun.
3. Anti-alias/mixel/izolyasiya olunmuş piksel diaqnostikası və kontrollu düzəliş, delta maskası, before/after, Undo, source saxlanır.
4. PNG/JPEG və xarici asset importundan eyni native editable nəticə; yeni və əvvəl görünməmiş prop/ev/bitki/character üzərində sınaq; şəffaf fon və material sərhədi.
5. UI/SDK/MCP/CLI eyni core, deterministic hash; actual native 1× və kit vizual qəbul. Mövcud reference.import, style.normalize, palette.replace_color, image.cleanup, kit edit və native path alətlərini təkrar yazma.
6. Sonra optional generative provider. Mövcud Vision provider yalnız analiz/təklifdir; bədii şəkil generasiya etmir. API açarı olmayan istifadəçi üçün lokal deterministic fallback qorunsun. Palitra/grid emalı generativ rəssamın əvəzi deyil.

Rəsmi texniki meyarlar: https://www.pixellab.ai/docs/tools/unzoom-pixelart ; https://www.pixellab.ai/docs/options/color ; https://api.pixellab.ai/v2/docs ; https://www.pixellab.ai/docs/introduction-pixelorama

## Mərhələ bağlananda yenilə

- Tarix, məqsəd, branch və commit.
- Əvvəlki hazır funksiya və onun reuse edilməsi.
- Nə dəyişdi / dəyişmədi və vizual sübut.
- Test komandası, həqiqi nəticə, yoxlanmayan hissələr.
- Qəbul edilməyən namizəd və səbəb.
- Sonrakı konkret iş və ehtiyat/remote vəziyyəti.


## 2026-12-23 — inteqrasiya mərhələsi

- Aktiv inteqrasiya branch-i: work/integration-20261223. 33a1544 (son asset production / Reference Studio) ilə 3ae4251 (köhnə Terrain World) birləşdirildi: 7957620. Altı konflikt hər iki funksiyanın saxlanması ilə həll edildi; qıvrımlı su və yeni Scene Editor ayrı workflow-lar kimi qalır, avtomatik eyni xəritə sisteminə çevrilmə iddiası yoxdur.
- 21 tarixi branch GitHub-da yoxlanılıb. Qıvrımlı çay, göl, körpü, altı kadr su animasiyası, relyef və yüksəklik funksiyaları inteqrasiyada saxlanılıb. Köhnə rampaların bədii keyfiyyəti hələ qəbul edilməyib.
- Müstəqil cloud inteqrasiya bazasında **621/621** tam regresiya, sıfır skip/fail. 10 köhnə SDK PNG/ZIP nümunəsi byte-identical; real Pilot21 layihəsinin native PNG-si, Godot 56/56 və Phaser 55/55 arxiv faylları eyni.
- Windows transport fixture cleanup xətaları həll olundu (SDK/MCP/SQLite əlaqələrini müvəqqəti qovluğu silməzdən əvvəl bağlama). 16/16 fokus test və əlavə 190/256 layihə palitrası sınağı keçdi. Layihə palitrasında 256 rəngə qədər icazə, atlasın 64 görünən rəng limiti dəyişmədi.
- Windows tam ikinci sınağında 622 test, 620 keçdi; iki uğursuzluq yalnız EPERM test müvəqqəti fayl təmizləmə mərhələsində idi. Son düzəlişlərdən sonra həmin assertion-ları saxlayan 14/14 fokus test keçdi. Bu, son ağacda təkrar tam suite deyil; bütün dəyişmiş davranışlar ayrıca sınaqdan keçdi.
- Terrain World actual Godot 4.8: 806 graph steps, 308 körpü addımı, 123 bloklanan keçid, 1 rampa; animasiya 6 kadr. Actual Phaser-də klaviatura hadisəsinin təkrar işlənməsi düzəldildi; orijinal checker bütün körpü/rampa/bloklama yoxlamalarından keçdi. Toolbar düymələrinin üst-üstə düşməsi aradan qaldırıldı; Terrain World pointer sınağı desktop və 390px, yeni Continuous Path AZ390 touch sınağı keçdi.
- Ayrı yeni istiqamət: Pixel Art Refinement Studio. İlk scope: dəqiq integer grid bərpası; hər namizəd açıq seçimlə, preview mənbəni dəyişmir. Bir neçə mümkün divisor və qeyri-müəyyən/noisy input üçün ehtiyatlı abstain. Adaptiv palette, shared frame palette və lossy mixel/AA refinement sonrakı mərhələlərdir. Ev generatoru qorunur, onun bədii nəticəsi qəbul edilməyib.


## Pixel Art Refinement — ilk işlək mərhələ

Main ae2dcf0 inteqrasiya və yoxlamaların təsdiqlənmiş commit-idir. Yeni work/pixel-art-refinement-grid branch-i main üzərindədir, ayrı sınaq xətti. Mərhələ 1 exact integer Unzoom: 34cabba/db8242f core və e156abf/0a42bfd/043e126 UI işi birləşdirilib. Son branch-də 9/9 fokus test, real EN1440/AZ390 browser və native araba 4×→72×51 RGBA exact sınağı keçdi. Rəng optimallaşdırması və approximate/mixel diaqnostikası növbəti işdir; generativ rəssamlıq iddiası yoxdur. Bax: docs/PIXEL-ART-REFINEMENT.az.md.

## Pixel Art Refinement — adaptiv palitra mərhələsi

Aktiv branch work/pixel-art-refinement-pro, baza 8bfe80e. Mərhələ 2: pixel_refinement.palette_preview/create_copy, perceptual medoid seçimi, pin və qorunan region, kilidli palitra, eyni kadrlar üzrə RGB xəritəsi, alpha/dimensions, gameplay metadata, explicit raster bake, preview fingerprint, bir Undo. Core və real desktop/AZ390 UI, SDK/CLI/MCP sınaqları. 4 real native held-out nümunə (herbalist, ağac, farmstead, daş cığır) üzrə pinli/pinsiz A/B; cığırın sərhəd rəngləri pinləndikdə 0 dəyişən edge pixel. Araba üçün sərt 8 rəng namizədi metal rəngini itirdiyinə görə bədii qəbul edilməyib. Əvvəlki grid recovery saxlanır. Növbəti: yalnız seçilmiş piksellər üçün diaqnostika və təmizləmə; məcburi avtomatik silmə yoxdur.

Mərhələ 2 fokus nəticəsi: node --test tests/adaptive-palette.test.js tests/refinement-palette-adversarial.test.js tests/pixel-grid-refinement.test.js tests/pixel-grid-tools.test.js — 17/17, sıfır fail/skip. Browser proof ayrıca EN1440/AZ390. Full regression yeni bütün mərhələlər bitdikdən sonra.

## Pixel Art Refinement — piksel diaqnostikası

Mərhələ 3: pixel_refinement.diagnostic_inspect/preview/create_copy. 9/9 normal core/SDK/CLI/compact lean MCP fokus sınağı; istifadəçi seçdiyi pikseli düzəldir, qeyri-müəyyən blend/mixel yalnız marker. Protected bağlı komponent, raw RGBA, portable reopen. Desktop/AZ390 browser pointer/tap, copy/Undo; herbalist orijinal 171 qorunan piksel, 2 kontrollu qüsur, ground truth RGBA tam bərpa. Real bədii qüsuru statistikadan avtomatik fərqləndirmək iddiası yoxdur. Növbəti lossy grid review.

## Pixel Art Refinement — nəzarətli təxmini şəbəkə

Mərhələ 4: pixel_refinement.approx_grid_inspect/preview/create_copy; ayrıca explicit lossy review, ölçülmüş RGBA/alpha/visibility fərqi; exact Unzoom davranışı dəyişmir. 15/15 dəqiq+təxmini fokus test, SDK/CLI/compact lean MCP, EN1440/AZ390 actual browser. Real authored herbalist 4× və 5 kontrollu qüsur: 58×57 native crop, orijinal RGBA/PNG ilə tam eyni. Təxmini analiz zəif və yüksək zədədə imtina edir. Növbəti yekun vertical workflow, cari native asset source rahatlığı və regression.

## Pixel Art Refinement — vertikal iş axını

Mərhələ 5: current static source seçimi, sourceAssetId/version bağlanmış reviewed fingerprint və static metadata-preserving copy. Normal 10/10 diagnostic plus 2/2 SDK iş axını/benchmark; EN1440/AZ390 current asset, fayla switch, pivot/anchor/collision, source və Undo sınağı. Actual Godot 4.8 native PNG/RGBA, 1:1 texture, pivot/collider translation və physics hit/clear; raw PNG metadata avtomatik bərpa edilmir, explicit crop translation. README, AZ README və roadmap mövcud alətləri təkrar etməmək üçün update, real fixture şəkilləri. Provider adapterləri əvvəlcədən mövcuddur; canlı açar/model yoxlanılmayıb. Yeni scope lokal deterministic Pixel Art Refinement, semantik generasiya və material/perspektiv reconstruction deyil. Main-ə merge/push/release yoxdur.

### Yekun yoxlamalar (2026-12-23)

Refinement production commit 502307a. Final focused suite (adaptive palette + diagnostic + exact/approx grid + workflow + provider fixture + browser route): **38/38 pass**, sıfır fail/skip. Tam Linux regresiya `SPRITEFORGE_TILESET_ROUTE_CHECK=1 CHROMIUM=/tmp/chromium node --test --test-concurrency=3 tests/*.test.js`: **658 test, 657 pass, 1 fail**. Köhnə Tileset Creator transport parity-də UND_ERR_SOCKET (HTTP socket other side closed). Kod/regression diff-də terrain renderer, testServer və əvvəlki test davranışı dəyişməyib; isolated əvvəlki test 1/1 keçdi. Synchronous CLI process ilə HTTP keep-alive intervalının üst-üstə düşməsi test harness səviyyəsində araşdırıldı; hər müstəqil REST request üçün `Connection: close` istifadə edilir, byte parity assertion-ları dəyişdirilməyib. Sonrakı fokus nəticəsi aşağıda qeyd olunur. Tam 658 suite final test-only düzəlişdən sonra yenidən çalışdırılmayıb.

Nəzarətli loopback sınağı event-loop blokundan sonra eyni UND_ERR_SOCKET müşahidə etdi; fresh origin-də hər request Connection: close ilə 4/4 HTTP200 və 3×7 s blok keçdi. `SPRITEFORGE_TILESET_ROUTE_CHECK=1 node --test tests/tileset-pilot.test.js` son test-only dəyişikliklə **4/4 pass**, sıfır fail/skip (20.6 s). Əvvəl uğursuz parity daxilində SDK/CLI/REST/MCP bütün PNG/ZIP assertion-ları keçdi. Beləliklə bütün 658 test ayrı və tam run üzrə əhatələnib; bir dəfədə yaşıl 658 iddia olunmur. 38/38 final focused, actual desktop/mobile, Godot headless native texel və collision runtime təsdiqlənib. Lokal refinement scope yekun; provider açarı ilə canlı sınaq və generativ art quality ayrıca, main/release/remote push yoxdur.

## Reference-to-Game Asset — ilk holdout və seqmentasiya

Baza b2487ef, ayrıca work/reference-to-game-asset. 91b6af1 dondurulmuş qaynaqlı real CC0/CC-BY holdout. Yeni seed-based rəqib hissə seqmentasiyası, optional exact per-part RGB restrictions, explicit weak evidence abstention, connected ownership; mövcud reviewed multi-layer extraction reuse. 10/10 yeni fokus test, actual EN1440/AZ390: real tree əvvəl 11 yanlış rəng, constrained 528/633, 0 cross-color, 105 residual. Bookcase undercoverage, manual reviewed mask fallback; rock tək material, Twemoji fərqli perspektiv rədd. Texniki source exact və bir Undo. Bax: docs/REFERENCE-TO-GAME-ASSET.az.md. Sonrakı full-tone adapt, scope-local fit və engine scene.

## Reference-to-Game Asset — tam tonlu material uyğunlaşdırması

d08ef2e seqmentasiya. Stage3 adapt_preview/apply 1–6 explicit named layer/material, ordered OKLab lightness modes, exact pins+outline, warnings collapsed/reversed contrast, palette membership/alpha/metadata/source non-destructive, reviewed copy+Undo. Core 4/4 + independent SDK/CLI/REST/MCP parity 1/1; actual EN1440/AZ390: 27 reversal pale bark rədd, dark absolute bark 0 reversals. Final native tree/rock Willow palette 100%, actual alpha and shape exact, role adjustment plus separate explicit #020202→#342a32 ink remap. Crawl 116→4 detail flatten rədd, adaptive24 preserves more original detail. Bookcase manual mask və style incomplete; fontan style-incompatible. QA fixture/source license+SHA+replay recipe saxlanır. Old reference proposal 5/5 retest after test-only HTTP close. Növbəti read-only profile fit və actual engine integration; generativ/perspektiv conversion iddiası yoxdur.

## Reference-to-Game Asset — fit göstəricisi

Stage3 195994b/b10dbad, Stage4 reference_style.fit read-only native bounds, RGB membership even unlocked, OKLab distance with cap, integer grid evidence, actor explicit frame ratio, source camera/light user-declared only. Actual 6/6 core+independent normal SDK/CLI/REST/MCP; EN1440/AZ390 3 sources ×2, no project writes. Willow original tree/rock palette 0%→reviewed 100%; tree visible height 27 = actor27 (sapling, not mature tree), fountain 419 partial alpha and explicit viewpoint mismatch, excluded. Crawl locked palette actual 4 RGB flattens detail, rejected. No bədii automatic score, no inferred perspective. See docs/REFERENCE-TO-GAME-ASSET.az.md.

## Reference-to-Game Asset — actual mixed scene

8222583 native project style fit. Willow Market source preserved, actual 384×320 native A/B, original 12+2 props, 120 32px terrain cells, same actor; two accepted external CC0 palette corrections. Godot4.8 headless actor/Y-sort/15 collision footprints/four world edges/canopy traversal. Phaser4 actual 122880 terrain pixels, focused actual 633+220 external prop pixel match and collision stop y209/x102. Portable reopen and Godot+Phaser native asset bytes exact. Review shows color cohesion improved but detail/silhouette remains simpler than mature authored assets. Bookcase/Crawl/fountain reject scene. Tracked scene manifest/SDK replay+focused runtime script, source licenses. Generative recognition/perspective conversion not verified, provider requires keys. Main/release/push not approved for this new branch.

Yekun affected reference/style/refinement/browser module route suite 169/169, 0 fail/skip (124.1s); independent actual external fit SDK/CLI/REST/MCP 1/1 ayrı; previous stale keep-alive harness fix retained, 5/5 material proposal and final broad green. New branch full all-module suite rerun deyil. README/AZ/roadmap updated, actual credited scene fixture and editable CC0 archives. All scoped local milestones completed; material semantic recognition/automatic perspective conversion/generative detail still not solved and no live key.

## Material & Shape Reconstruction Pro — real detal qoruma

Baza c480cab, ayrıca work/material-shape-reconstruction-pro. aa8ec53 freeze CC0 fontan, exact 318 masonry/345 qorunan digər opaque; native slate/stump holdout. b2a7404 optional detailPalette (5–12 existing approved ordered colors with four anchors), monotonic edge-aware. Four-tone exact old output; no new separate screen. Actual fountain 155/432 → 8/432 collapsed strong edges, Crawl prototype 188/521 → 53/521, actual EN1440/AZ390 173/436 → 38/436; bounded scope, no automatic artistic score. SDK/CLI/REST/MCP byte/fingerprint parity, old source/alpha, one-copy/Undo. Existing fırça ilə 25 əməliyyat, 64 masonry piksel changed, 0 outside, front isolated4 12→1. Auto de-dither (3 pixel) and relief (minor art effect) rejected, no new feature. Affected normal test 152/152, 0 fail/skip; actual browser two widths; portable replay script passed. See docs/MATERIAL-SHAPE-RECONSTRUCTION.az.md. No main/push/release.

Yekun material reconstruction: c836cd5 native fırça, su/ink explicit palette uyğunlaşdırması və üç native holdout (slate/stump/crate) unchanged review, evidence/replay. Fontan 11 palette rəngi, 0 outside, 211 water +134 ink; solğun ilk variant rədd, iki dəqiq swatch alternatı qəbul (kiçik ornament, premium deyil). Actual ayrı Willow scene, terrain 120 native cells, 13 props, original style/source exact; portable reopen, Godot4.8 generic runtime pass, Phaser4 663/663 exact fountain pixels, targeted collider stop y204 exact. Replay byte-identical. Dəqiq forma/perspektiv generativ rekonstruksiyası hələ həll edilməyib. No push/merge/release.

## Intelligent Reconstruction Pro — real material/işıq

Baza 2b21b20, work/intelligent-reconstruction-pro. 35dfbd2 native CC0 angel + exact 93 wing / 651 protected visible pixels. 67147cf: existing 4-tone, 8 native stroke, 16 changed, lower wing glints 13→0; shape/source/alpha exact; qismən reference-də 7 foreign rəng qalır. Existing shade-ramp two-face batch 33 daxili sərhəd qorudu, amma full object relight deyil; duplicate API rədd. Native lantern controlled flatten: automatic tone bərpa etmir, ridge sadə forma yaradır, manual 3-tone mövcud alət exact. Həqiqi 5-tone gap: authored native slate controlled compression, old 4-tone/detail 255/1113 exact, 0/572 strong edges. 4ae9a5c existing reference_style.adapt optional restore-ordered-contrast + explicit 3–12 same-count approved project tones, scoped narrow lightness evidence, insufficient/flat/noisy/broad refuse. Slate 1113/1113 & 572/572 exact GT, no new geometry inference; contrast span .028→.3914. Actual EN1440/AZ390, source/profile unchanged, reviewed copy/Undo; SDK/CLI/REST/compact lean MCP equality; 156/156 affected normal tests passed, 0 fail/skip. Real scene contrast A/B, 120 tiles/13 props, native 56×52, anchor [28,44], original asset collider preserved, integer contained scene footprint manually specified. Actual Godot 4.8 + Phaser4; 1536 opaque exact canvas & concrete collision y205, native alpha and scene replay exact. See docs/INTELLIGENT-RECONSTRUCTION-PRO.az.md. No main/push/release.

## Guided Shape Reconstruction Pro — native donor və görünən müstəvi

Baza ab33a61, work/guided-shape-reconstruction-pro. 40e2394/6a38321 exact frozen CC0 arch və native paired gate/window/asymmetric controls. 68043d6 strict reference_repair (explicit binary blank target, exact opaque donor context, min8 matches/2 RGB/20% support, no overwrite/clip/protect; no semantic guess). Arch 70/70, window90/90, gate45/45 exact GT; wrong donor/asymmetry/occupied/partial/protection mismatch reject. 6/6 focus, EN/AZ browser, SDK/CLI/REST/MCP parity, one copy/Undo/reopen. Stage2 reference_plane explicit visible upright opaque rectangle, 3 anchors, 80–100% width, constant height, bounded shear, exact native colors, rare/texel loss disclosed; source metadata preserved with manual review warning. Native plaque 432→396, 8/8 RGB, 0 hole, rare loss0. 7/7 focus, actual EN1440/AZ390. Additional window previews show lost muntin even with all colors; not accepted as final artwork. Gate real Godot4.8 108 terrain cells/19 reachable anchors+4 bounds; Phaser4 1632 opaque exact and both gate collision stops y167. Final affected 169/169 pass; full suite not rerun. docs/GUIDED-SHAPE-RECONSTRUCTION-PRO.az.md. No main/release. Continue structural feature-preserving projection.

## Dec24 — nazik struktur qoruması

7f520fd previous complete saved branch `work/reference-studio-pro-dec24` pushed to GitHub, remote exact SHA and main ae2dcf0 verified, MSI current checkout untouched. New work/reference-plane-structure-preserve. Actual old window width17 loses x32 central muntin; optional top-level preserveColumns native absolute X explicit pins, bounded deterministic monotonic DP minimizes legacy sample deviation. Mild retains x32 drops x33, strong retains x28/37, 115/115 pin texels, 7/7 RGB, native art meaningful; no default change, no semantic inference. Focused legacy/new 10/10 + independent 2/2 actual SDK/CLI/REST/MCP; UI EN1440/AZ390 actual pixel t23, invalid/consent/undo/source; original profile/metadata unchanged. No full repo rerun, no main merge/push for this new stage. See docs/GUIDED-SHAPE-RECONSTRUCTION-PRO.az.md.

## Dec24 — Reference Multiface Pro

Baza 6483c7a, work/reference-multiface-pro. 39ba1d2 freeze actual SDK authored wood v1/v2. 1434497 reference_multiface.preview/apply three explicit existing opaque rectangular faces, exact front/right width/height, bounded top, shared integer ownership, source unchanged, 3 editable layers/new one Undo; no inferred hidden surfaces/shading. V2 940 exact GT, 9,216 synthetic geometries 0 gaps/overlap; independent 658 tie oracle; wood and stone different geometry 556 pix, top 136/160 retained, 24 loss explicitly reported. EN1440/AZ390 real UI, SDK/CLI/REST/MCP parity, one copy/reopen, invalid conditions atomic. Actual Willow scene 120 native tiles/14 props, manual footprints/anchor, source/style/terrain exact; Phaser940/556 opaque exact + y207/y175 contacts, Godot4.8 headless native and 15 reachable anchor checks. Three external CC0 unseen SDK style-fit/regions, explicit human abstain (no three independently available flat face sources) not fake semantic recovery; raw misc_box trailing 12 bytes rejected, lossless canonical fallback exact RGBA. Explicit source-size fit button (not inference) saves 8/9 and 9/9 numeric values on wood/stone, actual UI/SDK equality, no source write. Docs/REFERENCE-MULTIFACE-PRO.az.md. Artwork blocky, premium and unknown 3D geometry not solved. No main/push/release.

## Dec24 — Reference Visible Surface Pro

Baza 7f081f5, yeni `work/reference-visible-surface-pro`. 8c3c864 explicit visible affine rectifier üç source integer anchor, 0.5–2× bound, half-open aperture, nearest eligible, source/loss mask, texel/color loss/ties, exact RGB, no hidden inference; ayrı editable Props bir Undo. Actual previous box 84/84 sağ +84/84 üst, yeni altar 90/90, müstəqil stone oracle 240/240, bütün rənglər saxlanıldı. Browser EN1440/AZ390, SDK/CLI/REST/lean MCP exact, 5×14 entire color loss reject. 3717c48 existing named material mask limiti 48→256 API, 16→256 UI, brush/relief 16 saxlanır. CC0 yeni mangrove 149 reviewed exact RGB/384 native pix, 4-pass→1, byte-identical mask, 0 foreign, guard/stale/257 reject. New sarcophagus nonplanar whole-face refusal, 7 colors/292 pixels exact. 3 yeni external holdout (altar, mangrove, sarcophagus) ayrıca, box əvvəlki kontrol. Mangrove Willow style 4/5 tones and warm alternate rejected visually; flat/purple trunk, collapsed detail. Sınaq sarkofaq 292 selected pixels 7 approved Willow RGB, 732 outside exact, 428/428 material strong edges preserved vs 86 collapsed four-tone, global 3 reversals; native warm palette softer, not global premium. No free geometry claim. Related Reference/Material/Native Contour 236/236 + independent 1/1 149-RGB transport parity actual SDK/CLI/REST/lean MCP, 0 skip/fail, no full suite or new real engine run. Evidence/docs REFERENCE-VISIBLE-SURFACE-PRO.az.md. No main/push/release.

## Dec24 — Material Reconstruction Pro, fixed contacts

Baza 87c0ce6, ayrıca `work/reference-material-contrast-pro`. dab4d1d existing `reference_style.adapt` opt-in `parts[0].preserveContacts:true`, same existing monotonic edge-aware DP, 1 detail part, strong fixed opaque contact sign/near-collapse constraint, internal regression refuse, default exact. Actual CC0 sarcophagus old 7 tone inadequate, same 8 approved Willow tones + old 4 material anchors default 3/122 fixed reversals, guarded 0/122, 428/428 internal strong edges, 292 edited/732 other native exact, 0 near-collapse; independent SDK/CLI/REST/lean MCP exact, EN1440/AZ390 same-ramp verified, 1 Undo. New organic native rock variant 14 contour points + 15 explicit material strokes; 134 changed, 59 new opaque, 634 old opaque exact, 0 outside, existing layers/pivot/anchor/collision unaffected. Replay/undo/portable; visual ledge plausible game-scale, enlarged cap seam retained. Mangrove abs/rel infeasible fixed contacts; farmstead relative guard prevents internal losses; brighter/repetitive roof visually rejected; native slate abs unchanged PNG. Actual rock-only Willow 384×320, 120 native cells, 13 props, same 32px actor A/B, Phaser768 opaque exact & physical stop y205.5, Godot4.8 headless 14 anchor+4 bound/canopy pass. 242/242 related regression, 0 fail/skip after independently updating new QA oracle. No full repository rerun. Evidence docs/MATERIAL-CONTRAST-PRO.az.md and sample/material-contrast-pro. No main/push/release. Reference Studio bounded phase complete; fully semantic unknown material/silhouette and automatic global lighting remain unproven. Recommend Character Animation Pro next rather than endless cosmetic changes.

## Dec24 — növbəti Workflow Simplification Pro planı

Samir mövcud UI/MCP seçim yükünü azaltmağı prioritetləşdirdi. Baza 6ce9df6, plan branch `work/workflow-simplification-plan`. Kod/register audit: Reference Studio 31/36 action, max 35 unique route; materialRegions duplicate labels; registry 369 full, 19 compact, JSON 897996/52034 bayt (token/latency deyil). system.search animation walk 0, repair shape yalnız tileset.preview. `docs/WORKFLOW-SIMPLIFICATION-PLAN.az.md` 5 mərhələli ölçülən iş planı. Heç bir implementasiya/push/merge/release bu planla edilməyib.

## Dec24 — Workflow Simplification Pro

Baza e9f24c2, `work/workflow-simplification-pro`. 5df336e existing `system.search` reviewed exact phrase aliases EN/AZ; no new tools/schema, 10 selected intent top3 1→10, all 369/19 ordered contract input/output/annotation/effects hash equality, old lexical exact/filter/pagination and SDK/CLI/REST/lean MCP. 20624ac Reference Studio 5 purpose stages, 3 contextual suggestions vs 31–36 actions; all 35 unique route keys unchanged, one duplicate materialRegions display alias consolidated not deleted. EN1440/AZ390 actual baseline before/after selected scroll content 1137→525 and 1953→575, no initial scrolling, 4/7 nav clicks same, 13 operation clicks and 14 API calls same, same exact PNG hash e5447f1d, source/version/Undo exact. 33/34 migrated browser checkers passed, 1 blocked missing historical Watermill oracle fixture (searched no fake); actual new UI flow passed. npm test full 727 pass, 0 fail, 1 optional skip, optional Tileset route separately 1/1 pass (728 executed pass combined). Actual local workflow A/B 8 executions: blank 17→6 requests, MCP responses 43107→19712 B and 1 vs12 Undo; reference 15→15 calls, payload 46955→36628 B, source unchanged exact native PNG, existing changedLayers avoids unnecessary inspect. No universal speed/token claim; blank MCP single observed B slower. Audit says no functional tool deletion justified; owner may decide later. See docs/WORKFLOW-SIMPLIFICATION-PRO.az.md and WORKFLOW-TOOL-AUDIT.az.md. No main/push/release.

## Dec24 — Character Animation Original Pro

Baza 030ca79 verified full bundle exact SHA-dan fresh cloud checkout restore; `work/character-animation-original-pro`. Four native original orchard worker 32x32, 18 editable layers/view, real 1x and previous Willow comparator; V2 side profile/hidden can. Existing skeleton reuse only motion, 4 directions x26 frames=104, idle4/walk8/run8/water6 16 clips, source/duplicate/reopen exact. Walk 24px/s 760ms, authored planted phases 3.84px→≤1e-8 frame-start joint drift, axial run 30.769 px/s 4→≈0; actual Phaser sampled max0.24px, Godot measured23.99963, not sole image tracking. Water actual can no liquid FX, compressed down/up leg poses; no premium claim. Existing 4-view palette variant 104 frames, 5930 edited, 520 target layer-frame mapping and 1352 unselected exact, source/rig/timing/can preserved. 6bc1c9c Scene opt-in walkSpeed (legacy Godot108, Phaser110) + anchorMode authored integer same cardinal anchor [16,29] actual vs legacy [16,30]; 64/64 prior Godot runtime configurations byte-equal; actual legacy player ZIP Godot71/71, Phaser70/70. Idle/walk repeated valid entries up to32, actual held separate QA right9/9 both engines, canonical untouched. Caption stale frame selector fixed. Actual EN1440/AZ390 native custom UI manual one-pixel cel/Undo and preview, controlled scene speed37.5 and authored anchor. Real Willow 120 native tiles,12 props, exact native 48 scene frames, 4/4 actual Godot/Phaser, well collision, 104 frames/16 clips generic Godot Run+Water playback (not scene mechanics). Independent source+104 native sprite/export/SDK CLI REST lean MCP parity. Related 85/85, 0 fail/skip, full suite not rerun. Evidence docs/CHARACTER-ANIMATION-ORIGINAL-PRO.az.md and sample/character-animation-original-pro. No main/push/release.

## Dec24 — kritik personaj vizual auditi (bədii qəbul yenidən açılır)

Samir konkret ayaq/çəkmə, şlyapa, qollar, rəng və çanta iradları göndərdi. Baza ab8f3d2, audit-only branch work/character-visual-audit. Göndərilən 4×4 board ardıcıl sheet yox, Walk frame2 original/variant və Water frame2 original/variant; əvvəl etiketsiz təqdimat səhvi. Actual 104 composite exact per-layer ownership; 0 both-boots absent, 3 frame one boot occluded (down walk4, up walk1/5), 82 frame both thigh visible0; Walk frame2 down/up shin visible 2px; static source thigh visible0, art/occlusion/rig pose defect. 24 frame one glove occluded, left water3/4 4-neighbor can fragments 2+1px, no 8-neighbor isolated components; down Water3–5 backpack fully occluded by can. Left actual direction correct but side hat/head asymmetric. Actual PNG labels/neutral background and 4×8 Walk board, summary and replay in sample/character-visual-audit. Previous visual 7.5 too high, re-rated subjective 5.7; production art not accepted, prior 0.24px contact and 85 tests valid tech evidence only. Docs/CHARACTER-VISUAL-CRITICAL-AUDIT.az.md records fix order, no code/art changes or push/merge/release. Next only if user requests: anatomical proportions + single pilot gait art correction (not new clips or generic feature).

## Dec24 — Character Anatomy & Walk Pro, 1–2-ci mərhələlər

Baza bf31ba1, ayrıca `work/character-anatomy-walk-pro`. Əvvəlki `work/character-animation-original-pro` ab8f3d2 və `work/character-visual-audit` bf31ba1 toxunulmaz; hər iki bundle SHA256 və git bundle verify keçdi. 4×32 native V3 dörd neytral görünüş, 18 redaktə olunan eyni adlı lay, daha qısa tunic, bud/baldır/çəkmə və yaxın qollar. Independent `qa/neutral-check.mjs`: köhnə V2 bütün layları və composite eyni, ön/arxa bud görünən 0→16 piksel (iki bud cəmi), yan 0→8/7; ön/arxa çəkmə 15+15→17+17, yan 0+17/15→19+19. Sağ/sol Face/Hair/Hood piksel-piksel güzgü; 4/4 exact layer composite. Neytral V3 subyektiv 7.5/10; kadr animasiyası hələ təsdiqlənməyib. Orijinal native 1×/4× və etiketli müqayisə sample/character-anatomy-walk-pro, ayrı işlək art archive. Sonrakı explicit per-frame gait və aksesuarlar. Main, push, release yoxdur.
