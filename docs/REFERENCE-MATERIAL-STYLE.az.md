# Ayrılmış hissələrdə layihə material tonları

Bu axın 2–6 əvvəlcədən ayrılmış və istifadəçinin nəzərdən keçirdiyi statik raster qatını layihənin saxlanılan material palitraları ilə bir dəfə uyğunlaşdırır. Bu, materialı və obyekt hissələrini özbaşına tanıyan sistem və ya ümumi üslub çevirmə deyil.

1. `reference_style.swatches` — `assetId,layerId`: görünən, örtülməyən, qorunmayan və başqa qat üzərinə düşməyən rənglərin sayı. Maksimum 24 rəng; ən çox işlənən rənglərdən seçilir, tünddən açığa sıralanır. Mövcud layihə materiallarının 4 tonu, sıralama və palitra kilidi uyğunluğu qaytarılır. Cari canvas seçimi lazım deyil.
2. `reference_style.preview` — `assetId,parts:[{layerId,projectMaterial,sourceColors:[3 və ya 4 rəng]}],expectedVersion`: fərqli qatları seçin. Rəngləri tünddən açığa təyin edin. Üç rəng üçün 1,3,4-cü tonlar, dördü üçün bütün tonlar eyni mövcud Material Ramp məntiqindən istifadə edir. Əvvəl/sonra tam PNG, hər qat üzrə rəng dəyişiklikləri və buraxılan piksellər, birləşən sərhəd xəbərdarlığı, fingerprint qaytarılır. Heç nə yazılmır.
3. `reference_style.apply` — eyni parametrlər + fingerprint, expectedVersion. Yalnız bir redaktə olunan nüsxə yaranır, orijinal və qorunan sahələr qalır. Bir Undo bütöv işi geri alır. Qatların görünən alfası və digər piksellər saxlanılır.

Palitra kilidi aktivdirsə, dörd/yaxud üç seçilmiş hədəf tonun hamısı kilidli palitrada olmalıdır. Kölgə və işıq tonları eyni rəngə düşərsə, qonşu şəffaf olmayan piksellər üzrə xəbərdarlıq göstərilir; istifadəçi əvvəl/sonra şəkli nəzərdən keçirməlidir. Qorunmuş, örtülmüş, üst-üstə düşən, yarı şəffaf və uyğun gəlməyən rənglər dəyişmir. Qatı rəngə görə ayırma, yeni tekstura, bucaq, perspektiv və piksel miqyasını yenidən qurma yoxdur.

## Sınaq

Orijinal, 48×48 ölçüdə üç material qatı ilə native alətlərdə çəkilmiş cihazın boz tonları taxta, metal və şüşə üçün eyni idi. Əvvəlki vahid RGB palitra xəritəsi materiallara fərqli nəticə verə bilmədi; təyin olunan tonlardan 469 piksel fərqləndi. Ayrı material xəritəsində 757 piksel dəyişdi, mənbə qatları və müəllifin qeyd etdiyi doğru ton xəritəsi ilə müqayisədə 0 səhv oldu, qorunan piksel qaldı. Bu, konkret qrafik xəritə uyğunluğu ölçüsüdür; bədii keyfiyyət və ya naməlum material tanınması üzrə ümumi göstərici deyil.

MCP compact/lean iki şəkli ayrıca qaytarır. Əvvəlki tək material rampı və seçilmiş sahə mexanizmi saxlanılıb. Əl ilə təyin olunmuş material qatı səhvdirsə, sistem bunun semantik səhv olduğunu bilmir.
