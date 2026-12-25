# Material öyrənməsi: müstəqil müəllif qrupları

**Research-only, 25 dekabr 2026:** zəiflik etiketlənmiş rəngin sayından çox müəllif/material əhatəsinin çatışmamasıdır. Eyni test dəstində təkrar model fit etmək, keyfiyyətin artması kimi sayılmır. Yeni mənbələr model prediction və fit-dən əvvəl ayrıca müəllif split-inə ayrılıb.

## 1. Yeni validation namizədi

- **Pixel-boy / Sparklin Labs**: [creator repository](https://github.com/sparklinlabs/superpowers-asset-packs), [pinned pack](https://github.com/sparklinlabs/superpowers-asset-packs/tree/e8674a03ab4456802f71f848c4df79eccca23f7a/ninja-adventure), [CC0 license](https://github.com/sparklinlabs/superpowers-asset-packs/blob/e8674a03ab4456802f71f848c4df79eccca23f7a/LICENSE.txt). Açıq müəllif deposundan yalnız dörd seçilmiş PNG əldə edilib; musiqi və bütün asset arxivləri yüklənməyib. Orijinal byte hash və region crop-ları manifestdə saxlanır.
- 9 native nümunə / 7 forma ailəsi; **1970 reviewed opaque, 675 unknown opaque**. Daş 1362, parça 185, keramika 337, metal 86 piksel. İki paltar eyni ailə; qar altında və qarsız gil qab eyni ailə; qabın qırılmış kadrı ayrıca nümunə deyil.
- Etiketlər hər konkret crop-un optik material əlamətinə və lokal RGB sahəsinə əsaslanan konservativ kurator annotasiyasıdır; müəllifin semantik maskası deyil. Qara kontur, qar, asqı və şübhəli region unknown saxlanılır. Eyni rəng başqa obyekt üçün avtomatik həmin material tutulmur.
- Native RGBA exact; 0 cross-split exact/transformed duplicate. Vizual proof: `sample/material-validation-intake-dec25/review.png`; orijinal, maska, hazırlıq skripti, hash manifest və preflight nəticəsi birlikdə.

## 2. Yeni test namizədi

- **Alex's Assets**: [orijinal 16x16 RPG Item Pack](https://alexs-assets.itch.io/16x16-rpg-item-pack), səhifə CC0-1.0 və generativ AI-dan istifadə edilmədiyini açıq göstərir. Müəllifin pulsuz ZIP yükləmə düyməsindən əldə edilib (upload 1198878). Arxiv yalnız PNG-lərdən ibarətdir; ödəniş olmayıb. Orijinal SHA256 `eefc21c596a29221d0d8568a74ce5156374f47e8dd5f0c531bc56960cd9fb3a9`.
- 7 native nümunə / 6 ailə, 540 reviewed opaque, 486 unknown. Metal 492; bağlanmış kağızın rəngli parça lenti 48. Eyni formalı iki lent **bir ailə** sayılır. Bu müəllif parça kateqoriyasında 64 piksel minimumuna çatmır; statusu şişirdilmir. Boz tablet, cadugər papağı və qarışıq qeyri-müəyyən materiallar etiketlənməyib.
- Müəllif əvvəlki train və validation-dan ayrıdır. Bu, gələcək test **namizədidir**: kurator təsvirləri görüb, heç bir model üzərində run/threshold təyini olmayıb. Bu repository-də qeyd olunmuş məlumat tam möhürlü, yenilənmiş blind acceptance dəsti sayıla bilməz. Köhnə test artıq exposed olduğu üçün onu yenidən blind kimi elan etmək olmaz.
- Native şəkil + source ZIP member byte hash + maska exact, no resample. Proof `sample/material-test-intake-dec25/review.png`.

## 3. Genişləndirilmiş coverage vəziyyəti

| Göstərici | Əvvəl | İndi |
|---|---:|---:|
| Şəkil | 77 | 93 |
| Müstəqil müəllif | 10 | 12 |
| Orijinal mənbə faylı | 14 | 19 |
| Reviewed opaque | 24341 | 26851 |
| Unknown opaque | 11151 | 12312 |
| Admission maneəsi | 37 | 31 |
| Validation stone eligible müəllif / ailə | 0 / 0 | 1 / 2 |
| Validation ceramic eligible müəllif / ailə | 0 / 0 | 1 / 2 |
| Validation cloth eligible müəllif / ailə | 1 / 2 | 2 / 3 |
| Validation metal eligible müəllif / ailə | 1 / 1 | 2 / 3 |
| Test metal eligible müəllif / ailə | 1 / 3 | 2 / 8 |

Preflight bütün 19 source faylı, 93 source-crop/ref və reviewed mask hash-larını doğrulayıb. Exact duplicate namizədi 0. Transform hash yalnız exact trim/reflect/rotate dublikatı yoxlayır; semantik yaxınlıq aşkar edici deyil. Bəzi blocker mətnləri say dəyişəndə yenilənir; bütün maneələr həll edilməyib. Train stone 1 eligible müəllif, cloth/metal 2, ceramic 2; müəllif dominance problem olaraq qalır. Validation ceramic/stone ikinci müəllifi, təzə test ceramic/stone/cloth və qalan kateqoriyalar hələ tələb edir. **Gate FAIL, model yenidən fit edilməyib, runtime dəyişməyib, 0.6 hazır elan edilmir.**

## 4. Təkrar sınaq

Repo kökündə:

```sh
python -B sample/material-validation-intake-dec25/prepare.py
python -B sample/material-test-intake-dec25/prepare.py
python -B scripts/material-learning/coverage-preflight.py --manifest sample/material-test-intake-dec25/combined-manifest.json --out output/data-coverage/combined-93.json --require-ready
python -B scripts/material-learning/test-coverage-preflight.py
```

`--require-ready` exit 3 gözlənilir, integrity verified true. Python unit testləri 7/7 (yeni source-exact 93 manifest assertion daxil). Növbəti əsas iş müxtəlif müəlliflərdən balanslı train stone/ceramic və həqiqətən möhürlü yeni test-set hazırlamaqdır. Köhnə modellərin metriklərini bu yeni corpus ilə müqayisə etmiş kimi göstərmirik; heç bir prediction/model run olmayıb.
