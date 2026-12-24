# Material Learning Pro — iki real lokal öyrətmə pilotu

Baza: `work/optional-python-analysis-pro` `102a8d4`. Yeni ayrı branch: `work/material-learning-pro`. Audit və Python branch-ləri dəyişilməyib. Modelin məqsədi material bölgələri üçün köməkçi təxminlərdir; SpriteForge-un hazır editable Reference Studio axınını əvəz etmir. Bu sınaq generativ şəkil modeli, LLM, RL və ya hazır ümumi semantik rekonstruksiya sistemi deyil.

## Məlumat və metod

Yalnız repository-dəki əvvəlki native SpriteForge rəsmləri seçilib (alder family, Willow Court, original ruin, native material və prop pilotları; müvafiq mənbələr `sample/` və əvvəlki `docs/ASSET-PRODUCTION-PILOT*.az.md`). Xarici şəkil endirilməyib. `manifest.json` və `manifest-v2.json` konkret asset və rəssamın yaratdığı qat adlarını explicit Wood/Stone/Vegetation/Other kimi etiketləyir. Qaranlıq kontur, işıq və tekstura həmin materialın qatındadırsa həmin sinfə düşə bilər. Sərbəst, qarışıq, naməlum və yarı-şəffaf piksellər təlimə daxil deyil. Etiketlər semantik insan piksel-piksel maskası deyil; editable layer əsaslı zəif nəzarətdir. Mənbə render native Engine-dən gəlir; yalnız üst görünən və faktiki kompozit RGBA ilə eyni opaque piksel etiketlənir. Hər mənbənin və maskanın SHA-256 identikliyi saxlanılır.

Python/NumPy/OpenCV: 29 rəng/yerli tekstura/geometriya göstəricisi; 48→24 gizli ReLU neyronları, 4 sinifli softmax, mini-batch gradient və Adam, cross-entropy; sabit seed 7183, 80 epoch, validation macro-F1 ilə model seçimi. Bütün eyni obyekt ailəsinin variantları yalnız bir split-dədir. Hər iki model eyni təlim proseduru ilə hazırlanıb. Simple baseline train rənglərinin ən yaxın RGB palitra sinfidir; test rəngləri öyrətmədə istifadə olunmur. Qəbul həddi yalnız validation əsasında seçilir. V1 test açıqlandıqdan sonra həmin obyektlər V2 təliminə keçir; V2 test isə yeni 6 ailədən əvvəlcədən ayrılıb, ona görə iki test dəsti arasında birbaşa performans trendi iddiası yoxdur.

## Real nəticələr

| Ölçü | V1 | V2 (fərqli, yeni holdout) |
|---|---:|---:|
| Train şəkilləri / ailələr | 11 / 9 | 21 / 18 |
| Validation şəkilləri / ailələr | 4 / 4 | 5 / 5 |
| Test şəkilləri / ailələr | 5 / 4 | 6 / 6 |
| Train / validation / test etiketli piksellər | 17193 / 4108 / 4388 | 27148 / 5132 / 7199 |
| Test, bütün etiketli piksellər üzrə accuracy | 78,76% | 68,45% |
| Test macro-F1 | 73,06% | 57,96% |
| Rəng-only baseline accuracy | 70,40% | 73,90% |
| Validation-dan seçilmiş confidence həddi | 0,55 | 0,75 |
| Həddi keçən test coverage / accepted accuracy | 98,59% / 79,15% | 85,72% / 73,26% |
| Qərar | research-only | research-only |

Əvvəlcədən müəyyən edilən gate: qəbul edilən piksellərdə ≥85% accuracy, ≥40% coverage, bütün test pikselində macro-F1 ≥70%, hər sinif accepted recall ≥40%. **Heç biri bütün meyarları qarşılamadı.** V1 xüsusilə keramika/other→wood səhvi, V2 daha çətin yeni holdout-da körpü taxtası və agave, qarışıq dəri/metal əşyaları. V2-nin əlavə datası daha böyük olsa da yeni testdə sadə rəng baseline-ını keçmədi. `other` çox müxtəlif materialları tək sinifdə birləşdirir, yanlış yüksək confidence göstərə bilir. Bu rəqəmlər etiketli piksel üzrədir, bütün obyektin/məhsulun keyfiyyət faizi deyil. Pixel-level yaşıl etiketi görmək “AI materialı başa düşür” demək deyil. Hər iki modelin yerləşdirilməməsi düzgün qərardır; npm runtime və editor/MCP davranışı dəyişdirilmir.

