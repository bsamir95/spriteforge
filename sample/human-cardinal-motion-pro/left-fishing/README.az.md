# Yerli sol balıqçılıq: atma, gözləmə, yığma

Mövcud nümunələrdə sağ istiqamətdə 7 atma, 4 gözləmə və 6 yığma kadrı tapıldı. Əvvəlki sol nümunələrdə isə bu üç klip mövcud deyildi; sağ şəkli bütövlükdə güzgüləmək düzgün deyil, çünki yerli sol saç/üz/əl həndəsəsi və sümük mövqeləri fərqlənir.

Yeni dublikat 70 kadrdan 87 kadra, 12 klipdən 15 klipə genişləndirilir. Yalnız sağda əvvəlcədən çəkilmiş qarmaq çubuğu, sap və üzgəc qatlarının piksel koordinatları yerli (x=16) oxuna əsasən əks olunur; personajın rastrı güzgülənmir. Bədən daha əvvəl yoxlanmış orijinal sol müəllif modelinin yerli qatları və sol IK həlli ilə yenidən qurulur. Sağdakı hərəkət mərhələləri və müddətlər açıq şəkildə təkrar istifadə olunur. Alətlər ayrıca celdə, redaktə olunan vəziyyətdə saxlanır. Yaşıl köynək, saç, üz və çəkmə üslubu bütün kadr boyunca qorunur.

Qəbul şərtləri: faktiki görünən ovuc-çubuq təması, üç yığma fazasında ikinci əlin sap sarıyıcıya təması, görünən çubuq ucundan üzgəcə fasiləsiz sap, kanvas kənarından kəsilməmə və tək bütöv bədən; əvvəlki 70 kompozit və 1470 izolə qat rastrı toxunulmaz, orijinal layihə dəyişməz. Çubuq, sap və üzgəcin hər kadrı donorun əks olunmuş piksel qatına tam eyni olmalıdır. Keçid sərhədlərində atma→gözləmə→yığma və ilk vəziyyətə qayıdış eyni rastrla təsdiqlənir. Portativ layihə başqa layihə ID-si ilə açılsa belə asset məlumatları eynidir.

`replay.mjs` əvvəlki sol üç-hərəkət pilotunun seçilmiş portativ layihəsini və sağ donorunu giriş kimi qəbul edir. `independent-check.mjs` ixrac edilmiş portativ layihədə tam görünən sap yolunu müstəqil olaraq yoxlayır. Mövcud Godot/Phaser faktiki oxunma skriptindən istifadə olunur.

```sh
node sample/human-cardinal-motion-pro/left-fishing/replay.mjs
node sample/human-cardinal-motion-pro/left-fishing/independent-check.mjs
GODOT=/usr/local/bin/godot CHROMIUM=/tmp/chromium node sample/character-native-interaction-pro/runtime/verify.mjs output/human-cardinal-left-fishing output/human-cardinal-left-fishing/runtime
```

Bu 32×32 yerli animasiya sınağıdır, real su fizikası, suya balıq atılması, balıq tutulması mexanikası və ya uzaq məsafəyə sap simulyasiyası deyil. Bədii baxışda sap nazikdir, bədən sabitliyi və iki əlin fərqlənməsi aydındır; premium qəbul və ya ayrıca dünya səhnəsində fəaliyyət iddiası yoxdur. Sol odun kəsmə bu işə aid deyil.
