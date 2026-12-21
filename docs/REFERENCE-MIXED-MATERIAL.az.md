# Reference Studio: iki materialın eyni obyektdə işlənməsi

Bu sınaq avtomatik obyekt tanıma iddiası deyil. Məqsəd düzləşdirilmiş PNG-ni açmaq, iki materialı ayrı seçib layihənin üslubuna uyğunlaşdırmaq və nəticəni yenidən redaktə edə bilməkdir.

## Qəbul meyarı

1. Saxlanan qoruma, şəffaflıq və nəzərdə tutulmayan detallar dəyişməməlidir.
2. Taxta və metalın rəngləri fərqli qatlarda idarə olunmalıdır; qatlara ayırmaq özü kompoziti dəyişməməlidir.
3. Son redaktə edilə bilən ZIP yeni layihədə açılmalı, qatlar və qorunma saxlanmalı, PNG eyni olmalıdır.
4. Köməkçi seçimin gerçək əhatəsi ayrıca ölçülməlidir. Əl ilə bərpa olunan piksellər avtomatik seçilmiş sayılmır.

## Format və axın sərhədləri

Komponenti ayırmaq və materialı tətbiq etmək orijinalı saxlayan yeni nüsxə yaradır. Növbəti materialı son nüsxədə işləmək lazımdır; əvvəlki nüsxəni yenidən açmaq birinci düzəlişi kənarda qoyar. `.sfasset.zip` piksel qatlarını və qoruma məlumatını daşıyır, görülən rəng əməliyyatlarının bütün tarixçəsini deyil.

## Nəticə: 32×32 dəmir yolu dəyişdiricisi

Nümunə SpriteForge-un rastr əmrləri ilə çəkildi və düzləşdirilmiş PNG kimi yenidən idxal olundu. İki nişan metalın 46 pikselindən 28-ni seçdi, kənar piksel seçmədi. Rəng filtri və eyni mürəkkəbli iki qorunan detalın əl ilə çıxarılması seçimi 46/46-ya çatdırdı. Əl düzəlişini avtomatik seçimə aid etmirik.

Metal ayrıca qata ayrıldı. Ayrılma kompoziti dəyişmədi. Layihə rampı ilə **46 metal** və **210 taxta** pikseli dəyişdirildi; **4 qorunan** piksel, digər **113** görünən piksel (qorunanlar bu saya daxildir) və **655 şəffaf** piksel qaldı. Axın cəmi üç yeni nüsxə yaratdı, sonuncu faydalı nəticədir. Son ikiqatlı `.sfasset.zip` yeni layihədə açıldı, metal qatı müstəqil gizlədildi və ixrac olunan PNG piksel-piksel eyni oldu.

Təkrar: `node scripts/check-reference-mixed-material-pilot.js /tmp/reference-mixed-material`. Bu sınaq SDK üzərindədir, yeni istifadəçi sınağı deyil. Ayrı Chromium sınağı əvvəlki idxal, seçim, palitra və ixrac funksiyalarını yoxlayır.

**Məhdud seçimdə dəqiq rənglə əlavə:** eyni iki nişan və eyni sərhəd ilə ilkin 28/46 nəticəsi istifadəçi dörd metal rəngini açıq seçəndən sonra 46/46 oldu. Qorunan dörd piksel və eyni rəngli, nişanlara bağlanmayan hissə maskaya düşmədi. Mənfi nişan sahənin içində qalanda heç bir əlavə olmadı. Seçim bir təsdiqlə yazıldı; bir Undo əvvəlki maskanı qaytardı. Bu nəticə avtomatik tanıma deyil və yalnız bu nəzarətli sınağı təsvir edir.
