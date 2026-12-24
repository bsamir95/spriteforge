# SpriteForge — keyfiyyətlə öyrənmə dövrəsi

25 dekabr 2026; baza `work/material-data-pro` (`dd6c8c1`), ayrıca `work/quality-learning-pro`. Məqsəd çoxlu şəkil yığmaq və öz təxminini yenidən öyrətmək deyil. Məqsəd etibarlı məlumat, ölçülə bilən nəticə, zəif namizədin təlimdən çıxarılması, güclü namizədin müstəqil yoxlanması və təhlükəsiz təkrar istifadədir.

## Mənbələr və istifadə qaydası

| Mənbə | Nə üçün? | Təlim datası kimi? |
|---|---|---|
| [itch.io — CC0 pixel art](https://itch.io/game-assets/free/tag-cc0/tag-pixel-art) | Obyekt/animasiya/terrain paketlərini tapmaq. Hər creator səhifəsində lisenziyanı ayrıca yoxla. | Yalnız konkret artın lisenziyası təsdiqlənəndə; tag kifayət deyil. |
| [Kenney](https://kenney.nl/assets) | Təmiz native format və kateqoriya ardıcıllığı. | Konkret paketdə CC0 və source archive yoxlanarsa. Əldə edilə bilməyən faylı dataset-də göstərmə. |
| [OpenGameArt](https://opengameart.org/) | Çox müxtəlif müəllif, material və üslub. | CC0/uyğun CC BY yalnız konkret səhifə, müəllif, lisenziya, exact PNG SHA və dəyişiklik qeydi ilə. |
| [CraftPix — File Licenses](https://craftpix.net/file-licenses/) | Saytın ümumi kateqoriyalarını görmək. | **Xeyr**. 3.1.1 bəndi həm free, həm paid materialın AI/ML development, train, test, validation və improvement üçün istifadəsini qadağan edir. Bu pilotda CraftPix artwork götürülmür və AI QA-da işlədilmir. |
| [Lospec dərslikləri](https://lospec.com/pixel-art-tutorials), [clusters](https://lospec.com/pixel-art-tutorials/tags/clusters), [palette](https://lospec.com/pixel-art-tutorials/tags/palette) | Piksel qrupları, rəng rampası, kənar və native ölçü prinsipləri. | Məqalə və dərslik qaydaları; müəllif şəkilləri avtomatik dataset deyil. |
| [Saint11 Pixel Art Tutorials](https://saint11.org/blog/pixel-art-tutorials/) | Hərəkət, həcm, işıq, timing, piksel səviyyəsində oxunaqlılıq. | Dərsliklərə istinad; müəllif GIF/şəkil faylları təlimə daxil edilməyib. |
| [Slynyrd Pixelblog 20](https://www.slynyrd.com/blog/2019/8/27/pixelblog-20-top-down-tiles), [43](https://www.slynyrd.com/blog/2023/3/26/pixelblog-43-top-down-tiles-part-2) | Sakit geniş səth, təbii material keçidi, variant ritmi, dərinlik və işıq. | Məqalə qaydaları; ödənişli/müəllif artı təlim deyil. |
| [Slynyrd Pixelblog 21](https://www.slynyrd.com/blog/2019/9/18/pixelblog-21-top-down-objects), [3](https://www.slynyrd.com/blog/2018/3/14/pixelblog-3-graphical-projections-1) | Ortaq kamera proyeksiyası, yerə oturan obyekt, siluet, material və kölgə. | Üslub prinsipləri; birbaşa asset kopyalanmır. |
| [Slynyrd Pixelblog 22](https://www.slynyrd.com/blog/2019/10/21/pixelblog-22-top-down-character-sprites), [55](https://www.slynyrd.com/blog/2025/3/24/pixelblog-55-top-down-character-animation) | 1×/2× native tile miqyası, 4/8 istiqamət, balans, təmas və ritm. | Təlimat kimi; art/animasiya kadrları dataset-ə daxil edilməyib. |

Lisenziya dəyişə bilər; 2026-12-25-də açılan mənbələr yoxlanıb. Qadağan və ya qeyri-müəyyən mənbə avtomatik intake-dən kənarda. Heç bir mahnı/audio götürülmür.

## Qapalı keyfiyyət dövrəsi

1. Mənbə qəbulunu lisenziya, SHA, original native piksel, family/source split və manual reviewed mask/recipe ilə bağla. Səs-küylü, qarışıq və etiketsiz bölgəni naməlum saxla.
2. Məhsulun mövcud qabiliyyətlərini ölç: native kontur, grid, palitra, alpha, frame/routing/mask, export. Aydın texniki qüsur olduqda namizəd bloklanır. Modelin öz proqnozu reviewer deyil.
3. Kateqoriyaya uyğun vizual baxış: prop/bitki/bina üçün siluet, ölçü, işıq, material, yerə oturma; terrain üçün mask, seam, təkrar/ritm; character üçün bədən nisbəti, facing, görünən ayaq təması, kadr fazaları. Şübhəli namizədi istisna və ya manual review tələb edən kimi saxla.
4. **85/100 vizual hədd** yalnız ayrıca reviewer baxışı olduqda dəyərləndirilir (0,3 addımlı subyektiv şkala mümkündür). Texniki müqavilə ilə bədii score ayrı. Keçməyən nümunə original fayldan silinmir; train siyahısından çıxır.
5. Qəbul edilən **train** nümunələrinə reward və family/platform/category cap; validation/test faylları heç vaxt train siyahısına avtomatik keçmir. Dəyişikliklər və sonrakı accepted model version müqaviləsi saxlanılır. Bərabər seed və metadata = təkrar nəticə.
6. Yalnız validation ilə recipe seç, yeni mənbə holdout-u son yoxlama üçün. Əvvəlki exposed V3/DawnLike test yenidən blind sayıla bilməz. Model gate fail olduqda weights research-only; runtime auto aktivləşmir.

## İlkin reward təlimi: mövcud guided Reference Studio

Native V3 train/validation-dan **12 / 6 mixed obyekt ailəsi**, 20 namizəd recipe (1,2,3,4,6 user click per part; unrestricted və ya yalnız klikdən məlum RGB ətrafı). Modelə bütün maska yox, yalnız manual user-click simulyasiyası verilir; maksimum mümkün 6 click nöqtəsinin birləşməsi bütün variantların score-undan çıxarılır ki, çox klik özü-özlüyündə bal artırmasın. V3 exposed test **heç oxunmur**. Precision, coverage, out-of-scope yanlış qəbul və family-macro gate; harmonik precision/coverage ≥85 technical quality points, klik xərci ayrıca reward-dan düşülür. Bu bədii bal deyil.

- 2-click unrestricted əvvəlki baza: 88,41% precision, 65,20% coverage, 75/100 texniki keyfiyyət, reward 0 (85 gate altda).
- 6-click unrestricted seçilmiş **research recipe**: 93,66% precision, 87,63% coverage, 1,70% unsupported false acceptance. 90,5/100 quality; klik xərci sonrası 83 reward point. İstifadəçidən altı klik tələb oluna bilər; avtomatik tanıma deyil.
- 6-click + 32 channel RGB yaxınlığı: 97,4% precision/78,7% coverage, quality 87,1; daha çox imtina, aşağı reward.
- Faktiki Engine `reference_segmentation.preview` (bellows) həm seçilmiş, həm baza recipe ilə eyni pure core pixel sayını qaytardı; source PNG/version dəyişmədi. Heç bir avtomatik apply yoxdur.
- İkinci tam sweep nəticəsi byte-for-byte eyni. Təlim low/high qərarı dataset/policy parametrlərinə aiddir, hazır universal model deyil.

`scripts/quality-learning/guided-reward-sweep.js` və `sample/quality-learning-pro/guided/reward-sweep.json`. Yalnız source checkout-da, işlək npm runtime aləti artırılmayıb.

## Açıq problem

Avtomatik material tanıma üçün yeni, ayrı müəllif/üslub data lazımdır. Material Data Pro eyni xarici holdout-da əvvəlki V3 31,73% accepted, əlavə data ilə 27,56%, gate FAIL. Ona görə aşağı score-lu modeldən pseudo-label götürülmür. Guide və asset QA research nəticələri keyfiyyət təminatı yox, sübutdur. Eksperimentin şərtləri keçməyənədək production default dəyişmir.

### Frozen recipe: yeni xarici diaqnostika və ehtiyatlı alternativ

İki yeni qarışıq material obyekti — Idylwild dəmir qazma aləti (taxta + metal), NettySvit dibçək bitkisi (keramika + bitki). Hər ikisi ML train/validation/test-dən ayrıca saxlanıb. Mənbə/maska SHA və [CC0 lisenziya sübutları](../sample/material-learning-quality-pro/diagnostics/manifest.json) qeydə alınıb. V3 train/validation nəticəsini dəyişdirmədən frozen recipe replay:

| Variant | Düzgün qəbul / qəbul | Qiymətləndirilən precision | Coverage | Naməlum qəbul (doğru sayılmayıb) | Actual preview |
|---|---:|---:|---:|---:|---|
| 2-click baza | 230/275 | 83,64% | 95,16% | 116 | Core diaqnostika |
| 6-click unrestricted | 278/284 | 97,89% | 98,27% | 117 | 1 ready, 1 abstain |
| 6-click radius32 (sonradan diaqnostik müqayisə, validation-dan əvvəlcədən məlum) | 181/181 | 100% | 62,63% | 0 | 2/2 ready |

289 known pixel, bütün namizəd click nöqtələri score-dan çıxıb. Bu nümunələrdə ayrıca məlum unsupported pixel yoxdur; false-acceptance dərəcəsi buna görə ölçülmür. Unrestricted pickaxe preview tam partition və residual boşluğu səbəbi ilə mövcud təhlükəsizlik qaydasına uyğun abstain oldu. Daha konservativ swatch recipe naməlum outline-ı residual saxlayaraq hər iki preview-nu ready etdi; bu, **etibarlı praktik alternativdir**, lakin əhatəsi aşağıdır. Seçilmiş policy dəyişdirilmədi, eyni xarici obyektlərin sonrakı müqayisəsi yeni blind sınaq sayılmır. Native source faylları dəyişməyib; Netty PNG import-da 89 tam şəffaf pikselin görünməyən RGB-si standart renderer tərəfindən canonical edildi, görünən RGBA və project version eyni qaldı. Avtomatik apply yoxdur.

`sample/quality-learning-pro/guided/external-diagnostic.json` ilkin freeze, `posthoc/external-diagnostic.json` ikinci comparison. Native sheet sütunları: source, review mask, baza, 6-click open, konservativ 6-click radius32 (sonuncu posthoc sheet). Gerçək CLI test exposed V3 test rastrlarını fiziki çıxarır və eyni train/validation hesabatını bərpa edir — test sızması yoxdur. 2/2 yeni sınaq.

### Ətraf mühit və personaj üçün reward qapısı

44 mövcud native/control namizədi (10 environment, 34 character/animation) vahid manifestdə. İlk texniki ledger: 29 reject, 15 quarantine, 0 reward. Native 4 terrain map SDK replay byte-exact; 400 seam join/pair 0 mismatch, 256→47 mask, 80% adjacent təkrar → 23,125%. Palette-legal süni confetti control 0 repeat və 0 grid namizədi olsa da 26,18% yüksək kontrast/11,09% orphan (normal varied 1,32% /0,48%) — texniki qapı rədd edir. Bu, sadəcə daha çox variasiya = keyfiyyət olmadığını göstərir.

Personaj: 4 actual native layihə, 3 qrup lock, 224 native PNG frame artifacts; 26 idarə olunan qüsur (duplicate facing, itkin boot, palette-only, alpha-only, pivot, timing, wrong loop, actual contact .4→2.4px) rədd, 8 native quarantine. Compact yerişdə loop seam ayrıca baxış tələb edir; arxa saç başı örtəndə yanlış anatomy failure yaradılmır. Review-lər ayrıca attestations; texniki testlər həqiqi bədii balı əvəz etmir.

## Yekun gecəlik nəticə — ayrı mənbələrdə learning gate

[MATERIAL-LEARNING-QUALITY-PRO.az.md](MATERIAL-LEARNING-QUALITY-PRO.az.md) 68 lisenziyalı şəkil və reviewed material maskasını 7 müəllif domenindən audit edir: 39 train / 8 validation / 21 əvvəldən ayrılmış holdout. Təlimdən əvvəl dataset freeze SHA `99af03153eff1efa29e12e147055c834fc74904d261e6a427b0da38525df5fb9` commit `b31dd9d`. Local 29-feature və context 50-feature model validation-dan seçildi; hər ikisi ümumi gate-i keçmədi. Eyni 21 təzə test assetində əvvəlki V3-model qəbul dəqiqliyi 17,50%, yeni local 16,59%, context 12,87%; coverage müvafiq 57,19%, 21,47%, 25,22%. Context NettySvit-də 99,32%/60,94% göstərsə də bu digər müəlliflərə keçmədi. Local known unsupported false acceptance 58,44%-dən 4,76%-ə enib, ancaq bu ümumi keyfiyyət üçün kifayət deyil. İki tam təlim, weights və holdout proof byte-exact. Avtomatik model production-da qoşulmur.

## Yekun keyfiyyət ledger-i

57 namizəd: **6 rewarded-train, 42 reject, 9 quarantine**. Əvvəlki 44 texniki namizədin üzərinə 11 müstəqil native environment/character baxışı, 8 real Idylwild əşya ikonu və 5 Crawl ikonu ilə nəticələr yeniləndi (11 baxış mövcud 44-ün içindədir, əlavə namizəd deyil). Müstəqil AI reviewer bədii score-u insan təsdiqi deyil. Env/bina/character kateqoriyalarında heç bir nümunə 8,5 həddinə çatmadı; ümumi art score iddiası yoxdur. Idylwild dəmir, odun, göbələk, alma, paltar, dəbilqə 8,5 və yuxarı ayrı review ilə seçildi. Bunlar **xarici CC0 inventory tədqiqat referanslarıdır**, SpriteForge-un çəkdiyi assetlər deyil; cozy stilin universal sübutu da deyil. Wheat limitlə quarantine, urn material qeyri-müəyyənliyinə görə reject. Crawl 4 quarantine (orijinal inventory context hüquqları təsdiqlənmədi), 1 reject (380 rəng palitra limitini aşdı); kontekst uydurulmayıb. Qüsurlu sample mənbə faylları silinmədən təlim siyahısından çıxarılır.

`sample/quality-learning-pro/ledger/final-ledger.json` qərarlar, `final-reference-index.json` yalnız seçilmiş 6 nümunə, mənbə və annotation hash-ləri, ayrıca validation ilə seçilmiş guided research recipe. Build bütün gate-i yenidən hesablayır, lookup CLI planlı tam re-verification edir; building lookup boş qayıdır, zəif/başqa kateqoriyaya fallback etmir. Bu source-only tədqiqatdır. Növbəti mərhələdə orijinal native assetlərə manual redaktə+reviewed material maskaları, eyni stil üzrə təkrar olmayan yeni author holdout və həqiqi gameplay konteksti tələb olunur. Eyni açıqlanmış holdout ilə yenidən tuning etməyəcəyik.

```sh
node scripts/quality-learning/reference-index.js lookup sample/quality-learning-pro/ledger/final-reference-index.json item-icon metal
node scripts/quality-learning/reference-index.js lookup sample/quality-learning-pro/ledger/final-reference-index.json building
```

Əlavə mümkün lisenziyalı mənbə (bu run-da datasetə daxil edilməyib): [Pixel-Boy Ninja Adventure, CC0](https://pixel-boy.itch.io/ninja-adventure-asset-pack). Yalnız ayrıca lisenziya təsdiqli seçilmiş rastrlar və təlim/test split ayrılığı ilə növbəti datasetə baxılmalıdır. Eyni müəllifin əvvəlki nümunələrini yeni müstəqil test kimi saymaq olmaz.

Yekun regression (real Python + Chromium): **838 test, 837 keçdi, 0 fail, 1 optional skip**; skip olan tileset route ayrıca 4/4 keçdi. Runtime paket audit: 5 447 796 packed byte, 450 fayl, research material dataset/weights runtime-da yoxdur. Bu gecə yeni production UI/engine funksiyası əlavə edilməyib; yeni training source-only qalır.
