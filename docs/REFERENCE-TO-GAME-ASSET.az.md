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
