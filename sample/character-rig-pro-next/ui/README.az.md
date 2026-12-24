# Skelet redaktoru — real brauzer yoxlaması

Animasiya bölməsində ayrıca **Skelet** düyməsi var; mövcud Timeline
menyusu da saxlanılıb. Sümük və IK seçimləri faktiki skeletə uyğun
göstərilir. Pivota seçilmiş sümüyün ilkin (rest) canvas koordinatı
təklif edilir; əvvəlki bağlama pivotu dəyişmədən açılır. Uşaq sümüyün
ilkin ofseti sıfırdan fərqli, üst sümüyə nisbidir və canvas mərkəzinə
doğru yönəlir. Yer səthinin sərhədində y == height olan kökdə də övlad
sümük avtomatik canvas daxilində yerləşir. Dönmə limitləri
mövcud dəqiq rəqəmlərlə açılır. IK zənciri yalnız üç ardıcıl uyğun
sümükdən seçilə bilər. Generator-owned semantik rig adları dəyişdirilmir.
Bağlı istiqamətlərlə ad dəyişməsində bütün set üçün ayrıca seçim tələb
edilir, default seçilməyib.

CHROMIUM=/tmp/chromium node sample/character-rig-pro-next/ui/check.mjs

3 real Chromium ssenarisi: 16×16 və 32×32 desktop EN, 16×32 mobil AZ.
Boş kanvası UI-da yaratmaq və piksel çəkmək → Rig menyusu → root,
elbow, hand əl ilə (default ground root və iki child ofseti dəyişmədən
qəbul olunur, hər iki child canvas daxilindədir) → rest pivot bind → limitlər -17.5 və 51.25
yazılır/təkrar açılır → yalnız valid IK zənciri → IK hədəfi →
sümük/IK ID rename → Undo → real skelet overlay. 16×16 ssenarisində
əlavə linked rename default imtina (version dəyişmir), explicit seçim
ilə 4/4 atomik rename və bir Undo yoxlanılıb. Digər ölçülərdə həmin
əlavə linked sınaq təkrarlanmayıb (null).

Sübut: evidence/proof.json və actual screenshot-lar. Test 3/3,
page errors=0, horizontal overflow=0. Yeni generativ bədən profili
və canvas üzərində drag-to-rig bu mərhələdə əlavə edilməyib.
