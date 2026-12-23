# Native kontur və əl işi: asma dəmir fənər

56×64 detail study, asılı metal montaj nöqtəsi (42,10). Oyunda yerə qoyulan prop deyil və personajla eyni dünya miqyası iddiası yoxdur. 28 rənglik palitra, native 1px, anti-alias yoxdur. Boş kətandan SDK draw.stroke + native path vasitəsi ilə 7 material qatında çəkilib. Quraşdırma qarmağı cubic, asma halqasının deşiyi compound contour, dam qapağı quadratic/cubic. Heç bir hazır şəkil idxal edilməyib.

Qapaq ilk dəfə əl ilə çəkilmiş native path-dan yaradılmışdı. İkinci layihədə eyni recipe yeni editable contour qatına çevrilib (334 piksel), köhnə raster gizlədilib, yeni qat əvvəlki eyni stack mövqeyinə gətirilib: bütün kompozit PNG byte-exact. Sonra qapağın üst curve point-ləri yuxarı dəyişdirilib: 73 native qapaq pikseli fərqlidir, digər görünən qatlar dəqiq qalıb. Undo/Redo, project reopen, editable asset ZIP restore və recipe editability yoxlanıb.

Bədii qiymət: orijinal 7.8; variant 7.5. Yeni hündür qapaq asma halqasını qismən örtür, əvvəlki işıq səthi aşağı hissədə qalır. Bu, kontur alətinin real redaktə sübutudur, avtomatik bitişik qat uyğunlaşdırma və ya premium art iddiası deyil. Orijinal daha yaxşıdır və qorunub.

Reproduksiya: draw-native-iron-lantern.js, sonra reedit-native-iron-lantern.js, sonra check-native-iron-lantern-archive.js; hamısına eyni output-dir.
