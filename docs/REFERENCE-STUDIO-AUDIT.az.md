# Referansdan assetə: tələblər, vəziyyət və görüntü sınağı

Mənbə: təqdim edilmiş SpriteForge — Reference-to-Asset & AI Refinement Studio sənədi. Bu audit yerli pilot budağını təsvir edir, yayımlanmış paketi yox.

| Tələb | Vəziyyət və sübut |
| --- | --- |
| Hibrid personaj studiyası | **Qismən.** HYBRID-ANIMATION-PILOT.md: əl ilə piksel düzəlişi + skelet, ayrı bədən variantı və uyğun riglərdə hərəkət köçürməsi üçün brauzer/MCP/Godot sübutları var. İstənilən rig, klip və Unity üçün eyni nəticə təsdiqlənməyib. |
| Referans girişi | **Qismən.** PNG və lokal JPEG hazırlığı, alpha təmizləmə, sadə fonun kənardan silinməsi, ölçü, palitra, qatlara ayırma və baxış var. JPEG-də istiqamət metadata-sı düzəlir. WebP əsas hazırlama axınında açılmayıb; çoxreferanslı rekonstruksiya yoxdur. Foto fonunu semantik ayırmaq təsdiqlənməyib. |
| Layihə üslubu | **Qismən.** Palitra kilidi, perspektiv, işıq və material palitraları mövcuddur. Daşına bilən layihə profili indi JSON ixracını, dəyişiklik baxışını, təsdiqli idxalı və bir Undo-nu dəstəkləyir. Mövcud rəsmləri yenidən çəkmir və ayrıca Style Family reseptləri onun tərkibində deyil. |
| Analiz və seçim | **Qismən.** Piksel sahələri, maska, seçim fırçası, istinad pəncərəsi, material nümunələri, bölgə üzrə baxış və düzəliş var. Rəng ailəsi semantik tanıma deyil. Görüntü müştərisinin təkliflərini yoxlayan oxu rejimli paket bu mərhələnin əlavəsidir. |
| Rekonstruksiya və AI düzəlişi | **Qismən.** PNG hazırlığı, raster işığı, kontur, kölgə və piksel redaktəsi ayrılıqda var. Tək palitra düzəlişi yenidən rəsm deyil. Ümumi indeksli piksel rejimi, avtomatik perspektiv düzəlişi, tam struktur rekonstruksiyası və üç ümumi yaradıcı rejim təsdiqlənməyib. |
| Materiallar | **Qismən.** Taxta, şüşə və metal üçün seçilmiş sahədə geri çevrilə bilən işıq düzəlişi sınaqdan keçib. Analiz paketi daşı, suyu və başqa materialları da təklif kimi daşıya bilər, amma bu, hər biri üçün hazır rəngləmə mühərriki deyil. |
| AI inteqrasiyası | **Qismən.** Xarici şəkil generasiyası üçün təsdiqli adapter yeri var (provider.list, image.generate). Avtomatik görüntü analizi provayderi qoşulmayıb. Cari addım model seçimini MCP müştərisinə saxlayır və məcburi şəbəkə çağırışı etmir. |
| Toplu iş, redaktor və MCP | **Qismən.** Kit Edit atomik edit və Undo verir. Fərqli modullar ümumi lokal nüvədən istifadə edir; görüntü paketi və təklif yoxlaması MCP/SDK/CLI/REST-də işləyir. Brauzer nömrələnmiş PNG-ni çıxarır və seçilmiş modeldən alınmış JSON-u oxu rejimində göstərir. Bütün material işlərinin toplu axını yoxdur. |
| Keyfiyyət, kateqoriyalar və ixrac | **Qismən.** PNG, spritesheet, atlas, metadata və .spriteforge var; konkret kliplər və səhnələr Godot-da yoxlanıb. Fənər, kuzə, rəf, quyu, yeni kənd evi və Item Kit-in dörd nümunəsi üzrə sübut var. Sənəddəki səkkiz kateqoriyanın hamısı üçün tam vizual sübut hələ yoxdur. Texniki keçid vizual keyfiyyət təsdiqi deyil. |

Qüsurlu olduğu təsdiqlənən hal: rəngə əsaslanan işarələmə təkbaşına suyu şüşə ilə qarışdıra bilirdi. Əks nümunə və qonşu rənglər pilotda səhvi azaltdı; ümumi həll deyil.

## Cari addım: görüntü modelinə aid işi piksel işindən ayırmaq