Sübut: `sample/material-learning-pro/research-v1/` və `research-v2/` içində JSON çəkilər (yalnız rəqəmlər, pickle yoxdur), confusion matrix, hər mənbə hash-i, history, holdout board. Hər iki dataset source+mask hash-ləri təkrar extraction-da eyni; eyni pinned Python backend ilə təkrar təlimdə çəkilər və bütün evaluation JSON byte-identical olub. Research-only preview işlədilib: əvvəl görmədiyi native stump 56×48, 1385 opaque piksel, 1246 confidence həddini keçib; manual ground truth olmadığına görə bu sınağa accuracy verilmir. Orijinal PNG toxunulmaz qalır.

## Təkrar sınaq

Source checkout və əvvəlki optional Python üçün quraşdırma (`PYTHON-ANALYSIS.az.md`) tələb olunur. npm core üçün heç bir yeni dependency yoxdur.

```sh
node scripts/material-learning/extract.js output/material-learning/data-v1 scripts/material-learning/manifest.json
OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 .venv-python-analysis/bin/python scripts/material-learning/train.py output/material-learning/data-v1 output/material-learning/run-v1
node scripts/material-learning/extract.js output/material-learning/data-v2 scripts/material-learning/manifest-v2.json
OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 .venv-python-analysis/bin/python scripts/material-learning/train.py output/material-learning/data-v2 output/material-learning/run-v2
# Explicitly experimental, separate new directory; input PNG is never edited.
.venv-python-analysis/bin/python scripts/material-learning/predict.py sample/material-learning-pro/research-v2/weights.json sample/asset-production-pro/pilot16-stump/stump.png output/material-learning/stump-research
node --test tests/material-learning-contract.test.js
```

## Növbəti düzgün istiqamət

Material taksonomiyasını `other` əvəzinə ayrı, vizual əsaslandırılmış wood/stone/foliage/cloth/metal/ceramic/soil/water siniflərinə bölmək; hər material üçün müstəqil obyekt ailələri, rəng və işıq variasiyaları, qarışıq material konturlarının əl ilə audited maskaları; user-approved Reference Studio region-larını yeni təlim datası üçün ixrac edən bounded review workflow. Rəng fərqli olsa da materialı tanımaq üçün material-specific local texture və user hint modelini müqayisə etmək. Yeni əvvəldən kilidlənmiş holdout olmadan modelə “daha yaxşı oldu” deməmək. Səhv təxminləri avtomatik edit və ya approve etmək olmaz.

## Dec25 — Gecəlik V3: ayrıca material sinifləri və təhlükəsiz seçim

V1/V2-dəki heterogen `other` artıq material sinfi kimi istifadə edilmir. V3 altı açıq materialı (taxta, daş, bitki, parça, metal, keramika) ayırır. Açıq məlum, modelin əhatə etmədiyi dəri, şüşə, su, torpaq, insan üzü/saçı kimi piksellər ayrıca **imtina nümunəsi** (254), heç qiymətləndirilməmiş və qarışıq piksellər isə 255 saxlanılır. 254 sintez olunmuş səkkizinci semantik material deyil; təhlükəsiz imtina çıxışıdır. `manifest-v3.json` görünən müəllif qatlarını etiketləyir; qarışıq keramik dükan qatında parça hissəsi və örtüyün taxta dirəkləri müəllifin çəkim reseptinə baxılaraq ayrıca koordinat sərhədlərindən kənarda saxlanılır. Yalnız tam opaque və native Engine kompozisiyası ilə faktiki eyni olan piksellər etiketlənir. Əvvəlki görülmüş test ailələri V3-də təlim və ya validation üçün istifadə edilib, V3 test dəstinə daxil edilməyib.

Yeni testdə beş əvvəldən istifadə edilən (lakin V1/V2 material modelinə göstərilməmiş) native oyun asset ailəsi: kötük, yonulmuş daş pillə, yaşıl fidan sırası, bağ işçisi, metal zirehli cəngavər; ayrıca iki yeni native **diaqnostik fixture** (taxta dəstəkli keramika həvəng və parça tutacaqlı dəmir çaydan). Glazed yuma qabı ayrıca validation fixture-dır. Bu üç şəkil `author-v3-fixtures.js` ilə həqiqi SpriteForge `draw.stroke`/MCP-yə uyğun core əməliyyatlarında native ölçüdə ayrı redaktə olunan qatlardan yaradılıb, editable archive yenidən açılıb eyni PNG təsdiqlənib. Onlar kommersiya səviyyəli sənət iddiası deyil; istehsal holdout nəticəsindən ayrıca göstərilir. Keramika üzrə həqiqi müstəqil təlim ailəsi yalnız bir dənədir, həqiqi test ailəsi isə sıfırdır. Bu dataset hələ sərbəst material identifikasiyasının buraxılması üçün kifayət deyil.

