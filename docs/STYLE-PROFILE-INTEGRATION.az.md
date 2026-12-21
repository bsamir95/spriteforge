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

İlk icra hissəsi 1-ci sətirdir. Kamera və material üzrə növbəti hissələr bundan sonra ayrıca sınaqla bağlanır. AI şəkil təmizləmə, avtomatik hissə tanıma və rastr perspektivini rekonstruksiya etmək bu planın cari işinə daxil deyil.

### İlk sınağın nəticəsi

Eyni seçimdə yuxarı sol və yuxarı sağ profilləri fərqli PNG verir. Layihə profilindən və əl ilə eyni istiqamətdən alınan PNG-lər üst-üstə düşür. Naməlum istiqamət bloklanır və əl rejimi işləməyə davam edir. Yerli material işığı mövcud rəsmdəki işığı tam söndürmür və yeni səhnə kölgəsi yaratmır. Rənglərin çox xırda tonlara parçalanmaması üçün kilidli palitra ilə ayrıca 1× baxış et.

İstifadə: **Reference Studio → Material finish → Light direction → From project profile**. API: `material_finish.preview` və `material_finish.apply` üçün `lightSource:'project'`; bu rejimdə `light` vermə. Əl ilə işıq istəyirsənsə, əvvəlki kimi `light:'top-left'` və ya `'top-right'` göndər.
