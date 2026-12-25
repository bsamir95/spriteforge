# SpriteForge: struktur keyfiyyəti və könüllü Python diaqnostikası

**Status:** `work/python-structural-quality-pro` üzrə mənbə kodunda pilot. Buraxılış, main-ə birləşmə, öyrədilmiş modelin yerləşdirilməsi və mövcud alətlərin silinməsi nəzərdə tutulmur. Python əlavə, könüllü keyfiyyət qatıdır; Node.js əsaslı redaktorun işləməsi üçün məcburi deyil.

## 1. Strategiya

Hədəf tək-tək şəkillərin təsadüfi yaxşılaşması deyil. Eyni nüvə müxtəlif obyektlərdə ölçülə bilən texniki qüsurları tapmalı, təhlükəsiz düzəlişin mümkün olmadığı hallarda imtina etməli və müəllifin intentional qərarlarını qorumalıdır. Texniki uyğunluq bədii keyfiyyətin zəmanəti deyil. Avtomatik bal, təkcə metriklərə əsaslanan mükafat və ya premium nəticə iddiası verilmir.

Mövcud Python qatında piksel şəbəkəsi və palitra, kompozit kadrların temporal alpha dəyişiklikləri, loop sərhədi, pivot, açıq şəkildə təyin edilmiş görünən ayaq kontaktı, həmçinin xəritədə təkrarlanan tekstura və şəbəkə kənarlarının diaqnostikası mövcuddur. Baza Python plugin yoxlaması: 7/7. Bunların yenidən yazılması bu mərhələyə daxil deyil.

Əvvəlki qorunan kritik düzəliş dövrəsi üçün bax: [CRITIC-REFINEMENT-PRO.az.md](CRITIC-REFINEMENT-PRO.az.md). Həmin dövrə yalnız qabaqcadan yoxlanmış material sahəsində izolyasiya olunmuş rəng pikselini, dəqiq palitra və qonşu konsensusu olduqda yoxlayır; siluet və həcm haqqında özbaşına qərar vermir.

## 2. Referanslardan çıxan faydalı istiqamətlər

