# Style Family: istinadla ölçülən qiymət

**100 balın mənası:** istifadəçi öz rəsmini gətirir, formanı vizual dəyişir, beş üslub hazırlayır və nəticəni eyni pivotla mühərrikdə işlədir. Bu, SpriteForge-un bütün məhsul kimi və ya vizual zövq əsasında verilən balı deyil. İstinad kimi [Inkscape-in düyün və tutacaq davranışı](https://wiki.inkscape.org/wiki/InkscapeTerminology) və [Illustrator-un formatlara toplu ixracı](https://helpx.adobe.com/illustrator/desktop/save-and-export/export-files-to-different-formats/collect-and-export-assets-from-asset-export-panel.html) götürülüb. Onların bütün funksiyaları ilə müqayisə aparılmır.

| Sahə · 20 bal | 5 ballıq meyarlar | 3b5d5c1 | e98a27f | 8fb3cbe | İndi |
|---|---|---:|---:|---:|---:|
| Öz rəsmi ilə başlama | Öz vektoru; sadə SVG-ni JSON-suz açmaq; mürəkkəb SVG; ilk dəfə girən şəxsin köməksiz tamamlaması | 5 | 10 | 10 | 15 |
| Vizual redaktə | Düyünlər; Bézier tutacaqları; Undo/Redo; düyün əlavə etmək və silmək | 15 | 15 | 20 | 20 |
| Üslublar | 8×5 çıxış; ortaq həndəsə/pivot; 64px yan-yana görünüş yoxlaması; istifadəçi palitrası | 15 | 15 | 20 | 20 |
| Oyuna çatdırma | PNG; SVG; ZIP/pivot; real Godot Sprite2D yükləməsi | 15 | 20 | 20 | 20 |
| Sürət və etibarlılıq | Sürükləmədə API yazısı yoxdur; beş önizləmə bir sorğudur; köhnə redaktəni qoruyan konflikt yoxlaması; geriyə uyğun açılış | 15 | 20 | 20 | 20 |
| **Cəmi** | **20 yoxlama × 5 bal** | **65/100** | **80/100** | **90/100** | **95/100** |

## Bu mərhələnin sübutu

- **New asset → Import SVG as linked styles**: sadə, yerli SVG faylından qatları və en–hündürlük nisbətini saxlayıb birbaşa Style Family açır. Rənglər yeni rollara əsasən təyin edilir; bu vizual eynilik iddiası deyil. Sınaqda faylın içindəki raster şəkil idxalı layihəyə heç nə yazmadan rədd edildi.
- Beş önizləmə: **5 → 1 API sorğusu** (80% az sorğu, 80% az ümumi vaxt demək deyil). Brauzer sınağı beş PNG-nin tək-tək nəticə ilə eyni olduğunu yoxladı. Sürükləmədə **0 API sorğusu**, seçilməyən yolların d atributunda **0 yazı**. Eyni həndəsə yenidən açıldıqda məhdud keşdən istifadə olunur.
- Godot 4.8 sınaq layihəsi səkkiz ZIP-in manifestindən **40 şəffaf PNG** oxudu; ölçü, görünən sərhəd və ümumi pivotu Sprite2D üzərində yoxladı. Bu real mühərrik sınağıdır, tam oyun inteqrasiyası və ya başqa mühərrik uyğunluğu iddiası deyil.

## 80 → 90

- **Layihə palitrası (+5):** hər üslubun rəng rolları üzrə bir ortaq resept saxlanır; ayrıca üsluba tətbiq olunur. Beş üslubdan yalnız seçilənin rəngi dəyişir. Resept başqa layihəyə daşınır, Undo əvvəlki rəngi bərpa edir, təsdiqlənmiş resurslar gizlicə dəyişmir.
- **Düyün topologiyası (+5):** mövcud düz və əyri seqmentin ortasına düyün əlavə edilir; etibarlı qalırsa seçilən son düyün silinə bilir. Testdə Bézier bölünməsi, minimum düyün limiti, beş üslub və tək Undo/Redo yoxlandı.
- **Daha geniş SVG:** iç-içə affine transformlar, SVG elliptik qövsləri və nonzero/evenodd dəliklər indi dəstəklənir. Bu mərhələdə mətn, maska və filtr hələ qəbul edilmirdi, ona görə həmin vaxt mürəkkəb SVG meyarına bal əlavə edilməmişdi.

## Rəng keçidləri və ixracın təkrar istifadəsi

- Yerli, HEX dayanacaqlı xətti və radiuslu dolğu keçidləri beş üsluba daşınır. Fayl daxilindəki `href`, şəffaflıq, `gradientTransform`, `objectBoundingBox` və `userSpaceOnUse` sınaqdan keçirilib. Rənglər olduğu kimi kopyalanmır: dayanacaqların rəng rolları palitra ilə dəyişir. `userSpaceOnUse` idxalda fiqurun nisbi koordinatlarına uyğunlaşdırılır ki, sonrakı redaktədə keçid fiqurla birlikdə hərəkət etsin. [SVG 2 keçid qaydaları](https://www.w3.org/TR/SVG2/pservers.html) müqayisə üçün istinaddır.
- Xarici istinad, gradient konturu, təkrarlanan keçid və CSS sinifləri bu axında dəstəklənmir. Keçiddəki rəngləri layihə palitrası vasitəsilə dəyişmək olur; dayanacaqları ayrıca vizual redaktə etmək olmur.
- Beş önizləmə hazırlanıbsa, ZIP eyni ölçü, həndəsə və palitra üçün PNG-ləri və sərhəd məlumatını keşdən götürür. SVG yenə vektor kimi yaradılır. Soyuq və isti ixraclar byte-byte eyni qalır.
- Tək rəng keçidi əlavə ediləndə nəticə **90/100** qalmışdı.

## 90 → 95: mürəkkəb SVG üzrə sınaq keçdi

- **Glass Harbor** nümunəsi bir faylda rəng keçidi, obyekt sərhədli klip, alfa maskası, bulanıqlıq, kölgə və Inter Regular yazısını birləşdirir. Brauzerdə idxal etdim, ortaq formanı bir dəfə dəyişdim, beş nəticə yeniləndi. PNG pikselləri, beş SVG-də effektlər və Godot-da ölçü/pivot ayrıca yoxlanılıb. Effekt qaydaları üçün [SVG 2 koordinatları](https://www.w3.org/TR/SVG/coords.html) və [SVG filter sənədi](https://www.w3.org/TR/SVGFilter/) istifadə edilib.
- Dəstək sərhədi: klip/maska tək fiqura və ya birbaşa üst qrupa geometrik konturla tətbiq olunur. Maska alfa və ya luminance əsaslı ola bilər. Filtrlər tək Qauss bulanıqlığı və ya tək kölgədir. Xarici URL, filtr zəncirləri, mətn yolu, çoxsətirli mətn və ixtiyari şriftlər dəstəklənmir. Sadə birsətirli Inter Regular yazısı konturlara çevrilir, hərf artıq mətn sahəsi kimi dəyişdirilmir; istifadəçi konturu redaktə edə bilir. Başqa şriftlər üçün [Inkscape-də mətni kontura çevirmək](https://wiki.inkscape.org/wiki/Inkscape_for_Adobe_Illustrator_Users) mümkündür.
- **95/100** burada 19/20 iş axını yoxlamasının keçməsi deməkdir. Bütün SVG standartının əhatəsi və ya digər tətbiqlərdən ümumi üstünlük demək deyil. Fərqləndirən yoxlanmış davranış: eyni həndəsə redaktəsi beş fərqli üslubu bir yerdə yeniləyir və onları eyni pivotla paketləyir.

## Yeganə açıq qəbul meyarı

SpriteForge-u ilk dəfə açan real istifadəçi kənar kömək olmadan SVG → görünən forma dəyişikliyi → beş üslublu ZIP axınını beş dəqiqədə tamamlamalıdır. Nümunə və qısa təlimat artıq birbaşa idxal dialoqundadır. Brauzer avtomatlaşdırması funksional sınaqdır, insan sınağı sayılmır.

## Təkrarlamaq

- SPRITEFORGE_BROWSER_PATH=/path/to/chromium node scripts/check-style-svg-import.js
- SPRITEFORGE_BROWSER_PATH=/path/to/chromium node scripts/check-style-family-browser.js
- SPRITEFORGE_BROWSER_PATH=/path/to/chromium node scripts/check-style-family-palette-browser.js
- SPRITEFORGE_BROWSER_PATH=/path/to/chromium node scripts/check-style-family-effects-browser.js
- node scripts/benchmark-style-family-pack.js
- node scripts/render-style-family-proof.js
- node scripts/build-style-family-godot-proof.js
