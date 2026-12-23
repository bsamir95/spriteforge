# Reference-to-Game Asset — yoxlanılan lokal iş axını

Baza b2487ef, work/reference-to-game-asset ayrıca branch. Məqsəd xaricdən gətirilmiş mənbəni redaktə olunan, üslub baxımından yoxlanılmış oyun resursu kimi hazırlamaqdır. Heç bir generativ model nəticəsi və ya semantik material tanıma iddiası yoxdur.

## 1. Mövcud alət auditi və dondurulmuş holdout

Hazır: reference_component multi_preview/apply, manual mask capture, reference_vision packet/review, contour refine, reference_material independently confirmed sample proposals, reference_style explicit 3/4 tone mapping, Pixel Art Refinement (exact/approx grid, diagnosis, adaptive palette). Yenidən implement edilmədi. Yeni boşluq eyni vaxtda rəqib işarələrlə yaxın/oxşar rəngli hissələrin ayrılması və tam tonlu material xəritələnməsi idi.

Mənbələr sample/reference-to-game-holdouts/sources.json; Pixel-boy/Sparklin Labs ağac/qaya/kitab rəfi CC0, ayrıca Dungeon Crawl Stone Soup mangrove CC0, Twemoji fontan CC BY 4.0 (uyğun olmayan mənfi nümunə). Şəkillər hazır third-party test materialıdır, SpriteForge original drawing iddiası yoxdur. Dəqiq source commit və SHA256, crop və lisenziya saxlanır.

## 2. İstiqamətləndirilmiş çoxhissəli seqmentasiya

Reference Studio → Separate marked material parts. 2–6 açıq istifadəçi adlandırdığı hissə, hər biri 1–6 native seed, 256 global exclusion/barrier, optional per-part 1–32 dəqiq RGB swatch. Native 256×256 limit, 4-neighbor integer weighted Dijkstra. Yalnız safe opaque contributing pixels. Eyni flat rəngli ortaq region qeyri-müəyyən qalır; mənalı nonseed growth tələb edilir, own seed-ə bağlı olmayan hissələr residual. Qorunan, başqa visible qatla örtülən, yarı-şəffaf və unseeded pikselləri saxlayır. Adlar istifadəçinin təyinidir, material tanınması deyil. Overlay, per-part counts, optional contact sheet; current expectedVersion + fingerprint + approved:true. Mövcud multi_apply üzərindən exact RGBA composite, ayrı named editable raster layers və residual, bir Undo.

Unconstrained real tree ilkin 614/633 seçilmiş pikseldə 11 yanlış bark tonu foliage-ə düşdü; yüksək coverage bədii qəbul deyil. Kitab rəfində 680/937 amma struktur qarışığı böyük idi; rədd. Per-part RGB məhdudlaşdırmalı tree 399 foliage +129 bark, 105 residual (103 shared black ink və 2 detached bark), sıfır cross-color səhv. Kitab rəfində yalnız 65/937 safe assignment: az coverage, manual bounded mask fallback (485 wood,136 reviewed book shades,316 residual), orijinal exact. Rock tək materialı məcbur bölmək abstain etdi, Twemoji anti-aliased və flat icon oyun səhnəsinə rədd olundu. Hər source və preview read-only yoxlanıldı. Əlavə source masks ayrı qatlar kimi redaktə olunur.

Normal yeni fokus testlər 10/10, SDK/CLI/compact lean MCP PNG/optional contact sheet parity; adversarial 6 labels × 6 seeds, flat, explicit barrier, stale, source/portable copy, seed-connected growth. Actual EN1440/AZ390 browser heldout tree 528/633 exact isolated allowed RGB, original composite byte exact, 1 Undo; flat field yalnız explicit barrier ilə bölünür. Əvvəlki Reference material proposal transport sınağında UND_ERR_SOCKET müşahidə olundu (blocking CLI + stale HTTP keep-alive ehtimalı). Test-only `Connection: close`; assertion-lar dəyişdirilmir.

Növbəti: per-layer tam tonlu, explicit material ramp uyğunlaşdırması və real bədii nəticənin qiyməti.