| Məlumat | Təlim | Validation | Yeni saxlanmış test |
|---|---:|---:|---:|
| Şəkil / ailə sayı | 28 / 23 | 8 / 7 | 7 / 7 |
| Etiketli material pikselləri | 31 314 | 7 483 | 2 999 |
| Açıq əhatədən kənar piksellər | 2 274 | 488 | 126 |

29 rəng/tekstura/geometriya xüsusiyyəti, 64→32 gizli laylı NumPy MLP, 6 material + imtina çıxışı, hər material üçün ailə-balanslı batch sampling; fixed seed 9287, 80 epoch. Epoch 18 validation-dan seçildi; confidence 0,95 və margin 0,10 yalnız validation üzərində təyin edildi. Aşağıdakı meyarlar testdən əvvəl müəyyən olunub: accepted precision ≥85%, coverage ≥40%, macro-F1 ≥70%, hər sinif accepted recall ≥40%, açıq unsupported false acceptance ≤10%, hər sinifdə ən azı iki müstəqil həqiqi train və test ailəsi. Validation kalibrasiyası özü keçmədi (84,28% accepted precision, 36,80% coverage, 34,02% false acceptance).

| Yeni V3 holdout | Real ölçü |
|---|---:|
| Raw material accuracy / macro-F1 | 58,39% / 49,11% |
| RGB-only raw accuracy / macro-F1 | 40,45% / 38,31% |
| Ehtiyatlı modelin accepted precision¹ / coverage | 76,02% / 38,91% |
| Məlum unsupported material yanlış qəbul | 13/126 (10,32%) |
| Eyni yeni holdout-da V2, köhnə dörd siniflə | 64,47% precision / 84,46% coverage |
| Eyni yeni holdout-da V3, həmin köhnə dörd sinfə birləşdirilmiş | 86,72% precision / 38,91% coverage |

¹ Dəqiqlik denominatorunda açıq məlum unsupported piksellərin yanlış material kimi qəbulu da sayılır. Son iki ölçü altı sinifli dəqiqlik deyil, əvvəlki daha geniş siniflərə birləşdirilmiş ayrıca müqayisədir və unsupported etiketi bu legacy müqayisəyə daxil deyil. Yüksək seçmə dəqiqliyi əhatənin azalması hesabınadır; birbaşa “model daha yaxşı oldu” və ya premium iddiası yoxdur.

Qəbul edilmiş siniflərin recall-ı taxta 40,35%, daş 64,07%, bitki 100% (yalnız 78 test pikseli), metal 19,12%, parça və keramika 0%. Bütün qoyulmuş buraxılış gate-ləri uğursuzdur. Xüsusilə model əsl parça papağı taxta kimi qəbul etmiş, zirehi tam anlaya bilməmiş, keramika həvəngin böyük hissəsindən imtina etmişdir. 322 qiymətləndirilməmiş opaque pikselə model material təklifi verib, onların düzgünlüyü məlum deyil. Model **research-only**; production UI/CLI/MCP/SDK avtomatik material modeli qoşulmur.

### Mərhələ 8 — mövcud Reference Studio ilə az sayda manual işarə

Mövcud `reference_segmentation.preview` mühərriki yenidən yazılmayıb. V3 yeni holdout-dan iki etiketli regionu olan beş şəkil seçildi; hər region üçün iki simulyasiya edilmiş pozitiv klik (tam ground-truth yalnız düzgün klik mövqeyi seçmək üçün istifadə olunub, alqoritm yalnız klikləri və opaque səthi alır). Kliklərdən başqa 1 658 məlum material və 120 açıq unsupported piksel qiymətləndirildi. İki tək regionlu şəkil mövcud alətin minimum iki part qaydasına görə atlandı. Bu avtonom tanıma testi deyil və həqiqi istifadəçi araşdırması deyil.

- Mövcud seeded alqoritm: **95,67% accepted precision, 84,62% coverage**, açıq unsupported yanlış qəbul 5/120 (4,17%).
- Eyni kliklə ən yaxın RGB: 74,35% accepted precision, 89,81% coverage, unsupported yanlış qəbul 4/120 (3,33%).
- Seeded alət 190 qiymətləndirilməmiş opaque pikselə də təklif verib; bunlar doğru hesab edilməyib. Beş project preview-nin ikisində `no-unassigned-remainder` qoruma qaydası tətbiq olunub, həmin preview-lər avtomatik apply edilməyib.
- Dəmir çaydan diaqnostik nümunəsi real SDK-yə uyğun `image.import → reference_segmentation.preview → approved apply` ilə təmiz in-memory project-də yoxlanılıb: kompozit eyni, mənbə eyni, ayrı redaktə olunan qatlar, bir revision, portable reopen və Undo eyni. Bu sınaqdakı test approval istifadəçi layihəsinə aid deyil. Modelin öz təxminləri tətbiq edilməyib.

