# Prop fırçası

`scene.prop_brush.preview` əl ilə hazırlanmış statik asset ailəsini səhnənin göstərilən hissəsinə yerləşdirmək üçün oxuma rejimli, deterministik plan hazırlayır. Şəkil yaratmır və mövcud prop-ları dəyişdirmir.

- `members` (1–8): hər üzvün asset ID-si, native anchor koordinatı və açıq collider məlumatı (`collision`, `collisionFootprints` və ya collider yoxdur). Eyni asset iki dəfə göstərilə bilməz.
- `points` (1–128): native xəritə pikselində bir nöqtə və ya davamlı polyline. `radius` (1–256 px) nöqtə/xətt ətrafında fırça dəhlizi yaradır.
- `requestedCount` (1–32), `minSpacing` (1–256 px, bütün mövcud/yeni prop anchor-ları arasında), `seed`, `maxNeighborDistance` (1–1024 px, standart 96): yaxın eyni variantın seçilməməsinə üstünlük verir. Yaxın eyni asset sayını sıfırlamağa zəmanət vermir.
- `allowedCells`: açıq seçilmiş tile koordinatları; `allowedTerrain`: xəritədə həqiqətən saxlanan 0/1 grid sinifləri. Bu siniflər rəngdən və ya təsvirə əsasən təxmin edilmir. İkisi verilərsə hər ikisi tətbiq edilir.
- Yeni anchor və collider-in hər toxunduğu xana seçilmiş sinif/xanalar ilə uyğun olmalıdır; bloklanmış xana və spawn xanasında yerləşmir. Mövcud/yeni collider-lərlə örtüşməyə icazə verilmir. Görünən sprite sərhədləri xəritədə qalır. Ağacın çətiri yolun üstünü qismən örtə bilər: yol qoruması görünən yarpaqlara deyil, anchor və collider-ə aiddir.
- Fırça bütöv səhnənin əvvəlki 32 prop limitini saxlayır. Hər önizləmə maksimum 8192 fərqli native piksel namizədini yoxlayır. Bu, minimum məsafəli seçimdir, tam Poisson disk və ya optimal yerləşdirmə zəmanəti deyil.
- Cavab `scene`, `data` PNG, `requested/placed/unplaced`, `capacityLimited`, `attempts/attemptLimit`, `rejected` və `memberRejected` (səbəblər üzrə say), `added` və `usage` verir. `rejected` namizəd koordinatında yoxlama, `memberRejected` isə koordinat–üzv yoxlamalarında rədd sayıdır.

İkinci fırçanı birinci planın `scene` qaralamasında işlətmək olar. Yalnız istifadəçi nəticəyə baxıb təsdiqlədikdən sonra son qaralamanı `scene.stage.save` aləti və önizləmənin `expectedVersion` dəyəri ilə saxlayın. Saxlanma tək Undo ilə geri qaytarılır. Əgər `placed=0` olarsa dəyişiklik yoxdur.
