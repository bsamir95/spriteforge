# Material Learning Quality Pro — geniş müəlliflərarası keyfiyyət sınağı

**Nəticə: tədqiqat, buraxılış yoxdur.** Yeni material nümunələri və ayrıca context-aware model real öyrədilib. Lakin yeni bədii üslublarda avtomatik material tanıma hələ etibarlı deyil. Bu mərhələ uğursuz modelin production-a salınmamasını və əsas problemin rəng yox, materialın semantik konteksti olduğunu göstərir.

## 1. Mənbələr və dondurulmuş məlumat

Rəsmi müəllif/yayımlayıcı OpenGameArt səhifəsi və lisenziya ayrıca təsdiq edilib. Mənbələrdə AI/ML istifadəsinə qadağa qoyan CraftPix daxil edilməyib ([rəsmi şərtlər, §3.1.1](https://craftpix.net/file-licenses/)). Yalnız CC0 və CC BY 4.0 art istifadə olunub; pullu paket, müəllifi/lisenziyası naməlum internet şəkilləri, oyun fayllarından icazəsiz çıxarış və tutorial nümunələri təlimə salınmayıb.

- **Train:** [Idylwild inventarı](https://opengameart.org/content/idylwilds-inventory), [Idylwild zireh paketi](https://opengameart.org/content/idylwilds-armory), [zwonky qablar](https://opengameart.org/content/various-containers); CC0, iki müəllif.
- **Validation:** [wareya 255 native tiles](https://opengameart.org/content/versatile-255-tile-pixel-art-pack), CC0, əvvəlkilərdən ayrı müəllif.
- **Test:** [Clodo keramika](https://opengameart.org/content/free-ceramic-jars), CC BY 4.0; [NettySvit mushroom village](https://opengameart.org/content/mushroom-village-tileset), CC0; [stealthix RPG icons](https://opengameart.org/content/16x16-rpg-icon-pack), CC0; [Pixelandbeans cottage furniture](https://opengameart.org/content/cottage-core-bedroom-furniture-set), CC BY 4.0. Heç bir test müəllifi yeni train/validation mənbələrində yoxdur.

Crawl CC0 əvvəlki train olduğu kimi saxlanılıb; DawnLike artıq açıqlandığına görə yeni test deyil və bu mərhələdə train/validation-a da götürülməyib. Native V3 əvvəlki train və validation qorunub, V3 test yenidən model seçimində istifadə edilməyib.

Mənbələrin SHA-256, yükləmə URL-ləri, müəllif və lisenziya, native crop koordinatları, ayrıca annotation mask və image/RGBA hash-ləri `sample/material-learning-quality-pro/manifest.json`, `originals/`, `LICENSES.md` içindədir. Manifest **model fit-dən əvvəl** dondurulub: `99af03153eff1efa29e12e147055c834fc74904d261e6a427b0da38525df5fb9`. CC BY 4.0 müəlliflərinə kredit qalır; dəyişikliklər yalnız native crop və ayrıca tədqiqat mask/board-u. Native PNG-lər rescale edilməyib. Zwonky atlasının opaque boz fonu vizual yoxlamada aşkar edildi və material etiketlərindən xaric edildi; orijinal şəkil toxunulmazdır. Qarışıq metal/dəri, qaranlıq kontur, şəffaf hissələr, qeyri-müəyyən material naməlum saxlanıb; model təxminindən annotation yaradılmayıb.

| Yeni məlumat | Train | Validation | Test |
|---|---:|---:|---:|
| Şəkil / müstəqil ailə | 39 / 32 | 8 / 8 | 21 / 21 |
| Etiketli material pikselləri | 7 030 | 557 | 13 429 |
| Açıq out-of-scope piksellər | 2 349 | 117 | 231 |
| Qiymətləndirilməyən opaque piksellər | 5 092 | 540 | 4 167 |

`review-train.png`, `review-validation.png`, `review-test.png`: həqiqi native source/annotation müqayisəsi, əl ilə baxılıb düzəliş edilən sərhədlər daxil. Recolor və yaxın variantlar eyni ailə sayılır. Yeni təlimdə 3 keramika ailəsi/2 müəllif əlavə edildi (urn, rounded pottery, teapot); əvvəlki native keramika ailəsi də train-də qalır. Yeni testdə 7 fərqli bütöv keramika silueti var, hamısı **bir** müəllif Clodo-dandır; bu, 7 müstəqil müəllif deyil.

İki qarışıq ayrıca diaqnostika (`diagnostics/manifest.json`): Idylwild dəmir külüng (50 taxta + 50 metal etiketli pixel, ümumi kontur naməlum), NettySvit dibçək (92 bitki + 121 keramika piksel; torpaq/qarışıq kənar naməlum). Bunların heç biri ML train/validation/test şəkli deyil; yaxın ailə variantları da ML datasında yoxdur. Mənbə müəllif domenləri əvvəlki split-lərində qalır; diaqnostika yalnız ayrı guided workflow sınağı üçündür.

## 2. Fərqli iki faktiki öyrətmə

Əvvəlki V3 local RGB/Lab/HSV + 3×3/7×7 texture feature-ləri (29 göstərici) eyni formadadır. Yeni context modeli 21 əlavə göstərici (cəmi 50): görünən siluet bbox koordinatları, nisbi mövqe, sıra/sütun alpha doluluğu, obyekt nisbəti, bağlı komponent sahə və koordinatı, RGB rəng tezliyi, bütün obyekt Lab mean/std və yerli kontekst fərqi. Bunlar yalnız native RGBA-dan hesablanır, təlim etiketi və maska xüsusiyyət kimi modelə verilmir. Opaque atlas fonu alpha-nı çaşdıra bilər; mənbə dəyişdirilmədiyi üçün bu məhdudiyyət qalır.

Hər ikisi həqiqi NumPy MLP, family-balanced batch, eyni təlim proseduru. Validation yalnız əvvəlki native validation və yeni wareya müəllifindən ibarətdir. Model seçimi əvvəlcə validation calibration gate, sonra hər iki validation domeninə eyni çəkili raw macro-F1 − 0,2 × unsupported false acceptance. **Model seçimi və confidence/margin yazıldıqdan sonra** test crop-ları ilk dəfə feature tensoruna decode edildi; `selection-before-test.json` bu sıralamanı və sıfır test decode sayını saxlayır. Mənbələrin bütöv fayl hash-ləri provenance üçün əvvəlcədən yoxlanılıb. Validation hər iki namizədin gate-ini keçirmədi; local model nisbi üstün validation score (0,3282 > 0,2779) ilə əvvəlcədən seçildi; context test nəticəsinə görə yenidən seçilmədi.

## 3. Eyni yeni testdə nəticələr

| Namizəd | Raw accuracy | Raw macro-F1 | Qəbul dəqiqliyi | Əhatə | Məlum unsupported səhv qəbulu |
|---|---:|---:|---:|---:|---:|
| Köhnə V3 | 20,07% | 29,67% | 17,50% | 57,19% | 58,44% |
| Əvvəlki external-data enriched | 8,62% | 18,67% | 10,26% | 38,51% | 61,90% |
| Yeni local (validation seçimi) | 6,11% | 14,13% | 16,59% | 21,47% | 4,76% |
| Yeni context | 14,31% | 30,05% | 12,87% | 25,22% | 3,90% |

Qəbul dəqiqliyində known unsupported yanlış qəbul denominatora daxildir. Clodo və Pixelandbeans daha irihəcmli native artwork olduğuna görə pixel sayında üstün gəlir; hər müəllifə bərabər çəki veriləndə accepted precision/coverage köhnə V3 28,61/66,27%, əvvəlki enriched 21,74/35,19%, yeni local 23,23/26,94%, context 24,83/30,84%-dir. Yeni data artımı dəqiqlikdə universal irəliləyiş yaratmadı. Yeni namizədlər çox məhdud hallarda cavab verərək known unsupported səhv qəbulunu azaldıb; bu avtomatik tanıma uğuru deyil.

### Müəllif üzrə test (dəqiqlik / əhatə)

| Yeni müəllif | Local (validation seçilmiş) | Context |
|---|---:|---:|
| Clodo keramika | 0,00% / 19,33% | 0,00% / 8,64% |
| NettySvit mühit | 45,73% / 22,71% | 99,32% / 60,94% |
| stealthix ikonlar | 12,12% / 41,35% | 0,00% / 5,26% |
| Pixelandbeans mebel | 35,07% / 24,35% | 0,00% / 48,51% |

Context yalnız Netty daş/bitki mühitində nəzərə çarpan dar nəticə göstərdi; eyni model keramika, parça və metalın digər üslublarında uğursuz oldu. Bu dar nəticəni sərbəst semantik dəqiqlik kimi təqdim etmək olmaz.

### Etiket üzrə qəbul edilmiş recall (bütün həmin sinif piksellərinin düzgün qəbul olunmuş hissəsi)

| Material | Test etiketli pixel | Local | Context |
|---|---:|---:|---:|
| Taxta | 468 | 0,00% | 0,00% |
| Daş | 392 | 0,00% | 62,24% |
| Bitki | 278 | 26,98% | 69,42% |
| Parça | 4 174 | 9,51% | 0,00% |
| Metal | 192 | 4,17% | 0,00% |
| Keramika | 7 925 | 0,00% | 0,00% |

Qəbul edilməyən və səhv piksellər düzgün kimi sayılmayıb. Yeni local known unsupported 11/231, context 9/231 səhv qəbul etdi. Yeni local 1 370 qiymətləndirilməmiş opaque pikselə təklif verib; düzgünlüyü məlum deyil. `research/evaluation.json` bütün confusion matrices, per-image/source/class metrics, accepted unassessed sayları və calibration tarixçəsini saxlayır. `research/holdout.png` vizual müqayisədə real zəiflikləri göstərir. 85% accepted, 40% coverage, 70% raw macro-F1, hər sinif ≥40% accepted recall və müəllif/ailə dəstəyi buraxılış gate-ləri **FAIL**. Yalnız known unsupported səhv qəbulu meyarı yeni seçilmiş local üçün keçib; bu yetərli deyil.

## 4. Yalnız validation: material kateqoriyası öncədən verilərsə

Fərqli, real istifadəçi seçimindən ilhamlanan təhlükəsiz təcrübə: hipotetik istifadəçi yalnız mümkün material kateqoriyalarını bildirir (məsələn, “taxta və metal”), pixel koordinatı/maska vermir. Burada ideal siyahı reviewed ground truth material adlarından **simulyasiya** olunub, həqiqi insan testi deyil. Əvvəl seçilmiş local modelin confidence və margin həddi dəyişmir; icazə verilməyən kateqoriyalar sadəcə reject olur, digər sinifə keçmir və probability yenidən normallaşdırılmır. V3 native və wareya validation-only:

| Yanaşma | Qəbul dəqiqliyi | Əhatə | Unsupported səhv qəbul |
|---|---:|---:|---:|
| Sərbəst model | 85,01% | 45,32% | 63,64% |
| Simulyasiya edilmiş məlum kateqoriya filtri | 92,07% | 43,33% | 39,01% |
| Natamam kateqoriya siyahısı (bir həqiqi material qəsdən çıxarılıb) | 99,82% | 7,01% | 0,00% |

Test crop-ları oxunmayıb; accuracy artımı praktiki ümumiləşmə iddiası deyil və 39,01% unsupported səhv qəbul hələ təhlükəlidir. Az coverage ilə yüksək skor almağın niyə yetərli olmadığı son sətirdə aydın görünür. `research/category-hint-validation.json` bütün audit metriklərini saxlayır.

## 5. Təkrarlama, qərar

Dataset və maskların həqiqi Python re-extraction-u byte/hash exact; iki tam yeni local/context təlimi **weights, selection, evaluation, holdout PNG byte-identical**. Fokus testlər: 3/3 keçib (real Python işə düşüb, bütün 68 şəkil və mask hash/opacity yoxlanıb, iki diaqnostika ayrı qalıb). Model çəkiləri yalnız research fayllarıdır; production core, optional Python registry, UI, MCP/SDK/CLI-də avtomatik model qoşulmayıb. npm runtime dataset və weights-i daşımır.

```sh
node scripts/material-learning/extract.js output/material-learning/data-v3 scripts/material-learning/manifest-v3.json
python -B scripts/material-learning/prepare-quality-material-data.py output/material-learning/quality-reextract
python -B scripts/material-learning/quality-context-pilot.py output/material-learning/data-v3 output/material-learning/quality-run
python -B scripts/material-learning/validate-quality-category-hints.py output/material-learning/data-v3 output/material-learning/quality-run output/material-learning/category-hints.json
SPRITEFORGE_TEST_PYTHON=/path/to/python node --test tests/material-learning-quality-pro.test.js
```

**Tövsiyə:** hazırda açıq material kateqoriyası seçimi + insan/agentin reviewed seed və mask məlumatı + mövcud Reference Studio qeyri-dağıdıcı preview/apply/Undo iş axını daha etibarlı əsasdır. Tək lokal və shape feature-lərdən materialın həqiqi semantikasını zorla çıxarmaq düzgün deyil. Daha geniş, müstəqil müəllifli, reviewed metal/parça/keramika, struktur/obyekt kateqoriyası annotasiyası və yeni dondurulmuş holdout tələb olunur. Bu Clodo, Netty, stealthix, Pixelandbeans dəsti artıq nəticəsi açılmışdır; növbəti təlimdə onu “blind” test kimi istifadə etmək olmaz. Eyni test üzərindən yeni hiperparametr axtarışı dayandırılıb; heç bir release/push/main əməliyyatı edilməyib.
