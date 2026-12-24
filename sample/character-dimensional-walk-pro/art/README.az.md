# Dimensional Herbalist — yerimə texniki prototipi

Bədii premium qəbul deyil. Əvvəlki B native personajı və canonical rig-fit
maneken dəyişdirilməyib. Yeni eyni fiziki rig ətrafında köynək, kəmər,
saç və çəkmə üçün məqsədli native səth materialları, daha qalın torso,
eyni fiziki üz markerləri və sabit dünya-kamera işıq istiqaməti qurulub.
Görünən yan bədən əvvəlkindən həcmlidir, lakin yan 90° limb proyeksiyası
üst-üstə düşür və hələ kommersiya personajı səviyyəsində deyil.

- 8 neutral view, source/portable exact, 16 redaktə olunan lay və 16 sümük.
- 4-cardinal Direction Set: 1 Idle və 8 Walk per direction, bütün Walk
  kadrları 100ms, 800ms cycle. 32 Walk + 4 Idle native exact.
- Bir fiziki 3D faza dövründən istifadə olunur. Fiziki sağ/sol kimliyi
  istiqamətin neutral alias xəritəsinə görə sabit qalır. FK offsetləri
  canonical proyeksiyanın bir dəfə native koordinatlara yuvarlaqlaşdırılması
  ilə müəyyən edilir. Hər frame native pozaya uyğun redaktə olunan
  occlusion/cel klasterləri var; avtomatik PNG rig dönüşü iddiası yoxdur.
- 32/32 Walk bütün layların actual PNG kompozitinə exact; 0 kəsilən native
  həcm nümunəsi, tək bağlı siluet. Source neutral8 və əvvəlki B qorunur.
- Ön-arxa və yan istiqamətlər üçün canonical fiziki sürət 12.5 world px/s,
  30° dərinlikdə şaquli screen sürət 6.25 px/s. Bu sənəd runtime yoxlaması
  iddia etmir; real oyun sınağı ayrıca root tərəfindən aparılır.
- Down-right 4-cü (0-based) təmas fazasında near boot-da (16,32), (17,32)
  iki nümunə canvas xaricinə çıxır. Diagonal Walk tamamilə RƏDD edilib,
  4-cardinal paketə daxil deyil. Anchor/canvas/projection gizli dəyişdirilməyib.
- 40 dayaq kadr nümunəsində actual matching boot marker 30 görünür,
  10 marker örtülmə/başqa səth səbəbilə unknown. Boot layları tam yox
  olmur; visible mask və lower-edge centroid ayrıca qeyd olunub. Down
  0.875px native marker drift (0.5 hədəfi keçilməyib), up 0.375, yan
  yaxın ayaq 0.5; uzaq ayaq üçün hər yanda yalnız bir marker görünür:
  müqayisəli drift unknown. Fiziki continuous kontakt sıfırdır, bu
  raster quantization/subframe nəticəsi ilə qarışdırılmır.
- Hər bir actual native GIF-in 8 frame və 100ms duration decode yoxlanıb.

Təkrar:

    node sample/character-dimensional-walk-pro/art/neutral-replay.mjs
    node sample/character-dimensional-walk-pro/art/walk-replay.mjs
    node sample/character-dimensional-walk-pro/art/foot-visibility-check.mjs
    python sample/character-dimensional-walk-pro/art/presentation.py
