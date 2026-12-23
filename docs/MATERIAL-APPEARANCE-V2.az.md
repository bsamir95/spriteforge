# Təsdiqlənmiş material nümunələrinin görünüş müqayisəsi (v2)

Bu seçimli yerli alət maşın öyrənməsi modeli və avtomatik semantik hissə tanıma deyil. İstifadəçi hansı materialı göstərdiyini əvvəlcədən bildirməlidir. Sistem nümunələr arasında ölçülmüş görünüş yaxınlığını müqayisə edir. Nəticə qeyri-müəyyəndirsə, `unknown` qalır.

## İcra ardıcıllığı

- Statik, normal qarışdırma rejimli, tam qeyri-şəffaf və görünən raster qatda materialı seçin. Qorunan, yarı şəffaf, başqa qatla üst-üstə düşən və örtülmüş piksellər rədd edilir. Həqiqi boş, qorunmayan kənar sahə buraxılır. Minimum 8 görünən piksel.
- `material_samples.add`: `assetId,layerId,material,confirmed:true,expectedVersion,descriptor:'appearance-v2'`. İstifadəçi etiketi bilərək təsdiqləyir; nümunələr mənbə rasterini dəyişmir. Eyni seçim yenidən təsdiqlənəndə həmin qeyd yenilənir. Köhnə API default olaraq `legacy` qalır (wood, glass, metal, other).
- `appearance-v2` mövcud layihə material kataloqundakı adları dəstəkləyir. Bu adların hamısı üçün hazır öyrədilmiş model və ya keyfiyyət sübutu yoxdur. `other` yalnız təsdiqlənmiş mənfi nümunədir, avtomatik etiket deyil.
- `material_samples.list`: bütün nümunələrin sayı (`total`), `appearanceExamples`, `legacyOnlyExamples`; v2 nümunəsində `appearanceVersion:2` və `reviewedSource:'user-confirmed'`. Köhnə nümunə saxlanılır, amma v2 sübutu kimi qəbul olunmur.
- `material_samples.classify`: `assetId,layerId,descriptor:'appearance-v2'` və ya `legacy`; eyni seçilmiş piksellərin görünüş müqayisəsi. Nəticə yalnız mümkün material, sübut növü, nümunə ID-ləri, piksel sayı və sərhəd, uyğun v2/köhnə nümunə və origin sayını qaytarır. Şəkli/qorunan maskanı dəyişmir.

## Texniki məntiq

39 ölçülü sabit təsvir: əvvəlki 9 göstərici, yumşaq dairəvi hue/neytral 9-bin, işıqlılıq 8-bin, 3 kvantil, 8 horizontal/şaquli qonşu tekstura göstəricisi, rəng müxtəlifliyi və hakim rəng nisbəti. Görünən ətraf piksellər kifayət edirsə ayrıca dörd kontekst göstəricisi də istifadə olunur. Hesablama deterministikdir.

Qrupların ölçüsünə görə normallaşdırılmış L1 məsafəsi: 16% əvvəlki, 27% hue, 20% işıqlılıq histogramı, 12% kvantillər, 18% tekstura, 7% rəng müxtəlifliyi. Hər iki tərəfin konteksti varsa, onun məsafəsi nəticənin 10%-ni təşkil edir. Parametrlər müstəqil holdout yoxlamasından əvvəl sabitlənib.

İki fərqli orijinal aktivin nümunəsi, ən azı bir iki-nümunəli rəqib sinif, bir-birindən fərqli raster və seçilmiş lokal piksel hash-ləri tələb olunur. Təkrar idxal/mövqe dəyişməsi eyni nümunəni iki sübut kimi göstərmir. Dəqiq eyni seçilmiş piksel nümunəsi yeni obyekt üzrə ümumiləşdirmə sübutu sayılmır. Uzaq nümunə, yaxın rəqib və təsdiqlənmiş mənfi nümunə nəticəni veto edir. Etiket avtomatik yadda saxlanılmır və seçimi dəyişmir.

Rəng, tekstura, ölçü və kontekst təkbaşına materialın fiziki mahiyyətini sübut etmir. Eyni görünən taxta və boyalı metalı bu üsulla ayırmaq həmişə mümkün deyil. Sintetik sınaqlar qeyri-müəyyənlikdə imtina, mənbə müstəqilliyi, mühafizə, deterministiklik, köhnə layihənin açılması və SDK/MCP uyğunluğunu yoxlayır. Onlar real şəkillər üzrə tam tanıma səviyyəsini ölçmür.

## Seçimli lokal nümunələr (sınaq)

Tam material seçiminin görünüşü ilə kiçik rəng komponentinin görünüşü arasında ölçü fərqi ola bilər. Ona görə v2 nümunəsi həmçinin təsdiqlənmiş seçimin içində iki mövcud qruplaşdırma üsulu ilə bölünür: dörd-qonşulu rəng ailəsi üzrə maksimum 8 bölgə və lokal rəng keçidi üzrə maksimum 8 bölgə. Bölgə ən azı 8 piksel olmalıdır. Bütün lokal təsvirlər həmin bir təsdiqlənmiş mənbənin sübutu olaraq qalır; bir nümunədən 16 bölgə çıxması 16 müstəqil örnək demək deyil.

`material_samples.classify` üçün ayrıca `appearance-v2-local` (rəng ailəsi) və `appearance-v2-adjacency` (lokal rəng keçidi) seçilə bilər. Əvvəlki `appearance-v2` tam seçim üzrə dəyişməyib. Lokal müqayisə yalnız uyğun prototipi olan qeydləri işlədəcək, əvvəlki prototipsiz v2 qeydi səssizcə istifadə etməyəcək; `localPrototypeCount`, `adjacencyPrototypeCount`, `eligibleLocalExamples`, `eligibleAdjacencyExamples`, `v2WithoutLocalExamples` göstəricilərinə baxın. Köhnə v2 qeydini lokal prototiplə yeniləmək üçün orijinal uyğun maskanı yenidən nəzərdən keçirib təsdiqləyin. Məsafə çəkiləri və imtina hədləri dəyişməyib; müstəqil sınaq nəticəsi ayrıca qiymətləndirilməlidir.
