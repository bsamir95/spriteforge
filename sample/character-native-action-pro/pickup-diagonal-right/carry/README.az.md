# Native ön-sağ diaqonal — iki əllə daşıma

Ön-sağ 45° pickup/putdown layihəsi dublikat edilib. 4 carry-idle kadrında 2 fərqli nəfəs/sakit tutma forması, 8 carry-walk kadrında isə 8 fərqli yük daşıma fazası var. İlk carry-idle son pickup beldə-saxlama şəklinə piksel-piksel eynidir. Bütün 21 əvvəlki native kadr, klip, rig və mənbə aktivləri saxlanılıb.

Qutu əvvəlki bucaqlı 10×8 taxta rastrı və ayrı lay sırası ilə saxlanır. Hər iki ovuc qutunun sabit lokal hədəfinə bağlıdır; sağ görünüşün anatomik sağ/sol aliasları və real 45° proyeksiyası istifadə edilir. 24/24 görünən ovuc-qutu təması, maksimum seqment uzunluğu fərqi 1.78e-15 px, IK kontakt xətası 5.03e-15 px. Bütün yeni kadrlarda hər iki çəkmənin azı bir hissəsi görünür. 10 nəzəri dayaq nümunəsindən 9-u öz görünən çəkmə markerinə aiddir; uzaq ayaq üçün 1 örtülü marker naməlumdur. Görünən rasterin başlanğıc kontaktına görə maksimum drift yaxın 0.7906 px, uzaq 0.7097 px; davamlı dünya dayağı max 5.03e-15 px. 4px fiziki addım, 8px dövr, 125ms/kadr; dünya sürəti 8px/s, ekran X=5.656854px/s və Y=2.828427px/s.

Native art pre-raster kənar nümunə 0; kəsilmiş və ayrılan kompozit 0. İki walk kadrı (indeks 4,5) alt y31 sərhədinə toxunur: bu kəsilmə sübutu deyil, sərhəd boşluğu da iddia edilmir. Sağa baxış və taxta material saxlanıb, çiyin çıxıntısı yoxdur. Kiçik piksel rasterində uzaq ayağın qismən örtülməsi və ayaq kontakt markerinin təbii yuvarlaqlaşması qalır.

561 izolə lay renderi, portativ yenidən açılış, dəqiq PNG/JSON metadata və atlas bərabərliyi yoxlanıb. Godot 4.8 və Phaser hər biri 6 real klip / 33 kadr oynadıb. Bu real klip sınağıdır, oyun içi yük fizikasının və ya tam 3D həllin yoxlanılması deyil.

```sh
node sample/character-native-action-pro/pickup-diagonal-right/carry/replay.mjs
node sample/character-native-action-pro/pickup-diagonal-right/carry/independent-check.mjs
python sample/character-native-action-pro/pickup-diagonal-right/carry/presentation.py
node sample/character-native-action-pro/qa/check-single-master.mjs sample/character-native-action-pro/pickup-diagonal-right/carry/carry.spriteforge 8feb571a-e19 sample/character-native-action-pro/pickup-diagonal-right/carry/runtime
bash sample/character-animation-catalog-audit/engine/run-all-godot.sh sample/character-native-action-pro/pickup-diagonal-right/carry/runtime/godot.zip sample/character-native-action-pro/pickup-diagonal-right/carry/runtime
CHROMIUM=/tmp/chromium node sample/character-animation-catalog-audit/engine/run-all-phaser.mjs sample/character-native-action-pro/pickup-diagonal-right/carry/runtime/phaser.zip sample/character-native-action-pro/pickup-diagonal-right/carry/runtime
```
