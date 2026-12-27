# Böyük layihələrdə resurs tapmaq və ixrac etmək

## Faktiki problem və həll

Rural Craft Q-nun 255 qatlı resurslu orijinal `.spriteforge` layihəsi ayrıca paketdir. Onu browserdə idxal etmədən, yalnız nümunə adı ilə problemi təsvir etmədik. Əvvəlki redaktorda sərbəst söz sırası ilə **stone cottage glazed door**, **daş ev təmir**, **barn ventilated doors** sorğularının hər biri sıfır nəticə verirdi. Dəqiq `02-stone-cottage` adı 16 nəticə verirdi. Adın içindəki defis, slash, nöqtə və söz sırası sözbəsöz axtarışı pozurdu.

Həmçinin ilk kadrların PNG/JSON paketi üçün 255, qatlı editable kit üçün 247 seçimlik siyahıda axtarış sahəsi yox idi. Kiçik test layihəsində gizlənən bu darboğaz real, böyük layihədə təkrar-təkrar üzə çıxır.

İzlənilən dəyişikliklər:

- Eyni axtarış nüvəsi UI kitabxanası, mövcud `library.search` API aləti, reusable ZIP və editable kit ZIP seçicilərində işləyir. Sözlər ayrı-ayrı, sıra asılılığı olmadan, ad, kateqoriya və teqlərdə axtarılır. Bütöv olmayan söz də işləyir. AZ üçün `ə/e`, `ı/i` və diakritik fərqləri qəbul edilir. Ad, kateqoriya və teq məlumatları dəyişmir.
- Kitabxanadakı nəticə sayı cari kateqoriya/favorit/arxiv filtrinin daxilində göstərilir. API-də əvvəlki explicit category, favorites, arxiv və sıralama semantikası saxlanılır; UI-də tərcümə edilmiş kateqoriya adı da axtarıla bilər.
- İki ZIP seçicisində axtarış sahəsi var; seçilmiş resurs filtrdən kənarda qalsa da seçimi qalır və gizli seçim sayı ayrıca göstərilir. Filtr sıfır nəticə versə belə başqa seçilmiş resurslar itmir.
- 1–12 reusable ZIP və 2–6 editable kit hədləri, mövcud ixrac formatları, mənbə ölçüləri, şəkil/qat məlumatı və API parametr strukturu dəyişməyib. Search sahəsində Enter export vermir. Seçim siyahısının hündürlüyü idarə olunur; klaviatura fokusu qorunur.

## Yoxlama

İki real Chromium sessiyası: İngiliscə 1440×960 və azərbaycanca 390×844. Hər iki sessiyada yeni DB-yə eyni 255 resurslu yerli Q arxivi browserin **Open editable project** əməliyyatı ilə idxal olundu; axtarışlardan sonra çıxarılan tam editable arxiv və workspace metadata/version başlanğıcla eynidir.

| Sorğu | İlkin | Son |
|---|---:|---:|
| stone cottage glazed door | 0 | 1 |
| daş ev təmir | 0 | 2 |
| DAS EV TEMIR | 0 (ASCII əvvəlki substring ilə uyğun gəlmir) | 2 |
| barn ventilated doors | 0 | 1 |
| long panels barn roof | 0 (əvvəlki substring ilə uyğun gəlmir) | 1 |
| 02-stone-cottage | 16 | 16 |

Daş ev nəticələri iki ayrı mövcud vəziyyət resursudur: `Rural states · Daş ev · Təmir edilmiş` və `Rural O · Daş ev · Təmir edilmiş`. İlkin browserdə birinci, ikinci, dördüncü və son sorğular canlı ölçülüb; digər iki ilkin sıfır nəticə köhnə literal qaydadan çıxan nəticədir. Cari UI və REST `library.search` nəticələri bütün beş yeni sorğuda eyni. 32 modular-source kateqoriyasında **barn roof** iki resurs tapır. Yanlış sorğu sıfır nəticə verir.

Hər ölçüdə reusable ZIP seçicisi 255 resursdan iki həqiqi native variantı, editable kit seçicisi 247 uyğun resursdan iki qatlı variantı ixrac etdi. Ekrana görünməyən seçim, sıfır nəticə, yenidən açılan siyahıda seçilmiş checkbox, 12/6 həddinə çatma və həddən geri qayıtma sınaqdan keçdi. Download edilən ZIP baytları cavabla eyni; reusable ZIP üzvlərinin RGBA məlumatı mənbənin native kadrı ilə eyni; editable kit ZIP mövcud core export ilə bayt səviyyəsində eyni, preview iki düzgün adı qaytardı. Mənbə project version=1 olaraq qaldı, səhifə xətası və üfüqi daşma yox idi. AZ390 ekranında görünüş də ayrıca baxıldı.

Node fokus testləri: Unicode, explicit filter, favorit və sıralama, mövcud seçimlərin qorunması, SDK və CLI, browser module routing, editable kit/reusable pack mövcud regresiyaları. Browser sınağını ayrıca icra etmək üçün:

```sh
node scripts/check-large-project-search-browser.js /path/to/Rural-Craft-Village-Q-Modular.spriteforge output/large-project-search
node --test tests/asset-search.test.js tests/browser-module-routes.test.js tests/editable-kit.test.js tests/reusable-pack.test.js
```

Rural Craft paketi tətbiqin runtime/source preview paketinə əlavə edilmir. Test xarici orijinal Q faylını tələb edir. Bu iş yeni generator, ixrac formatı, əlavə MCP aləti, asset sayı limiti və ya bədii keyfiyyət iddiası deyil; böyük real layihədə tapma/seçmə vaxtını və səhv ixrac riskini azaldır.
