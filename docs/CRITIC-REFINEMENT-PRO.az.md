# Critic-Guided Refinement Pro — 25 dekabr

Baza: GitHub `work/native-asset-quality-pro`, `fc8409d` (853 regression, 852 pass, 1 optional skip ayrıca 4/4, 0 fail). Yeni branch `work/critic-refinement-pro`. Main dəyişmir, push yalnız ayrıca razılıqla. Məqsəd sadəcə reviewer balı yox, düzgün qüsur → təhlükəsiz düzəliş → nəzarətli müqayisə → imtina/rollback.

## Mərhələlər və qəbul

1. Strukturlaşdırılmış critic feedback və bounded correction loop; real SDK preview/copy/Undo, source immutability, texniki risklərə qapı, art score ayrı. Maksimum 5 cəhd.
2. Mövcud prop fırçası ilə deterministik scene grammar: məqsədli zonalar, boşluq, minimal məsafə, yol/collision/spawn qoruması, native oyun miqyasında A/B. Yeni brush engine reimplement edilməsin.
3. Mövcud OKLab rəng nüvəsini istifadə edərək material üzrə hue/chroma/lightness istiqamətli ramp və review mask ilə lokal cluster düzəlişi. Orijinal palette lock və məqsədli 1px detail saxlanılsın. Heç bir universal "bütün kölgələr bənövşəyi" məcburiyyəti yoxdur.
4. Mövcud material relief üzərində height guide və normal map native ixrac/proof. Təyin olunmamış həndəsə barədə avtomatik təxmin yoxdur. Həqiqi Godot renderi və material maska/alpha.
5. Yeni əvvəldən görülməmiş obyektlər və real scene/engine regression, müstəqil 8,5 qapısı. Yeni lisenziyalı data ayrıca; model öyrənməsi avtomatik təsdiq edilmir.

## 1. Factual pilot — tamamlandı

Source-only `scripts/critic-refinement/loop.js` (JS), `critic_detector.py` (lokal Python, optional) və `native-pilot.js` (SDK bridge).
- JSON əmri: version, atomik rəng dəyişdirmə əməliyyatı, SHA256/raw RGBA ölçü, review mask SHA256, exact x/y/from/to. Arbitrary əmrlər, sərbəst mətn, path, network və provider icra edilmir.
- Maksimum 5 cəhd; ≤32 edit/cəhd (pilot ≤8). Center və 8 qonşu birlikdə 255 alpha, explicit material review mask içində, protected olmayan, approved region palette. İzolyasiya edilmiş rəngdən qonşularda 0, replacement rəngdən ≥7/8. Palette, kontur, alpha və mənbə qorunur. Protected/unknown area, stale hash və yanlış əmrlər fail closed.
- Texniki obyektiv: uyğun tək qalan piksel sayı azalmalıdır; pisləşən və eyni nəticəli trial atılır. Uğursuz əmrlər də cəhd büdcəsini azaldır. Best raster detacheddir, orijinal dəyişmir. Art score/reward avtomatik qaytarılmır.
- Real mövcud native oak və granite: əvvəlki art score 8,1 və 7,5-dir. Açıq material layer və iki orta tonla təsdiqlənən review regionları müvafiq 700 və 170 pixel. Trunk, üst detallı yarpaq/çat/moss, kontur və başqa materiallar mühafizə edilir. Hər ikisində 0 high-confidence actionable pixel, 0 real dəyişiklik. Əvvəlki reviewer-in shape/facet tənqidi dəstəklənmir, buna görə abstain. Bu nəticə estetik irəliləyiş deyil.
- Hər iki actual assetin ayrıca editable fork-una bir bilərəkdən yanlış, palette-legal pixel: ağac (30,13), qaya (17,13). Python 8/8 qonşu sübutu ilə düz əmri verir; JS validator qəbul edir, obyektiv 1→0, 1 cəhd. Mövcud SDK `draw.stroke` real düzəliş layer-i: görünən RGBA **byte-exact source**. Correction layer off → fault, Undo → düz variant; source və anchor/collision dəyişmir, portable reopen exact. Bu iki known-positive control orijinal vizual qüsur kimi təqdim edilmir.
- 11/11 fokus test: 6 JS rollback/adversarial, 4 Python/JS parity/guard, 1 actual SDK rebuild. Bir trial 1→1 olduğu üçün rollback; naməlum əmrlər, stale hash, qorunan və yarı-şəffaf piksel, duplicate, bounds, malformed, budget yoxlamaları. Production UI/CLI/MCP registry, art reward ledger və model dəyişməyib. Növbəti həqiqi iş user-in dediyi struktur/shape və scene grammar kimi daha məzmunlu əməliyyatlar.

