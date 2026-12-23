# Prop brush — müstəqil sərhəd və yük sınağı

`tests/scene-prop-brush-adversarial.test.js` native Scene Stage və brush
əməliyyatlarını çağırır; generatorun kodunu dəyişmir.

- Qarışıq 12×10 map: açıq qəbul edilən hüceyrələr və terrain sinifləri,
  əl ilə qoyulmuş legacy və çoxhissəli native collision-lar, collider-siz
  prop, qəsdən kənardan kəsilmiş köhnə vizual, spawn və bloklanmış
  hüceyrələr. Brush **28** yeni prop əlavə etdi; bütün köhnə prop
  qeydləri və onların sırası dəyişmədi. Hər yeni native collision-un
  əhatə etdiyi hüceyrələr ayrıca yoxlandı.
- Şəffaf padding və görünən sərhəd: 96px şəffaf kətandakı kiçik artwork
  kənara yaxın yerləşə bildi, görünən 128px artwork isə 96px mapda
  uğursuz yerləşdirilmədi. Hər iki nəticə düzgün qismən cavab verdi.
- 32×32 map, 128 yol nöqtəsi, radius 256, minSpacing 1, 8 üzv:
  32 prop, deterministik təkrar, hard cap 32. 31 əvvəlki prop ilə
  yalnız 1 yeni prop. Bütün hüceyrələr bloklananda 0 yeni prop.
- Yüksək rədd sayı: 8 geniş footprint, checkerboard allowedCells
  (512 hüceyrə), maksimum nümunə büdcəsi. 8192 cəhd, 29152 üzv
  terrain yoxlamasında rədd, 0 saxta yerləşdirmə. Təkrar cəhdlər
  sonsuz deyil.
- Davamlı polyline məsafəsi, yarıaçıq collider hüceyrə sərhədləri,
  native görünən piksel sərhədi, anchor minimum məsafəsi, spawn
  ətrafında 5px clearance, bütün əvvəlki/yeni footprint-lərin kəsişməməsi,
  hesabat sayları, səhv parametrlərdə versiyanın dəyişməməsi və
  eyni seed ilə bütöv nəticənin eyni olması ayrıca yoxlanır.

Cloud-da müşahidə edilən **bir** final test icrası: maksimum yerləşdirmə
354 ms; tam bloklanmış map 460 ms; çox üzv rəddi 392 ms. Bunlar həmin
icranın ölçüləridir, fərqli avadanlıq üçün performans vədi deyil.
Üç adversarial testin hər biri keçdi. Testin ehtiyatlı 15 saniyə həddi
çox yüklü mühitdə qeyri-sabit vaxt nəticələrinə qarşı geniş saxlanılıb.

Alət mövcud mapın **açıq göstərilən** terrain/allowedCells məhdudiyyətini,
blocked və spawn hüceyrələrini, collision overlap və vizual sərhədi
yoxlayır. Tam qraf üzrə iki məntəqə arasında yeni yolun qalmasını,
canopy-lərin vizual örtüşməməsini və maksimal mümkün prop packing-i
təsdiqləmir. 8192 namizəd büdcəsi tapılmayan yerləşdirmənin mümkün
olmadığını sübut etmir; qismən nəticə və limit dürüst göstərilir.
