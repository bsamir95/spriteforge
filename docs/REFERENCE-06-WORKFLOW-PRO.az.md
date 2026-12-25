# SpriteForge — 0.6 üçün real istifadə axını və zəifliklərin bağlanması

**Baza:** `8e5ff9c`, ayrıca `work/reference-06-workflow-pro`. Package **0.5.0** qalır. Məqsəd daha çox alət deyil, mövcud alətlərin həqiqi nəticə verməsi, etibarlı və rahat istifadə edilməsidir. Bu lokal namizəd main-ə birləşdirilməyib və yayımlanmayıb.

## Plan və qəbul meyarları

| Prioritet | Real problem | Qəbul |
|---|---|---|
| P0 | Materialın ayrı adaları 6 seed limitinə görə buraxılır | Ayrı komponentləri göstər; insanın ayrı-ayrı təsdiqi; yanlış, qorunan, paylaşılmış RGB, şəffaf və təsdiqsiz pikselləri avtomatik mənimsəmə; source/composite exact. |
| P0 | Eksperimental nümunə yaddaşı törəmələri müstəqil hesab edir | İzlənən eyni mənbə, donor/target, törəmə, eyni SHA nəslindən olan nümunələri süni olaraq iki ayrı dəlil saymamaq. |
| P0 | Bütün kompozisiyanı ölçmək material/aksesuar qatının səhvini gizlədir | Mövcud optional Python analizi explicit layerId qəbul etsin; native render, maska və frame placement exact; SDK/CLI/REST/MCP və UI. |
| P0 | Yeni adam referans axınını tapa bilmir | Quick Start: import → seçim → material tonu → editable copy → PNG+JSON → editable archive reopen. EN1440/AZ390. Həqiqi istifadəçi testi ayrıca. |
| P1 | Perspektiv sıxılması hansı konstruktiv piksellərin itdiyini gizlədir | Mövcud görünən müstəvi preview-da opt-in exact lost-source mask, native overlay, pin ilə müqayisə. Default nəticələr dəyişməməlidir. |
| P1 | Yeni nəticənin regressiya və release dəlili | Frozen replay + Python native PNG, UI, 4 transport, full regression, clean install; ayrı branch və yoxlanmış backup. |

## Mərhələ 1 — Ayrı material bölgələrinin yoxlanması

`reference_segmentation.preview/apply` yeni namespace deyil. Seçimli `disconnectedReview:{selectedIds:[...]}` yalnız `sharedColorPolicy:"residual"` və ayrıca reviewed exact rənglərlə işləyir. 4-qonşulu ayrı komponentlər largest-first sıralanır; maksimum 128 namizəd. Discovery oxuma əməliyyatıdır. İstifadəçi hər namizədi seçib yenidən önizləyir; hash mənbəyə, cari versiyaya, seed/exclusion/swatch parametrlərinə və dəqiq komponent piksellərinə bağlıdır. Köhnə default path, source və kompozisiya qorunur. UI EN/AZ/RU, thumbnail mənbə konteksti, dəqiq overlay, stale Apply bloklama, bir Undo. Mobil hit-target problemi sınaqda aşkarlandı və düzəldi.

### Altı əvvəl bu bölmədə sınaqdan keçirilməmiş native diaqnostik ailə

Original SDK çəkimləri: liman fənəri, çəkmə cütü, əczaxana rəfi, ot pəncərə qutusu, kompas, balıqçılıq rəfi. Əllə əvvəlcədən müəyyən edilmiş material swatches/seed və review koordinatları dondurulub; alət truth maskını görmür. Məqsəd semantik ML qiymətləndirməsi deyil, nəzarətli seçimdə precision/coverage. Arxiv, source/target PNG və manifest `sample/reference-06-workflow/heldout-materials/` qovluğundadır.

| Əməliyyat | TP / doğrulanmalı piksellər | FP | Əhatə |
|---|---:|---:|---:|
| Köhnə strict (ilk işarələr) | 2449 / 4688 | 0 | 52.24% |
| Namizədləri yalnız göstər | 2449 / 4688 | 0 | 52.24% |
| Ayrı-ayrı təsdiqlə | 4686 / 4688 | 0 | 99.96% |
| Eyni kliklə əlavə manual seed (nəzarət) | 4686 / 4688 | 0 | 99.96% |
| Hamısını düşünmədən seç | ayrıca mənfi yoxlama | 160 | yanlış qəbul var |

20/27 namizəd təsdiqləndi, 7 buraxıldı; kompasda 2 piksel qaldı. Hər altı ailə reviewed variant üzrə ≥95% precision / ≥85% coverage həddindən keçdi. Eyni klikdə köhnə manual seed ilə eyni nəticə alındığından bunu avtomatik tanıma və ya klik sayının artıq azalması kimi təqdim etmirik. Dəqiq yeni fayda: namizədin explicit görünməsi, seçilməsi və seed limitinin aşılmasına təhlükəsiz imkan. NumPy/OpenCV bütün source/mask RGBA və 27/27 4-connected namizəd topologiyasını müstəqil yoxladı. Source, editable copy composite, qoruma, Undo exact.

