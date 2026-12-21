# Referansdan assetə: tələblər, vəziyyət və görüntü sınağı

Mənbə: təqdim edilmiş SpriteForge — Reference-to-Asset & AI Refinement Studio sənədi. Bu audit yerli pilot budağını təsvir edir, yayımlanmış paketi yox.

| Tələb | Vəziyyət və sübut |
| --- | --- |
| Hibrid personaj studiyası | **Qismən.** HYBRID-ANIMATION-PILOT.md: əl ilə piksel düzəlişi + skelet, ayrı bədən variantı və uyğun riglərdə hərəkət köçürməsi üçün brauzer/MCP/Godot sübutları var. İstənilən rig, klip və Unity üçün eyni nəticə təsdiqlənməyib. |
| Referans girişi | **Qismən.** PNG importu, alpha təmizləmə, sadə fonun kənardan silinməsi, ölçü, palitra, qatlara ayırma və baxış var. JPEG/WebP ayrıca referans pəncərəsində açılsa da, əsas hazırlama axınında bu formatlar və çoxreferanslı rekonstruksiya yoxdur. Foto fonunu semantik ayırmaq təsdiqlənməyib. |
| Layihə üslubu | **Qismən.** Palitra kilidi, perspektiv, işıq və material palitraları mövcuddur; müəyyən Style Family reseptləri ixrac edilir. Bunlar bütün redaktorları idarə edən universal import/eksport olunan üslub profili deyil. |
| Analiz və seçim | **Qismən.** Piksel sahələri, maska, seçim fırçası, istinad pəncərəsi, material nümunələri, bölgə üzrə baxış və düzəliş var. Rəng ailəsi semantik tanıma deyil. Görüntü müştərisinin təkliflərini yoxlayan oxu rejimli paket bu mərhələnin əlavəsidir. |
| Rekonstruksiya və AI düzəlişi | **Qismən.** PNG hazırlığı, raster işığı, kontur, kölgə və piksel redaktəsi ayrılıqda var. Tək palitra düzəlişi yenidən rəsm deyil. Ümumi indeksli piksel rejimi, avtomatik perspektiv düzəlişi, tam struktur rekonstruksiyası və üç ümumi yaradıcı rejim təsdiqlənməyib. |
| Materiallar | **Qismən.** Taxta, şüşə və metal üçün seçilmiş sahədə geri çevrilə bilən işıq düzəlişi sınaqdan keçib. Analiz paketi daşı, suyu və başqa materialları da təklif kimi daşıya bilər, amma bu, hər biri üçün hazır rəngləmə mühərriki deyil. |
| AI inteqrasiyası | **Qismən.** Xarici şəkil generasiyası üçün təsdiqli adapter yeri var (provider.list, image.generate). Avtomatik görüntü analizi provayderi qoşulmayıb. Cari addım model seçimini MCP müştərisinə saxlayır və məcburi şəbəkə çağırışı etmir. |
| Toplu iş, redaktor və MCP | **Qismən.** Kit Edit atomik edit və Undo verir. Fərqli modullar ümumi lokal nüvədən istifadə edir; yeni görüntü paketi MCP/SDK-də sınaqdadır, ayrıca UI idxalı və bütün material işlərinin toplu axını yoxdur. |
| Keyfiyyət, kateqoriyalar və ixrac | **Qismən.** PNG, spritesheet, atlas, metadata və .spriteforge var; konkret kliplər və səhnələr Godot-da yoxlanıb. Fənər, kuzə, rəf və quyu üzrə sübut var. Sənəddəki səkkiz kateqoriyanın hamısı üçün tam vizual sübut hələ yoxdur. Texniki keçid vizual keyfiyyət təsdiqi deyil. |

Qüsurlu olduğu təsdiqlənən hal: rəngə əsaslanan işarələmə təkbaşına suyu şüşə ilə qarışdıra bilirdi. Əks nümunə və qonşu rənglər pilotda səhvi azaltdı; ümumi həll deyil.

## Cari addım: görüntü modelinə aid işi piksel işindən ayırmaq

1. **material_regions.analysis_packet** tam görünüşü **00**, sahələri **01–16** kimi göstərən PNG verir. Orijinal piksel və seçim dəyişmir. Hər plitə eyni miqyasdadır; yaşıl vurğu yalnız yerli maskanı göstərir.
2. Görüntü görən MCP müştərisi sahələrə material adı təklif edə bilər. Qarışıq və aydın olmayan sahə **unknown** qalır. Müştəri yeni piksel maskası uydurmur.
3. **material_regions.review_labels** nömrələri, cavab formatını, layihə versiyasını və paketin izini yoxlayıb oxu rejimli nəticə verir. Təkliflər əsasında rəngləmə, nümunə saxlamaq və ya seçim etmək avtomatik baş vermir.
4. İstifadəçi doğruladıqdan sonra əvvəlki seçim, fırça və Material finish işə düşə bilər. Texniki qaydalar lokal işləyir və ayrıca AI açarı istəmir.

Müstəqil görüntü yoxlaması yalnız iki nömrələnmiş PNG-ni gördü: [Pixor quyusu, CC0](https://pixor.art/library/village/well/) və [FreeGameSprites iksir rəfi, CC0](https://freegamesprites.com/en/assets/dungeon-potion-shelf). Quyuda daş və taxta hissələrə təklif verdi və görünən suyun iki ayrı maskasından birini su saydı; o birini naməlum saxladı. Rəfdə yuxarı və orta mərtəbədəki səkkiz flakonu şüşə kimi təklif etdi, aşağıdakı üç qabı isə naməlum saxladı. Bu bütöv maska dəqiqliyi və ya yeni model təlimi deyil. Qarışıq maska hələ fırça düzəlişi tələb edir.

Növbəti nəticə meyarı daha çox etiket deyil: bütöv obyekt üçün neçə əl düzəlişinin azalmasıdır. Büdcəsi məhdud növbəti mərhələ bir yeni tikili və rəngcə oxşar materialları olan bir yeni əşya üzərində eyni meyarla yoxlama, sonra UI-də təhlükəsiz etiket qəbulu.

## Generator materialı artıq şəkildən təxmin etmir

Item Kit 3/4 həndəsəsi materialı çəkilən hissədən götürür. Metal fənər çərçivəsi, şüşə butulka, taxta qapaq və daş layı ayrı metadata verir; taxta və metalı birlikdə saxlayan fənər tutacağı isə qarışıq qalır. Rəng rampasının adı material deyil: pirinç palitrası ilə boyanan butulka mantarı yenə mantardır. Piksel dəyişəndə köhnə istehsalçı etiketi artıq etibarlı sayılmır; orijinal PNG-lər və köhnə asset formatları dəyişmir. Digər generatorların bu metadata-nı verdiyi iddia edilmir.

Keyfiyyət yoxlamasında daha iki qüsur bağlandı: üst qatın altında gizlənmiş piksellər artıq görünən sahə kimi vurğulanmır; çox dar raster referansda iki rəqəmli işarə qonşu xananı pozmur.
