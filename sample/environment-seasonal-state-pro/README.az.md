# Fəsil vəziyyəti — bataqlıq bitkiləri

Bu, dəqiq iqlim təqvimi və ya bütün xəritəni rəngləndirən filtr deyil. Orijinal native Rustwater wetland mənbəsinin 3 redaktə olunan laylı bitki variantı çəkildi: toxum başı açılmış ayaqda quru qamış, sınmış quru qamış və çiçəyi bitmiş, natamam su zanbağı. 7 prop yerində dəyişdirilib. Əvvəlki 22 asset metadata/raster, 60 bloklanmış xana, yol və su, map/atlas, anchor, spawn dəyişməyib. 2 435 scene pixel dəyişib, 194 173 eyni, dəyişiklik ayrılmış sahədən kənara çıxmayıb. Əvvəlki və yeni bitki siluetində old-only/new-only: 172/54, 240/93, 71/17.

Yay və gec payız üzrə eyni native səhnədə istifadə edilən komponentlər dəyişir; fəsil mexanikası, qlobal qar örtüyü, dinamik su donması və avtomatik calendar yoxdur. Bədii qəbul: bitki strukturu aydın dəyişib, amma düz iki-material bataqlıq və bankın monoton teksturası premium deyil. Mənbə mənzərəni dəyişməmişik ki, fəsil dəyişikliyinin öz təsiri ölçülsün.

Təkrar: repository kökündən `node sample/environment-seasonal-state-pro/replay.mjs` — output/seasonal-wetland-pilot. Root inteqrasiya təkrarı source native PNG və payız scene native PNG hash-lərini dəqiq eyni verdi. Yenidən UUID-lər yaranır.

Godot 4.8 production project birbaşa --verify: 192 native terrain cell, 14 prop Y-sort/anchor, 22 erişilən bloklanmış terrain və 4 map kənarında hərəkət dayandı. Phaser 4 actual browser production ZIP: 192 cell/14 props/60 blok, 0 remote request və 0 page error; props/collision/native tile mapping exact. Müqayisə üçün mövcud ümumi representative testlər bu fixture üçün uyğun deyil: Godot checker mövcud path endpoint, Phaser checker isə solid prop footprint tələb edir. Heç bir sınaq zəiflədilməyib; ayrıca dəqiq məhdud runtime test istifadə olunub. `runtime-probe.mjs` və proof faylları faktiki nəticəni göstərir.

Referanslar (forma və təbii prosesə baxış, üçüncü tərəfin pikselləri köçürülməyib): [USDA NRCS Typha guide](https://plants.usda.gov/DocumentLibrary/plantguide/pdf/pg_tyla.pdf), [RHS waterlilies](https://www.rhs.org.uk/plants/waterlilies/growing-guide).
