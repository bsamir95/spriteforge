# Üslub profilini alətlərə bağlamaq

## Nəticə necə görünməlidir?

Profil sadəcə adı və palitrası olan JSON olmamalıdır. İstifadəçi profildə bir qaydanı dəyişəndə, həmin qaydanı dəstəkləyən alətin növbəti nəticəsində təsiri görünməlidir. Mövcud rəsmlər öz-özünə dəyişməməli, nəticə əvvəlcə önizlənməli və ayrıca redaktə olunan nüsxəyə yazılmalıdır.

| Mərhələ | İcra | Bağlama meyarı |
| --- | --- | --- |
| 1. İşıq | Reference Studio-da Material finish: əl ilə seçilən işıqla yanaşı layihə profilindən təsdiqli işıq istiqamətini götür. | Eyni rəsmdə iki profil fərqli istiqamət verir. PNG önizləmə və saxlanılan nüsxə pikselinə qədər eynidir; orijinal, qorunan hissələr və şəffaflıq dəyişmir. Uyğun olmayan istiqamət səssizcə başqa istiqamətə çevrilmir. |
| 2. Material və kontur | İşıqdan sonra uyğun generator və redaktorlar üçün material rəng pillələri və kontur qaydasını bir ortaq interpretasiya ilə bağla. Mövcud əl seçimi üstün gələ bilsin. | Eyni taxta və metal ən azı iki fərqli obyekt üzərində sınanır. Profil qaydasının tətbiqi alətin nəticəsində göstərilir. Profilin dəyişməsi mövcud rəsmi yenidən rəngləndirmir. |
| 3. Kamera və piksel miqyası | Orijinal generatorlarda dəstəklənən kamera bucağı və piksel şəbəkəsini konkret parametrlərə bağla. Səhnədə uyğunluğu göstər, amma mövcud rastrın bucağını avtomatik dəyişmə. | İki kamera profili obyektin həndəsəsində ölçülə bilən fərq yaradır; 1× səhnədə ölçü və oxunaqlılıq yoxlanır. Dəstəklənməyən bucaqlar “tətbiq olunmur” kimi göstərilir. |
| 4. Qəbul | Profil ixracı → boş layihədə idxal → eyni giriş rəsmi və resept → PNG və Godot. | UI, CLI, SDK və MCP-də eyni qayda eyni pikselləri verir. Texniki bərabərliklə 1× bədii baxış ayrı yoxlanır. |

## Audit: hazırda hansı sahə həqiqətən işləyir?

Ağac və Item Kit fənəri üçün eyni giriş və seed saxlanıldı, hər testdə yalnız bir profil sahəsi dəyişdirildi.

- **İşıq və kontur rəngi:** hər iki nümunənin pikselləri dəyişdi. Taxta rəng pillələri adi ağac generatoruna təsir etdi, Item Kit fənərinə yox. Item Kit yalnız piksel render rejimini dəstəkləyir.
- **Palitra:** kilidli palitra rəngləri məhdudlaşdırır; kilid açıq olduqda bu iki generatorun pikselləri təkcə palitra siyahısının dəyişməsinə reaksiya vermədi. Reference Studio importu isə ayrıca qayda ilə gətirilən rəngləri layihə palitrasına uyğunlaşdırır.
- **Kamera, profilin piksel/kafel/dünya miqyası, kontur eni, kölgə istiqaməti:** yoxlanan iki generator PNG-sində dəyişiklik olmadı. Bunların bir qismi metadata kimi saxlanır. Nəticə bütün alətlərə ümumiləşdirilmir.
- **Səhnə:** mövcud resurs və atlası göstərir. Profil idxalı səhnəni yenidən işıqlandırmır.

Bu yanaşma `core/illustration.js`, `core/item-kit.js`, `core/reference-import.js` və `core/scene-stage.js` üçün yoxlanılıb.

## İş bölgüsü

- **Audit:** profil sahələrini alətlər üzrə ayır: real piksel təsiri, yalnız seçim üçün ilkin dəyər, yalnız məlumat və dəstəklənməyən.
- **Nüvə:** qaydanın mənasını bir yerdə həll et; köhnə parametrləri və əl rejimini dəyişmə.
- **İnterfeys:** qaydanın haradan gəldiyini və tətbiq olunub-olunmadığını göstər; düzəliş həmişə önizlənə bilsin.
- **Sınaq:** eyni mürəkkəb rəsmdə iki profil, sabit qorunan sahə, ixrac və geri qaytarma; əlavə materialda eyni qaydanın təkrar istifadəsi.

İşıq, material tonları, kontur və Item Kit həndəsəsi aşağıdakı alətlərdə işləyir. Profilin boş layihəyə köçürülməsindən oyun mühərrikinə qədər daxili qəbul sınağı da aşağıdadır. AI şəkil təmizləmə, avtomatik hissə tanıma və rastr perspektivini rekonstruksiya etmək bu planın hazırkı nəticəsinə daxil deyil.

