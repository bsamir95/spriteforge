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

### İstehsal funksiyası

Yeni tool deyil: mövcud `reference_style.adapt_preview/apply` alətinin ayrıca opt-in `parts[].mode = "restore-ordered-contrast"`, `contrastPalette: ["#51505b","#6b6870","#8a8580","#ada49a","#d1c5b0"]` parametrləridir. Bir materialın insan/agent tərəfindən seçilib ayrılmış opaque piksel qatı tələb olunur. Palitra üzrə qaydalar:

- 3–12 dəqiq RGB rəng, mövcud aktiv layihə palitrasında; editable mənbə rəng sayı ilə eyni, tünddən açığa sıralı.
- Mənbənin OKLab L aralığı 0.008 ≤ span < 0.08, ardıcıl tonların ən kiçik fərqi ≥ 0.002. Hədəf aralığı ≥ 0.08 və mənbədən geniş.
- Hər mənbə tonunda ən azı üç uyğun piksel və həmin rəngli 4-qonşu cüt tələb olunur. Sıra kifayət etmirsə, rəng sayı uyğunsuzdursa və ya source artıq yüksək kontrastlıdırsa imtina edir. Bu filtrlər hər mümkün səs-küyü aşkarlamaq iddiası deyil.
- Eyni hissədə detailPalette ilə birləşdirilmir. Mövcud default, absolute və relative davranışı dəyişdirilməyib.
- Dəqiq işıqlıq sırası üzrə 1:1 map; eyni rəngli piksel klasterlərinin koordinatı, alpha, source, pin, qoruma, üstün qatlar və digər materiallar qorunur. Preview read-only, version/fingerprint, explicit reviewed copy + bir Undo. Part nəticəsində source/target span, source/target count, min gap, collapsedEligibleTones göstərilir.

Qeyd: manual seçilmiş target shades bədii qərardır, alət materialın orijinal rənglərini bilmir. Düzgün beş target shade seçiləndə kontrollu oracle ilə exact bərpa əldə edildi. Bu, arbitrary sıxılmış JPEG/AI şəkli, anlaşılmaz çox material, həndəsə və ya yox olmuş piksellərin avtomatik bərpası demək deyil.

## 4. Yekun yoxlamalar və real oyun səhnəsi

Core 4ae9a5c. Bütün əlaqəli normallaşdırılmış testlər **156/156 keçdi, 0 fail/skip** (85.76 s). Bu, bütün repository deyil. SDK/CLI/REST/compact lean MCP native PNG/changedMask/fingerprint parity, legacy auto cavabı, preview read-only, stale/approval rəddi, bir copy revision, Undo/Redo, portable reopen; flat/noisy/already-broad/ambiguous/mismatched target/pin/guard və project palette üzvlüyü testlə təsdiqləndi.

Real Chromium EN1440/AZ390: mövcud material paneli, yeni seçimin opt-in olması, 5 approved swatch, sort, UI consent-in dəyişiklikdə invalidasiyası, 1113 piksel exact ground truth, 5→5 ton, span .028→.3914, 0 collapsedEligibleTones, Undo, source/profile exact; flat/noisy save disabled, overflow 0. Test palitrası yalnız 5 daş swatch olduğu üçün 527 başqa visible pixel saxlanılıb; 2 role-arası lightness reversals xəbərdarlığı da gizlədilmir. Nəticə bütün native referansın exact ground truth RGBA-sına bərabərdir, ayrıca məhdud test profile üçün bütün rənglər içində deyil.

![Mövcud material paneli, actual Chromium](../sample/intelligent-reconstruction/reviewed/browser/contrast-restore-1440.png)

Willow Market-in ayrıca layihə surətində eyni 56×52 qaya, 32px actor ölçüsü, 384×320 native scene, 120 terrain cell və 13 prop. Solda kontrollu sıxılmış qaya, sağda actual SDK restored qaya. Eyni position [240,219], anchor [28,44], exact 12 palette colors, original RGBA SHA `de1873c323da0a69d297f7238f00faf501d8cf921bb8738ad063a8f1ea262ad8`; mənbə, mask, profile, terrain untouched. Native original asset collider x9/y35 w39 h10; scene-in integer offset müqaviləsinə görə konkret contained rectangle x10/y35 w38 h10 əl ilə seçildi (dx1/dy−4); avtomatik collider tanıma deyil. Portable reopen və Godot/Phaser export exact, replay native scene byte-identical.

Actual Godot 4.8: 120 TileMapLayer cell, 13 props, 14 footprints, 4 world edges, real movement/Y-sort/canopy; actual Phaser4: 122880 native terrain pixels, 1536 opaque slate pixels actual canvas equality, concrete prop-12:0 keyboard collision y205 exact. 104 partial alpha pixel SDK/PNG equality ilə qorunub; onların browser terrain compositing-i 1536 opaque sayı ilə qarışdırılmır.

![Eyni native scene, sıxılmış qaya və bərpa edilmiş qaya](../sample/intelligent-reconstruction/reviewed/scene/contrast-scene-ab-native.png)

Təkrar icra:
```sh
node scripts/intelligent-reconstruction/run-angel-baseline.mjs /tmp/angel-proof
node scripts/intelligent-reconstruction/run-angel-manual.mjs /tmp/angel-proof --save
node --test tests/material-ordered-contrast.test.js tests/reference-style-contrast-restore-parity.test.js
node scripts/intelligent-reconstruction/run-slate-scene.mjs . sample/intelligent-reconstruction /tmp/slate-proof
CHROMIUM=/path/to/chromium node scripts/check-ordered-contrast-browser.js
```

### Qalan real boşluq

Əgər piksel rənglərinin sırası itibsə, 3–12 tone restore kifayət etmir; bu halda sahə/forma müəllif tərəfindən çəkilməli, yaxud etibarlı vision provider təklif etməlidir. Tam yeni material forması və kamera perspektivinin generativ rekonstruksiyası, API açarı olmadan semantik tanınma və premium səviyyə təsdiqlənməyib. Yeni fırça, plane tool və əlavə kosmetik ekran yaradılmadı; mövcud alətlər yetərlidirsə onları saxladıq.
