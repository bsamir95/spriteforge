# Workflow alətləri — qoruma və sonrakı ixtisar qərarı üçün audit

Baza `e9f24c2`. Samirin qaydası: işləyən alətləri silmə; həqiqətən mane olan cüzi alətin ləğvini yalnız audit və ayrıca qərarla nəzərdən keçir. Bu mərhələdə **funksional alət silinmir**.

## Konkret müşahidələr

- Reference Studio: `materialRegions` eyni dialog route-una iki adla gedirdi (`Suggest material areas`, `Separate several reviewed parts`). `public/panels.js` hər ikisini `openMaterialRegions` ilə açır. Bir əsas vizual giriş, köhnə məna/axtarış alias-ı: **UI təkrarı azalır, core və route qalır**. İki dəfə göstərmək keyfiyyəti artırmır.
- `referenceReshape` və `componentReshape` eyni paneli açır, amma `separate` parametri müxtəlifdir: hissəni ayırıb formalaşdırmaq vs seçilmiş komponentin formasını dəyişmək. Buna görə eyni funksional alət sayılmır; forma qrupunda qabaqcıl variant kimi qalmalıdır.
- `referenceMaterial` və `materialRegions` fərqli girişlərdir. Birincisi tədris edilmiş material nümunələri və manual fallback, ikincisi qeyd edilmiş bölgələr/seçim və genişləndirmə. Yanlış sinonim altında birləşdirilərsə məhdudiyyətlər gizlənər; hər ikisi saxlanır, aydın tövsiyə verilir.
- `referenceStyleParts`, `referenceStyleAdapt`, `materialRamp`, `detailContrast`, `materialFinish` fərqli scope/ton/preview müqaviləsi daşıyır. Yeni istifadəçiyə hamısını eyni anda göstərmək səs-küydür, core silmək deyil. Sadə material redaktəsi tövsiyəsi + qabaqcıl seçim, fərqli təhlükəsizlik qaydaları saxlanır.
- `referenceSelect`, lasso və add/subtract rectangle/lasso rejimləri həqiqi 6 seçim davranışıdır; 5 əlavə selection/trim əməliyyatı yalnız aktiv maska kontekstində göstərilməlidir. Undo və klaviatura girişləri qorunmalıdır.
- MCP: registry 369 kontrakt / 78 namespace; `.preview`, `_preview`, `.apply`, `_apply` sonlu 93 kontrakt var. Bunlar 93 eyni alət deyil: bir çoxu təhlükəsiz review və commit ayrılığıdır. Onları bir sorğuda gizli write-a çevirmək keyfiyyət/safety azaldar. Full registry + compact 19 hər ikisi qalır; məqsədə uyğun discovery və lean cavab təkmilləşdirilir.

## Ləğv qərarının sonrakı şərtləri

1. Faydalı davranışı əvəz edən alət eyni input, scope, alpha/palitra/protection və export metadata ilə native PNG hash-i verir.
2. Köhnə project/recipe/script/MCP çağırışlarının işləkliyi qorunur (alias və ya documented migration). Preview/commit/Undo bölünməsi ləğv edilmir.
3. Ölçülən istifadə yükü azalır, actual browser və transport regressiyası keçir; ayrıca real bədii keyfiyyət yaxşılaşır və ya dəyişmir.
4. Samirə konkret alət/alias, silinmənin təsiri və bərpa yolu göstərilir, qərar ondan sonra.

**Cari qərar:** bir təkrarlanan menyu mənasını birləşdirmək; funksional route və MCP aləti silmək üçün kifayət qədər sübut yoxdur. İlk istifadəçi telemetriyası olmadığına görə populyarlıq və istifadə sayı iddia edilmir.
