# Reference Studio: hissəni işarələyib seçim təklifi almaq

Məqsəd seçilmiş bir nöqtədən redaktə oluna bilən sahəni daha tez tapmaqdır. Bu, şəklin hansı obyekt olduğunu tanıyan model deyil. Alət kliklənən rəng ailəsinin bitişik görünən piksellərini göstərir; modelə şəkil göndərmir və heç bir pikseli boyamır.

## İş axını

1. Statik PNG-ni aç. İstəsən əvvəl toxunulmamalı nişanı **Protected areas** ilə saxla.
2. **Reference Studio**-da **Suggest a sprite part** alətini aç və istədiyin hissənin içində bir nöqtə göstər. Alət seçimin sərhədini önizləmədə göstərir. Şəffaf, qorunan, həddindən artıq kiçik və ya təhlükəsiz ayrıla bilməyən sahə boş qala bilər. Əvvəlcədən sahə çəkilibsə, **Limit to current canvas selection** seçimi təklifi həmin sərhədlə məhdudlaşdırır.
3. Maskanı yoxla. Təsdiqləyəndə yalnız kətanın seçimi dəyişir. Lazım gəlsə adi seçimlə əlavə et və ya çıxar. Kontur və materialı dəyişmək ayrıca əməliyyatdır; dəyişikliyi bəyəndikdə redaktə olunan nüsxə kimi saxla.

Mövcud əl seçimləri və nömrələnmiş görüntü paketi olduğu kimi qalır. Oxşar rəngli iki birləşik material həmişə ayrıla bilməz. Məlumat çatmazsa material adı yazılmır. Şəklin özündən mövcud olmayan qatlar yaranmır.

## API

- `reference_part.preview {assetId,layerId,x,y,useExamples?,withinSelection?}`: PNG vurğusu və təklif, yaxud səbəbi ilə imtina. Seçim və fayl dəyişmir. MCP-də vurğu və maska ayrı PNG kimi gəlir.
- `reference_part.select`: eyni giriş, son önizləmənin `fingerprint` və `expectedVersion` dəyərləri. Yalnız maskanı yazır; bir Undo əvvəlki seçimi qaytarır. Uyğun olmayan və ya köhnəlmiş önizləmə tətbiq olunmur.
- `node scripts/check-reference-part-parity.js`: sintetik rəng zolağı ilə SDK/CLI/REST/MCP nəticəsinin eyniliyini, orijinalın qorunmasını, imtinanı və Undo-nu yoxlayır. Həqiqi material keyfiyyətini ölçmür.

## İki yeni obyektlə sınaq

SpriteForge ilə çəkilmiş su nasosu və kənd zənginin yalnız yastılanmış PNG-si alətə verildi. Müqayisə üçün həqiqi taxta və metal sahələri əvvəlcədən ayrıca qatlardan çıxarıldı.

- **Zəngin metalı:** təklif 393 metal pikselindən 211-ni götürdü, kənar piksel seçmədi. Eyni nöqtədə Magic Wand 3 piksel götürdü. Bu seçimin 193 pikselinə sınaq üçün material işləməsi tətbiq edildi; önizləmə ilə ayrıca nüsxə eyni idi.
- **Nasosun metalı:** əsas klikdə alət seçimdən imtina etdi. Taxta təklifi yalnız 16/314 pikseli tutdu.
- **Ortaq rəng sərhədi:** eyni mürəkkəbli bitişik hissələrə klikdə nasosda 108, zəngdə 57 kənar piksel önizləməyə düşdü. Həmin təkliflər tətbiq edilmədi. Hər iki ayrıca qoruma sınağında alət maska vermədi. Yeni sərhəd seçimi insanın çəkdiyi maskadan kənara çıxmağa qoymur, amma onun daxilində materialı özü ayırmır.

Buna görə alət hazırda köməkçi başlanğıc seçimidir, avtomatik material ayırma deyil. İstifadəçinin işi daha sürətli bitirdiyi hələ ölçülməyib; testdə yalnız klik, kontur nöqtələri və piksellər sayı nəzərə alınıb.
