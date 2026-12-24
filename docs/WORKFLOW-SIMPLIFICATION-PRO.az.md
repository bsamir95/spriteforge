# Workflow Simplification Pro — istifadəçi və MCP üçün daha az seçim yükü

Baza `e9f24c2`, `work/workflow-simplification-pro`, əvvəlki `6ce9df6` və bütün işlək funksiya branch-ları qorunur. Samirin şərti: alət silinmir; gələcək ixtisar qərarı varsa konkret audit və ayrıca təsdiq. [Alət auditi](WORKFLOW-TOOL-AUDIT.az.md), [ilkin plan](WORKFLOW-SIMPLIFICATION-PLAN.az.md).

## 1–2. GUI: mərhələli Reference Studio

İlk ekran **Hazırla → Seç → Redaktə et → Yoxla → İxrac et** və cari kətana uyğun maksimum 3 birbaşa tövsiyə. Kataloq üçün "Referans Studiyasının bütün alətləri", adı və məqsədi üzrə axtarış (EN/AZ/RU), uyğun olmayan route disabled; keyboard ilə mərhələ və axtarış. Mövcud preview, version/fingerprint, approval, Undo, import və export panellərinə toxunulmayıb. 36 köhnə düymədən 35 fərqli route; eyni `materialRegions` iki dəfə göstərilmir, əvvəlki ikinci ad axtarış alias-ıdır. Bütün 35 route həm mərhələlərdə, həm tam kataloqda qalır.

Actual əvvəl/sonra brauzer (köhnə UI module git e9f24c2-dən, eyni core/fixture; EN1440/AZ390). Maksimum əvvəl 36, seçim yoxdursa 31 əməliyyat düyməsi; sonra 3 tövsiyə + 5 stage + tam kataloq düyməsi. AZ390 seçilmiş assetdə content scroll height 1953→575px, ilkin viewport client height 707 və scroll lazım idi, yeni landing 575/575, default scroll yoxdur. EN1440 seçilmiş 1137→525px. Bütün 35 route/gates, alias axtarışı, keyboard, no horizontal overflow.

Real import→canvas selection→material preview→editable copy→PNG export: native file SHA256 `e5447f1df27683c5509b765fc99f59967cabaa2d2e8d09fd8a5eb494542a63f6` bütün 4 run-da byte-identical; RGBA same, source untouched, one revision and one Undo. Navigation 4→4 EN / 7→7 AZ, operations 13→13, 14 API requests including audit reads, same request and response body bytes. Bu **daha oxunaqlı ilkin ekran** sübutudur, click/real novice time/sürət qazancı iddiası deyil. Evidence `sample/workflow-simplification/ui/`.

## 3. MCP: məqsədə uyğun deterministik kəşf

Mövcud `system.search`-da məhdud açıq reviewed phrase alias-ları, EN/AZ normalizasiya, qısa sıralanmış aktual tool ID-ləri. Exact tool name, leksik fallback, namespace/effect/offset/limit və digər tools yaşayır. UI-a bənzər prefix təxribatı və fuzzy semantic inference yoxdur; tanınmayan ifadə köhnə keyword axtarışına qayıdır; konkret unsupported hidden geometry/model training kimi reviewed niyyət boş nəticədir. Generik yerimə animasiyasına mövcud compatible motion preview, custom character preview və animation audit; preset generator axırda. Seam yoxlamasında yalnız real read/preview alətləri. `system.describe`, `system.invoke`, `workflow.preview/batch`, SDK/CLI/REST/compact lean MCP dəyişməyib.

Dondurulmuş 10 **curated** EN/AZ sınağında doğru action ilk 3-də 1/10→10/10. Misal `repair shape` köhnə `tileset.preview` əvəzinə `reference_repair.preview`; `animation walk` əvvəl boş, indi `timeline.preview_clip_motion` (compatible existing clips). Bu real leksik fallback müqayisəsi, ümumi dil anlayışı deyil. `sample/workflow-simplification/discovery/compare.mjs` immutable git base Engine ilə eyni query-ləri işlədir.

