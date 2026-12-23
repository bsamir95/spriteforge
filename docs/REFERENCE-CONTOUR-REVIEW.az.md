# Reference Studio: kontur və hissə düzəlişləri

## İstifadə axını

1. Reference Studio → Vizual model təklifinin yoxlanılması. Lokal paket
   yaradılır. Modelə göndərmə istifadəçinin seçimidir; SpriteForge heç bir
   xarici provayderə avtomatik məlumat göndərmir.
2. 2–6 hissədən ibarət model təklifini JSON kimi daxil edin və önizləyin.
   Paket və JSON bölmələri yığılır, lakin istənilən vaxt yenidən açıla bilər.
3. Hissəni seçin. Yerli piksel torunda düzbucaqlı və ya çoxbucaqlı əlavə/çıxar
   əməliyyatları ilə sərhədi düzəldin. 1×, 2×, 4× və 8× miqyas dəstəklənir.
   Dəqiq koordinatlar klaviatura ilə də yazıla bilər. Görünüşün yaşıl
   işarəsi yalnız son nüvə yoxlamasından keçən maskanı göstərir.
4. Qaralama daxilində son düzəlişi geri alın və ya bütün vizual
   düzəlişləri sıfırlayın. Hər düzəliş əvvəlki təsdiqi etibarsız edir.
5. İstəyə görə bir piksellik ehtiyatlı kontur təklifini aktiv edin.
   Hər bir hissə üçün əlavə, imtina və mübahisəli piksel sayı göstərilir.
   Standart rejim dəyişməyib. Etibarsız kəsişmədə hissə adları, ilk
   native X/Y koordinatı, piksel sayı və məhdud sətir intervalları göstərilir.
   Çıxarılma və ya yenidən təyinat avtomatik edilmir.
6. Həqiqi qatların önizləməsini yoxlayın. Yalnız açıq təsdiqdən sonra
   bir redaktə edilə bilən nüsxə yaradılır, orijinal və qoruma saxlanılır.
   Layihə üzrə bir Undo nüsxəni geri alır.

## Arxitektura və təhlükəsizlik

`reference_vision.review/apply` əlavə `refineContours:true` qəbul edir.
Bir dəfəlik sərhəd analizi ilkin maska üzərində işləyir; əlavə edilən
piksel növbəti genişləndirmə üçün istifadə olunmur. Rəng və 4/8 qonşuluq
dəlili mövcuddur; qeyri-müəyyən eyni rəngli daxili sərhəd, qorunan,
örtüşən, yarımşəffaf və çıxarılmış sahələr ehtiyatla kənarda saxlanır.
Model semantikası öyrədilməyib. Təklifin opt-in olması, versiya və
fingerprint bağlanması, təsdiq və tək layihə yazısı qorunur.

Əvvəlki manual capture qüsuru da düzəlib: yalnız həqiqətən boş,
qorunmamış və başqa görünən qat olmayan piksel səssizcə kənarda qala bilər.
Beş çatışmayan brauzer JS marşrutu serverdə açılıb və HTTP modul qrafı
regresiya sınağına daxil edilib.

## Müstəqil vizual ölçü

Mənbələr: SpriteForge SDK vasitəsilə çəkilmiş iki yeni 56×56 orijinal
obyekt. Müəllif maskaları əvvəlcədən dondurulub; təklif verən agent həmin
maskaları görməyib. Dəqiqlik = düzgün / seçilmiş; əhatə = düzgün / hədəf.

| Mərhələ | Teleskop düzgün / 1056 | Terrarium düzgün / 1468 | Yanlış piksel |
|---|---:|---:|---:|
| İlk vizual təklif |634|612|3|
| Eyni təklif, avtomatik kontur |644|612|3|
| İkinci vizual baxış |906|Rədd (3 kəsişmə)|8 (teleskop)|
| Dəqiq konflikt diaqnostikasından sonra |906|788|52|

Avtomatik kontur cəmi 10 düzgün piksel əlavə etdi: əhatə 49,37%-dən
49,76%-ə yüksəldi, dəqiqlik 99,76% qaldı. İkinci vizual baxışda
teleskop üçün 8, terrarium üçün 12 həndəsi əlavə təklif olundu. Terrarium
kəsişməsi konkret 3 native koordinatda aşkar edildi; model agenti
iki çıxarma əməliyyatı ilə həmin konflikti düzəltdi. Son nəticədə
1694/2524 düzgün, 52 yanlış, əhatə 67,1%, dəqiqlik 97,0%, 882 üzvlük
düzəlişi qalıb. İnsanın əl ilə çəkdiyi kontur deyil: ayrıca vizual
agentin təklifidir. Mənbə, qorunan piksellər və kompozit eynidir.
Bütün qəbul edilmiş ayırmalar bir Undo ilə bərpa olunur.

## Sübut və məhdudiyyətlər

- `tests/fixtures/reference-blind2/` mənbə, gerçək maska, dondurulmuş
  təkliflər, native PNG önizləmələr, ölçü JSON və SHA-256 manifesti.
- `tests/reference-blind2-contour.test.js` təkrar ölçü.
- `tests/reference-contour-surface.test.js` SDK, CLI, REST, compact/lean
  MCP eyni PNG və metadata.
- `scripts/check-reference-vision-refinement-browser.js` real masaüstü
  və toxunma brauzer axını. `tests/browser-module-routes.test.js`
  serverdə statik modul qrafını yoxlayır.
- Avtomatik tanıma hələ zəifdir; insan təsdiqi vacibdir. Yeni
  perspektiv rekonstruksiyası və lokal/optional vision provayderi
  bu mərhələdə əlavə edilməyib.
