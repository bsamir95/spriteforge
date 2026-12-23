# Altı yerli prop — müstəqil vizual və texniki QA

İlk və son PNG-lər əvvəlcədən dondurulub. Rəssamın koduna baxmadan real 1× və nearest-neighbor 3× təsvir qiymətləndirilib. Bütün nümunələr eyni 28 rəngli palitra və 32px məntiqi dünya miqyası üçün nəzərdə tutulub. Ballar subyektiv daxili keyfiyyət qiymətidir, bazar araşdırması və ya rəssamın təsdiqi deyil.

| Obyekt | Siluet / ölçü 30% | Həcm / material 30% | Palitra / qruplar 25% | Paket uyğunluğu 15% | İlkin → son |
| --- | ---: | ---: | ---: | ---: | ---: |
| Ev | 8.4 | 8.2 | 7.8 | 7.9 | 7.8 → 8.1 |
| Quyu | 8.0 | 7.4 | 7.2 | 7.5 | 7.2 → 7.5 |
| Ağac | 8.1 | 7.8 | 7.6 | 7.4 | 7.5 → 7.8 |
| Qaya | 7.3 | 7.2 | 7.1 | 7.1 | 6.9 → 7.2 |
| Araba | 7.6 | 7.5 | 7.4 | 7.4 | 7.2 → 7.5 |
| Hasar | 7.5 | 6.9 | 7.2 | 7.2 | 6.6 → 7.2 |

İlkin hasar 48px künc forması idi: məcburi düz 32px modul tələbi ödənməmişdi. Buna görə ilkin 6.6 bal modul uyğunsuzluğu ilə məhdudlaşdırılıb; bu sadəcə görünüş ortalaması deyil.

## Vizual nəticələr

- Ev: əvvəlki xallı dam yerinə nəzarətli geniş ton və kirəmitin maili sıraları; fasad və material aydın. Damın böyük səthi hələ nisbətən düz görünür.
- Quyu: açıq gable, dərin tünd su boşluğu və ayrıca vedrə; yaxın daşlarda hələ üfüqi xətlər təkrar görünür.
- Ağac: ayrı-ayrı tünd daxili konturlar azalıb, tacın alt kölgəsi birləşib, kök asimmetrikdir. Yarpaq kütlələri hələ sadələşdirilmişdir.
- Qaya: sağ qırıq faset və qeyri-bərabər yuxarı siluet görünür. Kiçik kölgə tonu hələ oval formasını saxlayır.
- Araba: çarxın şüaları və yaxın kontakt kölgəsi daha aydın; far wheel və sıx yan panel kiçik miqyasda hələ zəifdir.
- Hasar: düz 32px modul dörd dəfə yan-yana qoyulanda seam görünmür. Sadə frontal rels və təkrar ritmi məqsədlidir, lakin dərinliyi məhduddur.

Heç bir obyekt 8,5 bal hədəfinə çatmayıb; 8,5-dən yuxarı keyfiyyət və ya kommersiya referanslarına bərabərlik iddiası yoxdur. Altı nümunə orta-yüksək praktik yerli kit sınağıdır.

## Texniki sübut

- Üç rəssamın native project faylı ayrıca açılıb: 6 sənət obyekti Drawing mənbəli, boş references siyahısı, tam PNG SHA-256 bərabərliyi. Native project daxilindəki ayrıca kölgə qatı söndürüləndə bütün sənət pikselləri binary alpha verir.
- Altı ayrı redaktə edilə bilən ZIP yeni layihədə bərpa edilib: 6/6 PNG byte-identical, qat sayı, pivot və collision eyni. Layihənin native ixracı və yenidən idxalı da 6/6 exact PNG verir.
- Bütün görünən RGB rəngləri 28 rəngli icazəli siyahı daxilindədir. Yarı-şəffaf piksellər yalnız kölgə qatından gəlir.
- Hasar son PNG 32×32-dir; hər native sətirdə sol və sağ piksel eynidir. Dörd təkrarda görünən boşluq/seam yoxdur.
- Quyu yuxarı və araba sağ/alt kənar margin 1px-dir; kəsilmiş piksel müşahidə edilməyib, 2px tövsiyəsi tam ödənməyib. Hasarın 0px üfüqi kənarı modul dizaynının qəsdən qərarıdır.
- Ev pivotu qapının yerə toxunduğu x42/y84 nöqtəsinə qoyulub, collision həndəsi mərkəzi x48-dir; real səhnədə placement yoxlanmalıdır. Bu test mühərrik runtime kolliziyasını təsdiq etmir.

Reproduce: node --test tests/native-art-qa.test.js

Faktiki PNG-lər v1/ və final/ qovluqlarındadır. ab-1x.png və ab-3x.png müqayisə lövhələri, ab-technical.json rəng/alpha/margin ölçüləri, final-archives.json redaktə olunan native arxiv sübutu, *.inspect.json native project açılış metadatası və final-fence-repeat PNG-ləri saxlanıb.
