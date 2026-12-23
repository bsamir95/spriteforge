# Intelligent Reconstruction Pro — mərhələli vizual qəbul

Baza: 2b21b20; əvvəlki Material & Shape Reconstruction Pro funksiyaları və nəticələri qorunur. İş branch-i `work/intelligent-reconstruction-pro`. Push/main/release yoxdur.

## Hədəf

Materialın faktiki forması və səth çəkisi rəng remap-dən fərqlənir. İstiqamətli işıq fərqi, material üçün uyğun kölgə klasterləri və qorunan yerli detallar nəzərə alınmalıdır. Yeni alət yalnız mövcud alətlərlə real müqayisədə görkəmli üstünlük və ya ölçülən iş axını yüngülləşməsi göstərərsə qəbul olunur.

### Bədii yoxlama qaydaları

- [Raymond Schlitter: Light and Shadow](https://www.slynyrd.com/blog/2018/6/15/pixelblog-6-light-and-shadow): işıq istiqaməti və aydın kontrast vasitəsilə həcmi göstərmək; təsadüfi işıqlandırma tətbiq etməmək.
- [Raymond Schlitter: Texture](https://www.slynyrd.com/blog/2018/2/15/pixelblog-2-texture): materialı izah edən əlaqəli klasterlər; səs-küy yaratmaq üçün detal əlavə etməmək.
- [Saint11 pixel art dərsləri](https://saint11.org/blog/pixel-art-tutorials/): material, işıq, həcm nümunələri; vizual prinsip istinadlarıdır, hazır formaları köçürmək deyil.

Bunlar bədii istiqamət verir, avtomatik qəbul balı müəyyən etmir. 1× gameplay ölçüsündə oxunaqlılıq, 4× yaxın görünüşdə klasterlər, qorunan detallar, dəqiq palitra və alpha ayrıca yoxlanır.

## 1. Dondurulmuş yeni obyekt

35dfbd2: [CC0 qanadlı daş heykəl](../sample/intelligent-reconstruction/README.az.md), 32×32, 744 görünən piksel. Əvvəlcədən dəqiq 93 sağ qanad material pikseli və 651 digər görünən piksel qoruma sahəsi kimi saxlanılır. Hesablamadan əvvəlki maska seçimi: sağ qanadın həddindən artıq açıq işartısını tənzimləmək, sol qanad/üz/tünd oyma kontur/gövdə/postament toxunulmaz. Bu sınaq real bir vizual problemin həlli üçündür, obyektin bütün perspektivinin avtomatik yenidən qurulması deyil.

## 2. Mövcud səth alətlərini sınaqdan keçirmək

Heykəlin dörd tonlu daş uyğunlaşdırması bütün 93 seçilmiş pikseli dəyişdi, heç bir daxili kontrast birləşmədi və ya əksinə çevrilmədi. Ancaq aşağı sağ qanad, seçilmiş üst hissədən bir qədər parlaq qaldı. Mövcud alpha-lock fırça ilə səkkiz nəzarətli xətt əməliyyatı 16 pikseli dəyişdi: aşağı seçilmiş orta RGB luma 144.55 → 129.83, üst 141.19 dəyişmədən qaldı; 13 aşağı çox açıq işartı (luma≥190) sıfırlandı, üst dörd glint saxlanıldı. Bütün 651 digər görünən piksel, alpha, forma və mənbə qorundu. PNG importu 280 şəffaf pikselin gizli RGB dəyərlərini təmizlədi, bu açıq qeydə alınır. Qismən uyğunlaşdırılmış referansda 7 palitradan kənar rəng qalıb; bütün heykəlin üsluba uyğun olması iddia edilmir.

![Orijinal, mövcud dörd ton, mövcud fırça ilə işıq düzəlişi](../sample/intelligent-reconstruction/reviewed/angel-ab-4x.png)

Müstəqil shade-ramp sınağı eyni təbəqə və maskada 77 pikseli dəyişərək üst tağı qorudu; native palette.map_layers bu nəticəni tam eyni verdi. Seçilmiş 70 daxili ton sərhədi qorunsa da, qorunan oyma pikseli ilə 19/77 kəsişən kontrast birləşdi. Bu səbəbdən ümumi step-shift-i avtomatik tətbiq edən yeni alət qəbul edilmədi.

CC0 [sütun](https://github.com/crawl/tiles/blob/a6ea1655db5c044829d9eea19a232fa6fcac87b0/releases/Nov-2015/dngn/statues/crumbled_column_1.png) üzərində iki ayrı əl ilə işarələnmiş səthi (36+24 piksel) eyni reviewed workflow.batch ilə aktivləşdirib işıq tonunu dəyişmək mümkündür. Sol-sağ işıq fərqi -0.05993-dən üst-sol +0.35288 və üst-sağ -0.42938-ə dəyişir, 33 seçili daxili sərhəd və qalan piksellər saxlanılır. Lakin altlıq və başlıq əvvəlki işıqda qaldığından bütöv obyektin relight-ı deyil; bu, mövcud vasitələrin sınağıdır. Yeni işıqlandırma ekranı və ya material tanıma aləti yaradılmadı.

### Native fənər negative-control

Əvvəlki müəllif native fənər, 56×64, 239 dam materialı pikseli. Orijinalın seçilmiş 92 güclü sərhədi absolute-lightness iş axını ilə qorunur. Nəzarətli sıxılmış kontrast 0.15187→0.01166, uniform flatten 0.00000. Köhnə auto/detail 3 tonu birləşdirdi; flat mənbə yenidən rənglənmədi. Ümumi Material Finish flat üzərində ΔL 0.0572, 14/92 doğru güclü sərhəd, 65 yeni, 11 reversal; əl ilə sadə ridge guide ΔL 0.17564, 8/92 doğru, 58 yeni, 3 reversal. Ridge düz mərkəz sərhədi yaradır, orijinal əyri səthin detalını yaratmır. Bu nümunədə material_ramp manual 3 ton artıq bütün 239 piksel və 92 sərhədi bərpa edə bilir, ona görə ayrıca 3-ton aləti yaradılmadı.

![Sınaq: orijinal, sıxılmış/yastı mənbə, mövcud alətlər](../sample/intelligent-reconstruction/independent/independent-lantern-board-4x.png)

## 3. Həqiqi boşluq: 5+ sıxılmış, amma fərqli ton

Native slate (56×52, source `sample/asset-production-pro/pilot3/slate.png`, SHA 54fc1b59…) üzrə dondurulmuş 1113 opaque daş pikseli; 5 approved source/target ramp rəngi. Sınaq qəsdən dəqiq 5 rəngin sırasını saxlayıb luma fərqini sıxır (source L span 0.027971, min gap 0.006958). Bu, model tərəfindən mənası uydurulmuş referans deyil, kontrollu ground truth proof-dur. Mövcud four-tone və detailPalette auto hər ikisi 1 tona endirdi: 255/1113 exact GT, 0/572 güclü sərhəd. Mövcud material_ramp 5 source swatch qəbul etmir. Exact əl ilə palette.map_layers mümkündür, amma 5–12 cüt tonu seçmək və sıralamaq əlavə işdir.

Prototip istifadəçi tərəfindən əvvəlcədən təsdiqlənmiş beş tünddən-açığa rəngi yalnız müşahidə edilən ton sırasına uyğunlaşdırdı; ground truth RGB cütləri mapping zamanı istifadə olunmadı. 1113/1113 exact GT, 572/572 doğru strong edge, 0 yeni/reversed/outside, alpha exact. 1 ton flat və 15 ton səs-küylü mənbə rədd edildi, artıq geniş kontrastlı orijinal dəyişmədi.

![Ground truth, sıxılmış, köhnə 4 ton, detail palitra və nəzarətli kontrast](../sample/intelligent-reconstruction/independent/slate-expand-ab-4x.png)

Bu nəticə istehsal koduna inteqrasiyanı əsaslandırır. Məqsəd mövcud məkan sırasını gücləndirməkdir, itkin formanı proqnozlaşdırmaq və ya obyektin perspektivini dəyişmək deyil.
