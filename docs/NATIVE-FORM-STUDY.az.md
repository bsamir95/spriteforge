# Mossgate – yeni əlçatan forma sınağı

Baza: `8326359530e52f78eb350ca540b370030919037b`; branch: `work/quality-native-forms`. Məqsəd yeni generator yazmaq deyil, mövcud native çəkim, lay, stil və ixrac alətlərinin iki yeni material quruluşuna tətbiqini yoxlamaqdır.

## Praktiki tətbiq

- Saint11-in [klaster quruluşu](https://saint11.art/pixel_art_articles/article2/), [işıq və kölgə](https://saint11.art/pixel_art_articles/article4/) dərsləri forma → material səthləri → lokal detal ardıcıllığına əsas verdi. İşıqlandırılan və kölgəli səthi ayrı düşünmək, məqsədli tək pikselləri qorumaq, təsadüfi teksturadan istifadə etməmək vacibdir.
- [Dotwright](https://github.com/zaffre001/dotwright) yanaşmasından çıxarılan praktik nəticə: ayrıca Python render mühərriki yaratmadan, agentin planı və redaktorun mövcud funksiyalarını bir-birinə bağlamaq mümkündür. Kənar kod və piksel köçürülməyib.
- `Mossgate` lokal Project Style: 1× piksel sıxlığı, 32px tile ölçüsü, yuxarı-sol işıq, ortaq kilidli 25 rəng palitrası. Bu, digər layihələrin üslubuna məcburi standart deyil.
- 66×76 yolüstü niş: hündür stone fundament, oyulmuş arx, taxta dayaqlar, çoxüzlü şifer dam, bürünc işıq, məqsədli mamır qrupları. 7 lay, 21 istifadə edilən rəng.
- 66×62 sütunlu bazalt: müxtəlif hündürlüklərdə qeyri-bərabər qırıq başlıqlar, ayrı üst/şaquli işıq səthləri, yerə uyğun mamır. 6 lay, 12 rəng. İlk yumru, daş yığınına bənzər namizəd vizual olaraq rədd olundu; yeni konstruksiya şaquli sütunlarla çəkildi (recolor deyil).
- Hər iki orijinal aktiv blank native canvas üzərində 118 `draw.stroke` əməliyyatı və `workflow.batch`, `layer.create`, `style.update`, `asset.update` ilə çəkildi. Şəkil generatoru, xarici rastr və vector-image rasterizer istifadə edilməyib.

## Yoxlama

```sh
node scripts/native-form-study/verify.mjs
node --test tests/drawing-ink.test.js tests/drawing-path.test.js tests/editable-asset.test.js
```

- 2/2 kompozit və 13/13 lay portable project import zamanı, eləcə də tam təzə SDK replay-də SHA256 ilə pixel-exact. CLI real `project.import_file` və `render.preview` çıxışları 2/2 eynidir; palitra kilidi, anchor/collision, 1× metadata saxlanılır. Reopened layihədə real brush düzəlişindən sonra Undo hər iki kompoziti dəqiq bərpa edir.
- Əlavə fokus testləri: 13 keçdi, 0 fail/skip.
- Bütün alfa 0/255, xarici margin qorunur, rənglərin hər biri layihə palitrasındadır.
- Nümunələr: `sample/native-form-study/`; `mossgate.spriteforge` redaktə olunan layihə, 1× PNG-lər və native/4× (nearest-neighbor) board. `manifest.json` hash və alət çağırışlarının sayıdır.

## Vizual qiymətləndirmə

1× və 4× lövhələr ayrıca baxıldı: daş, taxta və şifer materialları ayırd edilir, sütunların hündürlüyü və səth istiqaməti oxunur. Nişin maili dam forması əhval yaradır, amma fundamentin simmetriyası və konturun vahid qalınlığı müəyyən qədər mexaniki görünür. Bazaltın şaquli üzləri bir-birinə yaxın olduğundan böyük səhnədə təkrar ritmi hələ yoxlanmalıdır. Nəticə texniki olaraq sağlam, stil baxımından tutarlı bir alət sınağıdır; premium iddiası və müstəqil bədii bal verilmir. Oyun mühərrikində runtime/collision testi bu dar sınağın tərkib hissəsi deyil.

Yeni core funksiyasının lazım olduğunu sübut edən xəta bu ssenaridə tapılmadı. Mövcud alətlərlə məqsədə çatıldığı üçün core, runtime, API, default üslub, versiya və əvvəlki aktivlər dəyişdirilmədi.

### Müstəqil vizual QA

Native 1× və nearest-neighbor 4× üzrə ayrı bədii baxış: niş **7.5/10**, bazalt **7.8/10**. Nişin damı və pilləli bazası oxunur, amma damın şifer materialı və perspektiv dərinliyi daha aydın ola bilər. Bazaltın işıqlı üst səthi və kölgəli şaquli fasetlər həcmi göstərir; oxşar sütun zirvələri və hamar iri səthlər hələ cilalanmış görünüş verir. Oyunda ölçü/üslub uyğunluğu ayrıca yoxlanmamışdır. Bu, alət istifadəsi və bədii pilot sübutudur; 8.5+ reward verilmir.