[Agent Sprite Forge buraxılış qeydləri](https://github.com/0x0funky/agent-sprite-forge/releases) görüntüdən məntiqi piksel şəbəkəsinin bərpası, palitranın məhdudlaşdırılması və temporal sabitliyin əhəmiyyətini göstərir. v0.6-da Pip personajının konkret kliplərində bildirilən **32–40%** səs-küy tipli kadr titrəyişinin azalması həmin müəlliflərin öz sınağıdır; SpriteForge-un nəticəsi, ümumi zəmanət və ya birbaşa müqayisəli sınaq deyil.

[Xəritə iş axını](https://github.com/0x0funky/agent-sprite-forge/blob/main/skills/generate2dmap/SKILL.md) görünüş və xəritə məlumatlarının ayrılmasının, işıq/dərinlik, hərəkət, keçiləbilərlik və ixrac yoxlamalarının vacibliyinə nümunədir. [Aseprite fırça sənədi](https://aseprite.org/docs/brushes) fərqli fırça və naxışların, rəng parametrlərinin və pixel-perfect vəziyyətinin istifadəçi tərəfindən idarə olunmasını göstərir. Məqsəd bu məhsulların assetlərini və ya kodunu köçürmək deyil, orijinal SpriteForge nüvəsini eyni keyfiyyət problemlərinə qarşı ölçməkdir.

| İstiqamət | SpriteForge-da mövcud vəziyyət | Açıq boşluq / növbəti yoxlama |
|---|---|---|
| Seçici kontur | Kontur və istiqamətli kölgə alətləri mövcuddur | Materialın, işığın və sərhəd növünün uyğunluğuna görə lokal kontur seçimi; kontur avtomatik qaraldılmamalıdır |
| Məntiqi şəbəkə / əksəriyyət səsverməsi | Python şəbəkə və palitra qatında sərt əksəriyyət qaydası mövcuddur (`plugins/python-analysis/grid_palette.py`) | Qeyri-bərabər ölçülü xarici bloklar və kadrlar arası sabit şəbəkə üzrə ayrıca yoxlanmış nümunələr; qeyri-müəyyən halda imtina |
| Temporal sabitlik | `motion_qa.py` alpha dəyişikliklərini, kadr sərhədini, pivotu və açıq ayaq kontaktlarını ölçür. Yeni rigid layer müqayisəsi aşağıda göstərilib | Temporal hysteresis korreksiyası hələ yoxdur; qəsdən yaranan animasiya dəyişikliyini pis titrəyişdən ayırmaq şərtdir |
| Tək rəngli piksel qüsuru | Qorunan, yoxlanmış maskada kritik düzəliş pilotu mövcuddur | İntentional highlight, parıltı və material detalları qorunmalıdır; bütün şəkil üzrə filtirləmə yolverilməzdir |
| Pixel-perfect fırça | Redaktorun pixel-perfect fırça rejimi mövcuddur | Əlavə olaraq mövcud rastrda pilləli kontur ritminin (jaggies) diaqnostikasına ehtiyac var; hər pillə qüsur deyil |
| Kölgə / dithering | Kölgələndirmə və dithering imkanları mövcuddur | Material daxilində lokal, qeyri-təbii paralel rəng zolaqlarını (banding) ayırd etmək və idarə etmək açıqdır |
| Daxili AA, subpixel və səhnə layları | Ayrı effekti olan redaktor və səhnə sistemi var, lakin tam bərabərlik təsdiqlənməyib | Daxili rəngli AA, sabit subpixel hərəkəti və dərinlik/işıq xəritəsi ilə əlaqəli səhnə layları ayrıca pilot və görüntü yoxlaması tələb edir; mənbə piksel şəbəkəsi qorunmalıdır |

## 3. Yeni pilot: sabit animasiya qatlarının anchor-a görə nəzarəti

Kompozit şəkil yoxlaması bütün qüsurları görmür: məsələn, kapüşonun altında gizlənən piksel və ya başqa qatın arxasında itən çanta. Digər tərəfdən, bütün kadrları eyni koordinatla müqayisə etmək normal yerimə zamanı bədənin yuxarı-aşağı hərəkətini səhv kimi göstərə bilər.

Bu pilot yalnız **müəllifin sərt, translasiya ilə hərəkət etməli olduğunu bildirdiyi ayrı qatları** müqayisə edir. Əvvəl təsdiqlənmiş master, hər kadrın tam ədəd anchor koordinatı, mənbə RGBA və SHA-256 tələb olunur. Nəticədə gözlənilmədən itən və əlavə olunan piksel, dəyişən RGB və yalnız bütöv qatın dəqiq 1–2 piksel sürüşməsi ayrıca koordinatlı hesabat kimi göstərilir. Bütün bu hallara avtomatik düzəliş verilmir.

- Qəsdən dəyişən ifadə, geyim, rotasiya və ya başqa təsdiqlənməmiş pozalar müqayisədən çıxarılır.
- Yarımşəffaf piksel, canvas kənarına toxunan qat və gözlənilən kəsilmə hallarında imtina edilir.
- Obyektin ayrıca renderində gizli qat görünə bilər; görünmə qaydası ayrıca müəllif müqaviləsi ilə yoxlanmalıdır. Naməlum görünmə vəziyyəti qüsur sayılmır.
- Mənbə və qorunan rənglər dəyişdirilmir; heç bir model, bulud xidməti və ya Python kitabxanası tələb olunmur (Python 3 standart kitabxanası).
- Master-in qüsursuz olduğu fərz edilmir: yalnız seçilmiş master-ə uyğunluq ölçülür. Anatomiya, doğru perspektiv, bütün kompozitdə görünmə və hərəkətin keyfiyyəti ayrıca baxış tələb edir.

### Həqiqi native layihə üzərində sübut

`sample/character-final-visual-pro/worker-motion.spriteforge` arxivinin SHA-256 dəyəri:
`af63ba68653ae032a19d42b29742175f46e4b5361a5ae9035d29e24b2cc31dc3`.

V5 müəllif reseptində göstərilən pose bob ilə 4 istiqamət, hər istiqamətdə 26 kadr və 5 əvvəlcədən seçilmiş sərt qat (Face, Hair, Hood, Tunic, Backpack) native Engine vasitəsilə oxunub render edildi.

| Yoxlama | Faktiki nəticə |
|---|---:|
| Anchor-a görə master ilə eyni qat-kadr müqayisəsi | 520/520 |
| Uyğunsuz qat-kadr | 0 |
| İmtina edilən qat-kadr | 0 |
| Qəsdən əlavə edilmiş RGB dəyişməsi | 1 piksel dəqiq tapıldı |
| Qəsdən boşaldılmış Tunic qatı | 58 itmiş piksel dəqiq tapıldı |
| Qəsdən 1 piksel sağa sürüşdürülmüş qat | Dəqiq sürüşmə `[1,0]` tapıldı |
| Müqaviləyə görə məcburi, amma gizlənmiş qat | Aşkarlanır |
| Qəsdən dəyişən poza | İmtina |
| Natamam alpha / kənar / kəsilmə nəzarəti | İmtina |
| Yanlış/malformed giriş ssenariləri | 9/9 rədd |
| Mənbə arxivi, layihə və DB cədvəl sayları | Dəyişmədi |

Bu, orijinal arxivdə həmin seçilmiş qatların texniki sabitliyinin sübutudur. Yeni personaj generatoru, bütün animasiyaların yoxlanması, ASF ilə eyni klipdə benchmark və vizual keyfiyyət göstəricisi deyil.

İcra:
```sh
node scripts/python-structural-quality/diagnostic-layer-proof.js
SPRITEFORGE_TEST_PYTHON=python3 node --test tests/python-structural-diagnostic-layer.test.js
```

İkinci əmrdə real Python ilə 3/3 test keçdi. Python təyin edilmədikdə testlər ötürülür, normal Node.js quraşdırılmasına tələb əlavə edilmir. Diaqnostika yalnız tədqiqat skripti kimi mövcuddur; avtomatik UI/MCP/SDK işlətməsi və yeni runtime buraxılışı iddia olunmur.

Digər struktur pilotu ayrıca [PYTHON-STRUCTURAL-CONTOUR-PILOT.az.md](PYTHON-STRUCTURAL-CONTOUR-PILOT.az.md) sənədində yoxlanıb: Meadow old oak ağacında müəllifin işarələdiyi iki lokal kontur boşluğu düzəldildi (2 dəyişən alpha pikseli, yeni rəng yoxdur), Meadow split granite qayasında uyğun dəlil olmadığı üçün redaktədən imtina edildi. Yeni 3/3 test keçib. Bunlar bədii keyfiyyət sıçrayışı kimi təqdim olunmur.

## 4. Məqsədyönlü inkişaf planı (altı sahə)

| Sahə | Növbəti ölçülə bilən nəticə |
|---|---|
| 1. Piksel şəbəkəsi | Eyni xarici referansın müxtəlif tam miqyaslı surətləri, qeyri-bərabər bloklar, şəffaflıq və palitra üçün replay; orijinal grid qorunmalı, etibarsız təxmin qəbul edilməməlidir. |
| 2. Struktur | Məqsədli klasterlər, kontur ritmi, material sərhədi və həcm; dişli, banding və tək piksel qüsuru üzrə yaxşı/pis kontrol nümunələri. Təsdiqlənmiş forma və nadir detallar saxlanmalıdır. |
| 3. Personaj | Anchor/müəllif müqaviləsi ilə faktiki temporal uyğunsuzluqlar; sonrakı məhdud hysteresis korreksiyasında qəsdən dəyişən üz, saç, paltar, avadanlıq və ayaq fazalarının itirilməməsi. Native 1× replay və kompozit baxışı. |
| 4. Terrain | Keçid materialları, su və qayalıq sərhədləri; eyni seed replay, mask/seam həqiqiliyi, 1× səhnədə təkrar/səs-küy ölçüsü. Qəbul olunan əvvəlki çay və su variantları qorunmalıdır. |
| 5. Səhnə | Obyekt ölçüsü, palitra, perspektiv və bağlanma; eyni render nüvəsi ilə böyük native səhnələrdə təkrar, yol və collision/occlusion; Godot/Phaser/Tiled ixracı ayrıca real yoxlanmalıdır. |
| 6. Öyrənmə və QA | Lisenziyası yoxlanmış, train/validation/test ayrılmış müxtəlif kateqoriyalarda praktik benchmark. Qüsur koordinatlı, səbəbli hesabat; təhlükəsiz düzəlişdən sonra yenidən test. Mükafat yalnız mövcud müstəqil vizual qəbul və texniki şərtlərlə. |

Hər mərhələ üçün əvvəl audit, sonra real native nümunə, müsbət və mənfi kontrol, əvvəl/sonra görüntü yoxlaması, ölçülmüş nəticə və ayrı branch checkpoint tələb edilir. Sınaqdan kənarda qalan işlər tamamlanmış kimi göstərilməməlidir.


## 5. Gələcək plan: 100 asset üzrə vahid üslub DNT-si (Cross-Asset Style DNA)

[Oyun tərtibatçılarının Reddit müzakirəsindəki](https://www.reddit.com/r/gamedev/comments/1tdrf16/why_is_it_bad_to_use_ai_for_pixel_art/) şəxsi təcrübə və fikirlərdən biri çox sayda assetdə eyni piksel ölçüsünü, palitranı və işığı qorumağın çətinliyidir. Bu, elmi benchmark deyil; ancaq SpriteForge-un gələcək paket sınağı üçün yararlı problem tərifidir.

Yeni, rəqabət aparan ikinci üslub profili yaradılmayacaq. Mövcud shared-core imkanlarından istifadə ediləcək:

- `core/style-profile.js`: layihənin kanonik palitrası və kilidi, `tileSize`, `pixelScale`, `worldScale`, perspektiv, işıqlandırma, kontur və hər material üçün dörd rəngli keçid palitrası.
- `core/reference-style-fit.js`: native renderdə faktiki rəng üzvlüyü və məsafəsi, alpha, görünən ölçü, mümkün dəqiq təkrarlanan grid, seçilmiş referans assetlə nisbət. Kamera/perspektiv və işıq yalnız açıq bildirilmiş məlumatdır, görünüşdən etibarlı şəkildə ölçülmür.
- `core/asset-contract.js`: fərdi assetin rastr və metadata müqaviləsi, piksel hash-i, məlum grid, palitra və mövcud həndəsi məlumatların yoxlanması.

**Planlaşdırılan paket yoxlaması** vahid kanonik profilə bağlanmış bütün seçilmiş assetləri kateqoriyalar üzrə müqayisə edəcək. Məsələn, personaj 32×32 canvas-da, bina isə dünya ölçüsünə uyğun daha böyük canvas-da ola bilər, lakin hər iki assetin məntiqi pikseli eyni dünya miqyasında olmalıdır. Fərqli kateqoriyaları eyni piksel sayına sıxmaq düzgün deyil; kateqoriya və müəllif tərəfindən müəyyən edilmiş nisbi dünya ölçüsü qiymətləndirilməlidir. Ağac, taxta qapı və taxta körpünün rəngləri eyni material rampasına uyğun olmalıdır, məcburi eyni teksturaya yox.

| Dəlil | Qərar |
|---|---|
| Kilidli palitrada olmayan dəqiq RGB, məlum grid müqaviləsinin pozulması, açıq məlum həndəsi ölçü və anchor sərhədi | Dəqiq ölçülə bilən texniki uyğunsuzluq |
| Kateqoriyaya görə müqayisəli ölçü, material rampasından sapma, rəng ritmi | Kontekst və istifadəçi müqaviləsi olmadıqda yoxlama üçün təklif; materialı özbaşına təxmin etməmək |
| Perspektiv, işıq istiqaməti, kölgə, materialın bədii oxunaqlığı | Qeyri-müəyyən olduqda vizual baxışa yönəltmək; avtomatik sərt blok və ya bədii bal verməmək |

32 rəng və 45° işıq/kamera bucağı yalnız layihənin seçdiyi konkret profilin parametrləri ola bilər; bütün üslublara məcburi tətbiq edilən sabit rəqəmlər olmamalıdır. Profil dəyişəndə əvvəlki assetlər səssizcə yenidən rənglənməməli və ölçüsü dəyişməməlidir.

İlk mərhələdə 10–20 müxtəlif orijinal native asset (personaj, ağac, qaya, ev, prop, terrain və s.) ilə yaxşı/pis kontrol nümunələri, 1× kompozisiya və koordinatlı audit hazırlanmalıdır. Yalnız bu sınaq etibarlı işlədikdən sonra 100 assetlə sürət, çıxış ölçüsü, seçimli yenidən analiz və paketin bütöv vizual uyğunluğu üzrə yük sınağı aparıla bilər. UI, MCP, CLI və SDK gələcəkdə eyni müqaviləyə əsaslanmalıdır.

**Status:** bu bölmə gələcək planıdır. Paket üzrə yeni audit, 100 assetlik sınaq və Style DNA generatoru bu mərhələdə həyata keçirilmiş hesab edilmir.

## 6. İcra üçün 12 konkret tapşırıq

Bu yol xəritəsi mövcud pilotları təkrar yazmaq üçün deyil. Hər tapşırıq başlamazdan əvvəl hazır nüvə, plugin və sınaqlar yoxlanır. Yeni iş yalnız təsdiqlənmiş boşluğu həll etməlidir. Aşağıdakı qəbul meyarları hədəflərdir, hazır nəticə deyil.

| № / mərhələ | Tapşırıq | Qəbul meyarı |
|---|---|---|
| 1 · I | **Style DNA Pack QA** | §5-dəki kanonik profil ilə 10–20 kateqoriya müxtəlif native assetdə dəqiq palette/grid/geometry uyğunsuzluqlarını və naməlum halları ayırmaq. Nəzarətli qüsurlar aşkarlanır, sağlam assetlər dəyişmir. Sonra 100 asset üzrə vaxt, yaddaş və cavab ölçüsü qeyd edilir. |
| 2 · I | **Piksel şəbəkəsinin bərpası** | Mövcud strict-majority mexanizminin qeyri-bərabər bloklar, sürüşmüş şəbəkə və şəffaf kənarlar üzrə boşluqları yoxlanılır. Həqiqi 1× master məlumdursa nəticənin onunla dəqiq fərqi ölçülür; qeyri-müəyyən bloklar üçün imtina mümkündür. |
| 3 · I | **Detal qoruyan ölçü dəyişməsi** | Nazik kontur, pəncərə haşiyəsi, nadir rəng, aksesuar, pivot və şəffaflıq üçün native əvvəl/sonra nümunələri. İtmiş/əlavə piksel və geometriya fərqləri hesabatda görünür; mümkün olmadıqda ölçünü sükutla dəyişmək əvəzinə baxış tələb olunur. |
| 4 · II | **Kontur və pilləli kənar (jaggies)** | Hazır contour və pixel-perfect alətləri saxlanılır. Qəsdən yaradılan tək nöqtəli boşluq, qeyri-təbii pillə ritmi, sağlam künc və intentional incə detal üçün mənfi/müsbət kontroller; yalnız təsdiqlənmiş maskada, palitra və qorunan hissələr dəyişmədən lokal düzəliş. |
| 5 · II | **Material, rəng klasteri və banding** | Taxta, daş, bitki və digər tanınan material nümunələrində hue/işıq rampası, qüsurlu zolaq və tək piksellərin koordinatlı dəlili. Eyni palitra və kompozisiyada tekstura səs-küyü, intentional dithering və parıltı arasında fərq yoxlanır. Material məlum deyilsə imtina. |
| 6 · II | **Miqyaslana bilən, redaktə olunan forma və dərinlik** | Bir reusable struktur müqaviləsinin ən azı fərqli ölçü və formada orijinal obyektlərdə replay-i; material sərhədi, hissə/anchor, siluet və dərinlik native rasterdə yoxlanır. Həcm və ya görünməyən səth özbaşına uydurulmur. Nəticə laylarla redaktə olunur, orijinal qorunur. |
| 7 · III | **Personaj və animasiya QA** | Mövcud motion QA və 520 qat-kadr pilotundan istifadə. Native 1×/1×2/2×2 profillərində açıq anchor, ayaq təması, gövdə/avadanlıq mövcudluğu, istiqamət, palitra və loop üzrə qüsur dəlilləri; fərqli düzgün pozalar yanlış pozitiv sayılmır. |
| 8 · III | **Temporal düzəliş, hysteresis və subpixel** | Əvvəl replay-də ölçülmüş spesifik kadr titrəyişinin səbəbi tapılır. Yalnız maska/anchor və native palette müqaviləsinə bağlı, geri qaytarıla bilən düzəliş; qəsdən dəyişən üz, kölgə, saç və addım fazaları qorunur. Müəllifin təsdiqlədiyi hərəkət trayektoriyası saxlanır. Nəticə məhz öz sınağımızda ölçülür. |
| 9 · IV | **Terrain maskası, tikiş və təkrar** | Dəstəklənən bütün Edge16/Blob47 maskaları və atlas mapping auditi; qonşu yeniləmə, daxili/xarici künclər, müxtəlif materiallar, təkrarlanma və seam ölçüsü, böyük 1× map sınağı. Dəstəklənməyən geniş Wang layout ayrıca qeyd olunur. |
| 10 · IV | **Peşəkar səhnə kompozisiyası** | Orijinal müxtəlif kateqoriyalar bir xəritədə kateqoriyaya uyğun miqyas, palitra, boş sahə və keçid balansı ilə sınanır. Native gameplay miqyasında 1× baxış və actual engine-də keçiləbilərlik/collision/occlusion yoxlanır; işlədilməyən mühərriklər ayrıca qeyd olunur. |
| 11 · V | **Tənqidçi → düzəliş → mükafat dövrəsi** | Hazır critic loop-dan istifadə; hər əməliyyat dəqiq dəlil, mənbə hash və icazəli maska ilə bağlanır, iterasiya və redaktə sayı məhduddur. Mənfi kontrol, geri qaytarma və müqayisəli replay yoxlanır. Mükafat yalnız mövcud texniki şərtlər və müstəqil vizual qəbuldan sonra; süni art balı verilmir. |
| 12 · V | **Lisenziyalı data və optional inteqrasiya** | İcazə şərtləri, müəllif, ailə və train/validation/test ayrılığı sənədləşir. Tədqiqat və runtime paketləri ayrı qalır, Python olmadan Node.js iş axını pozulmur. Yeni optional inteqrasiya üçün shared-core parity, mənbə və runtime ölçüsü, fallback testi tələb olunur. Holdout və vizual qəbul keçmədən ML modeli runtime-a buraxılmır. |

**İlk icra prioriteti:** 1 → 2 → 3 → 4 → 6. Beşinci tapşırıq material müqaviləsinin dəlili hazırlandıqca həmin struktur mərhələsində icra olunur; sonrakı mərhələlər bu təmələ söykənir. İrəliləyiş sırf funksiya sayına yox, native nümunədəki konkret qüsurun həllinə görə qiymətləndirilir. Mövcud 520/520 layer müqayisəsi və iki piksellik lokal kontur təmiri məhdud pilotlardır, bütün 12 tapşırığın tamamlanması deyil.

### Bu branch-in yekun yoxlaması

- Tam `npm test`: 886 test, 885 keçdi, 0 xəta, 1 əvvəlki optional skip.
- Ayrı tileset route: 4/4 keçdi.
- Yekun sənəd əlavələrindən öncə ölçülən runtime paketi: 5 466 003 sıxılmış bayt, 8 896 856 açılmış bayt, 454 fayl. Yeni diaqnostik tədqiqat skriptləri və sübutları runtime-a məcburi daxil edilmir.
