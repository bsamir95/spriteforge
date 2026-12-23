# Reference Studio — material nümunələri və ikinci vizual baxış

## Bu mərhələdə istifadə edilə bilən axın

1. SpriteForge-da statik rastr mənbəni açın. Material sahəsini seçin və
   Material nümunələri panelində etiketini yoxlayaraq saxlayın.
   Görünüş v2 eksperimentaldır: rəng/ton paylanması, lokal tekstura,
   kontekst, eyni qranulyarlıqda olan 8+8 məhdud prototip. Ən azı iki
   müstəqil mənbə və müqayisə edilən alternativ material lazımdır.
   Köhnə nümunələr saxlanılır; yalnız köhnə nümunələr v2 sübutu deyil.
2. Reference Studio → Material qatları təklif et. Uyğunluq saylarını
   yoxlayın. Standart görünüş-v2 və ayrıca opt-in yerli prototip üsulu
   eksperimentaldır. 2–6 materialı seçib önizləyin; istənməyən
   materialları çıxarmaq baxışı və əvvəlki təsdiqi ləğv edir.
3. Lokal nüvə mənbənin 512-dək rəng-qonşuluq qrupunu yoxlayır,
   qorunan, örtüşən, yarımşəffaf və qeyri-müəyyən sahələri çıxarmır.
   Həqiqi ayrılmış qat, mənbə və qalıq eyni kontaktda göstərilir.
   Yalnız iki və daha çox təhlükəsiz material maskası olduqda, istifadəçi
   açıq təsdiq etdikdə bir redaktə edilə bilən nüsxə yaradılır.
   Kompozit dəyişmir; bir Undo.
4. Vision proposal review əvvəlki işlək alətdir. Təsdiqlənən ilkin
   maskaya bağlanmış ikinci baxış paketi yaratmaq mümkündür:
   orijinal, qalıq, ayrı maskalar, native koordinatlar və təhlükə
   diaqnostikası. PNG və JSON lokaldır. İstifadəçinin seçdiyi modelə
   əl ilə təqdim edilə bilər; SpriteForge provayderə avtomatik
   məlumat göndərmir. İkinci JSON həm ilkin paket, həm də cari baxış
   fingerprint-ini daşımalıdır. Yeni qaralama əvvəlki təsdiqi
   ləğv edir; yenidən yerli yoxlama və açıq təsdiq vacibdir.

## Müstəqil avtomatik material sınağı — mənfi nəticə

Üç yeni 56×56 orijinal SDK prop: F (daş çarx), G (su nasosu),
H (küçə fənəri). Material maskaları əvvəlcədən dondurulub; developer
və görüntü analitiki onları görməyib. Təlim: əvvəlki altı ayrı
mənbədə 18 müəllif təsdiqli seçim. Heç bir test mənbəsi təlimə daxil
edilməyib. H əlavə olaraq eyni rəngli taxta/metal sərhədini yoxlayır.

| Üsul | F düzgün/yanlış | G düzgün/yanlış | H düzgün/yanlış | Dəqiqlik | Əhatə |
|---|---:|---:|---:|---:|---:|
| Əvvəlki material regionları | 233/102 | 221/15 |175/0|84,3%|22,2%|
| Bütöv görünüş-v2, avtomatik |0/0|0/0|0/0|hesablanmır|0%|
| Yerli prototip, avtomatik |104/0|115/48|145/43|80,0%|12,9%|

Əvvəlki üsul: 629 düzgün, 117 yanlış; yeni: 364 düzgün, 91 yanlış.
Hədəf 2832 pikseldir (F 797, G 1024, H 1011); təlimdə olmayan daş və
müəllifin kənarda saxladığı sahələr ayrıca yoxlanılır.
Yeni metod əvvəlkinə üstün gəlmir. H-də 43 taxta pikseli metal kimi
səhv təklif edilir. Heç bir düzgün taxta təyinatı yoxdur. Buna görə
metod yalnız görünüşü müqayisə edən **eksperimental**, istifadəçi
təsdiqli köməkçidir; standart semantik tanıma və ya maşın təlimi modeli
kimi təqdim edilə bilməz. Köhnə yol əvəz edilməyib. Sintetik testdə keçid
bu mürəkkəb nümunələrdə tanımanın keyfiyyətini sübut etmir.

## Ayrı, köməkli vizual model sınağı

F/G üçün müstəqil görüntü analitiki mənbəni və həqiqi native
qat önizləmələrini görüb təkliflər hazırladı. Bu, lokal avtomatik
material üsulu deyil. F ikinci baxış paketinə bağlanmış bir düzbucaqlı
düzəlişlə 936 düzgün/0 yanlış pikseldən 942 düzgün/2 yanlış pikselə
keçdi. G ilk baxışda 566 düzgün, 195 yanlış material və 48 naməlum
etiketli piksel verdi; 160 taxta piksel keramika kimi səhv göstərilib.
G ikinci baxışda dəyişdirilmədi. Qorunan piksellər və kompozit eyni.

## Növbəti real istiqamət

Eyni rəng və teksturalı fərqli materialların semantikasını yalnız
lokal görünüş statistikası ilə etibarlı ayırmaq olmur. İstəyə bağlı
Vision provayderi və onun təsdiqlənən strukturlaşdırılmış təklifləri,
dəqiq material/component etiketlərinin yerli QA, istifadəçi düzəlişi
və qeyri-müəyyənliklə birləşdirilməsi daha əsaslı növbəti addımdır.
Provayder və yeni perspektiv/piksel sıxlığı çevrilməsi bu mərhələdə
qoşulmayıb.