### İlk sınağın nəticəsi

Eyni seçimdə yuxarı sol və yuxarı sağ profilləri fərqli PNG verir. Layihə profilindən və əl ilə eyni istiqamətdən alınan PNG-lər üst-üstə düşür. Naməlum istiqamət bloklanır və əl rejimi işləməyə davam edir. Yerli material işığı mövcud rəsmdəki işığı tam söndürmür və yeni səhnə kölgəsi yaratmır. Rənglərin çox xırda tonlara parçalanmaması üçün kilidli palitra ilə ayrıca 1× baxış et.

İstifadə: **Reference Studio → Material finish → Light direction → From project profile**. API: `material_finish.preview` və `material_finish.apply` üçün `lightSource:'project'`; bu rejimdə `light` vermə. Əl ilə işıq istəyirsənsə, əvvəlki kimi `light:'top-left'` və ya `'top-right'` göndər.

### Material və kontur

- **Color Palette → Palette options → Project material ramps:** bir material seç, dörd rəngi tünddən açığa düz, profildə saxla. Standart rampı götürüb dəyişmək və profildəki dəyişiklikdən imtina etmək olur. Keçmiş rəsmlər yenidən rənglənmir.
- **Reference Studio → Material tones → New tones from → Project material:** hazır rampı və rəsmdə uyğun gələn rəngləri seç. Standart rejim profilin **1, 3, 4**-cü tonlarını istifadə edir. Dörd rəngli material üçün **dörd ton** rejimini seç və dörd mənbə rəngini tünddən açığa göstər. Bu rejim profilin **1, 2, 3, 4**-cü tonlarını saxlayır; materialı özü tanımır. Kilidli palitrada istifadə olunan bütün hədəf rənglər olmalıdır. Üç tonlu əl reseptləri dəyişməyib; dörd tonlu uyğunlaşdırmanı eyni layihə üslub profilini daşımaqla təkrar etmək olar.
- **Style Lab → Outline width / Outline color**, sonra **Properties → Pixel effects → Project contour:** profilin 1–4 px enini və rəngini yalnız seçilmiş raster qata tətbiq edir. Kəsilmə, qorunan sahəyə girmə və başqa görünən qatla üst-üstə düşmə dayandırılır. Bütöv siluetdə istənilən vaxt ayrıca müstəqil nüsxədə yoxlamaq olar. Əl ilə 1 px kontur əvvəlki kimi işləyir. 256 px-dən böyük rəsmdə önizləmə kiçildilir və bu göstərilir; saxlanan nüsxə orijinal ölçüdədir.
- **API:** `material_ramp.preview/apply` çağırışına `projectMaterial:'wood'` və üç və ya dörd dəqiq rəngdən ibarət `sourceColors` siyahısını göndər; bu rejimdə `recipe` göndərmə. Kontur üçün `pixel_effect.preview/apply` çağırışında `effect:{type:'outline',source:'project'}` seç. Hər iki tətbiqdə nəzərdən keçirilən layihə versiyası, material üçün əlavə olaraq önizləmə izi tələb olunur. Bunlar yalnız açıq seçildikdə işləyir; bütün generatorlara və ya mövcud səhnələrə avtomatik tətbiq olunmur.
- **1× baxış:** samovarın metalında və su dəyirmanının taxtasında iki profil uyğun olaraq 173 və 876 pikseli dəyişdi. Şəffaflıq, qorunan detallar və mənbələr eyni qaldı. Qatlarla toqquşan kontur dayandı; ayrıca bütöv siluet nüsxəsində 1 və 2 px sınağı keçdi. Samovarda 1 px daha təmiz görünür.

### Həqiqi kamera və piksel miqyası

**Style Lab**-da `Perspective` sahəsini `Front` (öndən, 0°/0°) və ya `Three-quarter` (3/4, 26°/32°) et. `Pixel scale` sahəsində 1 və ya 2 seç. **Generator Lab → Item Kit → Camera and pixel scale from project profile** işarələndikdə yeni əşyanın səthləri bu istiqamətdən hesablanır. Bu, şəkli güzgüləmək və ya dartmaq deyil. Məsələn, öndən görünüşdə fənərin sağ yan səthi görünmür, 3/4 baxışında görünür.

Hər iki miqyas üçün məntiqi kətan 32×32-dir. 2× rejim 64×64 PNG verir: hər məntiqi piksel tam eyni 2×2 kvadratdır, daha çox detal yaranmır. Mühərrikdə hər iki ixracın eyni dünya ölçüsünü tutması üçün 64 px teksturanı 0.5 miqyasda, nearest filtrlə yerləşdir. PNG/JSON öz fiziki ölçüsünü, kamera bucağını, piksel addımını və pivotu göstərir.

