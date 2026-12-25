# Spriteforge

[English](../README.md) · [0.5.0 yenilikləri](RELEASE-0.5.0.md) · [Hazır imkanlar və limitlər](ROADMAP.md)

Spriteforge lokal 2D resurs studiyasıdır. Brauzerdə resurs yaradın, qatları redaktə edin, animasiya hazırlayın və oyun üçün ixrac edin. Eyni mühərrik CLI, JavaScript SDK, REST və MCP ilə işləyir.

![Xəzər balıq bazarı və boş kətandan çəkilmiş liman zəngi](images/native/caspian-market.png)

Bazar səhnəsi Spriteforge-dan ixrac edilib. Zəng proqramın kətanında çəkilib; başqa dekorlar orijinal nümunə qrafikası kimi redaktora gətirilib.

## Quraşdırma

Node.js 24 və ya yeni versiya tələb olunur. Layihənin qovluğunda işlədin.

```sh
npm ci
npm start
```

[127.0.0.1:4173](http://127.0.0.1:4173) ünvanını açın. **Settings → General → Interface language** bölməsindən Azərbaycanca, English və ya Русский seçin. Standart dil ingiliscədir. **Kömək** düyməsində **İşə başlama** bələdçisini açın. Vektor obyekti, oynana bilən xəritə, personaj və referans spriti üçün üçaddımlı bələdçi var. Boş piksel kətanı üçün **Piksel rəsmi çək**, hazır şəkli redaktə etmək üçün **Reference Studio** düyməsini seçin. İki zəmin teksturanızı gətirmək üçün Tileset Creator-da **Öz PNG-lərinlə başla** seçin; hər plitə 32×32 pikseldir.

![SpriteForge-un dar ekranda Azərbaycanca Quick Start bələdçisi](images/native/quick-start-az.png)

Eyni əmrlər Windows, macOS və Linux üçün nəzərdə tutulub. Port tutulubsa, PowerShell-də `$env:PORT=0`, Bash və Zsh-də `export PORT=0` yazıb serveri yenidən başladın. Terminalda göstərilən ünvanı açın. Bu versiya lokal Node.js serveri tələb edir.

Layihə menyusundan **Redaktə edilən layihəni saxla** seçərək `.spriteforge` faylı yaradın. Digər kompüterdə **Redaktə edilən layihəni aç** ilə qatları, kadrları, vektorları və əlaqələri yeni layihə kimi bərpa edə bilərsiniz. Fayl layihənin hazırkı vəziyyətini saxlayır. Undo tarixçəsi və snapshot-lar orijinal bazada qalır. Kiçik arxivlər əvvəlki v1 formatında bitə-bit saxlanır (12 MB açılmış/18 MB JSON). Böyük layihələr avtomatik v2 formatında, itkisiz DEFLATE sıxılması və heş yoxlaması ilə saxlanır: 48 MiB açılmış məlumat və 24 MiB JSON həddi. 2048×2048 RGBA qat (16 MiB) kiçildilmədən saxlanılır. V2-ni açmaq üçün Spriteforge-un yenilənmiş versiyası lazımdır. Hədd aşıldıqda daha kiçik asılılıq-qapalı seçimlər ixrac edin və ya bütün bazanı ehtiyat nüsxədə qoruyun; resurslar gizlicə silinmir.

Mənbə kodundan başladıqda layihələr `data/studio.sqlite` faylında saxlanır. npm arxivindən quraşdırılmış versiya istifadəçinin ev qovluğunda `.spriteforge/studio.sqlite` faylından istifadə edir. Tarixçəni köçürmək üçün bütün yazan prosesləri dayandırın, bazanın yerləşdiyi qovluğu kopyalayın və `SPRITEFORGE_DB` dəyişənini yeni faylın tam yoluna yönəldin.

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

**Piksel təsvirini təkmilləşdir:** dəqiq/təxmini grid bərpası, seçilən piksel qüsurlarının diaqnostikası və təmizlənməsi, bütün kadrlar üçün vahid adaptiv palitra (2–64 rəng). Əvvəl/sonra görüntüsü və RGBA/rəng fərqlərini yoxla, yalnız təsdiqlənmiş ayrıca redaktə olunan nüsxəni saxla. Orijinal dəyişmir, API açarı tələb olunmur. Bu alətlər semantik AI rəssamı deyil; qeyri-müəyyən grid-də imtina edilir. [İş axını və sınaqlar](PIXEL-ART-REFINEMENT.az.md).

**Reference-to-Game Asset:** açıq native işarələr və dəqiq rəng məhdudiyyətləri ilə bir neçə material hissəsini ayır, qeyri-müəyyən pikselləri residual qatda saxla, seçilmiş material qatlarını layihə rampaları ilə uyğunlaşdır və native ölçü/palitra/actor müqayisəsini yoxla. Əlavə 5–12 təsdiqli layihə çaları seçib dörd tonlu bazaya nisbətən qonşu kontrastı müqayisə etmək mümkündür. [Material və forma sınağı](MATERIAL-SHAPE-RECONSTRUCTION.az.md). Bir izolyasiya edilmiş detal qatında **dəyişməyən piksellərlə güclü sərhədləri qoru** seçimi mövcuddur; eyni palitradan daxili detalları pisləşdirmədən uyğun ton tapılır, mümkün deyilsə imtina edilir. [Material kontrastı sınağı](MATERIAL-CONTRAST-PRO.az.md). Zəif fərqlənən, lakin ayrı qalmış 3–12 material tonunu eyni sayda təsdiqli layihə çaları ilə açıq seçim əsasında genişləndirmək mümkündür; yastı və qeyri-müəyyən mənbə rədd edilir. [Nəzarətli rekonstruksiya sınağı](INTELLIGENT-RECONSTRUCTION-PRO.az.md). İtmiş şəffaf piksel sahəsi üçün exact donor yoxlaması və görünən düz səthin 3 anchor ilə native proyeksiyası mövcuddur. Explicit source sütunlarını seçməklə incə çərçivələri sıxılmada saxlamaq olur. Ayrı müəllif çəkdiyi ön, sağ və üst səthi ortaq kənarda birləşdirmək olar. [Çoxsəthli workflow](REFERENCE-MULTIFACE-PRO.az.md). [Guided shape sınağı](GUIDED-SHAPE-RECONSTRUCTION-PRO.az.md). Perspektiv və işıq barədə avtomatik semantik iddia yoxdur. [Actual workflow və Godot/Phaser sınağı](REFERENCE-TO-GAME-ASSET.az.md).



**Görünən düz səthi düzbucaqlıya çevir:** üç tam ədədli piksel kənarını işarələ, native çıxış ölçüsünü seç, itirilən/təkrarlanan texelləri və rəngləri önizlə. Müstəqil redaktə olunan səth nüsxəsi yaranır; mənbə dəyişmir. Material maskasında 256-dək açıq təsdiqli dəqiq RGB seçmək mümkündür; möhür və relyef 16 rənglik ayrı seçimdir. Bu iş axını gizli həndəsəni, materialı və işığı özü tanımır. [Real xarici referanslarla sınaq](REFERENCE-VISIBLE-SURFACE-PRO.az.md).

**Seçimli Vision AI (eksperimental):** qurulmuş xidmətə yalnız açıq təsdiqlə görünən sprite sübutu göndərilə bilər. Cavab yerli maska və qoruma qaydaları ilə yoxlanılır; bir nüsxə saxlamaq ayrıca təsdiq tələb edir. Canlı hesabla sınaq yox, lokal mock sınağı aparılır. [Quraşdırma və məhdudiyyətlər](VISION-PROVIDER.az.md).

Avtomatik hissə təklifi sınaq mərhələsindədir. Fənərdə metalın konturu taxta və şüşə ilə eyni rəngi paylaşdığı üçün avtomatik seçim nəticə vermədi. Əl ilə seçim və rəng filtri palitra hazırlığından sonra **189 metal pikselini** dəyişdi, taxta ilə şüşənin **805 pikseli** isə olduğu kimi qaldı.

Bu mənbə **0.5.0 inkişaf versiyasıdır**; son yayımlanmış mənbə versiyası **0.4.0** olaraq qalır. 21 dekabrın yoxlamasında **287 test keçdi**, 1 opsional test buraxıldı. 24 dekabrın Workflow Simplification tam paket reqressiyasında **727 keçdi, 0 fail, 1 optional skip**, həmin optional Tileset transport testi ayrıca işə salındı və **1/1 keçdi**. 33/34 köhnə browser yoxlaması keçdi; tarixi Watermill fixture çatmadığı üçün biri icra edilmədi. Müstəqil ilk istifadəçi sınağı aparılmayıb.

## Personaj və animasiya studiyası

[Orijinal dörd istiqamətli native personaj pilotu](CHARACTER-ANIMATION-ORIGINAL-PRO.az.md): ayrıca layer art, rig motion, explicit oyun sürəti/anchor, Godot/Phaser actual, 85/85 əlaqəli test.

![Spriteforge-da yaradılmış dörd redaktə olunan personaj](images/native/character-cast.png)

1. **Kömək → Personaj qurucusunu aç** seç. Hazır şablonla başla və ya öz 4/8 görünüşünü layihədən, PNG-dən, yaxud boş kətandan yığ. Diaqonal görünüşləri özün çəkirsən. Təkqatlı PNG avtomatik hissələrə bölünmür.
2. **Animasiya** bölməsində bir kadrın surətini yarat, ikinci pozanı dəyiş və kadr müddətini yaz. İstiqamətli sprite sheet üçün bütün görünüşlərdə eyni klip etiketlərindən istifadə et. İlk dəfə hazır personajla başlamaq istəyirsənsə, dörd istiqamətli modul şablonun standart 24 və ya geniş 37 kliplik dəstini seç.
3. Qatları, skelet pozasını və vaxtı ayrı redaktə et. Sümük əyrisi kadrlararası FK dəyərlərini yazır. İki sümüklü mesh bir qatı əyir. Animasiyanın yoxlaması mümkün piksel sıçrayışını göstərə bilər; bədii qərar yenə sənindir.
4. Layihəni redaktə üçün **.spriteforge**, oyun üçün **PNG + JSON**, **Hissələr atlası** və ya mühərrik profili kimi ixrac et. Bütün iş sahəsini tarixçə ilə qorumaq üçün **Layihə → Ehtiyat nüsxə və bərpa** bölməsindən istifadə et.

| Mədən işi | Müdafiə | Yayınma | Yük daşıma |
| --- | --- | --- | --- |
| ![Külünglə mədən işi](images/native/mining.gif) | ![Cəngavərin müdafiəsi](images/native/guard.gif) | ![Orkun yayınması](images/native/dodge.gif) | ![Kuryerin yük daşıması](images/native/carry.gif) |

Nümunələr Spriteforge-un öz animasiya kadrlarıdır. [Bütün 37 klipə bax](ANIMATION-GALLERY.md). Godot-da oxutma sınağı keçib. Unity paketi yoxlanılıb, amma Unity Editor-da işə salınmayıb.

## Xəritə

Xəritədə yumru və ya klassik kənarları seçin. Siçanın sol düyməsi ilə torpağı, sağ düyməsi ilə suyu çəkin. Fırça sürətli hərəkətlər arasındakı boşluqları doldurur və sahil künclərini yeniləyir.

```sh
node cli.js make cottage --style watercolor --seed 59 --size 256 --out cottage.png
node cli.js make oak,pine,tower --style cartoon --out woodland.zip
```

Ətraflı CLI, SDK və MCP nümunələri üçün [ingiliscə README](../README.md#use-in-a-build-pipeline), provayderlər üçün isə [quraşdırma bələdçisi](PROVIDERS.md) mövcuddur. [Qalan işlər](ROADMAP.md) və [MIT lisenziyası](../LICENSE) repozitoriyadadır.


**İstəyə bağlı Python Analysis:** əsas Node.js mühərriki Python tələb etmir; [ayrıca lokal OpenCV modulunu qoşmaq](PYTHON-ANALYSIS.az.md) mümkün olur. Kontur, komponent, palitra və kadr fərqlərini mənbəni dəyişdirmədən ölçür.

### 0.6 namizədinə hazırlıq

[Ayrı material sahələrinin, Python qat analizinin, perspektiv diaqnostikasının və yeni referans Quick Start axınının faktiki sübutu](REFERENCE-06-WORKFLOW-PRO.az.md).

Ortaq rənglərdə təhlükəsiz abstention, adlandırılmış material maskaları ilə relyef və alternativ piksel şəbəkələrinin təsdiqli bərpası. [Faktiki nəticələr, qalan məhdudiyyətlər və qəbul yoxlaması](REFERENCE-06-GUIDED-READINESS.az.md). Paket hələ 0.5.0; avtomatik semantik tanıma və premium nəticə iddiası yoxdur.
