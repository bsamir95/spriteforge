# Asimmetrik qranit — əl ilə çəkilən yeni qaya çıxıntısı

Mənbə `sample/nature-pro/rock.sfasset.zip` layihənin özündə yaradılmış 40×32 orijinal qranitdir. Xarici qrafika və ya generativ xidmət istifadə edilməyib.

`native_contour.preview/apply` ilə mövcud daşın yuxarı sağındakı yeni çıxıntı üçün açıq koordinatlı 14 təpə nöqtəsi seçilib; yerli palitrada ayrıca kontur qatı yaradılıb. Yeni material faset qatında 15 əl ilə müəyyən edilmiş çoxbucaqlı və fırça cizgisi mövcud kölgə tonlarını təkrar istifadə edir. Bu kontur ayrıca redaktə edilə bilir, lakin material fasetləri avtomatik onunla deformasiya olunmur; növbəti forma dəyişikliklərində onları da əl ilə uyğunlaşdırmaq lazımdır.

`node sample/material-contrast-pro/organic-edit/replay.mjs` – tam SDK replay, 134 dəyişilən piksel (59 əvvəllər şəffaf), 634 əvvəlki görünən piksel dəqiq qalıb, kontur xaricində 0 dəyişiklik. 512 şəffaf piksel; pivot/anchor/collision və dörd ilkin qat dəyişməyib. Mənbə, yeni kontur tətbiqinin Undo/Redo-su, faset batch-inin bir Undo/Redo-su, portable editable archive reopen eyni PNG. Project/asset ID-ləri replay zamanı dəyişə bilər.

1× və 4× A/B lövhələrində sağ dəyişdirilmiş variant böyük dairəvi formadan daha qırıq bir asimmetrik çıxıntıya malikdir. İlk cəhd əlavə edilmiş hissənin altını çox tünd, yapışdırılmış detal kimi göstərirdi. Yerli rənglərdən istifadə edən ikinci cəhd keçidi yumşaldır; yenə də yuxarı hissə bir az ayrılmış qapaq təsiri bağışlaya bilər. Bu alternativ forma sınağıdır, orijinaldan mütləq yaxşı və ya premium nəticə kimi qəbul edilməyib. Avtomatik görünməyən forma rekonstruksiyası və ya semantik tanınma yoxdur.
