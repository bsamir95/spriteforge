# SpriteForge 0.6.x — D mərhələsi: native hərəkət və vahid mühit üslubu

Baza: `405f7c301b3811299be9ab3b88bda347bae8214c`. Bu plan hazır məhsul imkanlarının sınağı və konkret boşluqların bağlanması üçündür. Əvvəlki masterlər, işlək terrain/water və project palette parametrləri dəyişməz saxlanmalıdır. Main, push və release bu tapşırığa daxil deyil.

## İcra ardıcıllığı və qəbul meyarları

1. Kompakt 32×32, görünən 28px master ilə dörd istiqamətli təbii yerimə və qaçış: fərqli hərəkət fazaları, sabit baş/üz, əks qol-ayaq hərəkəti, düşünülmüş ayaq təması və qaçışda havada faza. Native editable skeleton/layer/cel; əvvəlki 36+11 və dörd neutral saxlanır.
2. GPT ImageGen ilə ayrı ağac (palıd, tozağacı, əyri şam, meyvə ağacı) və bina (ferma evi, anbar, dəmirçi emalatxanası) konseptləri. Mövcud native Willow Market xəritəsi yalnız ölçü, kamera, palitra üçün istinad; üçüncü tərəf artı kopyalanmır. GPT bitmap nəticəsi native 1:1 deyil; alpha threshold, grid abstention, crop/resize, ortaq rəng cədvəli və real xəritə miqyası ayrıca yoxlanır. Heç bir qlobal palitra/zəmin dəyişikliyi yoxdur.
3. Ot/külək animasiyası: eyni sabit kök, native kiçik klasterlər, sakit hərəkət və fərqli fazalar; mövcud dekor animasiyası/scene sistemi, real Godot və Phaser oynatma, statik terrain pikseli qorunur.
4. Ortaq palitra iş axını: mövcud alətlərlə geri qaytarıla bilən, təhlükəsiz çox-assetli preview/commit imkanını audit et; təkrar alət yaratma. Material rənginin pozulması və ölçü/alpha dəyişməsi avtomatik qəbul deyil. Mənbə, qorunan bölgələr, layihə profili və digər assetlər sabit qalmalıdır.
5. Müstəqil Python/JS və real mühərrik yoxlamaları, native 1× və nearest 4× vizual baxış, texniki və bədii nəticələr ayrı. Təsdiqlənməyən pilot default deyil; premium/reward iddiası yalnız müstəqil ≥8.5 vizual həddə və texniki gate keçərsə mümkündür.
6. Ayrı branch-larda stabil milestone, inteqrasiya testləri və bərpa edilə bilən Git bundle. Mövcud versiya dəyişmir.

## Vizual istinadlar

- [Slynyrd Pixelblog 50 — human walk cycle](https://www.slynyrd.com/blog/2024/5/24/pixelblog-50-human-walk-cycle)
- [Slynyrd Pixelblog 55 — top-down animation](https://www.slynyrd.com/blog/2025/3/24/pixelblog-55-top-down-character-animation)
- [Slynyrd Pixelblog 22 — top-down sprites](https://www.slynyrd.com/blog/2019/10/21/pixelblog-22-top-down-character-sprites)
- [Saint11 — pixel art tutorials](https://saint11.art/blog/pixel-art-tutorials/)

## GPT konsept brief

İki built-in imagegen sorğusu. Scene Editor-un öz Willow Market native şəklindən yalnız sakit rəng, piksel sıxlığı və 3/4 perspektiv nümunəsi kimi istifadə edilir. Ağaclar: fərqli siluet, asimmetrik budaq, moss/olive və ağac gövdəsi, şəffaf fon, eyni torpaq xətti, 48–68px potensial gameplay hündürlüyü. Binalar: real kənd konstruksiyaları, mülayim dam, ağac/daş/suvaq/saxsı/slate materialları, günəş yuxarı-sol, 28px personaj üçün uyğun qapı, 75–105px hündürlük hədəfi. Nağılvari, oyuncaq, iri konstruksiya şişirtməsi və vektor görüntüsü yoxdur. Mənbələr orijinal GPT konseptidir; SpriteForge native drawing, material segmentation və ya rekonstruksiya iddiası deyil. Təkrar native render və müqayisə sübutu ayrıca saxlanır.
