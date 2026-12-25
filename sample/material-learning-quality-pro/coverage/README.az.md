# Təlim məlumatının qəbul auditi — ölçülə bilən Python yoxlaması

Məqsəd eyni test üzərində təkrar model təlimi etmək və ya 1–2 pikseli rəngləmək deyil. Mövcud Python tədqiqatı ilə real məlumatın balansı yoxlanır. Yeni script runtime aləti deyil və heç bir ağırlıq/model yaratmır. Köhnə araşdırma skriptləri saxlanılır.

11 mənbə faylı, 68 native şəkil və 68 review maskasının hash-ləri, faktiki archive member, mənbə crop RGBA, dəqiq mask SHA/etiket sayları, unassessed tam qeyri-şəffaf piksellər, split/author/family uyğunluğu təkrar təsdiqləndi. **23 713 reviewed piksel; 9 799 unassessed opaque piksel.** Hər maskada yalnız mənbə tam opaque ola bilər. Transparent/partial source etiketlənmir. CC0/CC-BY qeydləri yoxlanır; lisenziyanın hüquqi ekspertizası deyil; hər yeni mənbə ayrıca primary source ilə təsdiqlənməlidir.

## Qəbul sərhədi (provisional)
- Hər material, o cümlədən out-of-scope: train ən azı 3 müəllif/6 fərqli ailə; validation və təzə, açılmamış test hərəsi ən azı 2 müəllif/2 ailə. Müəllif material üzrə ən azı 64 review edilmiş pikselə malik olmalıdır. Train-də dominant müəllif piksel payı maksimum 75%.
- Eyni müəllif split-lərə bölünməz. Eyni RGBA və ya eyni kəsilmiş/güzgülənmiş/90° dönmüş native şəkil across split leakage kimi aşkarlanır. Bu, ümumi yaxın-duplikat və ya müəllif şəxsiyyətini sübut edən sistem deyil.
- Dataset curator test məlumatını yoxlaya bilər, amma nəticə açıq olan test sonrakı təlim üçün blind sayıla bilməz. Yalnız train/validation model və threshold seçimində istifadə olunmalıdır. Yeni müstəqil heldout ayrıca dondurulur.
- Mövcud məlumat **admissionReady=false** (36 coverage blocker). Stone train 0 müəllif; vegetation/cloth 1 müəllif; metal 64-piksel support ilə 1 müəllif; ceramic 2 müəllif/3 valid ailə. Yeni təlimi bu korpusla production namizədi kimi yenidən başlatmaq dəyərsizdir. Mövcud qiymətləndirmədə model zəifdir, heç bir sürətli universal məna tanıma iddiası edilmir.

Təkrar:

    python -B scripts/material-learning/coverage-preflight.py --out output/data-coverage/preflight.json --require-ready
    python -B scripts/material-learning/test-coverage-preflight.py

Birinci komanda bu məlum korpus üçün 3 (coverage fail; data integrity pass) qaytarır; integrity problemi üçün 2. Altı real test: frozen corpus, balanslı sintetik control yalnız gate üçün, əskik sinif, müəllif split leakage, exact padded duplicate, saxta source/count və partial mask/license rejection. Balanslı sintetik control model təlim datası deyil. **6/6** keçdi.

Yeni mənbə qəbulundan sonra eyni preflight yenilənməli, test yalnız bir dəfə açılmalı, əvvəlki gate 85% accepted precision / 40% coverage / 70% macro F1 / per-class recall/unsupported false acceptance və müstəqil bədii yoxlama tələbləri saxlanmalıdır. Native renderer JS, optional Python research-only; fail-closed.