`generator.preview` üçün `{ kind:'lantern', projection:'item-kit', geometrySource:'project' }` göndər. Bu rejimdə `camera`, `width`, `height` və `resolution` vermə. Generatorun qaytardığı `recipe` konkret kamera və ölçünü saxlayır; eyni nəticəni başqa mühitdə almaq üçün onu istifadə et. Rəng və işıq üçün eyni profil qaydalarını da saxla. Mövcud Item Kit reseptləri əvvəlki 3/4 nəticəsini saxlayır. Bu, altı Item Kit əşyasına aiddir; ev, personaj, tileset və gətirilən PNG-nin perspektivi dəyişmir. Profilin dəstəklənməyən kamera və ya miqyasını generator səssizcə əvəz etmir.

### Boş layihədən Godot-a qəbul sınağı

1. `scripts/check-style-profile-portable-browser.js`: UI-dan iki ayrı boş layihə yarat. Birincidən real profil JSON-unu endir, ikincidə dəyişiklikləri yazmadan nəzərdən keçir və bir reviziyada tətbiq et. Profil özü asset gətirmir və şəxsi layihə qeydlərini daşımır.
2. Eyni fənər, seed, palitra və qaydalar ilə iki layihədən çıxan **PNG faylı və bütün asset.json** eyni oldu. Browser, CLI, SDK, REST və compact/lean MCP eyni önizləməni qaytardı. İşıq və material əməliyyatlarını avtomatik tanıma ilə qarışdırma: bu axında istifadəçi lazım olan aləti və materialı özü seçir.
3. Ayrı 1× səhnə sınağı: idxal edilmiş profildə 35 redaktə olunan səhnə kafeli, 5 yeri müəyyən edilmiş prop; Godot həmin səhnəni açdı, görünən pikselləri və pivotu yoxladı. Metal və taxta üçün profildəki rampalar açıq seçimlə tətbiq edildi. Bu, headless mühərrik sınağıdır, qrafik Godot ekran çəkilişi deyil.

Bu qəbul sınağı daxili və təkrarlana biləndir. SpriteForge-u əvvəldən tanımayan bir yaradıcı ilə ilk istifadə sınağı ayrıca qalır. Digər alətlərdən eyni profil sahələrinə avtomatik əməl etdiklərini gözləmə.


### Dörd tonlu uyğunlaşdırma sınağı

SpriteForge-un öz alətləri ilə çəkilmiş 32×32 bilet deşicisi düzləşdirilib yenidən idxal edildi. Standart üç ton seçilmiş 134 pikseli uyğunlaşdırdı, 72 piksel köhnə yaşıl tonda qaldı. Dörd ton rejimi seçilmiş 206 pikselin hamısını uyğunlaşdırdı. Qorunan altı piksel, seçimdən kənar iki eyni rəngli piksel, şəffaflıq və orijinal PNG dəyişmədi. Eyni üslub profili ilə təzə layihədə eyni PNG alındı.

Bu rejim dörd dəqiq rəngi istifadəyə verir. İstənilən şəkildə materialı tapmır və başqa rənglərin bir-birinə qarışmayacağına zəmanət vermir. Dörd tonlu nəticəni təkrarlamaq üçün üslub profilini daşıyın; üç tonlu müstəqil JSON resepti olduğu kimi qalır.

### Rəng sərhədi xəbərdarlığı

Tonları müqayisə edəndə proqram əvvəllər fərqli olan yanaşı iki bütöv pikselin önizləmədə tam eyni rəngə çevrildiyi yerləri bildirir. Bu, kölgə pilləsinin və ya detal sərhədinin harada itdiyini görməyə kömək edir. Qorunan və seçimdən kənar piksellər dəyişdirilmir, amma dəyişən qonşu piksel onlarla eyniləşərsə, yenə xəbərdarlıq görünə bilər.

Bu yoxlama zəif kontrastı ölçmür: yalnız tərəfdən toxunan, şəffaf olmayan və nəticədə rəngi tam eyni olan cütlər sayılır. Xəbərdarlıq saxlamanı bloklamır və rəngi özbaşına dəyişmir. Qəsdən birləşdirdiyiniz tonları saxlaya bilərsiniz.

`material_ramp.preview` belə sərhədlər olduqda opsional `mergedEdges` qaytarır: ümumi say, ən çox 12 koordinat cütü və göstərilməyən hissənin sayı. Sərhəd itməyibsə əvvəlki cavab formatı qalır.

Sınaq: `node scripts/check-reference-tone-boundaries.js`. 32×32 köşk nümunəsində bir orta ton **21** sərhədi itirdi: **17** qorunan haşiyəyə, **4** seçimdən kənar haşiyəyə toxunurdu. Başqa bir orta ton həmin nümunədə xəbərdarlığı sıfıra endirdi. Hər iki önizləmə orijinal rəsmi toxunulmaz saxladı.
