# Yoxlanmış mənbə rənglərindən lay ayrılması

Reference Studio → **Suggest material layers** → **Reviewed source colors**. Əvvəlcədən təlim nümunələri tələb olunmur. Hər sətirdə material adı və mənbə sprite-də yoxlanılmış dəqiq HEX rənglər daxil edilir, məsələn:

```
bark #3f2b25 #573a2d #805237
wood #805237 #a67346 #cb9562 #e4bc86
snow #b6c8c9 #dce1d6 #f4f1e3
```

Ortaq `#805237` naməlum qalıqda saxlanır. Yalnız bir material üçün bəyan edilmiş rəngin təhlükəsiz, görünən, tam qeyri-şəffaf pikseli ayrılır. Qorunan və digər görünən layla üst-üstə düşən piksellər də qalır. Rəng adını semantik model təsdiqləmir: qeyri-tam rəng cədvəli yanlış lay təklif edə bilər. Hər təklif ayrıca yoxlanılır; yalnız açıq təsdiqlə yeni redaktə edilən duplikat yaradılır (bir Undo). Əvvəlki appearance-v2/local-prototypes davranışı dəyişmir.

SDK, CLI və MCP eyni `reference_material.preview` və `reference_material.apply` alətlərindən istifadə edir: `method:"reviewed-swatches"`, `materials:["bark","wood","snow"]`, `swatches:[{material:"bark",colors:["#805237",... ]},...]`. Preview və apply üçün eyni project version və rəng cədvəli, apply üçün təsdiq və fingerprint tələb olunur.

## Faktiki meşə materialı yoxlaması
`node scripts/benchmark-reviewed-swatches.mjs <wood-extension/integrated> <output>` üç palitra nümunəsini yalnız palıd ağacının müstəqil müəllif laylarından götürür; sonra eyni cədvəl ilə əvvəldən istifadə edilməmiş 12 tozağacı, şam, söyüd və qaraçöhrə kötük/uzanmış gövdə/budaq variantını onların real görünən müəllif layları ilə müqayisə edir. 5401 uyğun piksel: 2743 düzgün, 4 səhv, 2654 naməlum (2080 ortaq rəng), qiymətləndirilməmiş qəbul 0. Şərti precision 99,85%, düzgün coverage 50,79%. 11 uyğun təklif pixel-exact duplikat kimi qəbul edildi; qaraçöhrə fallen variantında 4 ağac kəsiyi pikseli səhv qabıq adı aldığına görə QA apply etmədi. Mənbə və kompozit dəyişmir. Bu açıq rəng sübutudur, görmədiyimiz anatomiya və ya ümumi material tanıma deyil.

Testlər: 15 fokus test; SDK/CLI/REST/compact lean MCP byte-exact preview, tarixi registry descriptor (əlavə 620 B hər preview/apply), naməlum/ortaq/yarı-şəffaf rəng, Undo. Həqiqi Chromium 1280px və 390px EN ekranlarında 2/2 keçdi: opt-in, review, explicit apply, exact mənbə/duplikat, Undo və əvvəlki appearance-v2/local-prototypes iş axını. Azərbaycan dilində yeni mətnlər tərcümə olunub; ayrıca AZ browser run edilməyib.
