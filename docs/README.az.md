# SpriteForge

[English](../README.md) · [Hazır imkanlar və limitlər](ROADMAP.md) · [0.6.0-rc.1 yekun auditi](RELEASE-0.6.0-RC.1.az.md) · [Arxitektura və ölçü auditi](ARCHITECTURE-SIZE-AUDIT.az.md)

SpriteForge lokal 2D oyun resursları studiyasıdır. Brauzerdə piksel rəsmi çək, qatları redaktə et, animasiya hazırla, modullardan obyekt yığ, xəritə qur və oyun mühərriki üçün ixrac et. Eyni mühərrik CLI, JavaScript SDK, REST və MCP vasitəsilə işləyir.

**Cari vəziyyət:** 0.6.0-rc.1 lokal buraxılış namizədidir, rəsmi yayımlanmayıb. Yeni struktur variasiyaları ayrıca iş branch-indədir. Lokal alətlər API açarı tələb etmir.

![Variation Garden: müxtəlif tikililər, ağaclar, iki insan forması və əyri yollar](images/native/variation-garden.png)

**Variation Garden — 768×544 native səhnə (1×).** Üç modul tikili, dörd fərqli ağac anatomiyası və iki müstəqil çəkilmiş personaj forması. Hər iki personaj ayrıca real Godot/Phaser səhnəsində idarə olunan oyunçu kimi yoxlanıb. [Faktiki sınaqlar və texniki sərhədlər](NIGHT-VARIATION-REPORT.az.md) · [Real Phaser görüntüsü](images/native/variation-runtime.png).

| Bölmə | Nə edə bilir |
| --- | --- |
| Piksel redaktoru | Boş kətan, qat/kadr, seçim, kontur, palitra, kölgə və material fırçaları. |
| Modul konstruksiya | Bağlantı nöqtələri, müxtəlif dam/fasad formaları, native hissələr və lokal piksel təması. |
| Reference Studio | Şəkil idxalı, grid bərpası, ortaq palitra, material maskası, görünən səthin nəzarətli emalı. |
| Personaj və animasiya | İstiqamətli kadrlar, FK/IK, rig, kadr müddəti, hadisə, hitbox və socket. |
| Terrain və səhnə | Tayl xəritəsi, əyri yollar, Terrain World qrafı, prop, toqquşma və ixrac. |
| Avtomatlaşdırma | PNG/JSON, atlas, redaktə olunan layihə, CLI/SDK/MCP və seçimli Python diaqnostikası. |

Qalereya faktiki SpriteForge nəticələrini göstərir. Premium bədii keyfiyyət və universal generasiya iddiası deyil. [Şəkil və animasiya mənbələri (EN)](images/native/GALLERY.md).

## Quraşdırma

Node.js 24 və ya yeni versiya tələb olunur. Layihənin qovluğunda işlədin.

```sh
npm ci
npm start
```

