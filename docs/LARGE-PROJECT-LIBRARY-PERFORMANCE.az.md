# Böyük layihələrdə kitabxananın DOM və fokus sabitliyi

## Faktiki darboğaz

255 editable resurslu, ayrıca yayımlanmış Rural Craft Q arxivini real Chromium redaktorunda, təzə müvəqqəti DB ilə açdıq. Əvvəlki `renderAssets()` hər seçilən resursda, yazı əməliyyatından sonrakı workspace refresh-də və axtarışda bütün kartları `innerHTML` ilə yenidən qururdu. HTTP preview üçün per-asset məzmun açarı (`previewKey`) artıq var idi: dəyişməyən PNG-lər browser cache-dən gəlirdi. Buna görə problem 255 thumbnail-in hər dəfə şəbəkədən yüklənməsi deyildi. Əsas ölçülən problem lazımsız DOM/ikon yaratma və klaviatura fokusunun itməsi idi.

## Dəyişiklik

- Hər layihənin kartları asset ID üzrə saxlanır. Aktiv resursun, favorit vəziyyətinin, adın və ölçünün dəyişməsi düzgün kartı yeniləyir; dəyişməyən kart, img, düymə və ikon yenidən yaradılmır.
- Eyni per-asset preview URL müqaviləsi saxlanılır. Piksel dəyişəndə yalnız lazım olan thumbnail URL-i dəyişir. Meta dəyişəndə həmin şəkil elə qalır.
- Axtarış və kateqoriya filtri yalnız ehtiyac olan kartları ayırır və qaytarır; əvvəlki kartlar eyni obyekt kimi saxlanılır. Silinən asset ID-ləri map-dən çıxarılır. Layihə ID-si dəyişəndə bütün əvvəlki cache ayrılır; idxal edilmiş ikinci nüsxə eyni asset ID-lərinə malik olsa belə köhnə kart/URL istifadə olunmur.
- Mövcud scroll, fokus, list/grid görünüşü, drag/drop, sağ klik menyusu, favorit, axtarış semantikası və nəticə sayı qorunur. Fokus seçilmiş kart görünən qaldıqda saxlanılır; mobil görünüşdə asset açıldıqda yan panelin əvvəlki bağlanma davranışı olduğu kimi qalır. Layihə dəyişəndə əvvəlki viewport davranışı saxlanır; yeni layihənin kartları ayrılıqda qurulur.
- Favorit ikonu mövcud Lucide Star SVG-dən bir dəfə yaradılır; ümumi ikon təzələməsi həmin SVG-ni təkrar əvəzləmir. API, format, data və alət sayı dəyişməyib.

## Yoxlama

Orijinal Q arxivi SHA-256: `1dfbae46ab4928098ebfb4a9c1addba0ef3269acb55104e6b016d710f71fb674`. Əvvəlki tətbiq bazası `cedf64f` (axtarış düzəlişi daxil), sonrakı dəyişiklik eyni hostda, eyni arxiv və Chromium ilə ölçülür. EN1440×960 və AZ390×844. Hər run/tətbiq üçün yeni in-memory DB; arxiv xarici input olaraq istifadə olunur, app paketinə daxil deyil. DOM ölçümü birbaşa `#assets` childList dəyişiklikləridir; node identity ayrıca yoxlanılır. CDP wire və cache hadisələri ayrı hesablanıb, bütün ölçülən fazadakı API request-lərin tamamlanması gözlənilib.

| Ölçü | Əvvəl (hər iki viewport) | Son (hər iki viewport) |
|---|---:|---:|
| Bir warm resurs seçimi: çıxarılan/əlavə olunan kart | 255 / 255 | 0 / 0 |
| Səkkiz warm seçim: çıxarılan/əlavə olunan kart | 2 040 / 2 040 | 0 / 0 |
| Warm seçimdən sonra başlanğıc kartlarının identity-si | 0 / 255 | 255 / 255 |
| Favorit, rename, Undo/Redo, bir native piksel edit | hər redraw-da 255 / 255 | 0 / 0 |
| Warm 8 seçim: CDP preview cache hadisəsi / faktiki wire | 8 / 0 | 4 / 0 |
| Cold 1440px: preview wire / ölçülən wire B | 60 / 674 973 | 60 / 674 973 |
| Cold 390px: preview wire / ölçülən wire B | 56 / 648 070 | 56 / 648 070 |
| Bir piksel edit: wire preview / ölçülən wire B | 5 / 52 454 | 5 / 52 454 |
| Yalnız metadata və ya favorit: preview wire | 0 | 0 |
| 255 → 1 axtarış: çıxarılan / əlavə olunan / saxlanılan ilkin kart | 255 / 1 / 0 | 254 / 0 / 1 |
| Filtri siləndə ilkin kart identity-si | 0 / 255 | 255 / 255 |
| Metadata, scroll 1000 | scroll 1000, fokus BODY | scroll 1000, eyni fokuslanmış kart |
| Klaviatura Enter (desktop) | fokus BODY | seçilən asset kartında |
| İkinci idxal, eyni 255 asset ID-si | yeni 255 kart | yeni 255 kart, 0 cross-project node, düzgün projectId/preview URL |

