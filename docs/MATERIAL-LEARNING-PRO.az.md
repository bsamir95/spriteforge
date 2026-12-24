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
