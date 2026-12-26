# G — müstəqil sintetik referans holdout

## Dəyişməz dəlil və sərhəd

`46986b4` commit-də, hər hansı inferensiya nəticəsindən **əvvəl** üç orijinal, əl ilə müəyyən edilmiş native sınaq obyekti, ayrı görünən material maskaları, eyni RGB ambiguity maskaları, toxunulmaz aksent koordinatları, explicit seed-lər, ayrıca ironwork planar oracle və altı müstəqil trening swatch-ı donduruldu. Xarici asset yoxdur; repository lisenziyası tətbiq olunur. Bu sadə sintetik art bir kommersiya artist işi və ya real dünya dataset-i deyil. Heç bir source/seed/calibration holdout nəticəsinə görə dəyişməyib. Harness-də occluder qurulmasından öncə artıq aktiv qalan seçim aradan qaldırıldı və faktiki görünən RGB yoxlandı; frozen fixture dəyişmədi.

- Wood-cased survey gauge: wood, glass, metal və iki kiçik naməlum aksent.
- Brew kettle: ceramic, metal, wood, naməlum aksentlər və görünən 3×4 sibling layer occluder.
- Field satchel: fabric, metal, wood, qorunan amber və naməlum aksent.
- Ironwork lattice: 24×24 explicit native düzbucaqlı, həqiqi şəffaf aperturlar və amber rivet; forward-column oracle ayrı qurulub.
- Training: wood/glass/metal üçün hərəsindən 2 təsdiq edilmiş ayrı original nümunə; **holdout material maskaları modelə verilmir**. Ceramic/fabric/other appearance proposal üçün unsupported.

Qiymətlər görünən source pikselə görədir. Qorunan və üst qat tərəfindən örtülən piksel eligible hesab edilmir. Precision = həqiqi düzgün / bütün təklif edilmiş eligible; coverage = təklif edilmiş / bütün eligible; unsupported false accept = yanlış etiketlənmiş unsupported / bütün unsupported. 100% precision az sayda piksel qəbul edildikdə aldadıcı ola bilər.

## Native hazırlanma

Həqiqi material rənglərini ehtiva edən author-specified palitra ilə 3/3 eyni-native-miqyas crop/pad pixel-exact. Bu, AI şəkildən grid bərpası deyil. 32×32 nearest nəticəsində gauge və kettle-in hər biri iki kiçik unikal aksentini itirib (`#e3c264`, `#cf6786`); satchel-də unikal rəng itkisi yoxdur. Rəngin qalması formanın bütün detalının qalması demək deyil.

## Guided part extraction (SDK, frozen 2,809 eligible pixels)

| Rejim | Precision | Coverage | Naməlum qəbul | Shared RGB qəbul |
|---|---:|---:|---:|---:|
| Seed-only | 91.25% | 67.96% | 4/5 | 53/107 |
| Explicit swatches, local | 98.90% | 97.15% | 0/5 | 86/107 |
| Explicit swatches, shared residual | 100% | 94.09% | 0/5 | 0/107 |

Strict rejim per-family precision/coverage: gauge 100/92.71%; kettle 100/95.69%; satchel 100/94.44%. 3/3 reviewed apply source composite-i tam dəyişməz saxlayıb və Undo mənbəni qoruyub. Qorunan/üst qatda görünən pikselin yanlış qəbul edilməsi 0. Burada swatch-lar və seed-lər müəllif tərəfindən açıq verilib, **automatic recognition deyil**.

Opt-in exact shared-island review namizədi `0df4ed7`: independent 4-neighbor walk candidate həndəsəsinə uyğun gəlir. Hər üç shared exact RGB island bir neçə həqiqi materiala məxsusdur: 54px wood+metal; 20px ceramic+metal; 33px fabric+metal. Hamısı abstained, 0 təsdiq. Bütöv island-ı bir materiala bağlamaq bu sınaqlarda səhvdir; ayrıca manuel maska tələb olunur. Review imkanının olması ownership inference deyil.

## Appearance material proposal (6 ayrı nümunə, target swatches verilmir)

| Rejim | Düzgün / təklif | Coverage | Unsupported false accept |
|---|---:|---:|---:|
| appearance-v2 | 186/186 | 6.62% | 0/1,282 |
| local-prototypes | 280/280 | 9.97% | 0/1,282 |

Appearance-v2 hər üç obyekt üzrə fewer-than-two-materials abstain; prototip gauge və kettle üçün dar subset readied, satchel abstain. Lokal prototiplərin conditional precision 100%-dir, amma recall/coverage çox aşağıdır; semantik material tanıma və generalization təsdiqlənməyib. Boş example bank 3/3 `insufficient-examples` abstain. Şüşənin arxasındakı gizli bitkilər, materiallar və həcm bərpa edilən ground truth deyil.

## Visible plane (independent frozen forward scatter)

Legacy opaque-only plan genuine transparent lattice-i reject edir. Opt-in candidate `6ca9ad6`: native oracle preview və apply pixel-exact, 576/576 bütün texel, 392 opaque + 184 transparent; foreground 1→1 və enclosed hole 5→5, 4 rəng, rare color loss 0. Width compression, partial alpha və occupied target ayrı negative controls reject; source pixels unchanged, Undo. Həndəsə istifadəçinin explicit 3 anchor qərarından gəlir; gizli səth/forma yaranmır.

## Reproduksiya

```sh
node scripts/pro-reference-intelligence-g/holdout/fixtures.mjs /tmp/frozen-g
# Freeze hashes before running; existing committed input paths can be used directly.
node scripts/pro-reference-intelligence-g/holdout/evaluate.mjs . sample/pro-reference-intelligence-g/holdout /tmp/eval-g
# Optional independent candidate checkout path:
node scripts/pro-reference-intelligence-g/holdout/evaluate.mjs /path/to/candidate sample/pro-reference-intelligence-g/holdout /tmp/candidate-g
```

`proof/*.json` faktiki ölçülmüş nəticələr və səbəblərdir. `proof/…/*.png` real tool contact sheet/çıxışlardır. Bu müstəqil kiçik fixture set məhsulun art/premium keyfiyyətini ölçmür; həqiqi user art və yeni mənşələr üzrə test ayrıca tələb olunur. Production kodu dəyişməyib, yeni alət yoxdur.
