# Gecəlik modul memarlıq variasiyaları — ilk ayrı pilot

Baza: `870f8b68` (yerli 0.6.0-rc.1), branch `work/night-modular-buildings`. İşlək Modular Assembly, typed socket, Modular Span və Building Constructor təkrarlanmayıb. Mövcud `building_constructor.preview/apply` nüvəsi genişləndirilib. Yeni alət ID-si və versiya dəyişikliyi yoxdur.

## Audit və görülən iş

Əvvəlki konstruktor 5 dam həndəsəsini, düzbucaqlı otaqların birləşməsini, 3 fasad materialını, eyni qapı/pəncərə formasını və sabit dam teksturasını dəstəkləyirdi. Yeni seçimlər əsasən istəyə bağlıdır; köhnə reseptin sahələri və nəticəsi saxlanır.

- 9 dam forması: əvvəlki 5-ə əlavə 2 istiqamətli qırıq maili (gambrel) və barrel/tağvari dam. Dəyişən riyazi hündürlük sahəsi, eyni ümumi dam qrupunda ortaq künclər; piksel miqyası dartılmır. Fiqurlar fərqli həqiqi siluet verir, sadəcə rəng dəyişmir.
- Dam örtüyü: klassik gil kirəmit, şifer, saman və taxta lövhə. Həqiqi fərqli tekstura ritmi; eyni dam həndəsəsinin otaqlarında material dəyişməsi dam qrupunu bölmür. Otaq üzrə ayrıca fasad/dam örtüyü; aydın miras qaydası. Terras dam örtüyünü, qeyri-qapalı otaq divar fasadını qəbul etmir.
- Fərqli doğrama: iti tağ, oval, kepenk, dar pəncərə və pəncərəsiz; iki qanadlı enli qapı, iti və dairəvi tağlı qapı. Bunlar native divar müstəvisində kontur maskalarıdır; perspektiv və dərinlik sırası eynidir.
- Girişin seçilmiş xarici cənub/şərq xana divarına yerləşdirilməsi; daxili və görünməyən divar rədd edilir. Eyni sxemdə daha geniş qapı həqiqətən 20 dünya pikseli (24px xanada, standart 16), opak kölgəli oyuq. Otaq toqquşması və dayaq nöqtəsi əvvəlki kimi qalır.
- Daş karniz/pilastr, taxta dayaqlar, keçərli gable sahəsində taxta havalandırma və dairəvi pəncərə. Yetərsiz gable sahəsi metadata-da boş qalır və UI xəbərdarlıq edir; uydurulmuş bəzək görünmür. Baca istəyə görə söndürülə bilir.
- Fasad materialı damın eave üstündəki üçbucaq sahəyə və aşağı-yuxarı fərqli damların açılan divar qovşağına ötürülür. Bəzək dərinlik sırasına tabe; layer-lar görünən piksel sahiblik yazılışı ilə bir-birini səhv örtmür. Dam örtük rənglərinə explicit recipe palitrası və kilidli layihə palitrası üstünlük verir.
- SDK tipləri, mövcud MCP/CLI/REST, EN1440 desktop və AZ390 browser eyni yerdə işləyir. Mövcud browser resept download/reload və saved-plan reopen yeni seçimləri qoruyur.

## Orijinal pilotlar (1× 32px dünya miqyası, işıq sol-yuxarı)

| Nümunə | Ölçü | Dayaq (native px) | Konstruksiya |
|---|---:|---:|---|
| Oakridge double-gate barn | 143×101 | [71,95] | Qırıq maili gil dam, taxta fasad, enli qapı, kepenk; daş/taxta damlı əlavə |
| Ashford pointed-arch chapel | 119×113 | [59,107] | Qotikdan ilhamlanan daş bina, iti tağ pəncərələr, şifer dam, kiçik qüllə, ayrıca dairəvi damüstü pəncərə və giriş |
| Willowbend vaulted workshop | 143×94 | [71,88] | Tağvari saman örtüklü suvaqlı zal, taxta saxlama otağı, oval pəncərələr, dairəvi tağ giriş |

Bu 3 formanın hər biri 5 native raster qatı və orijinal redaktə edilə bilən reseptlə yaranır; 3 standalone arxiv və portable project roundtrip-də piksel bərabərliyi təsdiqlənib. Qatların pixel-depth sahibi görünən hissəni saxlayır, **gizli tam divar/örtülmüş hissə ayrıca çəkilib saxlanmır**. Damı raster qatdan silib tam iç görünüş almaq və real log-by-log gameplay tikinti simulyasiyası hələ yoxdur; əvvəlki reseptlə yenidən qurmaq olar. Oval pəncərə və tağvari dam faktiki görünür, oval bünövrə isə hələ dəstəklənmir (düzbucaqlı xanalar birləşməsi).

Müstəqil bədii qiymət: ilkin **7.2/10** qaralama qəbul edilmədi. Boş gable sahələri, itən girişlər, taxta/daş qovşaq və oval pəncərə dərinliyi düzəldildi; sonrakı board **7.5/10**. Hələ premium deyil: ritmik taxta və daş xətləri bəzən təkrar görünür, şifer və saman örtükləri seçilmiş bölgələrdə çox xırda detal yaradır, bəzi fasadlar sadə qalır. Bu pilotun dəyəri əvvəlki tək fasad şablonu yox, eyni alətlə orijinal həndəsi/struktur variasiyaların mümkünlüyüdür; bütün bədii keyfiyyət problemi həll olunmayıb.

## Sübut, sınaq və təkrar

`sample/night-building-variations/`: frozen editable project, manifest (asset ID, native ground anchor, pixel hash, toqquşma footprint-ləri, roof metadata, rəsm style), 3 PNG, 1× / 3× board, əvvəl/sonra 2×, browser screenshots və report. Bütün artwork orijinal code-native SpriteForge render; imagegen və xarici pixel asset import istifadə edilməyib.

```sh
node scripts/fixtures/asset-production/night-building-variations.js output/night-building-variations
node --test tests/building-architecture-variations.test.js tests/building-footprint.test.js tests/building-render.test.js tests/building-constructor-independent.test.js tests/building-scene-placement.test.js
SPRITEFORGE_BROWSER_PATH=/tmp/chromium node scripts/check-building-constructor-browser.js output/night-building-variations-browser
```

Focused **22/22 test** (0 fail/skip). Əlavə isolated re-run son provenance yoxlanmasında aparıldı. 4 frozen əvvəlki artwork native RGBA SHA dəqiq, 4 yeni roof variant eyni ridge və fərqli native silhouette, eyni roof/material split-in geometry invariantı, no enclosed transparent holes, locked palette, one-depth-owner, explicit giriş və yanlış seçim atomic rəddi. 3 native pilot / 15 layer / 3 standalone preview exact, exported portable reopen exact; CLI+REST+SDK+actual compact MCP preview/apply eyni PNG. Browser EN1440 və AZ390: legacy ilkin preview, yeni room roof form & per-room materials, 6 appearance seçimi və explicit giriş, yanlış topology, download/import, saved-plan reopen, bir Undo, horizontal overflow yox. Native actual Godot/Phaser runtime bu branch-da işlədilməyib; mövcud canonical scene-placement aləti hər 3 bina üçün native anchor/footprint qaytarıb. Ümumi regressiya və birləşmiş səhnə ayrıca root QA-sıdır.

Main/push/release yoxdur. Növbəti iş: daha az təkrarlanan, material-aware sənət detalları, oval əsaslı plan və tam gizli modulların ayrıca tikinti mərhələsi kimi saxlanması (yeni tələblər), real game scene və istifadəçi yaradıcılıq testi.
