# Native sağ profil — bağ belləmə animasiyası

32×32 orijinal sağ stylized Walk mənbəsindən ayrıca dublikat. Mənbənin bütün 8 aktiv, dublikatın 9 əvvəlki Idle/Walk kadrı, rig və 16 ilkin bədən layı qorunur. Anatomik sağ əl/ayaq yaxın, sol əl/ayaq uzaqdır. 90° sağ profil proyeksiyasında əyilən gövdənin klasteri yenidən native rasterlə çəkilir; kompozit şəkil güzgülənmir.

Ön Dig ilə eyni 7 kadr və müddətlər (150,150,90,170,120,140,180ms), qeyri-dövrü `dig` klipi, eyni lokal 17.5px uzunluqlu taxta sap/geniş gümüşü bel, sabit 7.5px iki ovuc aralığı. Yalnız bağçılıq alətidir. İlk variant texniki keçsə də yuxarı ovuc üzdən çətin seçilirdi və lift aləti sağ sərhədə toxunurdu. Yekun variantda əl/baş arasındakı oxunaqlılıq, belin yana əyilməsi və qaldırma boşluğu artırıldı; native bədən, alət və soil cue ayrı laylardır.

7 yeni actual kadr, 14/14 real görünən ovuc-alət təması, 14 izolə çəkmə rasteri sabit, maksimum IK kontakt xətası 3.97e-15px, maksimum qol/ayaq link fərqi 2.66e-15px. Hər iki ovuc sabit lokal hədəfə bağlıdır. Tək `dig_ground` yalnız real metal/torpaq təmasındadır: davamlı alət ucu [28.1958,29.8604], metalın alt native pikseli y30, ayrıca torpaq cue 7 görünən piksel y30–31. Alət kənar nümunəsi 0, alət özü sərhədə toxunmur, gövdə və alət kompozitləri bütövdür; yalnız torpaq cue-nun alt y31 pikselləri sərhədə toxunur. İlkin/son hazır kompoziti dəqiq eynidir. Mənbə 8 aktiv və 9 köhnə kadr dəyişməyib.

Portativ yenidən açılış, 288 izolə native lay renderi, PNG/JSON atlas və metadata bərabərliyi təsdiqlənib. Godot 4.8 və Phaser hər biri 3 real klip / 16 kadr oynadıb. Bu, yalnız ayrı animasiya klipi və real tool/soil cue render sübutudur, gameplay torpaq dəyişikliyi, inventar və ya yekun sahə mexanikasının sınağı deyil.

```sh
node sample/character-native-field-pro/dig-right/replay.mjs
node sample/character-native-field-pro/dig-right/independent-check.mjs
python sample/character-native-field-pro/dig-right/presentation.py
node sample/character-native-action-pro/qa/check-single-master.mjs sample/character-native-field-pro/dig-right/dig.spriteforge fcf11914-2d0 sample/character-native-field-pro/dig-right/runtime
bash sample/character-animation-catalog-audit/engine/run-all-godot.sh sample/character-native-field-pro/dig-right/runtime/godot.zip sample/character-native-field-pro/dig-right/runtime
CHROMIUM=/tmp/chromium node sample/character-animation-catalog-audit/engine/run-all-phaser.mjs sample/character-native-field-pro/dig-right/runtime/phaser.zip sample/character-native-field-pro/dig-right/runtime
```