### Seed limit stress və əvvəlki istixana (ayrı ölçülər)

- Rəsədxana şüşə rəfi: 10 brass və 12 glass adası, 2 eyni RGB-li yad sahə. 2 seed: 118/1387 (8.51%); köhnə 12 seed maksimum və eyni 10 əlavə candidate click 713/1387 (51.41%); 20 fərdi review ilə 1387/1387, FP0; kor-koranə 22 candidate seçmək 50 FP. Köhnə 10+12 seed request validation ilə rədd olunur. Bu, real 6+6 limitinin bağlanmasıdır, ML deyil.
- Əvvəlki məlum istixana: 1174/3223 (36.43%) → GT-assisted **22** review click ilə 91.10% aggregate (Glass 93.29%, Timber 86.83%, FP0); 128 namizədin təsdiqi ilə 3209/3223 (99.57%), 14 tək-piksel ada limitdən kənarda. 142 namizədin hamısını rahat yoxlamaq hələ ağırdır. Oracle ground-truth əsasında ölçülən yuxarı hədd, yeni müstəqil insan sınağı deyil.
- Eyni RGB-li yad obyektlər və qarışıq səthləri dəqiq semantik tanıyan avtomatik model yoxdur. Təsdiq edilmiş geometriya/semantika yalnız insanın dəlilidir.

## Mərhələ 2 — Eksperimental öyrənmə dəlilinin dürüstlüyü

`material-samples` əvvəl yalnız bir-parent Duplicate zəncirini izləyirdi. Real donor repair törəməsi və eyni rasterin 2×/4× grid bərpaları başqa crop SHA-lara malik olduğundan eyni mənbədən iki müstəqil nümunə sayıla bilirdi. İndi bütün açıq parent/reference əlaqələri transitiv izlənir, eyni source SHA olan yalnız tanınmış versioned formatlar müqayisə edilir, məlum ailə query-nin evidence-ından çıxarılır. `reference.prepare_asset` yeni prepared asset-də encoded input SHA saxlayır. Köhnə SHA-sız məlumat uydurulmur; fərqli encoding/naməlum xarici qohumluq avtomatik tanınmır. Yeni production model yerləşdirilməyib.

## Mərhələ 3 — Python konkret işi

Mövcud optional `python_analysis.inspect/review`-a `layerId` əlavə edilib. Artıq kompozisiyanın fonu ayrı materialın konturunu gizlətmir. Native maska və kadr mövqeyi qorunur; isolated layer rendering görünürlük və opacity-ni intentionally nəzərə almır. Heç bir project write yoxdur. Bütün kompozisiya əvvəlki default-dur. UI AI idarəetmə mərkəzindən Analiz mənbəyi seçimi; ayrıca Python quraşdırmayan istifadəçiyə təsir etmir. Controlled test: 256-piksel bütöv fonun altında 18 piksel, 2 ayrı komponent; hidden + opacity 0.25 + mask + native frame placement dəqiq; SDK/CLI/REST/MCP parity. Altı reviewed editable archive yenidən açılaraq 12 material qatının exact RGBA hash və pixel count nəticəsi real OpenCV plugin ilə yoxlanıb. Stress arxivində əlavə iki qat. NumPy/OpenCV müstəqil QA inteqrasiyası; Python JS redaktorunu əvəz etmir.

## Mərhələ 4 — Yeni istifadəçi üçün referans Quick Start

Köhnə üç istiqamət saxlanılır; dördüncü referans istiqaməti artıq birbaşa import → canvas seçim → material tonu preview → ayrı copy → PNG+JSON və editable project ixracına istiqamət verir. Cari sprite adı görünür, yanlış category/lineage target bloklanır, mobile seçilmiş mərhələyə keçid. Chromium EN1440/AZ390 boş layihədən 36×23 driftwood üzərində real UI-only axını: 828 RGBA piksel ixrac edildi, iki dil eyni hash, arxiv real UI ilə açıldı, original və copy ayrı qalır. Bu avtomatlaşdırılmış ilk-istifadə sınağıdır, yeni real insanın rahatlığı haqqında sübut deyil. `sample/reference-06-workflow/quick-start/`.

## Mərhələ 5 — Görünən forma/perspektiv səhvləri

Mövcud `reference_plane.preview` optional `includeLostMask:true` native source texel loss mask verir. Default 3 image, opt-in 4 image; fingerprint və apply əvvəlki kimi. Native pəncərə 17/18 mild compression-da mərkəzi X32 sütununda 23 piksel itirirdi; indi dəqiq qırmızı source overlay bunu göstərir, X32 pin ilə həmin 23 saxlanır və qaçılmaz loss X33-ə keçir. SDK/CLI/REST/MCP exact, EN1440/AZ390 actual browser. Perspektiv parametrləri açıq annotated planar səthdir; görünməyən obyekt məlumatı yaradılmır. `sample/reference-06-workflow/plane-lost-source/`.