`predict-v3.py` yalnız research-only ayrı qovluğa, opaque və bir-birinə toxunmayan mask namizədləri, qalan RGBA və source SHA yazır. Mənbə PNG toxunulmazdır; ilkin çaydan sınağında 613 opaque pikseldən 187 model namizədi (bəzisi yanlış material), bütün qalan piksellər eyni RGBA olaraq residual-a saxlanıb. Maskalar yalnız insan tərəfindən yoxlanıb düzəldildikdən sonra mövcud `reference_component.multi_preview` alətinə verilə bilər; ayrıca apply approval tələb olunur. Heç bir avtomatik project yazısı, yeni tool qeydiyyatı, API/provedor və npm dependency yoxdur.

### Təkrarlama və sübut

```sh
node scripts/material-learning/extract.js output/material-learning/data-v3 scripts/material-learning/manifest-v3.json
OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 .venv-python-analysis/bin/python scripts/material-learning/train-v3.py output/material-learning/data-v3 output/material-learning/run-v3
node scripts/material-learning/benchmark-guided-v3.js output/material-learning/data-v3 output/material-learning/run-v3/guided-benchmark.json
.venv-python-analysis/bin/python scripts/material-learning/predict-v3.py output/material-learning/run-v3/weights.json sample/material-learning-pro/v3-fixtures/iron-kettle.png output/material-learning/kettle-preview
SPRITEFORGE_TEST_PYTHON=.venv-python-analysis/bin/python node --test tests/material-learning-contract.test.js tests/material-learning-v3.test.js
```

Sabit saxlanmış editable arxivlərdən iki faktiki extraction və təlim nəticəsi (dataset.json, weights.json, evaluation.json, holdout.png) byte-identical. 4/4 focused test (Python həqiqətən işə düşdü; mask alpha, source identity, səhv weights, ölçü və existing-output qorunması yoxlandı). V3 sübutları: `sample/material-learning-pro/research-v3/` (holdout, original guided native sheet, report/weights, candidate mask/inference), `sample/material-learning-pro/v3-fixtures/` (orijinal editable fixture-lər). Məqsəd: indi annotasiyaların keyfiyyətini və real müstəqil obyekt ailələrinin sayını artırmaq; təxminlər qəbul edilməyən yerdə manual guided axınla işləmək, yeni dataset olmadan eyni holdout-da yenidən hiperparametr tənzimləyib “yeni test” kimi göstərməmək.

### Zəif hissəyə başqa yanaşma: müstəqil ailə şahidləri (yalnız validation)

V3 holdout artıq açıqlandığına görə modelin nəticəsinə baxıb həmin test üzərində ikinci optimallaşdırma edilmədi. Fərqli qeyri-parametrik üsul `validate-family-retrieval.py`: eyni 29 göstərici, hər material+təlim ailəsindən maksimum 24 real piksel prototipi; iki müstəqil ailə uyğunluğunu tələb edən ikinci ən yaxın məsafə. Bir keramika ailəsi olduğuna görə bu material ümumiyyətlə təklif edilmir. Məsafə və margin yalnız validation dəstindən kalibrasiya olunur, test piksel faylları oxunmur. V3 test faylları olmayan ayrıca qovluqda təkrar icra edildi və bütün nəticə JSON byte-identical oldu.

| Yalnız validation | V3 MLP | Alternativ retrieval |
|---|---:|---:|
| Accepted precision | 84,28% | 92,87% |
| Coverage | 36,80% | 10,30% |
| Açıq unsupported false acceptance | 34,02% | 2,87% |

Alternativ daha ehtiyatlıdır, lakin demək olar on pikseldən doqquzundan imtina edir; coverage gate-i keçmir. Bu yeni holdout-da yaxşılaşma iddiası deyil. Yeni tədqiqat namizədini production-a buraxmamaq və mövcud insan işarəli Reference Studio axınını istifadə etmək qərarı qüvvədədir. `family-retrieval-validation.json` və ayrıca focused contract test (1/1) sübutdur. Yeni gerçək material ailələri hazırlanmadan daha çox hiperparametr sınağı üçün V3-ü “gizli test” saymaq olmaz.
