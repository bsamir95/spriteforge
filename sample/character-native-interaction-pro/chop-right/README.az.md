# Native sağ profil — ağac kəsmə animasiyası

32×32 orijinal stylized Walk mənbəsinin ayrıca sağ profil dublikatı. Bütün 8 mənbə aktivinin metadata-sı, dublikatdakı 9 əvvəlki Idle/Walk kadrı və onların izolə bədən laylarının pikselləri eynidir. Nativ [16,28] dayaq koordinatı, 16 bədən layı və anatomik rig saxlanılır.

8 müəllif fazası: hazır, geri çəkmə, baltanın arxa yığılması, sürətli yelləmə, odun təması, yelləmənin davamı, bərpa və hazır. `chop` klipi qeyri-dövrü, `right`; müddətlər 170,120,170,75,170,100,140,180ms. Baş və ayaq proporsiyası yenidən qurulmayıb, dövrədənkənar kadrlar saxlanılıb; bədənin aşağı əyilmələri native rəsm klasterlərindən və mövcud skeletdən alınır. Alət adi bağ/meşə baltasıdır, döyüş hərəkəti deyil.

Alət və təmas cue-su iki ayrı, redaktə olunan laydır: `Woodcutting axe` və `Wood contact cue`. Sərt lokal sap boyunca ovuc yuvaları u=2.5 və u=7.5 piksel, hər kadrda eyni 5px məsafə. Əvvəlki kiçik metal baş çəkicə bənzəyirdi; yenidən çəkilən asimmetrik geniş bıçaq konturu, işıq kənarı, aşağı hazırlıq tutuşu və arxa fazada seçilən forma müstəqil vizual baxışla **7.8/10** qəbul edildi. 32×32 ölçüdə sadə, stilizə olunmuş hərəkətdir; premium/realist universal animator iddiası yoxdur.

**Yoxlanmış texniki:** 16/16 görünən ovuc-alət təması; bıçaq və ayrıca wood cue yalnız 5-ci kadrda (sıfırdan index4) fiziki native pixel qonşuluğunda təmas edir və `chop_wood` tək hadisəsi həmin kadra aiddir. Bütün 8 kadr üçün min 1px canvas kənar boşluğu; real kəsilmə və alfa səs-küyü yoxdur. Qol/ayaq link fərqi 2.67e-15px-dən, IK və rigid grip xətası 3.98e-15px-dən azdır; iki çəkmə maskası sabit, başlanğıc və son hazır kadr hash-i eynidir. PNG/JSON sheet-dəki bütün 8 kadr, event, duration, anchor və indekslər mənbəyə eynidir. Portable layihə yenidən açılır; 306 izolə native lay renderi və hər iki mühərrikdə 17 kadr / 3 faktiki klip yoxlanılıb. Godot 4.8 AnimatedSprite2D və Chromium Phaser playback testləri PASS; atlas PNG və animations.json iki export-da bayt səviyyəsində eynidir. `proof.json`, `independent-proof.json` faktiki nəticələri saxlayır.

Mənbə: `sample/character-stylized-walk-pro/art/styled-walk.spriteforge` SHA256 `37ccc5945ec1ec52159293809ea9b2125fbe2ba2c47dfe1b6b19fd107560a42f`. Donor `chop.spriteforge` SHA256 `32993b0445ec7693230c238a54b29884ad12c14e24ede7aadb75ce513918cdc7`, aktiv `2f415e72-ab6`.

Bu yalnız animasiya + görünən lokal bıçaq/odun cue sübutudur. Ağacın həqiqi dünya collision-u, kəsilməsi, odun inventarı, digər istiqamətlər və world runtime action hələ ayrıca mərhələdir.

```sh
node sample/character-native-interaction-pro/chop-right/replay.mjs
node sample/character-native-interaction-pro/chop-right/independent-check.mjs
python sample/character-native-interaction-pro/chop-right/presentation.py
node sample/character-native-action-pro/qa/check-single-master.mjs sample/character-native-interaction-pro/chop-right/chop.spriteforge 2f415e72-ab6 sample/character-native-interaction-pro/chop-right/runtime
bash sample/character-animation-catalog-audit/engine/run-all-godot.sh sample/character-native-interaction-pro/chop-right/runtime/godot.zip sample/character-native-interaction-pro/chop-right/runtime
CHROMIUM=/tmp/chromium node sample/character-animation-catalog-audit/engine/run-all-phaser.mjs sample/character-native-interaction-pro/chop-right/runtime/phaser.zip sample/character-native-interaction-pro/chop-right/runtime
```
