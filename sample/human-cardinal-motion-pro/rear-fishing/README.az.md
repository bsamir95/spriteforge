# Arxa baxış — native balıqçılıq sınağı

43 kadr/8 klipli arxa personajın portativ arxivi ayrıca izolyasiya edilmiş nüsxədə istifadə edildi. Mövcud arxa balıqçılıq klipi tapılmadı. Arxa bədən, üz istiqaməti, saç, palitra və əvvəlki skelet dəyişməyib; əl hədəfləri isə yerli IK ilə konkret kadrlar üzrə təyin olunur.

Çubuq, sap, üzgəc 32×32 kanvasda ekranın yuxarı-sol tərəfinə proyeksiya edilir; bunlar əvvəlki balıqçılıq rəngləri və ayrılıqda çəkilmiş native qələmlə işlənmiş kadr cels-dir. Əsas vizual qərar: avadanlıq real dünyada personajın qarşısında olduğundan arxadan görüntüdə **bütün bədən qatlarından əvvəl**, yəni bədənin arxasında çəkilir. Əli süni şəkildə bütün bədənin önündə göstərmək, görünmürsə təmas var kimi təqdim etmək və ya bütöv sağ/sol rastrı çevirmək yoxdur.

Mülayim hərəkət: 5 atma, 3 gözləmə kadrı. İlk sınaqda bütün 8 görünən ovuc-çubuq təması keçdi; lakin 4 son kadrda sapın ilk pikseli çubuq tərəfindən örtüldüyünə görə sap bütövlüyü keçmədi. İkinci sınağın sapı çubuqdan sola çıxır. Arxa görünüşdə həqiqi ikinci əl sarıyıcıya uzananda bədən tərəfindən örtüldüyündən yığma klipi burada yaradılmayıb. Bu kiçik 32×32 jest yalnız yerli animasiya sınağıdır; balıq tutma mexanikası, su fizikası və ya oyun səhnəsində məkan davranışı deyil.

Təkrar icra (repo kökü):
```sh
node sample/human-cardinal-motion-pro/rear-fishing/replay.mjs input/editable.spriteforge
node sample/human-cardinal-motion-pro/rear-fishing/independent-check.mjs
GODOT=/usr/local/bin/godot CHROMIUM=/tmp/chromium node sample/character-native-interaction-pro/runtime/verify.mjs output/human-cardinal-rear-fishing output/human-cardinal-rear-fishing/runtime
```

Giriş arxivi əvvəlki `output/human-cardinal-back-pickup/editable.spriteforge` faylının nüsxəsidir. Bu sınaq üçün onun `proof.json` sübutu da `input/` qovluğunda saxlanılmalıdır. Əvvəlki kadr və qatların tam RGBA uyğunluğu, həqiqi görünən ovuc təması, sapın 8 qonşuluqla bütöv yolu, ayaqların sabitliyi, kanvas sərhədi və portativ mühərrik ixracı müstəqil yoxlanılır. Rəssamlıqda arxa proyeksiyada çubuq və sap dar yerə sığdırıldığına görə yığcam görünür; premium qəbul iddiası yoxdur.
