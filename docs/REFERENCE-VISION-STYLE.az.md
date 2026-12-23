# Reference Studio: vizual model təklifləri və layihə materialları

## İstifadə

1. Statik rastr qatı aç, Reference Studio → Vizual model təklifinin
   yoxlanılması. Lokal paket orijinalı, koordinat torunu, qoruma işarələrini
   və nömrələnmiş sahələri göstərir. PNG və JSON sənədləri endirilə bilər.
2. İstifadəçi seçdiyi görüntü modelinə həmin paketi verə bilər. Proqram
   özbaşına provayderə sorğu göndərmir. JSON cavabı yapışdırılır, yerli
   nüvə region ID-lərini, yerli koordinatları, poliqonları, üst-üstə düşməni,
   şəffaflığı, qorunmanı və cari layihə versiyasını yoxlayır.
3. Standart rejimdə qorunan pikselə toxunan təklif rədd olunur.
   İstifadəçi ayrıca "Qorunan pikselləri yerli olaraq seçimdən çıxar"
   seçimini aktiv edərsə, yalnız saxlanmış qoruma maskası ilə kəsişən
   təhlükəsiz piksel təklifdən çıxarılır və sayı göstərilir. Örtüşən və
   yarımşəffaf/örtülmüş hissələr yenə bloklanır. Qalan piksellər redaktə
   olunmamış qatda saxlanır. Təsdiq edilmədən heç nə yazılmır.
4. Təsdiqlənmiş təklif bir redaktə olunan nüsxə yaradır. Material adları
   modelin təsdiqlənməmiş təklifidir, layihəyə semantik fakt olaraq yazılmır.
5. Ayrı qatlar hazır olanda layihə üslubu panelində 2–6 qat üçün istifadəçi
   açıq şəkildə materialı və 3 və ya 4 mənbə rəngini tünddən açığa seçir.
   Layihə palitrası və qoruma saxlanılır. Bütün material dəyişiklikləri
   bir baxış və bir redaktə olunan nüsxə ilə tətbiq edilir.

## Üç əvvəldən görülməmiş orijinal 48×48 SpriteForge prop

Mənbə şəkilləri yerli SDK ilə çəkilib, müəllif maskaları ayrıca dondurulub.
Müstəqil görüntü agenti yalnız mənbə PNG və real vizual paketə baxıb,
həqiqi maskaları görmədən üç təklifi əvvəlcədən dondurub.

| Referans | Hədəf piksel | Düzgün seçilmiş | Artıq piksel (qorunanlar çıxıldıqdan sonra) | Əhatə |
|---|---:|---:|---:|---:|
| Ev |1129|759|65|67,2%|
| Mexaniki saat |1115|831|0|74,5%|
| Meyvə ağacı |760|400|6|52,6%|
| Cəmi |3004|1990|71|66,2%|

Standart qoruma yoxlaması üç təklifi də rədd etdi. Eyni təklif koordinatları
dəyişmədən, açıq yerli qoruma çıxarma seçimi ilə 17 qorunan piksel
kənarda saxlandı və hər üç təklif texniki cəhətdən yoxlanıla bildi.
Dəqiqlik 96,6% (1990/2061), əhatə 66,2%; 1085 piksel düzəlişi qalır.
Bu, tam avtomatik material tanıma deyil. Evin şüşə maskası çərçivənin
bəzi piksellərini, gövdə təklifi isə bəzi yarpaqları səhv götürdü.
Texniki baxışın keçməsi semantik və bədii təsdiq deyil.

## Layihə materialları ilə real ev sınağı

Həqiqi müəllif maskaları istifadəçi təsdiqli seçimlərin əvəzedicisi kimi
açıq şəkildə verilib (modelin seçimi deyil): dam 350, taxta 290, şüşə 31
piksel. Əvvəlki çoxhissəli alət kompoziti dəyişmədən ayırıb. Sonra
layihənin keramika, taxta və şüşə rampaları ilə rənglənib.
671 piksel dəyişib; qalan piksellər, qoruma, alpha və kontur dəyişməyib.
Bir nüsxə və bir Undo, dəqiq əvvəl/sonra təsdiqlənib. Kamera bucağı,
siluet, işıq həndəsəsi və piksel sıxlığı dəyişdirilməyib.

Təkrar: tests/reference-vision-blind.test.js və
tests/reference-cabin-style.test.js. Dondurulmuş mənbələr, təkliflər,
müqayisə JSON-ları tests/fixtures/reference-vision-holdouts-dədir.
