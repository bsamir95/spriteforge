# İkinci yerli asset pilotu — müstəqil QA

İlkin native PNG və son native PNG real 1× / nearest 3× qiymətləndirilib; rəssamın koduna əvvəlcədən baxılmayıb. Ballar daxili subyektiv vizual qiymətlərdir, kommersiya referanslarına bərabərlik və ya avtomatik keyfiyyət zəmanəti deyil. Orta bal ilə zəif obyekt gizlədilmir.

| Obyekt | İlkin | Son | Qalan məhdudiyyət |
|---|---:|---:|---|
| Bazar piştaxtası | 8.1 | 8.1 | Çadır parçasının qırışları və malların ayrılığı yaxşılaşdı, amma 1× səviyyədə dəyişiklik 0.3 bal həddindən kiçikdir. Çadır nisbətən sərt səth kimi qalır. |
| Xarabalıq tağı | 7.2 | 7.8 | Radial daş birləşmələri və asimmetrik qırıq dayaq məna qatır. Hələ sadə yuvarlaq tağdır; collision intentionally unset, vahid düzbucaqlı keçidi bağlayardı. |
| Otçu emalatxanası | 7.8 | 8.1 | Həvəng, şüşə və qatlanmış kağız daha ayrı oxunur. Üst rəf kiçik miqyasda hələ sıxdır, qalın kontur qalır. |

Heç bir obyekt 8.5 deyil. Son rəssam nümunələri praktik lokal sınaq üçün yaxşı görünür; bu qiymət real kommersiya səviyyəsi və ya müstəqil istifadəçi qəbulu deyil.

## Faktiki texniki sınaqlar

- Bütün 3 native Drawing layihəsi ayrıca açılıb, references boşdur, PNG SHA-256 eyni. 7/6/7 editable qat və ayrıca kölgə. Kölgə söndürüləndə hər pikselin alpha qiyməti 0 və ya 255-dir.
- Final PNG-lərin hər rəngi ortaq 28 rəngli palitradadır, kəsilmə görünmür. Market və rack alfa fərqi yalnız kölgədədir. Ruin keçidində x25–38, y28–56 sahəsi şəffafdır.
- 3/3 editable ZIP bərpası yeni layihədə eyni PNG, qat strukturu, pivot/collision, native export/reopen. Ruin collision unset deliberate; bu test fiziki runtime collision deyil.
- Variant: eyni bazar piştaxtası fərqli rəngli canopy. Orijinal dublikat edilib, yalnız canopy qatına draw.pixel_runs vasitəsilə 286 native rəng gedişi tətbiq edilərək 679 görünən piksel dəyişib. Digər qatlar, orijinal, geometriya, alpha, pivot/collision dəyişməyib. Bir Undo və Redo, editable ZIP bərpası PNG exact. Bu eyni formanın rəng variantıdır, yeni procedural dizayn deyil.

Reproduce: node --test tests/native-art-pilot2.test.js

V1/final PNG-lər, actual editable arxivlər, A/B və variant lövhələri, texniki ölçü və native project açılış hesabatı saxlanılıb.
