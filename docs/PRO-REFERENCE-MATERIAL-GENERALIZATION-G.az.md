# G — Material tanıma: müəllif nişanları ilə ehtiyatlı lokal təklif

## Qərar

**Tədqiqat tamamlandı, production-a qoşmaq üçün sübut yetərli deyil.** Eyni input şəkil üzərində istifadəçi tərəfindən material nümunələri işarələndikdə lokallıq qaydası rəngin səhnənin bütün sahəsinə yayılmasını xeyli məhdudlaşdırır. Lakin həqiqi qarışıq kənd səhnəsində əhatə cəmi 20,67%, qiymətləndirilməmiş 2 804 pikselə təklif və açıq görünən yanlış sahə yayılması var. Bu yeni model təlimi və ya sərbəst semantik material tanıma deyil. Mövcud material mask, protection və reviewed preview/apply/Undo iş axını saxlanılır; yeni MCP aləti, avtomatik maska/yazı, model weights və ya runtime dependency yoxdur.

## Əvvəlki sübut və real alternativlər

Əvvəlki tədqiqatın eyni yeni müəllif holdout nəticələrində local MLP accepted precision/coverage 16,59%/21,47%, context MLP 12,87%/25,22% idi. Netty domenində kontekst modeli 99,32%/60,94% olsa da digər müəlliflərdə uğursuz idi. Hipotetik material kateqoriyası filtri 92,07%/43,33% validation nəticəsi göstərsə də məlum unsupported səhv qəbulu 39,01% idi. Bu nəticələri keçilmiş gate kimi təkrar təqdim etmək olmaz. [Əvvəlki tədqiqat](MATERIAL-LEARNING-QUALITY-PRO.az.md).

Cari genişləndirilmiş preflight arxivində 93 nümunə, 12 müəllif domeni, 26 851 reviewed opaque piksel və 31 admission blocker mövcuddur; metal, keramika, daş və parça üçün müstəqil təlim/validation/test müəllifi çatışmazlığı qalır. Əvvəlki test artıq exposed-dur. [Müstəqil intake və blocker-lər](MATERIAL-INDEPENDENT-INTAKE.az.md).

Araşdırılan ilkin rəsmi sənədlər:

