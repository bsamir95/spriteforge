# Scene Native Three Field Pro

Baza `0304746`, branch `work/scene-native-three-field-pro`. Mövcud 420 kadr/64 klip native actor-un sol belləmə/suvarma kliplərinin real scene gameplay-a qoşulması. Yeni personaj, yeni terrain artwork, avtomatik güzgüləmə və ya crop inventory deyil.

## Müqavilə və geriyə uyğunluq
- Explicit `scene.player.field.mode:'down-left-right'`, əvvəlki standart `down-right` və alias-lar olduğu kimi saxlanılır. Həqiqi görünən layer ownership, unikallıq, event və hand/tool contact-dan sol Dig [-14,3],[-13,3],[-12,3], suvarma [-13,2],[-12,2],[-11,2],[-10,2] hesablanır. Bütün təmas pikselləri yalnız eyni qanuni torpaq cell-ə düşməlidir.
- Hər iki mühərrikdə üç facing opt-in: E bare→dug, R dug→wet yalnız index 3 `dig_ground` / `pour`, actor position və target latch, yanlış hədəf/state/istiqamət/movement/mixed input/repeat reject. Yeni runtime gec pour (3 ardıcıl flow üçün yer çatmır) da rədd edir. Old runtime mətn/ZIP dəyişmir. Carry hələ ayrıca opt-in.
- Seçilmiş editable archive 70 asset, 15,367,695 B, raw 10,074,240 B; 18 MB limit dəyişməyib. Reimport, PNG+engine exports exact, original 70 source assets və preview unchanged. Əvvəlki 2-direction Godot `d91118406dcc9a6eb333a715ade70918dcd334b1a88be1cb569d98cbf9fcaaad`, Phaser `8e333e0e049709b880d5dbf7dd1cc8cd7747968ce0ac4e10f1e66cbb696fb905` byte-exact.
- Yeni Godot ZIP `9910495872160f646834500c70f015fedb97cb025328cb2439af6be96fe67d24`, Phaser `3a3ae1b802867bac65d69c9e5104c3696b104b0588beb95c51cda1798f319b2c`. Dörd real səth (SDK/CLI/REST/compact lean MCP) eyni preview/ZIP; ayrı selected export parity 32MiB configurable MCP client (default 10MiB limit olduğu kimi). Schema 7 alətdə yalnız 19 bayt additive, compact19 alət dəyişməyib.

## Faktiki yoxlama
- Godot 4.8: fresh scene replay down/left/right, registered E/R (OS keyboard deyil), hər 45 native kadr, 6 hadisə, actual TileMapLayer (120 cell), ground texture dəqiq. 15 malformed runtime reject. 8192 legacy flag combos: 416 byte-identical accepted, 7776 eyni rejection; yeni mode 32 accepted/8160 reject.
- Phaser 4 Chromium: real keyboard E/R, 45 native kadr, 6 event, 18 actual framebuffer və 6 contact crop; səhv hədəf/state/movement/repeat/unsupported/mixed-cell reject, detached wet cell native 1024px exact. Ayrı sırf keyboard ilə x112→126→left, heç bir debug placement hook, actual 15 action frame.
- Browser EN1440/AZ390, köhnə və yeni 2+2 actual. Sol seçimi yalnız reviewed 32px authored left clip/layer/event metadata olduqda açıq, piksel doğrulaması serverdə. Draft seçim ixraca təsir etmir, apply/save/reopen/clear working. 44px controls, no overlap/error. EN/AZ/RU localization.
- Müstəqil QA: left layer pixels və offset-lər, 15 left frame PNG+metadata hər iki mühərrikdə exact, 11 malformed core/archive reject. Core focused 2/2 + independent 2/2, legacy field 1/1, registry 4/4.
- Bədii qiymət 7.8/10 yalnız native torpaq əməliyyatı və material/readability; sol Dig 7.5/10, Water 7.8/10. Qazma aləti furrow-a daxil olur, damcılar torpağa çatır, wet plot görünüşü sakit qalır. Premium mühit/dig bütün8 facing iddiası deyil.

## Təkrar icra
```sh
node sample/scene-native-three-field-pro/prepare.mjs /tmp/three-field
bash sample/character-scene-three-field-pro/run-godot.sh /tmp/three-field
node sample/scene-native-three-field-pro/check-phaser.mjs /tmp/three-field
node sample/character-scene-three-field-pro/check-godot-invalid.mjs /tmp/three-field
node sample/character-scene-carry-pro/surface-parity.mjs /tmp/three-field/scene-three-field.spriteforge /tmp/three-parity field
node --test tests/scene-native-three-field.test.js tests/scene-native-three-field-independent.test.js
```
Əsas qalan: `SCENE-INTERACTION-NEXT.az.md` mərhələ B (Plant/Harvest real world), C (Fish), D (Chop). Main/push/release yoxdur.

Yekun reqressiya: `node --test --test-concurrency=6 tests/*.test.js`: **772 total, 771 pass, 0 fail, 1 əvvəlki skip**, 307999.84 ms. Native üç istiqamət core və müstəqil suite-ləri tam paket daxilində keçir. Əsas kod/sübut commit `7b25a3f`.