1. **material_regions.analysis_packet** tam görünüşü **00**, sahələri **01–16** kimi göstərən PNG verir. Orijinal piksel və seçim dəyişmir. Hər plitə eyni miqyasdadır; yaşıl vurğu yalnız yerli maskanı göstərir.
2. Görüntü görən MCP müştərisi sahələrə material adı təklif edə bilər. Qarışıq və aydın olmayan sahə **unknown** qalır. Müştəri yeni piksel maskası uydurmur.
3. **material_regions.review_labels** nömrələri, cavab formatını, layihə versiyasını və paketin izini yoxlayıb oxu rejimli nəticə verir. Təkliflər əsasında rəngləmə, nümunə saxlamaq və ya seçim etmək avtomatik baş vermir.
4. İstifadəçi doğruladıqdan sonra əvvəlki seçim, fırça və Material finish işə düşə bilər. Texniki qaydalar lokal işləyir və ayrıca AI açarı istəmir.

Müstəqil görüntü yoxlaması yalnız iki nömrələnmiş PNG-ni gördü: [Pixor quyusu, CC0](https://pixor.art/library/village/well/) və [FreeGameSprites iksir rəfi, CC0](https://freegamesprites.com/en/assets/dungeon-potion-shelf). Quyuda daş və taxta hissələrə təklif verdi və görünən suyun iki ayrı maskasından birini su saydı; o birini naməlum saxladı. Rəfdə yuxarı və orta mərtəbədəki səkkiz flakonu şüşə kimi təklif etdi, aşağıdakı üç qabı isə naməlum saxladı. Bu bütöv maska dəqiqliyi və ya yeni model təlimi deyil. Qarışıq maska hələ fırça düzəlişi tələb edir.

Növbəti nəticə meyarı daha çox etiket deyil: bütöv obyekt üçün neçə əl düzəlişinin azalmasıdır. Yeni tikili sınağından sonra növbəti meyar rəngcə yaxın materialları olan fərqli əşyada eyni qayda ilə əl düzəlişlərini saymaqdır.

## Generator materialı artıq şəkildən təxmin etmir

Item Kit 3/4 həndəsəsi materialı çəkilən hissədən götürür. Metal fənər çərçivəsi, şüşə butulka, taxta qapaq və daş layı ayrı metadata verir; taxta və metalı birlikdə saxlayan fənər tutacağı isə qarışıq qalır. Rəng rampasının adı material deyil: pirinç palitrası ilə boyanan butulka mantarı yenə mantardır. Piksel dəyişəndə köhnə istehsalçı etiketi artıq etibarlı sayılmır; orijinal PNG-lər və köhnə asset formatları dəyişmir. Digər generatorların bu metadata-nı verdiyi iddia edilmir.

Keyfiyyət yoxlamasında daha iki qüsur bağlandı: üst qatın altında gizlənmiş piksellər artıq görünən sahə kimi vurğulanmır; çox dar raster referansda iki rəqəmli işarə qonşu xananı pozmur.

## Yeni tikili və fərqli yerli materiallar

[Pixor Small House](https://pixor.art/library/village/house-small/) CC0 paketin 128×128 ölçülü cənub-şərq görünüşündən istifadə edildi. Eyni oyun səhnəsində orijinal, yalnız palitra dəyişimi və SpriteForge-da əl ilə işlənmiş variant yan-yanadır. Orijinalın şəffaflıq maskası qorunur. Müstəqil görüntü müştərisi damı, tir və qapını, baca və təməlin hissələrini material kimi təklif etdi; pəncərədə şüşə və çərçivə bir maskaya düşdüyü üçün ayrılmadı. Bəzi açıq divar sahələri də naməlum qaldı. Görünən sahə namizədini material etiketi ilə səhv salmamaq lazımdır.

Dörd yerli nümunədə eyni məntiq əks istiqamətdə sınandı. Fənərin çərçivəsi, butulkanın gövdəsi, sandığın taxta layı və qayanın daş layı rəngdən yox, onları yaradan həndəsədən məlumdur. Görüntü modeli və əl ilə etiket tələb olunmur. Eyni qat müxtəlif materiallardan ibarətdirsə, qarışıq saxlanır. İdxal olunan rastrda bu imtiyaz yoxdur.

Bu mərhələ avtomatik yenidən çəkmə, səkkiz kateqoriyanın hamısında bədii keyfiyyət, üçüncü tərəf modelinə canlı bağlantı və ya Unity mühərrikində sınaq vədi deyil.
