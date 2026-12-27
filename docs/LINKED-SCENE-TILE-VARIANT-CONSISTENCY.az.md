# Bağlı səhnələrdə manual tile variantının bütövlüyü

## Təsdiqlənmiş nasazlıq

Mövcud 8×6, 32px quiet track/meadow atlası (native müəllif materialları, tileId 46) ilə `tilemap.set_variant` seçilmiş xəritə hüceyrəsini düzgün yeniləyirdi, amma əlaqəli saxlanmış səhnələrin PNG rasteri yenilənmirdi. Canlı `scene.stage.preview` yeni görünüşü hesablayır, `export.asset` isə köhnə şəkil qaytarırdı. Həm də qorunan (approved) və xüsusi redaktə olunmuş bağlı səhnələr yoxlanılmırdı.

Əvvəlki reproduksiya: 256×192 PNG, SHA-256 ilk 12 simvolu.
- İlkin: saxlanmış və canlı `c4bfa35aec3a`.
- Variant 46 seçildikdən sonra: saxlanmış `c4bfa35aec3a`, canlı `4e78514a2d16`.
- Yeni üç test əvvəlki implementasiyada 0/3 keçdi.

## Düzəliş

`tilemap.paint` üçün istifadə edilən eyni preflight və bağlı səhnə yeniləmə mexanizmi manual variant əməliyyatına qoşuldu. Yalnız raster fərqi olduqda bağlı səhnələr seçilir, əvvəlki saxlanmış snapshot yoxlanılır, xəritə və bütün uyğun səhnələr eyni redaktə transaction-ı daxilində yenilənir. Mühafizə, xüsusi/əllə dəyişdirilmiş preview, 48 səhnə/16 777 216 piksel yeniləmə həddi və version conflict qaydaları mövcud köməkçi funksiyalar vasitəsilə qorunur. Vizual dəyişiklik olmayan variant seçimi səhnəni yenidən yazmır.

Yeni API, alət, sxem, rəsm generatoru və ya asılılıq əlavə edilməyib. Köhnədən qalmış və artıq fərqlənmiş səhnə keşini avtomatik üzərinə yazmırıq: mövcud snapshot yoxlaması onu qeyri-müəyyən manual redaktədən ayıra bilmədiyi üçün təhlükəsiz şəkildə imtina edir.

## Dəlillər

Düzəlişdən sonra eyni native hüceyrə:
- Hər iki saxlanmış və canlı PNG `4e78514a2d16` hash-ını verir.
- 209 RGBA piksel fərqi; seçilmiş 32×32 hüceyrədən kənarda 0 piksel fərqi.
- İki bağlı səhnə (biri prop, collision və spawn metadata ilə), əlaqəsiz səhnə, atlas və prop qorunub.
- Undo/Redo, variantı avtomatik seçiminə qaytarmaq, expectedVersion, approved/unlocked/relocked səhnəyə atomik imtina sınaqları.
- Real persistent CLI əməliyyatı və SDK ilə yoxlama, portable reopen; Godot və Phaser export paketində native map metadata, Godot preview PNG eyniliyi.
- Yeni regression sınaqları: 3/3 keçdi; əlaqəli 7 test faylı üzrə 27/27, son no-op version yoxlaması əlavə edildikdən sonra yeni sınaqlar ayrıca yenidən 3/3 keçdi.

Bu, məlumat bütövlüyü düzəlişidir; yeni bədii üslub, əlavə autotile sistemi, canlı Godot/Phaser gameplay testi, yaxud vizual keyfiyyət artımı iddiası deyil. İlkin nasazlıqdan əvvəl istifadəçinin saxladığı köhnə fərqlənmiş rasterlər bu düzəlişlə gizli şəkildə bərpa olunmur.
