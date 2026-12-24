# Canonical native-cluster Herbalist — səkkiz istiqamətli pilot

Bu namizəd əvvəlki B saç/üz material klasterlərini, yeni məqsədli
native köynək/çiyin/kəmər səthlərini və fiziki oynaq koordinatlarından
asılı qol/ayaq native konturlarını birləşdirir. Əvvəlki 32×32 B
personajı, vahid canonical fiziki rig, maneken, short-step art və 64
texniki marker poza dəyişdirilməyib. İlkin 3-view A/B actual render
initial-three qovluğundadır.

- Baş/saç: əvvəlki native B klasterləri qorunan source materialdır.
  Köhnə daxili göz işarələri təmizlənib, canonical göz/burun markerləri
  bir dəfə neutral görünüşə yerləşdirilib. Motion zamanı bütün baş
  və saç yalnız eyni native piksel translyasiyası ilə hərəkət edir.
  64×2=128 actual isolated Head/Hair renderi exact; 0 baş/saç cel
  override. Fiziki continuous landmark-vs-rigid-native fərqi maksimum
  1,00058px; bu, tam fiziki marker subpiksel bərabərliyi deyil, sabit
  üz kimliyinin qorunmasıdır. Hər görünüş/kadrda göz sayı
  2/2/1/0/0/0/1/2, ikinci göz qrupu yaradılmır.
- Köynək: B-style yaşıl material ramp, ayrıca native torzo/çiyin
  və qol konturu; 4px çevik qalınlıq, ovuc/kontur, perspektivə görə
  boot toe istiqaməti. B-dən əhəmiyyətli şəkildə müxtəlif bədən rig
  yaratmır. Art texniki prototip üçün yaxşılaşma; premium bədii
  qiymət müstəqil yoxlanmalıdır.
- Physical source: stepDistance=4, 8×100ms, x10/y5. Eyni 32×32
  canvas üçün açıq reframe [16,28]; fiziki 3D sümük uzunluğu,
  hərəkət və sürət dəyişməyib. Bütün 64+loop proyeksiyasının
  ayrıca framing proof-u var.
- 8 real neutral node + 64 native Walk kadrı, 16 editable lay/joint,
  8-view linked Direction Set, actual frame/PNG və layered
  RGBA composite exact, portable reopen exact. Hər Walk pose üzrə
  actual native sümük koordinatı canonical fiziki proyeksiyaya
  exact, baş/body source qorunur. 0 clipping və 0 disconnected.
- Native lay order fiziki depth və anatomik yaxın/uzaq bədən
  hissələrinə əsaslanır, avtomatik arbitrary 3D skin deformasiya
  iddiası yoxdur. Yan sağda 1 far boot pose-da həqiqətən örtülür,
  near boot görünür; front/back və diaqonal hər iki boot görünür.
- 80 planted sample: matching visible native sole marker 68,
  bunların 47 isolated boot mask tam görünən, 21 qismən örtülü;
  12 marker unknown. Cardinal ölçülən drift ≤0,5px; yan uzaq
  ayaq hərəsində tək marker ölçülüb, müqayisə unknown. Diaqonal
  ölçülən native frame onset drift 0,7097–0,7906px, 0,5 hədəfini
  ödəmir. Fiziki continuous dünya təması sabitdir; actual
  raster/subframe fərqini ört-basdır etmirik.
- Vizual B-informed art əvvəlki analytical skin-dən yaxşıdır.
  Yan siluet hələ B qədər geniş deyil, diaqonal 0,5px target və
  premium bədii qəbul ayrıca açıq qalır. Bu sənəd real engine
  runtime sınağı iddia etmir; root ayrıca yoxlayır.

Təkrar:

    node sample/character-stylized-walk-pro/art/neutral-replay.mjs --reframe
    node sample/character-stylized-walk-pro/art/walk-replay.mjs
    node sample/character-stylized-walk-pro/art/foot-visibility-check.mjs
    node sample/character-stylized-walk-pro/art/head-continuity-check.mjs
    python sample/character-stylized-walk-pro/art/presentation.py
