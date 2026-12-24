# Native ön-sağ diaqonal — yerdən götür və yerə qoy

32×32 ön-sağ mənbə özünün anatomik sağ əl/ayağını yaxın, sol əl/ayağını uzaq alias kimi saxlayır. Mənbənin səkkiz görünüşü, əvvəlki 9 Idle/Walk native kadrı və 16 bədən layı dəyişməyib. Sağ/sol kompozit PNG güzgülənməyib: 45° proyeksiya, həqiqi həll olunmuş IK oynaqları və native pixel klasterləri ilə bədən yenidən render edilir. Qutunun ayrıca 10×8 taxta layında məxsusi üst səth və yan künc çəkilib, sol-üst işıq, şaquli künc və düz taxta lövhə xətləri saxlanıb. Qutu piksel detallarına görə ön-sol variantın tam güzgüsü deyil; eyni footprint və material ailəsindədir.

7 götürmə və 5 yerə qoyma kadrı. İlk texniki keçən versiyanın uzaq qolunda qeyri-təbii yaşıl çiyin çıxıntısı və yumru qutu silueti visual QA-da rədd edildi. İkinci variantda hər iki qolun dirsək bükülmə istiqaməti dəyişdirildi, native qutu üst və alt səthini bucaqlı, şaquli birləşməsini açıq saxlayacaq şəkildə yenidən çəkildi. Qutu yerə qoyulanda və götürülənə qədər eyni x/y və eyni lay rasterinə qayıdır. Tutulmuş mərhələlərdə iki fərqli sabit qutu-lokal ovuc hədəfi istifadə olunur; qutu qaldırılarkən x18→15 (yerə qoymada əks) və y23→15 koordinatları dəyişir.

12 real yeni kadr, 14/14 görünən ovuc-qutu təması, tutulmayan 5 kadrda yanlış ovuc təması 0. Maksimum projected qol/ayaq seqment uzunluğu fərqi 2.66e-15 px, maksimum IK kontakt xətası 3.55e-15 px. 24 izolə çəkmə rasteri dəqiq eynidir. Uzaq ayaq qutunun arxasında 2 held-ground kadrında tam örtülür; həmin kadrlar visual ayaq kontaktının sübutu sayılmır. Bədən və tutulmuş qutu native kompozitdə bütöv, pre-raster sərhəddən kənar nümunə 0. Mənbə 8 aktiv, dublikatın 9 köhnə kompoziti dəyişməyib. 357 izolə native lay renderi, portativ açılış və PNG/JSON atlas eyniliyi; Godot 4.8 və Phaser real 4 klip / 21 kadr oynatması təsdiqlənib. Godot generic QA skriptinin atlası birbaşa fayldan oxuması eyni məlum ixrac xəbərdarlığını verir; distributiv testi deyil.

Bu pilot real klip artı və proyeksiya edilmiş ikiölçülü IK-dir, oyun daxili qutu fizikası və tam universal 3D həll deyil. 32px perspektivdə qutunun uzaq ayağı örtməsi qaçılmazdır, ayrıca foot silhouette yalnız başqa kadrda görünür.

```sh
node sample/character-native-action-pro/pickup-diagonal-right/replay.mjs
node sample/character-native-action-pro/pickup-diagonal-right/independent-check.mjs
python sample/character-native-action-pro/pickup-diagonal-right/presentation.py
node sample/character-native-action-pro/qa/check-single-master.mjs sample/character-native-action-pro/pickup-diagonal-right/floor-pickup.spriteforge 6cf77d74-ddb sample/character-native-action-pro/pickup-diagonal-right/runtime
bash sample/character-animation-catalog-audit/engine/run-all-godot.sh sample/character-native-action-pro/pickup-diagonal-right/runtime/godot.zip sample/character-native-action-pro/pickup-diagonal-right/runtime
CHROMIUM=/tmp/chromium node sample/character-animation-catalog-audit/engine/run-all-phaser.mjs sample/character-native-action-pro/pickup-diagonal-right/runtime/phaser.zip sample/character-native-action-pro/pickup-diagonal-right/runtime
```
