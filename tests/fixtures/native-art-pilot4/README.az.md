# Forma ailəsi — dördüncü native pilot

Hər sütun ayrıca native alətlərlə çəkilmiş redaktə edilən obyektdir. Avtomatik rəng dəyişməsi və ya mirror deyil. Bütün formalar ortaq palitra, 1px dünya sıxlığı, 32px dünya vahidi, yuxarı-sol işıqla hazırlanıb. Art qiymətləndirməsi subyektivdir; 7.5 bu nümunələrə aiddir, premium iddiası deyil.

| Forma | V1 | Son | Görünən ölçü (px) |
|---|---:|---:|---|
| Orijinal qızılağac | — | 7.5 |59×72|
| Əyri gövdə |7.5|7.5|53×72|
| Qoşa gövdə |7.2|7.5|57×74|
| Orijinal laylı qaya | — |7.8|50×46|
| Alçaq qırıntı |7.2|7.5|35×20|
| Parçalanmış qaya |7.5|7.5|45×43|

Qoşa gövdədə yarpaq kütlələrinin aralıq birləşməsi təkrarlanan dairə ritmini azaldır; qırıntıda yastı üst səth və lay qırılması fərqli hündürlük yaradır. Əyri gövdə və parçalanmış qaya siluetləri fərqlidir, lakin son lokal cilalama balı artırmayıb. Orijinal saxlanır.

Əsasla və onun pivot ətrafında güzgüsü ilə opaque mask XOR: əyri 641/1311, qoşa 639/1369, qırıntı 1115/1117, parçalanmış 545/593. Bu piksel ölçüsü vizual keyfiyyət göstəricisi deyil; yalnız kontur dəyişikliyi üçün texniki sübutdur.

Native arxivlərdən bərpa, mənbə hash, palette, pivot/collision, kölgəsiz binary alpha, Undo və project export/import 2/2 testlə yoxlanıb. Köhnə mənbə şəkillərinin SHA ilkin üçüncü pilotla eynidir.
