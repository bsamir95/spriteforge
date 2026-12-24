# Native ön görünüş — bağ belləmə animasiyası

32×32 orijinal native səkkiz istiqamətli stylized Walk mənbəsindən ön görünüş dublikat edilib. Bütün 8 mənbə aktiv, dublikatın 9 əvvəlki Idle/Walk kadrı, 16 bədən layı və orijinal rig qorunur. Dörd real iki-link IK zənciri (iki qol, iki ayaq), native pixel klasterli 7 kadr, qeyri-dövrü `dig` klipi: hazır → qaldır → endir → torpaqla təmas → qaldır → bərpa → hazır. Baş sonradan əyilən bədənlə hərəkət edir; ilkin və son hazır kompoziti piksel-piksel eynidir.

Yalnız bağçılıq beli: uzunluğu 17.5 məntiqi piksel olan taxta sapı, geniş gümüşü küt bel səthi, iki ovuc üçün 7.5px ara məsafəli sabit lokal tutma hədəfləri. Hər kadrda kompozit şəkil döndərilmədən ayrı native alət layı rənglənir. İlk texniki keçən variant qısa/boz oxunmaz alət səbəbindən visual QA-da qəbul edilmədi. İkinci/üçüncü variantlar bəzi əyilmələrdə örtülü ovuc markerinə görə real yoxlamada dayandırıldı; yekun variant daha uzun sap, işıqlı neytral polad və həm təmas, həm qaldırmada iki ovucun görünməsi ilə düzəldildi.

Yekun texniki sübut: 7 native kadr, 14/14 real görünən ovuc-alət təması, hər çəkmənin 7 izolə rastrı sabit (14 maska), maksimum IK xətası 3.55e-15px, maksimum proyeksiya olunmuş qol/ayaq seqment fərqi 2.66e-15px. Tək `dig_ground` məhz görünən bel-torpaq təmasındadır: davamlı bel ucu [24.7098, 29.8050], metalın alt pikseli y30, ayrıca 1 kadr effekt layında 6 görünən torpaq pikseli y30–31. Bütün başqa kadrlarda torpaq layı boşdur. Bədən/alət bütöv, native rənglərdə partial alpha yoxdur, bütün əvvəlki kadrlar dəyişməyib. Alət pre-raster sərhəddən kənar nümunə 0; yalnız torpaq cue-nun alt y31 pikselləri sərhədə toxunur, kəsilmə deyil.

288 izolə native lay renderi, portativ açılış, PNG/JSON və Godot/Phaser atlas/metadata tam eynidir. Godot 4.8 və Phaser hər biri 3 real klip / 16 kadr oynadıb. Müstəqil vizual dəyərləndirmə 7.2→7.8/10, pilot qəbul: geniş metal bel və isti sap daha oxunaqlıdır; gövdə rotasiyası hələ zəif. Bu, real animasiya klipi və native alət göstərimidir. Torpaq dəyişdirmə oyunu mexanikası, inventardan alət götürmə və gameplay nəticəsi təsdiqlənmir. Ayrı torpaq cue layı söndürülə bilər; xəritə teksturası sprite-a yandırılmayıb.

```sh
node sample/character-native-field-pro/dig-front/replay.mjs
node sample/character-native-field-pro/dig-front/independent-check.mjs
python sample/character-native-field-pro/dig-front/presentation.py
node sample/character-native-action-pro/qa/check-single-master.mjs sample/character-native-field-pro/dig-front/dig.spriteforge 919dd0e8-68a sample/character-native-field-pro/dig-front/runtime
bash sample/character-animation-catalog-audit/engine/run-all-godot.sh sample/character-native-field-pro/dig-front/runtime/godot.zip sample/character-native-field-pro/dig-front/runtime
CHROMIUM=/tmp/chromium node sample/character-animation-catalog-audit/engine/run-all-phaser.mjs sample/character-native-field-pro/dig-front/runtime/phaser.zip sample/character-native-field-pro/dig-front/runtime
```
