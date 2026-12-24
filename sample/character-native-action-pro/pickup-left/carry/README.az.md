# Native sol profil — iki əllə yük daşıma

Sol pickup/putdown dublikatından yeni redaktə olunan Carry Idle (4 kadr, 2 fərqli native görünüş) + Carry Walk (8 fərqli kadr) hazırlanıb. İlk carry-idle kadrı pickup son beldə-saxlama kompoziti ilə piksel-piksel eynidir. 8×8 native yük ayrıca lay; ovuc hədəfləri qutuya eyni lokal mövqe ilə bağlıdır. Şəklin güzgülənməsi deyil, sol anatomik alias, sol proyeksiya və native lay rasteri istifadə olunur.

Real 24/24 ovuc təması; 12 yeni kadr, dörd IK zənciri, maksimum layihələndirilmiş seqment uzunluğu fərqi 1.78e-15 px; maksimum kontakt xətası 3.97e-15 px. Hər iki çəkmə bütün yeni kadrlarda ən azı qismən görünür. Sol istiqamətli fiziki 4px addım, 8px tam dövr, 125 ms/kadr (8px/s dünya sürəti, ekran X -8px/s). 10 nəzəri dayaq nümunəsindən 7-si görünən öz çəkmə rasterinə aiddir; həmin 7-də drift 0; uzaq ayağın örtülü 3 nümunəsi naməlumdur, vizual sıfır kimi hesablanmayıb. Davamlı dayaq koordinatları dövr sərhədində də max 1.78e-15 px dəyişir. Pre-raster sərhəd kənarı 0, kəsilmiş/disconnected yeni gövdə 0.

Mənbənin əvvəlki 21 kadrı və klipləri dəyişməyib. Portativ yenidən açılış, 561 izolə native lay renderi və Godot/Phaser atlas/metadata tam eyniliyi təsdiqlənib. Godot 4.8 və Phaser-də 6 real klip / 33 frame occurrence oynadılıb; bu ayrıca klip yoxlamasıdır, oyun mexanikası və yük fizikası deyil. Baş/köynək klasterləri oxunaqlıdır, uzaq ayağın perspektiv örtülməsi təbii, kiçik rasterdə addımın həcmi hələ məhduddur.

```sh
node sample/character-native-action-pro/pickup-left/carry/replay.mjs
node sample/character-native-action-pro/pickup-left/carry/independent-check.mjs
python sample/character-native-action-pro/pickup-left/carry/presentation.py
node sample/character-native-action-pro/qa/check-single-master.mjs sample/character-native-action-pro/pickup-left/carry/carry.spriteforge 0de7691b-b30 sample/character-native-action-pro/pickup-left/carry/runtime
bash sample/character-animation-catalog-audit/engine/run-all-godot.sh sample/character-native-action-pro/pickup-left/carry/runtime/godot.zip sample/character-native-action-pro/pickup-left/carry/runtime
CHROMIUM=/tmp/chromium node sample/character-animation-catalog-audit/engine/run-all-phaser.mjs sample/character-native-action-pro/pickup-left/carry/runtime/phaser.zip sample/character-native-action-pro/pickup-left/carry/runtime
```