```sh
SPRITEFORGE_TEST_PYTHON=python3 node --test tests/critic-refinement-loop.test.js tests/critic-detector.test.js tests/critic-native-pilot.test.js
node scripts/critic-refinement/native-pilot.js output/critic-native
```

Native proof `sample/critic-refinement/native/report.json`, 4× nəzarətli müqayisədə sol — mənbə, orta — qəsdən korlanmış, sağ — dəqiq bərpa. Bu, heç bir yeni art score vermir.

### Cross-category technical proof (mərhələ 5 üçün ilk sınaq)

Eyni operatoru parametr dəyişmədən iki başqa native material kateqoriyasında sınadıq: Copper watering can və Linen trader banner, pilot16 original SDK arxivləri. Açıq visible material layer və iki orta tonla yoxlanmış 260 copper, 387 linen pixels; marker və digər rənglər maskadan kənardır. Hər ikisində natural scan 0 actionable, qəsdən natamam 1 pixel olan fork-da isə 1→0, actual SDK bərpası raw RGBA exact, hide/Undo/reopen exact. 1 əlavə fokus regression. Bu əvvəldən öyrədilməmiş yeni xarici ML holdout deyil, indiki operator üçün ayrıca material kateqoriya nəzarət sınağıdır; bədii inkişaf iddiası yox. `sample/critic-refinement/cross-category/report.json`.

## 2. Səhnə qrammatikası — tamamlanmış məhdud pilot

scene-grammar.js əvvəlki scene.prop_brush.preview üzərindən 4 açıq zona və per-zone density/minSpacing/seed/quiet/protected qaydası. 12 orijinal placement + 9 dekorativ prop (3 şimal, 3 cənub, 3 yol kənarı, quiet clearing 0). 384×320 native scene-də cəmi 937 RGBA fərq (0,763%), 0 kənar və alpha dəyişmə. Bir kompozisiya reviziyası: isolated edge marks əvəzinə ağac ətrafı kiçik qrup və yol kənarı çiçək fokusu. Əlavə guard görünməyən mövcud collision footprint ilə fern overlap-ı rədd etdi. Original palette yalnız açıq mapping vasitəsilə mövcud 3 material arxivində tətbiq edildi; alpha silhouette, map, player, field, collision, source, original prop pixels, portable reopen və eyni seed replay exact. 4/4 fokus test.

Real Phaser 4.0.0 Chromium export: 120 tile, 12→21 prop, collision/field və old props eyni, klaviatura sağ hərəkət 7.1667→7px (browser vaxtı tolerantlıq daxil), 0 error. Real Godot 4.8 speed-aware headless probe: 12→21 prop, 17 blocker, 14.99977px real hərəkət və prop collision hər iki. Legacy verifier-in 10 tick/11px false negative problemini dəyişdirməyib. Full gameplay iddiası yoxdur.

Müstəqil review: bütöv səhnə 7,5→7,5; boşluqların məqsədli saxlanması və lokal fokus daha yaxşıdır, lakin geniş çəmən/yol materialının ritmi və təkrarlanan kiçik silhouette qalır. Yeni scene grammar yeni whole-scene reward deyil. sample/critic-refinement/scene-grammar/.

## 3. Material üzrə OKLCH — tamamlanmış məhdud pilot

