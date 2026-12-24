# Yerdən qaldırma — native 32px ön görünüş

Əvvəlki waist-height grip testindən fərqli olaraq, yeşik faktiki
yerdədir: top y24, base y29. İlk üç fazada yeşik native maskası dəqiq
eynidir; diz, omba, torzo və baş aşağı enir. Grasp event-də iki ovuc
yeşiyə fiziki 2D IK və visible native pixel təması ilə çatır. Sonra 8px
yuxarı qalxır və bel səviyyəsində tutulur. Ayrı putdown klipi yeşiyi
yenidən yerə qoyur və crate_release event-də əl təması kəsilir.

- 7 floor-pickup +5 floor-putdown, hər ikisi one-shot. 12 actual
  native pose/cel; 16 joint +16 body layers, ayrı native crate layer.
- İki qol + iki ayaq 2-link IK: maksimum uzunluq drift 2.22e−15,
  IK error 3.97e−15. İki ankle koordinatı sabit, həm də hər iki
  isolated boot RGBA 12/12 exact (24 mask). Bağlı siluet və alpha
  clipping yoxlanılıb. Yeşik yerdə ikən boot-ların bir hissəsi doğru
  şəkildə örtülür.
- 14 visible actual palm contact (7 held pose ×2); pre-grasp və
  release-də 0 yanlış təmas. Ground crate raster exact.
- Torzo/baş native projected pitch foreshortening, rest rig offsets
  dəyişməyib. Bu, tam 3D skelet proof-u və oyun fizikası deyil.
- Orijinal 8 istiqamətli source və duplicate ilkin 9 kadr, actual
  portable reopen və 7+5 PNG/JSON sheet timing/event/anchor exact.
- Sübut: independent-proof.json, pickup/putdown-labelled-rig-4x.png,
  floor-pickup/putdown-4x.gif, editable floor-pickup.spriteforge.
  Yan görünüş yoxdur; carry ayrıca alt qovluqdadır.

Təkrar:
  node sample/character-native-action-pro/pickup/replay.mjs
  node sample/character-native-action-pro/pickup/independent-check.mjs
  python sample/character-native-action-pro/pickup/presentation.py
