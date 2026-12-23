# Reference Studio · Ayrı hissələrin bir önizləmədə seçilməsi

Bu, 0.6 mərhələsinin ilk **sınaq funksiyasıdır**, avtomatik material tanıma deyil. Eyni rəngdə olsa da, bir-birinə toxunmayan iki metal detal üçün əvvəllər bir nöqtə yalnız bir detalı təklif edirdi. İndi hər detalı istifadəçi göstərir və bütün uyğun hissələr eyni önizləmədə yoxlanır.

## İstifadə

1. **Reference Studio → Suggest a sprite part** açın. İlk istədiyiniz pikseli göstərin.
2. **Add another wanted mark** rejimini seçib ayrı detala nöqtə qoyun. Əlavə nöqtəni geri almaq və ya hamısını silmək olar. Bir əsas və ən çox beş əlavə nöqtə mümkündür.
3. Birləşmiş önizləməni yoxlayın, sonra seçimi saxlayın. Bir Undo əvvəlki maskanı qaytarır. Rəsmin pikselləri və qorunan sahələr dəyişmir.

Əlavə nöqtələr eyni artıq seçilən sahədədirsə və ya təhlükəsiz deyil, bütün təklif saxlanılmır. Mövcud kənar/birləşmə, qoruma və geniş seçim yoxlamaları saxlanılır. Əl ilə çəkilən sərhəd yalnız tək nöqtəli rejimdə işləyir; çoxnöqtəli rejimdə mənfi nöqtə istifadə edilə bilər. Çoxnöqtəli rejimdə poliqon əvəzinə önizləmədə 1 piksellik seçim fırçası var. İstədiyiniz pikseli əlavə edin və ya seçimdən çıxarın. Yalnız göstərdiyiniz piksellər nəzərdən keçirilir: fırça ortaq rəng boyunca öz-özünə yayılmır. Təsdiqədək bu, qaralamadır; təsdiq və geri alma əməliyyatları şəkli deyil, seçim maskasını dəyişir.

Şəffaf və qorunan piksellər, üst qatda yerləşən piksellər və təhlükəsiz sahənin kənarı əlavə edilmir. Eyni kontur başqa materiala bağlanırsa və mənfi nişan o tərəfə yol göstərirsə, qaralama əlavə etməni bloklaya bilər. Bu halda əvvəl seçim sahəsini kətanda məhdudlaşdırın; əhatə yenə qeyri-müəyyəndirsə, avtomatik doldurma gözləməyin.

**API:** `reference_part.preview` və `reference_part.select` opsional `additionalAnchors:[[x,y],...]` götürür. Təsdiq üçün əvvəlki kimi `fingerprint` və layihənin versiyası lazımdır. Çoxnöqtəli uğurlu cavabda hər nöqtənin piksel sayı ayrıca verilir; birləşmiş maska üçün material adı təxmin edilmir. Çoxnöqtəli önizləmə üçün opsional `brushCorrections:[{mode:"add"|"subtract",points:[[x,y],...]}]` arqumenti sıra ilə tətbiq olunan ən çox səkkiz 1 piksellik fırça gedişi götürür (hər gedişdə 1–64 nöqtə). Eyni arqumentlər təklifin təsdiqinə də verilir; köhnə tək nöqtəli poliqon axını dəyişməyib.

## Yeni, əvvəl yoxlanılmamış iki şəkil

Hər iki 40×40 şəkil SpriteForge-un rastr alətləri ilə çəkilib. Qatlar görünən həqiqi maskanı verib; giriş PNG-si isə düzləşdirilib. İstənən və qadağan piksellər, eləcə də nöqtələr əvvəlcədən müəyyənləşdirilib.

| Şəkil | Bir nöqtə | İki nöqtə | Kənar / qadağan piksel |
| --- | ---: | ---: | ---: |
| Buxar sandığı | 80 / 229 (34,9%) | 148 / 229 (64,6%) | 0 / 0 |
| Stansiya lövhəsi | 51 / 164 (31,1%) | 102 / 164 (62,2%) | 0 / 0 |

Hər iki halda daha çox metal seçildi, amma ortaq kontur rəngləri və bəzi tünd tonlar hələ qaldı. 95% əhatə həddi keçilmədi; bu nəticə tam seqmentasiya deyil. Burada insan sürəti ölçülməyib. Avtomatik uyğunlaşdırma, xarici provayder və model təlimi yoxdur.

Təkrar: `node scripts/check-reference-multi-anchor.js output/v06-multi-holdout` (dondurulmuş PNG-lər, seçilmiş maskalar və JSON nəticəsi).


## Fırça yoxlaması

