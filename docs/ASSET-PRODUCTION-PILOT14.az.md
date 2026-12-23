# Pilot14 — yetkin ferma evi, native parametrik en və sakit zəmin

Samir Pilot13-ün oyuncaqvari görünüşünü qəbul etmədi. Əvvəlki 8.4 art balı bu vizual hədəf üçün çox səxavətli idi. Native müşahidə: köhnə cottage görünən 110×100; dam 55px, görünən fasad təqribən 41px, qapı 30×35. Böyük dam/qapı, eyni ritmdəki taxta/çəmən ləkələri və düz sırada tikililər maket hissi yaradırdı. Əsas meyar: 32px canvas personajın (görünən 23×27) yanında inandırıcı fasad, dərin eave/yan divar, muted material, təbii torpağa oturma. Baza `0c8ec8c`, ayrıca `work/environment-production-pilot14`, əvvəlki altı tikili/branch qorunur, main/push/release yoxdur.

## 1. Reusable native parametrik ölçü

`modular_span.preview/apply` generik, existing `modular_assembly` nüvəsinə çevrilən reviewed recipe. 1–12 sayı olan bir neçə track, native x/y origin, tam piksel `step`, optional başlanğıc və son cap, repeat component-nin in/out socket-i. Eyni row/column-da repeat in/out delta addıma tam bərabər olmalıdır; mutual kind uyğunluğunu existing assembly yoxlayır. Track ayrıca count override edə bilər; one-off qapı, baca, pəncərə və digər editable overlays yuxarıda açıq yerləşir. Maksimum 24 part və əvvəlki 24 layer limiti; output ölçüsü/native pivot/collision rəssam tərəfindən açıq verilir, avtomatik mənbə stretching/resampling, geometry inference yoxdur. Deterministik preview/fingerprint/expectedVersion, apply 1 Undo, əvvəlki tool/schema işləyir.

Native UI-də Repeat modular span ayrıca vizual track/cap/socket/count editoru, explicit dimension and preview, JSON replay, AZ/EN/RU. Desktop+390px actual browser eyni PNG, count 3→4 faktiki əlavə part və piksel; save/Undo, old free/socket assembly toxunulmaz. Actual əvvəlki hasar modulları 1/3/6 hissə və 3/6 brauzer native preview eyni. Düz/şaquli track, bir neçə track, override, invalid seam/step/socket/limit/stale no mutation. SDK/CLI/REST/MCP bir native PNG və eyni expanded recipe.

## 2. Mature native hero art

13 orijinal native registered source module: əlaqəli sol/sağ cap və 32px dam, divar, kölgə span; müstəqil oak qapı, pəncərə, baca və entrance shelter. Eyni real modullardan 144×128 və 176×128 farmstead (2/3 span); piksel ölçüsü dəyişmir. Daha geniş və aşağı profil, qapı/pəncərə ölçüsü real 27px actor-a nisbətən, üst-sol işıq, görünən yan divar, materiala uyğun muted dam kursları, dar foundation/contact, qalın toy outline yox. Üç vizual mərhələdən sonra independent art 7.2→7.6→7.9/10. Yekun art hələ rectilinear, premium deyil. 1152 native cap/span sərhəd RGBA müqayisəsi, 0 mismatch; actual production preview/apply, independent source composite, 1 revision, Undo/Redo, standalone editable arxiv və portable exact. Əvvəlki altı tikilinin artı dəyişdirilməyib.

## 3. Material-aware non-destructive iş

Yeni ümumi shader yazılmadı: `material_ramp` real, mövcud selected static native raster aləti istifadə olundu. Əsl hero qapı modulunda locked palette daxilində üç ordered tone variantı: 448 source-layer, 428 görünən assembly pikseli dəyişdi (20 örtülüb); başqa modul pikselləri və alpha exact, source dəyişməyib, descriptor native arxiv/portable replay saxlanıb, bir revision. Sol/sağ eave və stone-wood materialları rəssamın native artıdır (avtomatik material tanıma deyil). `material_finish` mövcud wood/glass/metal üçün məhduddur; full material recognition/re-light hazır elan edilmir. Native ashlar step `draw.material_courses` ilə təkrar işlənib; odun yığınının üç oxunaqlı cut end-i, pivot/footprint var.

Yeni altı 32×32 quiet fine meadow / packed-earth variantı native SDK: iri circular stamp əvəzinə kiçik, daha sakit klaster. Köhnə ilə eyni 640×448 path həndəsəsində 42 398 alpha pixel exact, seams 0. Modal bazadan fərqli çəmən pikselləri 25 975→10 071, torpaq 3690→1991; yüksəkkontrast (>RGB25) çəmən 1014→643 və torpaq 872→191. Bu texniki art göstəricisidir, vizual bal deyil; çox geniş tək rəng sahəsi yenə flat görünə bilər. Səkkiz source arxivi, portable reopen exact. Əvvəlki user-approved suya toxunulmayıb.

## 4. Real eyni ölçüdə A/B/C