Registry baseline vs final: 369 full tool, 19 compact və compact lean, **hər input schema/output schema/annotation/effect/order hash exact**. `listTools().tools` raw JSON 897986/52024 bayt, wrapper `{tools}` ilə 897996/52034. Mövcud compact-dan başqa yeni startup azalma iddiası yoxdur. SDK/CLI/REST/actual MCP parity, project state unchanged, unsupported 6 cases empty, exact legacy/filter/pagination response tests. Yeni MCP kontraktı yaratılmadı və silinmədi.

## 4. Praktik A/B və əməliyyatların ölçülməsi

`sample/workflow-simplification/benchmark/measure.mjs`, iki freeze edilmiş ssenari × dörd real local SDK və stdio MCP rejimi, ayrı memory DB. Factual JSON payload ölçüsü, transport framing və startup/LLM tokenləri daxil deyil. PNG SHA və stabil export metadata bərabər, yaradılan ID/revision fərqli ola bilər.

| Ssenari | A → B çağırış | Cavab A → B | Nəticə |
|---|---:|---:|---|
| Blank native copper pot, SDK | 17→6 | 20,637→11,194 B | Bir review preview + batch atomic commit, 1 Undo (A=12 ayrı Undo) |
| Blank, MCP full direct → compact lean+batch | 17→6 | 43,107→19,712 B | Çağırış 64.7%, cavab 54.3% az; exact PNG + QA |
| Real CC0 reference material, SDK | 15→15 | 28,387→28,387 B | Maska/part/fingerprint bağlı olduğuna görə generic batch etmədi |
| Reference MCP full→optimized compact lean | 15→15 | 46,955→36,628 B | Cavab 22% az, source exact; naive lean 16 çağırış idi, mövcud `changedLayers` (1 layer) istifadə edib artıq `asset.inspect` aradan qaldırıldı |

Blank QA hər iki üsulda eyni 1 isolated pixel warning; referans Passed. Eyni final native pixels, source/alpha and reviewed source copy, batch undo. SDK/MCP read/preview/commit guard bypass yoxdur; preview/commit input təkrar gedir, request bytes bəzən artır. Eyni kiçik fixture-da blank MCP B daha gec bitdi (102→155ms), universal latency/sürət və token qənaəti iddia edilmir. Referansda 30% çağırış hədəfinə çatılmadı; təhlükəsiz approval-ları birləşdirmək olmaz. Existing flow reuse edildi, redundant mega-tool lazım deyil. Real istifadəçi acceptance və latency distribution ölçülməyib.

## 5. Qoruma və regresiya

34 mövcud browser checker əvvəlki assertion-ları saxlayaraq explicit tam kataloq naviqasiyasına keçirildi. Default sadə ekran ayrıca actual A/B sınağına malikdir; köhnə alətlər üçün avtomatik advanced mode istifadəçi rahatlığı testi kimi təqdim edilmir. **Tam `npm test`: 727 keçdi, 0 fail, 1 konfiqurasiyada buraxılmış Tileset transport testi.** Sonuncunu ayrıca `SPRITEFORGE_TILESET_ROUTE_CHECK=1` və test-name pattern ilə işlətdik: 1/1, 0 fail/skip. Beləliklə 728/728 test icra olunaraq keçib, bir run deyil. 34 köhnə browser checker-dən 33 faktiki keçdi; Pixor watermill tarixi 3 fixture (`view-6.png`, `wheel-only.png`, `mill-proof.json`) repo/workspace/Library-də tapılmadığından 1 checker başlamadan bloklandı, fake fixture yaradılmadı. Lasso checker ilkin köhnə invisible assertion-u yeni disabled invariant-a uyğunlaşdırdıq, əməliyyat assertion-ları qorundu və rerun keçdi. Reshape built-in fixture düzgün arqumentlə rerun keçdi. Loopback vision mock, xarici provider çağırışı yox. Yeni real A/B browser ayrıca EN1440/AZ390 keçdi. Faktiki log/replay `sample/workflow-simplification/`, UI `ui/legacy-checker-logs/`. İşlək 369 tool ID-ləri və 35 route silinməyib. Bir duplicate display alias birləşdirilib. Başqa funksiyaları ləğv etməyə konkret sübut yoxdur; istifadəçi tərəfindən təsdiq olsa, ayrıca audit. Növbəti istiqamət Character Animation Pro; yeni generatorlar əlavə etmədən mövcud redaktor istifadəsinin rahatlığı qorunsun.