Əlavə 5-ci holdout: Dungeon Crawl Stone Soup mangrove 32×32, 116 RGB. 656/661 guided assignment plausible canopy/trunk, shared outline 214 qara piksel və sərhəd qeyri-müəyyən. Rəng məhdudiyyətinə 105 source foliage rəngini əl ilə sıxışdırmaq tələb olunmur; daha mürəkkəb material üçün exact masks və ya optional vision. Stage2 köhnə test-only socket mitigation sonrası `tests/reference-material-proposal.test.js` **5/5 pass**; independent final allowedColors **5/5 pass**.

## 3. Tam tonlu explicit material uyğunlaşdırması

Reference Studio → Adapt full material tones. Mövcud reference_style 3/4 explicit swatch yolu qorunur; yeni adapt_preview/adapt_apply 1–6 explicitly chosen material layer + saved project 4-tone role, `auto`, `absolute-lightness` və `relative-lightness`. Order-preserving OKLab L mapping, 1024 distinct editable source RGB/part limit; məhdud rənglər, outline swatch, protected, partial/unisolated source pixels toxunulmaz. Per-layer mapping/counts, mean/P95 luminance delta, changedMask, palette membership, neighboring contrast collapse/reversal warnings və explicit approval/fingerprint/version; source və metadata saxlanır, copy one Undo. Existing project locked palette xaricindən yeni remap tonu yaratmır, qorunan xarici source swatch varsa `paletteConforming:false` açıq göstərilir. Perspektiv və işıq geometriyası icad edilmir.

Actual Willow Market native 28 rəngli profile. Ağac relative bark solğun sarı/açıq beige göründü, 27 adjacent reversals; rədd edildi. Dark absolute bark #342a32,#503c42,#694936,#896047 3 tonu saxladı və 0 reversal; foliage rəngi sakit. Final reviewed manual mask 530 role pixels və ayrıca exact `palette.map_layers` #020202→#342a32 103 ink pixels. Rock 184 stone pixels +36 exact outline remap, 0 reversal/collapse. Son iki PNG 100% Willow Market palette, alpha/canvas və silhouette eyni, source byte exact; 2 separate undo steps (material copy + explicit ink remap). Aesthetic limitation: 16/32px sadə external art yenə sadədir, yeni detal yaradılmır. Kitab rəfi wood-only preview 452 unadapted, 13.94% collapse; game fit vizual qəbul deyil. Crawl 116→four-tone role preview 33.22% collapse, 5 reversal, 219 outside profile və flattened volume; rədd. Mövcud adaptive palette24 alternativi (mean OKLab×100 .2533, max2.72, P95 1.0015) detail-i daha yaxşı saxlayır,amma project style conversion deyil. Bu variantlar `sample/reference-to-game-holdouts/reviewed` A/B-lərdə sənədləşdirilib.

Stage3 native core 4/4 + independent actual transport 1/1, before/after/changed mask exact SDK/CLI/REST/compact lean MCP, no duplicated binary JSON. One duplicate+Undo/Redo/portable reopen, source metadata, locked palette warning, strong-shade loss metrics. Actual browser proof ayrıca.

Actual EN1440/AZ390 browser: rejected pale auto-bark preview (27 reversals) qorunub, apply edilməyib; dark absolute bark candidate 528 changed source pixels, 0 reversed, 8.8% adjacent collapse və 105 palette-external retained (constrained extraction, shared ink+iki bark residual). UI warning və explicit review, name/version/fingerprint, one Undo, exact source/copy/palette, rock one-part. İkinci rəngli ink map ayrı mövcud workflow-dur. Şəkil sadələşməsinin məhdudiyyəti dürüst göstərilir.

## 4. Native art/profile fit göstəricisi

Reference Studio → Inspect project style fit. `reference_style.fit` read-only: exact native bounds, visible/partial alpha, distinct visible RGB, project palette membership (unlocked da), bounded OKLab×100 mean/P95/max (8192 distinct-dən sonra məsafə abstain, exact RGB count saxlanır), existing exact integer grid detection, native visible bounds/tile cells və explicit müqayisə asset/frame nisbəti. Imported metadata project label-i köçürə bilər, faktiki perspective/lighting sübutu deyil; source declaration defaults unknown və human review required. Heç bir resampling, stil transform və bədii bal yoxdur.