640×448, 20×14 native map, faktiki animasiyalı farmer 32×32 canvas, görünən 23×27. A: köhnə cottage + köhnə çəmən; B: yeni geniş tikili + eyni köhnə çəmən; C: eyni yeni tikili + fine meadow/packed earth. Eyni mövqe, eyni source prop/actor, eyni sərbəst yol həndəsəsi. Compact həyət, kiçik əkin sahəsi, native SDK ilə iki təzə yarpaq plant cluster layer, woodpile/fence, 29 prop, 17 explicit collision footprint. Oyunçu scale real engine playerdır, ölçü çubuğu deyil. Seam 0; source art exact, final portable reopen PNG exact. Old maps/old art yalnız ephemeral fixture copy-də çıxarılıb, prior source/branch saxlanılıb.

Müstəqil art lead eyni hədəflə native və 2× görüntüləri yenidən qiymətləndirdi: **A 6.8, B 7.5, C 7.8/10**. C seçildi: qapı/player nisbəti, yan divar və kölgə daha believable, 32px dot cadence azalır. Köhnə 8.4 bal başqa meyardan idi və istifadəçi qəbul etməmişdi. Son nəticə hələ premium deyil: plain rectangular architecture, rectangle crop plot, geniş sakit meadow, stilizə ağaclar, bəzi həndəsə. Nəticə süni clutter ilə maskalanmır.

## 4.1. Son məhdud struktur təkmilləşdirməsi — D eyvan

C-nin plain fasad hissəsi üçün 3 orijinal native komponent: shallow roof/eave, incə timber posts və stone threshold. Eyni 176×128 span recipe və eyni rəng palitrası; əvvəlki lintel yerinə ayrıca qat. Əvvəlki source+plain asset toxunulmaz. Pivot [88,122] olduğu üçün dünya Y+4, fiziki body collision offset −4; nəticədə C ilə eyni body, yol, prop, farmer mövqeyi. Dekorativ eyvan dirəklərinə ayrıca collision uydurulmayıb və qapı bağlanmayıb. Actual independent QA isolated house **7.9→8.1**, real D yard **7.8→8.0**. Funksional giriş dərinliyi daha yaxşıdır, hələ premium deyil. İki native ölçü və yeni eyvan ayrı layihə/arxiv kimi mövcuddur.

## 5. Faktiki mühərrik

Final exact C: Godot 4.8 native TileMapLayer **280 xana**, ayrıca continuous path overlay, real animasiyalı cottage farmer idle/walk 4 fərqli yürüş frame, 29 prop foot-anchor Y-sort, 17 collision footprint + 4 dünya kənarı, canopy arxasından 47px+ traversing və fiziki stop. Phaser Chromium 286720 real terrain+path framebuffer pikselləri exact, 87 görünən prop sample, actual animated actor keyboard collision y189. D eyvanın eyni actual scene engine rerun-u da 280 xana, 29 prop, 17 fiziki footprint + 4 dünya kənarı, 286720 Phaser framebuffer və actor stop y189 ilə keçdi. Godot headless, graphical Godot screenshot iddiası yoxdur. Native Tiled tətbiqi bu mərhələdə işlədilməyib. Path avtomatik collision deyil.

## Referanslar və növbəti əməli iş

[SLYNYRD projection](https://www.slynyrd.com/blog/2018/3/14/pixelblog-3-graphical-projections-1), [Top Down Objects](https://www.slynyrd.com/blog/2019/9/18/pixelblog-21-top-down-objects), [Stardew Valley](https://www.stardewvalley.net/media/), [Mana Seed Iconic Homestead](https://seliel-the-shaper.itch.io/iconic-homestead). Heç bir xarici piksel kopyalanmayıb. Native scene scale, coherent projection/lighting, separate shadow və material readability prinsip kimi istifadə olunub.

Növbəti hədəf: təbii daha fərqli footprint, porch/annex və yan görünüş qaydaları; grounded foliage və driveway/yard texture multi-tile cadence. Yeni mature istiqamət user baxışından əvvəl digər beş Pilot13 binasını kütləvi replace etməmək. Parametrik native həndəsə artıq işləyir, automatic complex geometry/material semantics isə hələ yoxdur.

## Təkrar

```sh
node scripts/fixtures/asset-production/mature-farmstead.js output/mature-building
node scripts/fixtures/asset-production/mature-yard-grounding.js output/yard-materials
node scripts/fixtures/asset-production/replay-grounded-farmstead.js sample/asset-production-pro/pilot14-farmstead-layout.json output/farmstead
node scripts/fixtures/asset-production/replay-grounded-farmstead.js sample/asset-production-pro/pilot14-farmstead-porch-layout.json output/farmstead-porch
node scripts/fixtures/asset-production/check-native-modular-span.js output/span-proof
node scripts/fixtures/asset-production/check-modular-material-reuse.js sample/asset-production-pro/pilot14-mature-buildings output/material-proof scripts/fixtures/asset-production/pilot14-farmstead-material.json
CHROMIUM=/path/to/chromium node scripts/check-modular-span-browser.js output/span-ui
CHROMIUM=/path/to/chromium node scripts/fixtures/asset-production/check-mature-farmstead-runtime.js output/farmstead
```

## Yekun regresiya

Bütün inteqrasiya olunmuş production kodunda 475/475 test keçdi, 0 fail/skip/timeout (549 569 ms). Exact production kodlu təmiz bundle klonunda fokuslu 8/8. Əlavə actual native span UI, C və D engine, material ramp, portable A/B/C/D proof keçdi.
