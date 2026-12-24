# Native sol profil — yerdən götür və yerə qoy

Bu 32×32 sol görünüş yeni redaktə olunan dublikatdır. Sol gövdənin öz skeleti, 16 bədən layı, baş silueti və əvvəlki 9 native Idle/Walk kadrı saxlanılıb. Sağ profilin kompozit PNG-si güzgülənmir; sol tərəfin anatomik yaxın/uzanmış əl və ayaq identifikatorları ayrı həll olunur. 8×8 taxta qutu ayrıca çəkilmiş native rastrdır; sol işıq və üst kənar klasteri saxlanır. Sağ profilə nisbətən 0.15 px fərqli uzaq ovuc lokal nöqtəsi sol skeletin yuvarlaqlaşdırılmış IK uzunluğuna uyğunlaşdırılıb; hər iki əl qutunun eyni məkan nöqtəsini izləmir. Qutu tutulanda uzaq ovuc üst kənarın önündə ayrıca lay sırası ilə görünür.

7 götürmə + 5 buraxma kadrı; dörd IK zənciri; 14/14 görünən ovuc-qutu təması; tutulmayan 5 kadrda yanlış ovuc təması 0. Maksimum qol/ayaq proyeksiya uzunluq fərqi 1.78e-15 px; maksimum IK xətası 3.55e-15 px. 24 izolə çəkmə rastrı dəqiq eynidir; mənbə 8 istiqamət və əvvəlki 9 dublikat kompozit dəyişməyib. Gövdə bütöv və pre-raster sərhəddən kənar nümunə 0. Həm Godot 4.8, həm Phaser-də real 4 klip / 21 frame occurrence oynadılıb; 357 native lay renderi, portativ açılış və atlas/metadata eyniliyi təsdiqlənib. Godot headless QA skriptinin atlası fayldan oxuması məlum ixrac xəbərdarlığı verir; bu real distributiv icrasının testi deyil.

Vizual məhdudiyyətlər: 32px profildə uzaq ayaq bəzi kadrlarda örtülür, buna görə görünməyən dayağın vizual piksel səviyyəli sabitliyi iddia edilmir. Bu prototip fiziki oyun daxili qutu götürmə deyil, yalnız native animasiya və real klip oynatma sübutudur. Sərbəst 3D deformasiya və bütün istiqamətlər bu işdə təsdiqlənməyib.

```sh
node sample/character-native-action-pro/pickup-left/replay.mjs
node sample/character-native-action-pro/pickup-left/independent-check.mjs
python sample/character-native-action-pro/pickup-left/presentation.py
node sample/character-native-action-pro/qa/check-single-master.mjs sample/character-native-action-pro/pickup-left/floor-pickup.spriteforge b0e2cd6c-53c sample/character-native-action-pro/pickup-left/runtime
bash sample/character-animation-catalog-audit/engine/run-all-godot.sh sample/character-native-action-pro/pickup-left/runtime/godot.zip sample/character-native-action-pro/pickup-left/runtime
CHROMIUM=/tmp/chromium node sample/character-animation-catalog-audit/engine/run-all-phaser.mjs sample/character-native-action-pro/pickup-left/runtime/phaser.zip sample/character-native-action-pro/pickup-left/runtime
```