Actual Willow Market profile + native 32px farmer (23×27 visible) müqayisəsi: tree 32×27 visible = 1.39× en və 1× actor height (kiçik sapling, böyük ağac deyil), rock 16×16 = .70× en/.59× hündürlük. Əvvəlki palette membership 0%, reviewed tree/rock son 100%; lighting unknown qalır. Twemoji 69×72 visible (3× en/2.67× height), 419 partial alpha, 0% palette, explicit flat-icon / projected game mismatch. Actual UI EN1440/AZ390 native1× source + actor frame1, unknown/mismatch labels, project evidence and no writes. `fit-metrics.json` real measured evidence; 100% palette membership bədii uyğunluq sübutu deyil.

Crawl locked palette targeted24 adaptive alternative actual output only4 distinct colors; bark yersiz yaşıl, foliage flatten. 446/661 pixels changed, P95 OKLab×100 7.9533, 0 outside palette olsa belə vizual rədd. Frame/ink source intact; no final scene. This is a concrete example why a technical color match alone is not professional asset acceptance.

## 5. Actual scene and engine proof

Willow Market original editable project read-only source; 384×320 native 12×10 tiles (32px), existing 12 props + 2 accepted external props, same 32×32 native actor, eyni terrain bytes, A/B native 1× və nearest 2×. Əvvəlki neon root/orange stone → muted tree and grey stone, project palette 100%, native size/alpha exact. Sadə xarici siluet və detail density fərqi görünür: bu, limited palette fit, premium redraw deyil. Kitab rəfi, Twemoji və Crawl variantı final scene-dən kənar. Pixel-boy/Sparklin CC0 mənbə və crop `scene-manifest.json`-da.

Godot 4.8 actual headless: 120 native editable TileMapLayer cells; 14 props+player Y-sort/bottom anchors, actor authored idle/walk (4 sampled indices), 15 actual prop footprints +4 scene edges, collision stop and behind-canopy traversal. No blocked water cells here. Phaser4 actual 122880 terrain pixels native, full keyboard/freewalk/world bounds and prop-foot collision. Focused external runtime checks: all 633 sapling and 220 rock opaque pixels same native export in actual canvas framebuffer; actor stops y209 və x102 against actual external prop-12:0/13:0 collision. Source archive, map, palette profile, two scene copies, native pivot/footprints and editable project reopen verified. PNG itself carries no collision/pivot, deliberately reviewed metadata added in native scene.

Repro:
```sh
node scripts/check-reference-to-game-scene.js . sample/reference-to-game-holdouts/scene-manifest.json output/reference-to-game
GODOT=/path/to/godot node scripts/check-scene-godot.js output/reference-to-game/godot.zip
CHROMIUM=/path/to/chromium node scripts/check-phaser-scene-browser.js output/reference-to-game/phaser.zip output/reference-to-game/runtime output/reference-to-game/godot.zip
CHROMIUM=/path/to/chromium node scripts/check-reference-external-phaser.js . output/reference-to-game
```
Actual replay and focused Phaser separately rerun by lead using these tracked scripts. No graphical Godot screenshot claim; Phaser actual screenshot verified.

![Native A/B — original external art versus reviewed palette adaptation](../sample/reference-to-game-holdouts/reviewed/scene-ab-native.png)

Yekun geniş reference/style/refinement regression: `CHROMIUM=/tmp/chromium node --test --test-concurrency=3 tests/reference*.test.js tests/material-regions.test.js tests/style-profile*.test.js tests/adaptive-palette.test.js tests/pixel-grid-refinement.test.js tests/pixel-grid-tools.test.js tests/pixel-grid-approx.test.js tests/pixel-grid-approx-tools.test.js tests/pixel-refinement-diagnostics.test.js tests/pixel-diagnostic-tools.test.js tests/pixel-refinement-workflow.test.js tests/browser-module-routes.test.js` **169/169 passed**, 0 fail/skip (124 s). Independent actual external style-fit transport əlavə 1/1; old 35-focus earlier 34/35 with HTTP socket close, test-only connection fix and full reference-material-proposal 5/5 then successful broad suite. Bu yeni branch-in bütün repository 658+ suite-i yenidən işlədilməyib, yalnız təsirli geniş regression və actual engine/browser. Current version provisional, no push/merge/release.
