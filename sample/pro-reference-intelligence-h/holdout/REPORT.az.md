# H — müstəqil, dondurulmuş native istinad sınağı

Baza: 12d79154. Üç orijinal sintetik rastr və semantik görünən hissə maskaları əvvəlcədən 76a4834 commit-ində dondurulub. Üçüncü tərəf artwork və təlim yoxdur. Bu, ümumi insan rəssamı keyfiyyət testi deyil, konkret alətlərin struktur etibarlılığına dair sınaqdır. Hər bir material üçün ayrı rəng gözlənilmir: çarxda və dayaq çərçivəsində eyni taxta, pəncərə və divarda eyni rəng, sarmaşıq və şəbəkə toxunuşları var.

## G baza nəticələri

- 3/3 eyni-native ölçüdə hazırlıq tam rastr uyğunluğu. Ölçü azaldıldıqda çarxın daxili boşluqları 13→11, bitkinin 18→15; binada 0→0. Nadir taxta rəngi binada və bitkidə itir. Komponent bütövlüyünün qalması detalın qalması demək deyil.
- Çarxın tək hissə təxminində precision 56.06%, recall 80.92%, 399 yanlış piksel. Çərçivə və ip anchor-ları qeyri-müəyyəndir. Müəllifin kobud düzbucaqlı seçimi 58.62% precision, 100% recall və 444 yanlış piksel verir. Rəng nümunəli lokal bölünmə 51.24% precision, 83.35% seçilmiş əhatə, 42.71% düzgün əhatə.
- Bina damı və divarı 100% precision, amma 8.32% və 9.96% recall. Rəng nümunəli lokal bölünmə 100% precision, 63.15% əhatə; qorunmuş qapı detalı ilə kəsişən düzbucaqlı seçim rədd edilir.
- Sarmaşıq 100% precision, 14.72% recall. Qorunan çiçək detalı olan qrup seçimi və əhatə seçimi təhlükəsiz rədd edilir. Rəddin səbəbi qorunmuş detal, avtomatik tanınmanın uğursuzluğu deyil.
- Müəllifin həqiqi maskaları ilə açıq bölmə 3/3 tam kompozit bərpa və Undo, 16 redaktə edilə bilən lay, 8560 təyin edilmiş piksel, hər obyekt üçün bir qorunmuş qalıq. Bunlar imtiyazlı əl maskalarıdır, avtomatik tanınma sübutu deyil.

## H region kandidatının müstəqil müqayisəsi

Region-seçim agenti yalnız orijinal source şəkilləri və obyektiv hissə məqsədlərini aldı, truth faylı verilmədi. Dondurulmuş seçim və maskaların həqiqi müqayisəsi:

| Hissə | Köhnə precision/recall | Yeni precision/recall | Şərh |
|---|---:|---:|---|
| Çarx | 0% / 0% | imtina / 0% | 23 yanlış piksel seçilmir |
| Ön pəncərə | 100% / 15.87% | 76.36% / 100% | 39 divar pikseli artıq |
| Yan pəncərə | 100% / 20.20% | 73.33% / 100% | 72 divar pikseli artıq |
| Sarmaşıq | 100% / 12.99% | imtina / 0% | neqativ işarəyə çatır |

Yeni maskalar semantik təsnifat deyil. İki imtina təhlükəli ayırmanın qarşısını alır; digər iki maska yalnız əl ilə düzəldiləcək sahə başlanğıcıdır. Heç bir maska avtomatik tətbiq edilməyib. Nəticəni mükafatlandırmaq, avtomatik təlimə almaq və ya premium elan etmək olmaz.

## Təkrarlama

`node scripts/pro-reference-intelligence-h/holdout/fixtures.mjs` ilkin dondurulmuş şəkillərin müəllif reseptidir. Nəticə dəyişdirilmədən `node scripts/pro-reference-intelligence-h/holdout/evaluate.mjs . sample/pro-reference-intelligence-h/holdout /tmp/sf-h-holdout-baseline` ilə SDK hazırlıq və ayırma sınağı aparılır. `python scripts/pro-reference-intelligence-h/holdout/compare-region.py` dondurulmuş region maskaları üzrə müstəqil müqayisəni hesablayır. Rəqəmlər `proof/baseline.json` və `proof/region-scores.json` fayllarındadır. Maskalar native ölçüdədir.