- [Meta SAM 2](https://ai.meta.com/SAM2/), [tədqiqatın açıqlaması](https://ai.meta.com/blog/segment-anything-2/): promptable obyekt/region maskası, lakin onun maskası materialın semantik adı deyil. Mask seçimindən başqa material təsnifatı və native pixel əhatəsi ayrıca yoxlanmalıdır. Bu mühitdə PyTorch/SAM weights yoxdur; ağır model endirilməyib, API açarı lazım deyil.
- [OpenCV GrabCut](https://docs.opencv.org/5.0/js_tutorials/js_imgproc/js_grabcut/js_grabcut.html): interaktiv ön/arxa plan sərhədini ayırır; material kateqoriyalarını öyrədən sistem deyil.
- [scikit-image marker əsaslı random walker](https://scikit-image.org/docs/stable/auto_examples/segmentation/plot_random_walker_segmentation.html): rəngə oxşar qonşuluqda marker yayılması üçün faydalı prinsipdir. Bu sınaq random walker modelinin implementasiyası deyil; artıq mövcud SciPy ilə sadə simmetrik [Dijkstra](https://docs.scipy.org/doc/scipy/reference/generated/scipy.sparse.csgraph.dijkstra.html) qrafı istifadə olunur.
- [scikit-learn probability calibration](https://scikit-learn.org/stable/modules/calibration.html): kalibrasiyanın fit məlumatından müstəqilliyi və az nümunədə overfit riski. Burada probability iddiası yoxdur; yalnız dondurulmuş validation-dan seçilmiş empirik məsafə/abstention hədləri var.

Mövcud research Python (NumPy 2.3.5, SciPy 1.17.0, Pillow 13.0.0) kifayətdir. Öyrədilmiş yeni neural model olmadığından əlavə təlim datası və parametrlər üzərində model fit edilməyib.

## Data və dondurma

`sample/pro-reference-intelligence-g/material/frozen-inputs.json` SHA256 `11278c61a3929f20ffcdcf5d34ad2e3707474afe5f716548de5cc6bb28cfe940`, əvvəlcədən commit `c229eee`. Əvvəlki licensed CC0/CC BY research materialı orijinal hash/mənbə və kredit linkləri ilə manifestdə qalır; əlavə internet asseti endirilməyib.
- **18 validation:** əvvəlki Wareya 8, Pixel-boy 9, əvvəldən exposed Idylwild qarışıq külüng diaqnostikası 1. Bu, yeni gözlənilməz test deyil; calibration üçün təyinat əvvəlcədən qeyd olunub. Exposed Netty diaqnostikası və bütün əvvəlki source-test müəllifləri istifadə edilməyib.
- **7 xarici test:** [Alex's Assets CC0](https://alexs-assets.itch.io/16x16-rpg-item-pack), 6 müstəqil forma ailəsi. Bu material modelinə əvvəllər run edilməmiş curated test namizədidir, lakin kurator tərəfindən görülüb; sealed/blind insan acceptance deyil.
- **3 daxili scene crop:** faktiki final rooted F kəndi (`59c38677-797`), fərqli authored tikili/prop/tree kateqoriyaları. Dəmirçixana və fənər, çay sahilində ağaclar, araba və hasar. Bunlar eyni F kənd ailəsi, 3 ayrı müstəqil müəllif deyil.
- Snow pot-da görünən 23 ağ/mavi qar pikseli, iki scroll-da 67+67 açıq parchment pikseli əlavə reviewed unsupported maskaya daxil edildi. Əvvəlki RGB source/maska dəyişdirilmədi; əlavə maskalar hash-lıdır. Qara kontur, qeyri-müəyyən hissə unknown qalır.
- Daxili səhnə maskaları faktiki source layer role və topmost opaque görünüşün exact RGBA uyğunluğundan çıxarılıb; damın slate `fabric` rəng rampası parça kimi səhv etiketlənməsin deyə roof/chimney/lean-to hissələri unknown qalıb. Qarışıq rol rəngi, accent, translucent shadow, nonexact occlusion unknown qalır. Native torpaq path-ın artıq məlum source rəng rampası və base kompozitdən yalnız exact torpaq hissəsi out-of-scope; digər terrain unassessed. Bu, insan tərəfindən tam piksellik semantik annotation deyil (xüsusən grass/soil konteksti), konservativ müəllif-metadata holdout-dur; actual source, mask və sərhədlər saxlanıb.
- Maska etiketləri modelə verilmir, yalnız maksimum hər class üçün 2 simulyasiya edilmiş istifadəçi nişanı (class daxili mərkəzi piksel və fərqli çalarlı ikinci piksel), varsa 2 explicit unsupported nişanı. Nişanlar metadata-da koordinat kimi saxlanır və bütün skor denominatorlarından çıxarılır. Hər material kateqoriyası nişanın etiketindən məlumdur; bu həqiqi istifadəçi klik ölçümü və ya avtomatik material tapma deyil.

## Metod və empirik validation

Müstəqil Python kodu native opaque RGBA-dan OKLab×100 məsafəsi hesablayır. Baseline ən yaxın class nişan rəngi və margin; qraf variantı əlavə 4-qonşulu simmetrik `1+ΔE/4` keçid məsafəsi, eyni materialın ən yaxın rəng və ən yaxın geodesic qərarı ilə razı olması. Alpha keçilmir. Explicit unsupported nişan qalibdirsə imtina edilir, unlabeled naməluma material uydurulmur. Ümumi regiona təklif yazılmır və source toxunulmur.

Əvvəlcədən seçim qaydası: məlum accepted precision ≥90%; known unsupported false accept ≤10%, mixed unsupported ayrıca ≤10%; qiymətləndirilməyən piksellərin qəbul nisbəti ≤15% (konservativ proxy, yanlışlığın faktiki faizi deyil); safety keçənlər içində validation coverage maksimumu. Məhsul hədəfi ≥40% coverage. Yalnız validation açıldıqdan sonra seçilmiş qraf parametrləri radius6 OKLab, margin>0, max geodesic50; 2 591 material + 136 known unsupported piksel (40 nişan xaric), 1 260 düzgün təklif, 0 known səhv; 100% precision, 48,63% coverage, 180/1 274 unassessed qəbul (14,13%), konservativ accepted floor 87,5%. Rəng-only namizəd ən aşağı unassessed qəbul nisbətində belə 15,07% (192/1 274) ilə 15% safety həddini azca aşdı; onun calibration seçimi abstain-all. Bu həddə yaxın uğursuzluq onu universal olaraq zəif alqoritm etmir. Ədalətli əlavə diaqnostika üçün qrafın seçilmiş eyni rəng radius/margin-də color-only nəzarət əvvəldən elan edildi; təhlükəsiz namizəd kimi istifadə olunmur.

`selection-before-test.json` + tam 90 namizədin `validation-grid.json` nəticələri, **237fc91 commit-dən sonra** test şəkilləri prediction proqramı tərəfindən açılıb; həmin seçimdə `testDecoded:0`. Proqram SHA256 `2a7a504f6e30048f108b05927589745191625289b5daa2e8a7cbd913d0aed207`. Test nəticəsindən sonra threshold tuning yoxdur.

## Müstəqil held-out nəticə

| Test qrupu | Təklif edilmiş məlum material + məlum unsupported üzrə dəqiqlik | Material əhatəsi | Məlum unsupported səhv qəbul | Unassessed təklif / opaque unassessed |
|---|---:|---:|---:|---:|
| Alex – 7 ikon | 100,00% | 59,89% (315/526) | 0/130 | 0/352 |
| F native scene – 3 crop | 98,56% | 20,67% (2 398/11 599) | 35/6 208 = 0,56% | 2 804/73 615 = 3,81% |
| Hamısı, qraf consensus | 98,73% | 22,38% (2 713/12 125) | 35/6 338 = 0,55% | 2 804/73 967 = 3,79% |
| Unsafe color-only, eyni rəng həddi, hamısı | 83,24% | 52,63% | 237/6 338 = 3,74% | 55 817/73 967 = 75,46% |

Calibrated color-only abstain-all: 0% coverage, precision yoxdur, sıfır səhvə görə 100% precision yazılmayıb. Qrafın 2 713 düzgün, 0 məlum cross-material səhv, 35 məlum unsupported səhv və 2 804 qiymətləndirilməmiş qəbulu var. Unassessed-i yanlış hesablayan konservativ qəbul floor-u cəmi **48,87%** (F scene üçün **45,79%**). Bu, faktiki accuracy deyil; qiymətləndirilməmiş qəbulun doğru olduğu təsdiqlənmədiyindən dürüst aşağı sərhəddir. Pixel score-lar bir-birindən statistik müstəqil deyil; müəllif sayı və fərqli native ölçülər ayrıca saxlanır.

| Sinif | Known test material piksel (nişan xaric) | Qraf accepted recall |
|---|---:|---:|
| Taxta | 3 429 | 18,34% |
| Daş | 3 129 | 21,28% |
| Bitki | 4 601 | 20,84% |
| Parça | 44 | 54,55% |
| Metal | 922 | 47,18% |
| Keramika | 0 | ölçülməyib |

Natamam material siyahısı həqiqi problem olaraq qalır. Üç mixed səhnə crop-unda ən iri məlum materialın nişanlarını qəsdən çıxaranda smithy-də 329/3 131 daş piksel başqa təklifə çevrildi; tree və cart-da omission üçün false accepted 0 olsa da əhatə düşür. Eyni rəng-only nəzarət smithy-də 2 120/3 131.
Board-lara actual native 1× səhnə və 4× ikon yaxınlaşdırması daxildir (source / reviewed / suggested). `graph-consensus-test-board.png` görünüşü göstərir ki, dəmirçixananın yanındakı bitki nişanı yaxın ot sahəsinə yayılıb, iki ağacdan birinin tacı qismən tanınıb, digər formalar çox natamam qalıb. Metal ikonlarda daha faydalı görünən dar nəticə bütün oyun kateqoriyalarına şamil edilmir.

**Gate FAIL:** ümumi və F scene coverage <40%; konservativ precision floor aşağı; keramika test yox; Natamam hint-də material qarışır. Həmçinin 18 validation görüntüdə material və müəllif genişliyi məhduddur. Müstəqil QA və həqiqi creator klikləri gələcək mərhələdə tələb olunur. İndiki branch yalnız source-only diaqnostika, mövcud reviewed selection/material masks daha etibarlı. Yeni lokal model fit/deploy etmək, eyni test-də threshold-u dəyişmək və ya SAM2-nin materialı avtomatik tanıdığını iddia etmək olmaz.

## Təkrar sınaq

```sh
node scripts/pro-reference-intelligence-g/material/prepare-scene.mjs
python -B scripts/pro-reference-intelligence-g/material/prepare.py
OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 python -B scripts/pro-reference-intelligence-g/material/guided-graph.py calibrate --out /tmp/material-g-replay
OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 python -B scripts/pro-reference-intelligence-g/material/guided-graph.py test --out /tmp/material-g-replay
```

Actual ikinci ayrı nəticə qovluğunda 6/6 nəticə faylı (selection, namizədlərin grid-i, test-results və 3 board) byte-for-byte eyni; `determinism-proof.json` bütün SHA256 və ölçüləri saxlayır. Native F scene read-only SDK revision dəyişməyib; data və əvvəlki user-provided əsərlər dəyişdirilməyib. Runtime code toxunulmayıb, full application regression bu source-only eksperimenti əsaslandırmaq üçün yenidən işlənməyib.
