# Canonical neutral skin — texniki maneken

**Bədii qəbul deyil.** Bu 32×32 yerli fiziki rig-fit sınağı əvvəlki B personajını
əvəz etmir. B-nin bütün orijinal görünüş və lay PNG-ləri dəyişməzdir.

- Bir fiziki 3D rig: 16 sümük, səkkiz yaw, 30° kamera. Native markerlər tam
  proyeksiyadan bir dəfə yuvarlaqlaşdırılır, anchor [16,29] dəyişmir.
- Hər görünüş eyni fiziki həcmə (baş ellipsoidi, torzo kəsikləri, bud/baldır,
  qol/bilək və ayaq həcmləri) əsaslanır. 3D həcm şüa nümunəsi ilə native
  32×32 rəng klasterləri hesablanır, SpriteForge-da draw.stroke və
  compileRig vasitəsilə 16 müstəqil redaktə olunan lay yazılır.
- Dərinlik üzrə 2D lay sırası və yalnız ziddiyyətli üst-üstə düşmə pikselləri
  lokal olaraq düzəldilir. Gizli hissələrdən mümkün olanlar layda saxlanır.
  Bu neytral poza korreksiyası hər gələcək animasiya pozasında avtomatik
  3D occlusion və ya anatomik dəqiq deformasiya demək deyil.
- Göz markerləri fiziki eyni referans nöqtələrinin proyeksiyasıdır:
  2/2/1/0/0/0/1/2; arxada göz/burun görünmür. Baş həcmi eyni modeldədir.
- Birinci həcmləndirmə yan görünüşdə həddindən artıq nazik və çəkmələr zəif
  idi. Fiziki skeletə toxunmadan torso dərinliyi, qol və çəkmə qalınlığı
  bir dəfə artırıldı. Son variantda yan torso 76 raw/48 görünən piksel,
  ön çəkmələr 12+12 görünən piksel. Yan görünüşdə yaxın və uzaq bədən
  hissələri eyni ekranda üst-üstə düşür (uzaq əl və bud görünməyə bilər);
  bu təbii proyeksiya, lakin hazır kommersiya artı üçün hələ nazikdir.
- 8/8 exact PNG yenidən açılma, hər görünüş 16 sümük/16 binding, 128 native
  sümük koordinatı və binding pivots exact, hər səkkiz siluet 4-neighbour
  bağlı; canvas xaricində nümunələnən piksel 0. Yaxın ayaq 31-ci sətirə
  çata bilər, bunun səbəbi real camera depth və anchor-dur; clipping yoxdur.
  Əvvəlki sabit fiziki ayaq uzunluğu dəyişməyib.
- Bir 45° fiziki sol dirsək əyilməsi ayrıca native FK/cel sınağı:
  əlin doğma koordinatı [15,25]→[12,24]; bütün projected joints exact.
  Neytral frame sabit, əyilmiş poza uyğun qol/əl və örtülmə cels ayrıca
  redaktə olunandır; bir animasiya dövrü və ya avtomatik 3D deformasiya deyil.

Təkrar yoxlama:

    node sample/character-dimensional-rig-pro/native-skin/replay.mjs
    node sample/character-dimensional-rig-pro/native-skin/elbow-proof.mjs
    python sample/character-dimensional-rig-pro/native-skin/presentation.py

Vahid fiziki rig uyğunluğu texniki nəticədir. Son maneken vizual olaraq
premium personaj qəbuluna çatmayıb; xüsusən 90° side hələ nazikdir. Bu halda
bədii B saxlanır, fiziki rig ayrıca inkişafa yarayır.