Hər iki variantda eyni native piksel pointer ilə dəyişdirildi: tam 1 RGBA piksel fərqi, yalnız həmin asset-in previewKey-i dəyişib. PNG decode ilə faktiki browser thumbnail RGBA-sı eyni; Undo → əvvəlki, Redo → redaktə edilmiş RGBA, təkrar Undo → tam əvvəlki. Favorit/rename Undo-dan sonra isə bütün normal previewKey-lər və əvvəl eksport edilmiş editable arxiv byte-exact geri qayıtdı. Xarici input arxivinin SHA dəyişməyib. Axtarış/category/Favorites, list/grid, sıfır nəticə və scroll hamısı iki viewport-da faktiki sınaqdan keçib, page error yox. Yeni layihəyə keçiddə əvvəlki scroll davranışı da saxlanılıb (1000→1000).

İlk tamamlanmış eyni-host ciddi müqayisədə səkkiz warm sinxron klik handler-in yuxarı medianı EN1440 **48,5→54,0 ms**, AZ390 **69,1→28,3 ms** oldu. Son viewport-saxlama düzəlişindən sonra iki candidate run yenidən keçdi: EN1440 **65,2 ms**, AZ390 **19,4 ms**. Desktop-da vaxt artımı da müşahidə edildiyi üçün ümumi sürət artımı iddia edilmir. Müəyyən fayda: lazımsız DOM churn aradan qalxıb, klaviatura fokusu və asset identity qorunur. Hər iki ölçüdə warm wire bazada artıq sıfır idi; heç bir şəbəkə sürətləndirməsi iddiası yoxdur. Browser nəticəsi: before EN/AZ 2/2, candidate EN/AZ 2/2, son candidate EN/AZ 2/2.

Əhatə sərhədi: metadata yazıları hələ təxminən 347 KB full `workspace.inspect` qaytarır; bunu azaltmaq üçün staging/API/revision protokoluna dəyişiklik edilməyib. Hər layihənin kart map-i o layihədə mövcud, nə vaxtsa göstərilmiş asset sayı ilə məhduddur; bu virtualizasiya və ya ümumi yaddaş optimizasiyası deyil. Cold thumbnail-lər əvvəlki kimi real oxunur, cache düzgün işlədiyi üçün warm wire baytları üzrə uydurma azalma yoxdur. UI vaxtları host yükündən asılıdır; yalnız konkret run-un sinxron event handler medianı və DOM sabitliyi iddia olunur.

Node fokus sınaqları: 12/12 (kart identity/filtr/fokus/deletion, mövcud axtarış SDK/CLI semantikası, production route walk, source preview inventory və reusable asset müqaviləsi). Həqiqi browser sınağı təkrar üçün orijinal Q arxivini ayrıca verin:

```sh
node --test tests/asset-library.test.js tests/asset-search.test.js tests/browser-module-routes.test.js tests/source-preview-policy.test.js tests/asset-contract.test.js
CHROMIUM=/path/to/chromium node scripts/check-large-project-library-performance.js /path/to/Rural-Craft-Village-Q-Modular.spriteforge output/library-performance
# Əvvəl/sonra ölçmək üçün üçüncü arqument kimi cedf64f-in ayrıca minimal runtime checkout yolu:
CHROMIUM=/path/to/chromium node scripts/check-large-project-library-performance.js /path/to/Rural-Craft-Village-Q-Modular.spriteforge output/library-performance /path/to/cedf64f-runtime
```

Baseline runtime üçün `core`, `public`, `plugins`, `server.js`, `package.json`, `sample/cottage.png`, `sample/woodland.png` və uyğun quraşdırılmış node_modules kifayətdir. Sınaq source ZIP/asset pack arasındakı fərqi qoruyur, başqa asset paketini proqramın daxilinə yerləşdirmir.