material-hue.js əvvəlki core/adaptive-palette.js OKLab conversion-u reuse edir, material rolları, istiqamətli hue delta, monotonic OKLab L, chroma və approved exact swatch, locked original palette, bitişik contact contrast yoxlayır. Near-neutral hue undefined olduqda imtina.
- Old oak original locked palette: no-approved-hue-target:middle-cool, 0 dəyişiklik; locked project-ə yeni rəng məcbur edilmir.
- Ayrı, açıq preview-də iki təklif swatch #4e8159 və #8a9e57. #58804d→#4e8159 467 pixel (+10,84°); #79a15a→#8a9e57 233 pixel (−10,68°), toplam 700, alpha/protected 0; real editable SDK overlay, source+style unchanged, hide/Undo/portable exact. Original palette compatible false.
- Qaya near-neutral hue səbəbilə abstain; heç bir məcburi bənövşəyi daş yoxdur.
- 7/7 fokus test (hue wrap, exact RGB, L/chroma, project/material locks, mask/alpha/protection, contact rollback, SDK proof).
- Müstəqil 1× və 4× baxış, real oyun konteksti 8,1→8,1: günəşli sarımtıl və sərin orta çalar fərqi faydalı alternativdir, amma eyni tac həndəsəsi/ton sərhədləri qalır; iki yeni rəng original profile-a təsdiqlənməyib. Reward 0. sample/critic-refinement/material-hue/.

## 4. Height/Normal Map — tamamlanmış məhdud pilot

height-normal.js explicit authored iki plane (upper shelf, recessed central face), height guide; avtomatik layer order=depth deyil. Native Split Granite, 97 guide pixel, 27 conservative normal pixels, 658 visible pixel-in 631-i naməlum olaraq flat (128,128,255), alpha exact, transparent canonical. Material relief existing core: 63 changed (35 light/28 dark), approved original palette, source/guide/metadata intact, Undo/Redo/reopen exact. 2/2 focused analytical normal X+, Y+, Z+ (raster y aşağı), alpha/boundary/SDK. Real Godot 4.8 headless bound CanvasTexture diffuse+normal və DirectionalLight2D, 27 slope pixel accepted; actual framebuffer dynamic lighting yoxlanmayıb. Normal map tam rekonstruksiya deyil, fayl native 40×32. Müstəqil 1×/4× və actual scene 7,5→7,5; lokal faset vurğusu faydalı, amma tam qaya həcmi hələ həll deyil. Reward 0. sample/critic-refinement/height-normal/.

## 5. Real game-scale material konteksti və yekun keyfiyyət qapısı

context-pilot.js: əvvəlki 2 native placement baseline source render 8d4ca4e7…, eyni səhnədə ayrı research copy, hue tree + reviewed relief rock: 700+63=763 dəyişən pixel (0,621%), native sərhəddən kənarda 0, original scene/style untouched, collision+terrain same, portable exact. İki swatch yalnız draft palette-ə götürülüb. Müstəqil whole material scene 7,5→7,5; ağac 8,1→8,1, qaya 7,5→7,5; məcburi yüksək art quality claim yoxdur. 1/1 actual context test.
review-gate.js previous accepted ledger 62 namizəddən **64 namizədə: 6 reward, 49 reject, 9 quarantine**. Hue iki yeni rəngə görə original palette hard reject; art review ayrıca 8,1. Rock score 7,5 olduğu üçün reject. Scene composition separate review; terrain material kateqoriyasına zorla salınmayıb, reward=0. Existing selected 6 external item references dəyişməyib. 1/1 exact ledger/index test. Control fault recovery model training deyil, new blind external data olmadan model train deyil.
Məqsədli alətlər işləyir, bədii score hələ qalxmayıb. Bu yeni eksperimenti production UI/MCP tool kimi aktivləşdirmək üçün əvvəlcə daha məzmunlu təsdiqlənmiş struktur operasiyaları (məsələn, material facet region geometry və relative shape changes) və həqiqətən yeni, lisenziyalı referans dataset ilə möhkəm visual qəbul tələb olunur. User-in 8,5 həddinə çatmaq üçün kosmetik düzəliş və balı zorla artırmaq nəzarətli şəkildə bloklanır. 27 yeni fokus test (12 critic, 4 grammar, 7 hue, 2 height, 1 context, 1 reward gate).

Yekun regression (real Python NumPy/OpenCV və Chromium): **880 test / 879 pass / 0 fail / 1 optional skip**, ayrıca tileset route 4/4. 27 yeni fokus test hamısı keçdi. Runtime package 5 457 647 packed byte, 452 fayl; source-only pilotlar və material data runtime proqramına qoşulmayıb.