Məqsəd avtomatik kontur çıxarmaq deyil: istifadəçi yalnız çəkdiyi pikselləri yoxlayıb bir dəfə təsdiqləyir. Yeni sınaq nümunəsində taxta ilə metal eyni kontur mürəkkəbini paylaşır. Mənfi taxta nişanı saxlananda iki nöqtənin seçdiyi 26/30 metal piksel dörd dəqiq fırça gedişindən sonra 28/30 oldu, kənardan piksel seçilmədi. Mənfi nişansız ayrıca nəzarət variantında 30/30 alındı; bu, digər şəkillərdə mənfi nişanı silmək tövsiyəsi deyil. Qorunan, şəffaf və mənfi nişanın bağlı sahəsinə düşən piksellər sınaqda əlavə edilmədi.

`node scripts/check-reference-draft-brush-parity.js` eyni maska və önizləməni SDK, CLI, REST və yığcam MCP-də yoxlayır. Önizləmə layihəni dəyişmir. Köhnə və ya dəyişdirilmiş təsdiq məlumatı rədd edilir; bir təsdiq bir versiya yaradır və bir Undo əvvəlki maskanı dəqiq bərpa edir. `node scripts/check-reference-part-suggestions-ui.js` Chromium-da klaviatura, masaüstü sürükləmə və mobil toxunuşu yoxlayır. Bunlar proqram sınaqlarıdır, real ilk-istifadə ölçməsi deyil.

## Əskik tonu önizləməyə əlavə etmək

Əvvəl kətanda işləmək istədiyiniz sahəni lasso və ya düzbucaqlı ilə seçin. Çoxnöqtəli təklifdə **cari seçimlə məhdudlaşdırmanı** seçin, sonra görünən rənglərdən çatışmayan tonu göstərin. Rəng adı və ya material etiketi deyil, seçdiyiniz dəqiq rəng qiyməti istifadə olunur. Dəyişikliyə önizləmədə baxın; uyğun deyilsə tonu silin və ya seçimi fırça ilə dəqiqləşdirin.

Yalnız əvvəlki təklifə yan tərəfdən bağlanan, seçdiyiniz rənglərdən ibarət sahə əlavə olunur. Əlavə maska sizin ayırdığınız sahədən asılıdır. Qorunan və şəffaf piksellər, başqa görünən qatın üstündə olan rənglər, seçimin xarici və mənfi nişanın işarələdiyi sahə əlavə olunmur. Həddən geniş və ya boş nəticə saxlanmır. Ortaq mürəkkəbi proqram material adı ilə ayırmır: buna görə əvvəl sərhədi məhdudlaşdırmaq və son maskanı gözdən keçirmək vacibdir.

API-də `addColors` bir dəfəyə ən çox 8 dəqiq `#rrggbb` rəng qəbul edir. Bu yalnız mövcud seçim, `withinSelection:true` və ikinci istənilən nişanla işləyir. Xüsusi fırça düzəlişləri rənglə əlavə etmədən sonra tətbiq olunur; bir təsdiq və bir Undo qaydası dəyişmir.

## Rəng rəqabətli seçim (ayrıca seçimli alət)

`reference_guided.preview` 1–8 müsbət və 1–12 mənfi piksel nümunəsini qəbul edir. Mənbəyə yaxın rənglər yalnız rəqib mənfi nümunələrdən kifayət qədər uzaq və dörd-qonşulu bağlantıda olduqda maskaya daxil edilir. `excludeColors`, `withinSelection`, `maxPixels` və sərhəd qeyri-müəyyənliyi məhdudiyyətləri var. `colorRadius` 8–64 (standart 48), `margin` 8–32 (standart 16) RGB məsafələri, material bilikləri deyil. Rənglər zidd olduqda, geniş sahə və ya qeyri-müəyyən sərhəd müşahidə edildikdə alət seçim yaratmır. Qorunan, şəffaf, qarışdırılmış və örtülmüş piksellər daxil edilmir.

`reference_guided.select` eyni parametrlər + preview `fingerprint` və `expectedVersion` ilə yalnız seçimi dəyişir; bir Undo bərpa edir. Köhnə `reference_part` və `material_regions` alətləri dəyişməyib. MCP-də overlay və mask ayrıca PNG şəkillərdir.

Sınaq iki yeni, orijinal, qatlarla çəkilib sonradan yastılanmış 40×40 prop üzərində keçirildi. Doğru maska seçilmiş mənbə qatından və görünən üst qatdan hesablandı, rəng alqoritmindən yox. Yağış ölçən cihaz üzrə tək lövbər 77, çoxlu lövbər 47, yeni rəqabətli seçim 0 səhv piksel; keramika sobası üzrə müvafiq olaraq 30, 236 (namizəd yoxdur), 0. Hər iki yeni namizəddə precision və recall 1.0 oldu. Yeni seçim əlavə mənfi nümunə tələb edir; bu, avtomatik material tanınması və ya naməlum real şəkillərdə zəmanət deyil. Eyni rəngli mənfi nümunə və geniş şübhəli sərhəd təhlükəsiz şəkildə rədd edilir. Bu iki sintetik pilot ümumi statistik nəticə deyil; ilk pilotda radius 48-ə düzəldildiyi üçün onlar ayrıca saxlanmış kor sınaq dəsti deyil.