## Qalan real 0.6 sərhədləri

- Reviewed local material coverage artıb, amma istifadəçi seçməli və yoxlamalıdır. Böyük rastrda 128 namizəd və klik yükü hələ problem. Eyni rəngli eyni bağlı komponent daxilində ayrı materialları universal şəkildə tanımaq olmaz. Avtomatik təklif eksperimental olaraq qalır; zəif ML modeli deploy edilmir.
- Artist səviyyəsində mürəkkəb siluet, görünməyən səthlər və automatic camera adaptation həll edilməyib. Mövcud planar/explicit reconstruction yalnız sübut olunan scope.
- 6 orijinal controlled native fixture xarici müəlliflər üzrə ümumi art/generalization sübutu deyil. Canlı Vision provider açar olmadan yoxlanmayıb; local yol işləyir. 
- Əsl yeni istifadəçi ilə köməksiz 10–15 dəqiqə acceptance, exact candidate Windows/macOS/Linux CI və bədii qəbul ayrıca qalır. Versiya yüksəldilmir.

## Mərhələ 6 — Redaktə olunan referansdan actual oyun mühərrikinə

Altı diaqnostik ailədən əczaxana rəfinin reviewed editable arxivi mövcud Willow Market səhnəsinə yerləşdirildi; 71×44 native canvas, 3 ayrı qat, açıq anchor [36,42], 58×8 əl ilə müəyyən edilmiş collision footprint. Orijinal PNG və arxiv dəyişmədi, full portable project təzə id ilə açıldı, hər qatın RGBA hash-i eynidir.

- Godot 4.8 actual headless: native TileMapLayer 120 hüceyrə, 14 prop anchor və 4 dünya kənarı toqquşması, 13 prop + player Y-sort, örtüyün arxasına keçid.
- Phaser 4.0 actual Chromium: səhnə və toqquşma, Y-sort; faktiki viewport-da yerləşdirilmiş rəfin 1693 qeyri-şəffaf pikselindən Python/NumPy/OpenCV ilə **1693/1693 exact, 0 fərq**.
- Bütün bunlar native placement/export dəlilidir, yeni bədii asset balı və avtomatik collision/anchor inference deyil.

Təkrar icra və şəkillər: `sample/reference-06-workflow/engine-placement/README.az.md`.

## Yekun faktiki regressiya (25 dekabr)

- **Final sabit kod, tam suite:** `SPRITEFORGE_TEST_PYTHON=/path/to/venv/bin/python SPRITEFORGE_TILESET_ROUTE_CHECK=1 node --test --test-concurrency=5 tests/*.test.js` (Chromium path ayrıca konfiqurasiya olunmuşdu). **950 test, 950 pass, 0 fail, 0 skip**, 440.83 s. Buraya əvvəl şərti olan Tileset Creator route da daxildir. İlk development-time full run 950 total / 948 pass / 1 fail / 1 skip: yeni Quick Start import etdiyi browser module route həmin anda whitelist-ə əlavə olunmamışdı (404). Route düzəldildi, 3/3 focused regression keçdi, sonra bütün sabit suite bir dəfədə 950/950 keçdi. Hər iki log saxlanır.
- Local readiness gate **23/23 mərhələ**: 245/245 fokus Node test (tam 950-nin tərkibində), 14 actual browser yoxlaması, Python health və 2 frozen material replay/topology/layer runtime daxil. Gate başladıqdan sonra ayrıca əlavə edilmiş greenhouse upper-bound replay və OpenCV verification hər ikisi keçdi; final CI script onları da işlədir, bu 2 yoxlamanı həmin 23 mərhələnin içinə saxta şəkildə saymırıq. GitHub remote CI bu branch-də işə salınmayıb.
- Installed runtime clean npm: **5 974 104 packed / 9 913 057 unpacked B / 482 files**; native package, CLI, SDK, compact lean MCP, HTTP, optional Python, Godot/Phaser ZIP, Quick Start desktop/AZ mobil yoxlanıb. Ayrı local test tarball SHA256 `750d8bbc0230e3caba754b18ca4324b072d1fb7c455dd4f50bfb93b28d3ea718`, package version 0.5.0. Research dataset və 232 proof faylı runtime tarball-a daxil deyil.
- 372 default public tools/19 compact startup; frozen schema registry 4/4. 3 optional Python tools əvvəlki kimi ayrıca aktivləşdirilir. No destructive edit, no automatic model deployment.
- Bu nəticə **0.6 lokal beta namizədinin** texniki əsasını gücləndirir. 0.6 release hələ təsdiqlənməyib: real yeni istifadəçinin köməksiz acceptance-i, xarici müstəqil üslublar üzrə avtomatik tanıma və vizual keyfiyyət, exact candidate GitHub OS matrix ayrıca qalır.

Tam loglar `sample/reference-06-workflow/regression/`. Mənbə branch-i və dörd əvvəlki ref müstəqil bare restore ilə doğrulanan Git bundle-da saxlanır; GitHub push/merge/release yoxdur.
