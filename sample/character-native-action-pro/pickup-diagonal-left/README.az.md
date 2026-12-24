# Native ön-sol diaqonal: yerdən götür və yerə qoy

32×32 kanvasda ayrıca `down-left` animasiya sınağı. Mövcud səkkiz istiqamətli personajın ön-sol görünüşü, baş klasteri, rəngləri, sümük adları və rest ölçüləri saxlanıb. 315° kanonik proyeksiyada hər görünüşün həqiqi near/far anatomik aliasları işlədilib; sağ/ön kompozit PNG-ni çevirib təkrarlamaq deyil. Sol ayaq və sağ ayaq kontaktı eyni koordinatda qalır. Səkkiz istiqamətdə ümumi tam animasiya və ya qutunun oyundaxili fizikası deyil.

- 7 götürmə və 5 yerə qoyma native kadrı; hər klip qeyri-dövrüdür.
- Qutu ayrıca 10×8 yerli piksel layıdır. İşıqlı üst müstəvi və daha tünd yan səth, düz taxta kənarlar görünür. Qutu yerdə x=5, y=23 koordinatında sabitdir; tutulduqdan sonra x=8, y=15 səviyyəsinə mərhələli keçir. Ovuc nöqtələri qutunun yerli koordinatında sabitdir.
- 4 IK zənciri, ön-sol proyeksiyada fiziki mənsubiyyət: near anatomik sol, far anatomik sağ. Uzaq qolun əvvəlki sola çıxan yaşıl qarmaq siluetinə görə alternativ dirsək bükülməsi seçilib.
- İki izolə edilmiş çəkmə rasteri bütün 12 kadrda dəyişməzdir. Qutunun perspektivinə görə uzaq ayaq 1–23 görünən piksel arasında qismən örtülür; bütün kadrlarda hər iki ayaqdan görünən hissə var.
- 7 tutulmuş kadrda iki ovuc üçün 14/14 görünən kontakt; 5 tutulmamış kadrda yanlış kontakt yoxdur.
- Maksimum proyeksiya olunmuş qol və ayaq hissəsi uzunluğu xətası 2.22e−15 px, maksimum IK kontakt xətası 5.03e−15 px. Bütün 12 kadr bağlı siluetlidir; ən kiçik kanvas kənarı boşluğu 1 px, native rasterdən kənara çıxan nümunə 0. Skelet nöqtələri həqiqi 2D IK ilə hesablanıb; tam 3D skelet və ya avtomatik universal retarget deyil.
- Orijinal səkkiz istiqamətli mənbə obyektləri struktur olaraq eyni, 9 əvvəlki kompozit piksel üzrə eyni qalıb, layihənin təkrar açılması və PNG/JSON kadrları eynidir.
- Müstəqil vizual qiymət 7.8/10. Qutu əvvəlki yuvarlaq səbətə bənzər variantdan daha aydın taxta formadadır. Dərin əyilmədə ayaq qismən örtülür; 32px ölçüdə tutma nöqtələri sıx görünür. Premium və bütün istiqamətlər üzrə bitmiş nəticə iddia edilmir.

Təkrar qurmaq və sınaq:

```sh
node sample/character-native-action-pro/pickup-diagonal-left/replay.mjs
node sample/character-native-action-pro/pickup-diagonal-left/independent-check.mjs
python sample/character-native-action-pro/pickup-diagonal-left/presentation.py
```

`proof.json` faktiki kadrlar və kontaktlar; `independent-proof.json` ayrıca native raster/IK/ixrac yoxlaması; 1× və 4× GIF/PNG, skelet diaqnostika lövhələri.

Actual Godot və Phaser generic playback: hər mühərrikdə 4 klip / 21 kadr, 357 native lay renderi və portable yenidən açma eynidir. runtime/ sübutu. Bu sınaq oyunda qutu götürmə düyməsi, collision və ya state machine demək deyil.
