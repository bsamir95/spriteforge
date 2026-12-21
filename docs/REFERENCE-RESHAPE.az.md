# Reference Studio: hissəni ayır və formasını dəyiş

1. Statik rastr üzərində kətandan dəyişdirmək istədiyin hissəni seç.
   Dam və dirək toxunursa, **Seçimə düzbucaqlı sahə əlavə et** və ya **Seçimdən düzbucaqlı sahəni çıxar** ilə sərhədi düzəlt. Silinən yalnız seçim maskasıdır, rəsm deyil. Önizləmədən qayıtmaq üçün **Kətanda seçimi daralt** düyməsi eyni çıxarma rejimini açır.
2. **Library → Reference Studio → Ayır və formasını dəyiş** aç. Yeni qata ad ver və en/hündürlük istiqamətini seç.
3. Seçilən hissədə təkrarlanacaq bir sütun və ya sətir seç. İkinci xətt onun güzgü qarşılığıdır. Məsələn, hər tərəfə 2 piksel əlavə edəndə hissə cəmi 4 piksel genişlənir, ortası yerində qalır.
4. **Preview reshape** ilə həm 1×, həm də böyüdülmüş nəticəyə bax. **Dəyişən pikselləri göstər** xəritəsində mavi əlavə edilən, çəhrayı götürülən, sarı isə rəngi və ya şəffaflığı dəyişən piksellərdir. Solğun hissələr dəyişməyib. Bu görünüş heç bir pikseli redaktə etmir. Uğurlu önizləməni yeni redaktə olunan nüsxə kimi saxla. Bir Undo ayırmanı da, genişləndirməni də geri qaytarır.

### Əyri sərhəd və deşiklər

Kətanda **Sərbəst kontur seçimi** ilə hissənin ətrafını çək. Təkərin milləri arasından divar görünürsə, **Seçimdə rəngləri saxla** panelində yalnız təkərin rənglərini işarələ və maskaya önizlə. Eyni rəng iki hissədə varsa, proqram onu avtomatik tanımır; həmin yeri kətanda seçimdən əl ilə çıxar. Bu alət seçimi dəyişir, şəkli yox.

Yastı PNG-də təkər divara və suya dirənirsə, genişləndirmə bloklana bilər. Bu halda hissəni ayrıca qata ayır və mövcud siluetin içində düzəliş et; böyük forma dəyişikliyi üçün arxadakı örtülmüş sənəti ayrıca çəkmək lazım gələ bilər.

Önizləmə faylı dəyişmir. Orijinal qalır, nəticə nüsxədə ayrıca rastr qatına yerləşir. Qorunan sahəyə, başqa görünən hissəyə və ya kətanın kənarına dəyən dəyişiklik rədd edilir. Bu, avtomatik obyekt tanıma və ya yeni perspektiv çəkmə aləti deyil. Çox enli əlavə naxış və kölgəni süni təkrarlaya bilər; əvvəl kiçik artımı qiymətləndir.

**Avtomatlaşdırma:** Mövcud maskanı rəsmə toxunmadan düzəltmək üçün `selection.create_mask` əmrinə `mode:'rectangle'` və ya `mode:'ellipse'` ilə `combine:'add'` və ya `combine:'subtract'` ver. Kəsilən sahə kətanla məhdudlaşır. Heç bir piksel seçilməzsə nəticə boş maskadır, bütün kətan deyil.

 REST, SDK, CLI və MCP-də eyni əmrlər işləyir. `reference_component.reshape_preview` üçün `assetId`, `layerId`, `name`, `axis` (`x` və ya `y`), `seam` (başlanğıc yarıda yerləşən sıfır əsaslı koordinat) və hər tərəf üçün `amount` (1–8) ver. Saxlamaq üçün `reference_component.reshape_apply`-a eyni arqumentlərlə önizləmənin `fingerprint` və `expectedVersion` dəyərlərini ötür. Köhnə önizləmə ilə tətbiq bloklanır.