[127.0.0.1:4173](http://127.0.0.1:4173) ünvanını açın. **Settings → General → Interface language** bölməsindən Azərbaycanca, English və ya Русский seçin. Standart dil ingiliscədir. **Kömək** düyməsində **İşə başlama** bələdçisini açın. Vektor obyekti, oynana bilən xəritə, personaj və referans spriti üçün üçaddımlı bələdçi var. Boş piksel kətanı üçün **Piksel rəsmi çək**, hazır şəkli redaktə etmək üçün **Reference Studio** düyməsini seçin. İki zəmin teksturanızı gətirmək üçün Tileset Creator-da **Öz PNG-lərinlə başla** seçin; hər plitə 32×32 pikseldir.

![SpriteForge-un dar ekranda Azərbaycanca Quick Start bələdçisi](images/native/quick-start-az.png)

Eyni əmrlər Windows, macOS və Linux üçün nəzərdə tutulub. Port tutulubsa, PowerShell-də `$env:PORT=0`, Bash və Zsh-də `export PORT=0` yazıb serveri yenidən başladın. Terminalda göstərilən ünvanı açın. Bu versiya lokal Node.js serveri tələb edir.

Layihə menyusundan **Redaktə edilən layihəni saxla** seçərək `.spriteforge` faylı yaradın. Digər kompüterdə **Redaktə edilən layihəni aç** ilə qatları, kadrları, vektorları və əlaqələri yeni layihə kimi bərpa edə bilərsiniz. Fayl layihənin hazırkı vəziyyətini saxlayır. Undo tarixçəsi və snapshot-lar orijinal bazada qalır. Kiçik arxivlər əvvəlki v1 formatında bitə-bit saxlanır (12 MB açılmış/18 MB JSON). Böyük layihələr avtomatik v2 formatında, itkisiz DEFLATE sıxılması və heş yoxlaması ilə saxlanır: 48 MiB açılmış məlumat və 24 MiB JSON həddi. 2048×2048 RGBA qat (16 MiB) kiçildilmədən saxlanılır. V2-ni açmaq üçün SpriteForge-un yenilənmiş versiyası lazımdır. Hədd aşıldıqda daha kiçik asılılıq-qapalı seçimlər ixrac edin və ya bütün bazanı ehtiyat nüsxədə qoruyun; resurslar gizlicə silinmir.

Mənbə kodundan başladıqda layihələr `data/studio.sqlite` faylında saxlanır. npm arxivindən quraşdırılmış versiya istifadəçinin ev qovluğunda `.spriteforge/studio.sqlite` faylından istifadə edir. Tarixçəni köçürmək üçün bütün yazan prosesləri dayandırın, bazanın yerləşdiyi qovluğu kopyalayın və `SPRITEFORGE_DB` dəyişənini yeni faylın tam yoluna yönəldin.

## Layihədə vahid üslub

[Misli Meşə profili](../sample/pro-style-world-f/style-profile.json) seçimli, orijinal nümunədir. **Palitra seçimləri → Daşına bilən üslub profili** bölməsində JSON-u seç, önizləməyə bax, **Yoxlanmış profili tətbiq et**. Eyni 42 rəng, 18 material tonu, 32px tile, native 1× piksel və yuxarı-sol işıq yeni resurslar üçün ortaq başlanğıcdır. Mövcud rəsmlər avtomatik dəyişmir; görünən material hissələrini Reference Studio-da seçib ayrıca redaktə etmək olar. [Üslub müqaviləsi və qəbul meyarları](PRO-STYLE-WORLD-F.az.md) · [Material diaqnostikasının faktiki nəticələri](STYLE-WORLD-F-MATERIAL-AUDIT.az.md).

## İlk resurs

1. **Yarat → Müqayisə et** seçin. Eyni obyekt və toxum üçün altı üsluba baxın.
2. Variantı seçib **Yarat** düyməsi ilə redaktə edilə bilən resurs saxlayın.
3. **Studiya** bölməsində qatları redaktə edin və **Xüsusiyyətlər** panelindən keyfiyyəti yoxlayın.
4. **İxrac** bölməsində PNG, SVG, animasiya, atlas və ya oyun mühərriki paketi seçin.

![Eyni baxış bucağında altı 32 px inventar obyekti](images/native/field-kit.png)

### Öz vektor rəsmin

**Qat əməliyyatları → Vektor forma çək** seç. Küncləri kliklə, formanı bağla və qatı saxla. **Bu rəsmdən üslubları bağla** ilə orijinalı qoruyaraq beş görünüş yarat. PNG avtomatik başqa üsluba çevrilmir.

![Bir liman zəngi və onu paylaşan beş vektor üslubu](images/native/quay-bell-styles.png)

## Reference Studio

Yeni sadə giriş: **Hazırla → Seç → Redaktə et → Yoxla → İxrac et**. Cari kətana uyğun ən çox üç tövsiyə; bütün əvvəlki alətlər **Referans Studiyasının bütün alətləri** kataloqunda və mərhələlərdə qalır. [Ölçülən A/B workflow](WORKFLOW-SIMPLIFICATION-PRO.az.md).
![48×48 fənərdə yalnız metal tonları dəyişdirilib; alt sırada oyundakı 1× ölçü](images/native/reference-studio-lantern.png)

**Resurs kitabxanası → Reference Studio** bölməsində PNG/JPEG-i aç, ölçünü və layihənin palitrasını seç. İstədiyin hissəni kətanda əl ilə seç, lazım gələrsə rəngə görə daralt və **Material tonları** ilə üç tonu dəyiş. Nəticəni önizlə, redaktə olunan surəti saxla və PNG + JSON ixrac et. Orijinal yerində qalır.

**Seç → Saxlanmış material maskaları** yolu mövcud maska studiyasının birbaşa girişidir. İşarələnmiş material hissələrində ortaq RGB sahəsi yalnız istifadəçinin açıq təsdiqi ilə aid edilir; qarışıq sahəni naməlum saxla. İzolyasiya edilmiş açıq qəfəs, tağ, pəncərə çərçivəsi kimi görünən yastı səthdə **Silueti və şəffaf boşluqları dəqiq saxla (sıxılma yoxdur)** rejimi bütün native texelləri və boşluqları qoruyur. Gizli və əyri həndəsə çıxarmır. [Ortaq sahə auditi](REFERENCE-SHARED-ISLAND-REVIEW-G.az.md) · [Siluet proyeksiyası](REFERENCE-PLANE-SILHOUETTE-G.az.md) · [Material tanıma sınağının limitləri](PRO-REFERENCE-MATERIAL-GENERALIZATION-G.az.md).


**Nəzarətli forma seçimi:** cari əl seçiminin içində rəng ailəsindən asılı olmayan əlaqəli görünən formanı seçmək mümkündür; sərhədi istifadəçi yoxlayır. Tutulmuş hissəni yeni seçimlə əvəz etdikdə uğursuz düzəliş əvvəlki maskanı silmir. [Sınaq və məhdudiyyətlər](REFERENCE-ROI-SILHOUETTE-H.az.md).

**Piksel təsvirini təkmilləşdir:** dəqiq/təxmini grid bərpası (fərqli tam ədəd X/Y böyütməsini ayrıca yoxla), seçilən piksel qüsurlarının diaqnostikası və təmizlənməsi, bütün kadrlar üçün vahid adaptiv palitra (2–64 rəng). Əvvəl/sonra görüntüsü və RGBA/rəng fərqlərini yoxla, yalnız təsdiqlənmiş ayrıca redaktə olunan nüsxəni saxla. Orijinal dəyişmir, API açarı tələb olunmur. Bu alətlər semantik AI rəssamı deyil; qeyri-müəyyən grid-də imtina edilir. [İş axını və sınaqlar](PIXEL-ART-REFINEMENT.az.md).

![Əczaxana rəfi, yoxlanmış taxta və şüşə qatları](images/native/reference-material-parts.png)

**Faktiki material ayırma (3×):** 71×44 native orijinal, ayrıca təsdiqlənmiş taxta və şüşə qatları. Seçilməyən kontur və qalan detallar ayrıca qatda saxlanır; kompozit dəyişmir. Bu, avtomatik semantik tanıma deyil.

**Reference-to-Game Asset:** açıq native işarələr və dəqiq rəng məhdudiyyətləri ilə bir neçə material hissəsini ayır, qeyri-müəyyən pikselləri residual qatda saxla, seçilmiş material qatlarını layihə rampaları ilə uyğunlaşdır və native ölçü/palitra/actor müqayisəsini yoxla. Əlavə 5–12 təsdiqli layihə çaları seçib dörd tonlu bazaya nisbətən qonşu kontrastı müqayisə etmək mümkündür. [Material və forma sınağı](MATERIAL-SHAPE-RECONSTRUCTION.az.md). Bir izolyasiya edilmiş detal qatında **dəyişməyən piksellərlə güclü sərhədləri qoru** seçimi mövcuddur; eyni palitradan daxili detalları pisləşdirmədən uyğun ton tapılır, mümkün deyilsə imtina edilir. [Material kontrastı sınağı](MATERIAL-CONTRAST-PRO.az.md). Zəif fərqlənən, lakin ayrı qalmış 3–12 material tonunu eyni sayda təsdiqli layihə çaları ilə açıq seçim əsasında genişləndirmək mümkündür; yastı və qeyri-müəyyən mənbə rədd edilir. [Nəzarətli rekonstruksiya sınağı](INTELLIGENT-RECONSTRUCTION-PRO.az.md). İtmiş şəffaf piksel sahəsi üçün exact donor yoxlaması və görünən düz səthin 3 anchor ilə native proyeksiyası mövcuddur. Explicit source sütunlarını seçməklə incə çərçivələri sıxılmada saxlamaq olur. Ayrı müəllif çəkdiyi ön, sağ və üst səthi ortaq kənarda birləşdirmək olar. [Çoxsəthli workflow](REFERENCE-MULTIFACE-PRO.az.md). [Guided shape sınağı](GUIDED-SHAPE-RECONSTRUCTION-PRO.az.md). Perspektiv və işıq barədə avtomatik semantik iddia yoxdur. [Actual workflow və Godot/Phaser sınağı](REFERENCE-TO-GAME-ASSET.az.md).



**Görünən düz səthi düzbucaqlıya çevir:** üç tam ədədli piksel kənarını işarələ, native çıxış ölçüsünü seç, itirilən/təkrarlanan texelləri və rəngləri önizlə. Müstəqil redaktə olunan səth nüsxəsi yaranır; mənbə dəyişmir. Material maskasında 256-dək açıq təsdiqli dəqiq RGB seçmək mümkündür; möhür və relyef 16 rənglik ayrı seçimdir. Bu iş axını gizli həndəsəni, materialı və işığı özü tanımır. [Real xarici referanslarla sınaq](REFERENCE-VISIBLE-SURFACE-PRO.az.md).

**Seçimli Vision AI (eksperimental):** qurulmuş xidmətə yalnız açıq təsdiqlə görünən sprite sübutu göndərilə bilər. Cavab yerli maska və qoruma qaydaları ilə yoxlanılır; bir nüsxə saxlamaq ayrıca təsdiq tələb edir. Canlı hesabla sınaq yox, lokal mock sınağı aparılır. [Quraşdırma və məhdudiyyətlər](VISION-PROVIDER.az.md).

Avtomatik hissə təklifi sınaq mərhələsindədir. Fənərdə metalın konturu taxta və şüşə ilə eyni rəngi paylaşdığı üçün avtomatik seçim nəticə vermədi. Əl ilə seçim və rəng filtri palitra hazırlığından sonra **189 metal pikselini** dəyişdi, taxta ilə şüşənin **805 pikseli** isə olduğu kimi qaldı.

**Yoxlanmış əvvəlki baza:** 26 dekabrda birləşdirilmiş struktur variasiyalarının 6ce452f2 runtime kod ağacında Python və Tileset opt-in yolları ilə **1023/1023 Node testi**, 0 fail/skip/cancelled. 4000f257 sübut-yönümlü sonrakı commit hər iki personajı ayrıca real Godot/Phaser səhnəsində yoxladı, runtime core dəyişmədi. [Struktur variasiyaları hesabatı](NIGHT-VARIATION-REPORT.az.md). Dondurulmuş 0.6.0-rc.1 namizədinin ayrıca **1008/1008** nəticəsi var. [Yekun RC auditi](RELEASE-0.6.0-RC.1.az.md). Son yayımlanan mənbə versiyası 0.4.0 olaraq qalır; ilk müstəqil istifadəçi, yeni Windows/macOS və remote CI namizəd sınağı hələ aparılmayıb. [Buraxılış sərhədləri](RELEASE-06-FINAL-READINESS.az.md).

## Personaj və animasiya studiyası

[Orijinal dörd istiqamətli native personaj pilotu](CHARACTER-ANIMATION-ORIGINAL-PRO.az.md): ayrıca layer art, rig motion, explicit oyun sürəti/anchor, Godot/Phaser actual, 85/85 əlaqəli test.

![İki fərqli native insan forması: ön, sol, sağ və arxa (3×)](images/native/body-forms.png)

**Yeni personaj formaları:** enli/qısa və arıq/uzun, hər biri 32×32 kətanda müstəqil çəkilib, hər istiqamətdə 17 editable raster qat və 17 sümük. 104 kadr / 24 klip (idle, walk, gesture) native replay və real Godot oynatma ilə yoxlanıb. Phaser-də ayrıca hər iki dörd istiqamətli yeriş dəsti real səhnədə işlədilib. [Bədən nisbəti, hərəkət, sınaqlar və limitlər](NIGHT-CHARACTER-VARIATIONS.az.md).

| Enli/qısa — dörd istiqamət | Arıq/uzun — dörd istiqamət |
| --- | --- |
| ![Enli bədənin səkkiz həqiqi yeriş kadrı](images/native/stout-walk-four-way.gif) | ![Arıq bədənin səkkiz həqiqi yeriş kadrı](images/native/tall-walk-four-way.gif) |

GIF-lər faktiki native kadrların 3× nearest-neighbor görüntüsüdür. Link-basis FK variantı uyğun fərqli rest-link istiqamətlərində hərəkəti köçürür, amma həmin yeni rejim aktiv IK ilə işləmir. Əvvəlki FK/IK redaktoru qalır. Ön/arxa yeriş və jestlər bədii olaraq hələ təkmilləşdirilməlidir. [Real motion-pack önizləmə dialoqu](images/native/motion-pack-ui.png).

![Əvvəlki dörd redaktə olunan şablon personaj](images/native/character-cast.png)

1. **Kömək → Personaj qurucusunu aç** seç. Hazır şablonla başla və ya öz 4/8 görünüşünü layihədən, PNG-dən, yaxud boş kətandan yığ. Diaqonal görünüşləri özün çəkirsən. Təkqatlı PNG avtomatik hissələrə bölünmür.
2. **Animasiya** bölməsində bir kadrın surətini yarat, ikinci pozanı dəyiş və kadr müddətini yaz. İstiqamətli sprite sheet üçün bütün görünüşlərdə eyni klip etiketlərindən istifadə et. İlk dəfə hazır personajla başlamaq istəyirsənsə, dörd istiqamətli modul şablonun standart 24 və ya geniş 37 kliplik dəstini seç.
3. Qatları, skelet pozasını və vaxtı ayrı redaktə et. Sümük əyrisi kadrlararası FK dəyərlərini yazır. İki sümüklü mesh bir qatı əyir. Animasiyanın yoxlaması mümkün piksel sıçrayışını göstərə bilər; bədii qərar yenə sənindir.
4. Layihəni redaktə üçün **.spriteforge**, oyun üçün **PNG + JSON**, **Hissələr atlası** və ya mühərrik profili kimi ixrac et. Bütün iş sahəsini tarixçə ilə qorumaq üçün **Layihə → Ehtiyat nüsxə və bərpa** bölməsindən istifadə et.

| Mədən işi | Müdafiə | Yayınma | Yük daşıma |
| --- | --- | --- | --- |
| ![Külünglə mədən işi](images/native/mining.gif) | ![Cəngavərin müdafiəsi](images/native/guard.gif) | ![Orkun yayınması](images/native/dodge.gif) | ![Kuryerin yük daşıması](images/native/carry.gif) |

| Balıq tutma — qarmağı atma | Ağac kəsmə |
| --- | --- |
| ![Yandan balıq tutmanın faktiki kadrları](images/native/fish-cast-native.gif) | ![Yandan ağac kəsmənin faktiki kadrları](images/native/chop-native.gif) |

Nümunələr SpriteForge-un öz animasiya kadrlarıdır. Bunlar tam oyun mexanikası deyil; bir dəfə oynanan animasiya ixracda bir dəfəlik qalır. [Bütün 37 klipə bax](ANIMATION-GALLERY.md) (tam Git repozitoriyasında). Godot-da oxutma sınağı keçib. Unity paketi yoxlanılıb, amma Unity Editor-da işə salınmayıb. [Yeni native insan pilotu](HUMAN-NATURAL-ANATOMY-PRO.az.md): dörd istiqamət, 36 native rəsm / 8 klip, real Godot/Phaser səhnəsi. Əvvəlki 350 rəsm və 60 klip qorunub. Yeni yeriş ön/arxada bir qədər sərtdir, premium qəbul olunmayıb. [Sümük rolları və nisbət](HUMANOID-BODY-ROLES.az.md), [Rig reuse qoruması](SKELETON-REUSE-GUARD.az.md), [Motion event müqaviləsi](MOTION-PACK-EVENT-CONTRACT.az.md).

## Modul tikililər və ağaclar

![Taxta anbar, daş qotik tikili və tağlı emalatxana](images/native/building-forms.png)

**Building Constructor:** 9 dam həndəsəsi (gambrel və barrel istiqamətləri daxil), otağa görə dam/fasad materialı, 5 pəncərə, 3 qapı forması, qoşulmuş düzbucaqlı otaqlar. Seçimli qapı boşluğu native bədən ölçüsünə görə görünən fasadı yoxlayır; binaya faktiki giriş və örtülən tam arxa komponentlər hələ ayrıca işdir. [Modul memarlıq](NIGHT-MODULAR-BUILDING-VARIATIONS.az.md) · [Qapı boşluğu və ölçü sınağı](NIGHT-BUILDING-CLEARANCE.az.md).

[Building Constructor-un real desktop dialoqu](images/native/building-clearance-ui.png) — oxunaqlıq üçün yalnız dialoq sahəsi kəsilib.

![Söyüd, dar qovaq, sınmış quru ağac, külək yönlü qovaq (2×)](images/native/tree-forms.png)

**Modul ağac formaları:** 12 reusable hissədən dörd fərqli siluet, ayrı native qatlar və seçilmiş parent–child piksellərinin lokal təmasını yoxlayan contactGuard. Köhnə reseptlər qorunur. Avtomatik budaq tanıma və yeni külək animasiyası deyil. [Ağac strukturu və testlər](VEGETATION-STRUCTURAL-VARIATIONS.az.md).

## Xəritə

32 px plitələrlə maksimum 32×32 xanalı xəritələr qurulur. Xəritədə yumru və ya klassik kənarları seçin. Siçanın sol düyməsi ilə torpağı, sağ düyməsi ilə suyu çəkin. Fırça sürətli hərəkətlər arasındakı boşluqları doldurur və sahil künclərini yeniləyir.

```sh
node cli.js make cottage --style watercolor --seed 59 --size 256 --out cottage.png
node cli.js make oak,pine,tower --style cartoon --out woodland.zip
```

Native tilemap səhnəsində manual bloklarla yanaşı açıq seçilmiş ikili terrain sinfinin kolliziyası və keçilə bilən körpü xanaları mümkündür. [Toqquşma sınağı](SCENE-TERRAIN-COLLISION.az.md). Ayrı **Terrain World qraf səhnəsi** orijinal yüksəklik, resept və proyeksiyalı marşrutu saxlayaraq bağlı doğulma nöqtəsi, sıfır səviyyədə statik, toqquşmasız dekor, Godot-da seçimli su animasiyası və statik Phaser ixracını dəstəkləyir. Bu, sərbəst custom personajlı native TileMap və ya fiziki kolliziya deyil; yüksəklikdə dekor, dinamik prop və Phaser su animasiyası yoxdur. [Qraf səhnəsinin real sınağı](TERRAIN-SCENE-BRIDGE-PRO.az.md).

![Proyeksiyalı Terrain World — əyri çay, körpü, göl və yüksəklik](images/native/terrain-world.png)

Terrain World graph pilotunun orijinal native proyeksiyasıdır (1×). Godot-da altı su kadrı yoxlanıb; qraf səhnəsinin Phaser ixracı statikdir.

![Winter Hearth — qarlı ağaclar, ev, odunluq, əyri cığırlar və personaj](images/native/winter-hearth.png)

**Winter Hearth — 512×384 (1×).** Dörd qarlı conifer forması və iki tikili, orijinal native qatlar, 12 tüstü kadrı və dörd istiqamətli qış personajı real Godot/Phaser oynatmasında yoxlanıb. [Qış pilotunun sınaqları və bədii sərhədləri](WINTER-HEARTH-PILOT-06.az.md).

| Baca tüstüsü | Sahil dalğası |
| --- | --- |
| ![Baca tüstüsünün 12 actual kadrı](images/native/winter-smoke.gif) | ![Native sahil dalğası sınağı (4×)](images/native/shoreline-wave.gif) |

Sahil dalğası ayrıca çəkilmiş vizual nümunədir; Terrain World-un altı kadr su animasiyası ilə eyni funksiya deyil.

Ətraflı CLI, SDK və MCP nümunələri üçün [ingiliscə README](../README.md#use-in-a-build-pipeline), provayderlər üçün isə [quraşdırma bələdçisi](PROVIDERS.md) mövcuddur. [Qalan işlər](ROADMAP.md) və [MIT lisenziyası](../LICENSE) repozitoriyadadır.


**İstəyə bağlı Python Analysis:** əsas Node.js mühərriki Python tələb etmir; [ayrıca lokal OpenCV modulunu qoşmaq](PYTHON-ANALYSIS.az.md) mümkün olur. Kontur, komponent, palitra və kadr fərqlərini mənbəni dəyişdirmədən ölçür.

### 0.6 namizədinə hazırlıq

[Ayrı material sahələrinin, Python qat analizinin, perspektiv diaqnostikasının və yeni referans Quick Start axınının faktiki sübutu](REFERENCE-06-WORKFLOW-PRO.az.md).

Ortaq rənglərdə təhlükəsiz abstention, adlandırılmış material maskaları ilə relyef və alternativ piksel şəbəkələrinin təsdiqli bərpası. [Faktiki nəticələr, qalan məhdudiyyətlər və qəbul yoxlaması](REFERENCE-06-GUIDED-READINESS.az.md). Avtomatik semantik tanıma və premium nəticə iddiası yoxdur. Ayrı material tədqiqatı 93 native nümunə, 12 müəllif və 31 qəbul maneəsini göstərir; yeni model öyrədilməyib və runtime-a qoşulmayıb. [Material mənbə auditi](MATERIAL-INDEPENDENT-INTAKE.az.md).

## Paket və sübutlar

Lokal npm tarball-u `npm pack` ilə qurulur; npm registry-yə yayımlanmış paket və quraşdırıcısız EXE deyil. Təmiz istehlakçı qovluğunda `npm install /path/to/generated-spriteforge.tgz` və `npx spriteforge serve` işlətmək mümkündür. `sample/` tədqiqat sübutları və böyük redaktə arxivləri runtime tarball-da saxlanmır; tam Git checkout-dadır. Bəzi üçüncü tərəf nümunələrinin ayrı lisenziyaları var, MIT onları yenidən lisenziyalaşdırmır. Mənbə ZIP-i də ayrıca, seçilmiş fayllarla hazırlanmış preview-dur: onun sınağı `npm run test:source`, tam reqressiya isə bütün tracked fixture-ları olan Git checkout-da `npm test` ilə aparılır. [Paket izahı](RUNTIME-PACKAGE.md).
