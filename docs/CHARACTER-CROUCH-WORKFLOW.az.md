# Native insan hərəkəti — ağırlıq salma və qalxma

**Baza:** 0.6.0-rc.1, `8326359530e52f78eb350ca540b370030919037b`.
Məqsəd yeni generator yox, mövcud rig, native fırça və timeline alətləri ilə əvvəlki gediş/qaçış kliplərindən fərqli hərəkət qurmağı yoxlamaqdır.

## Native iş axını

- Əvvəlki `human-natural-anatomy-pro` layihəsinin orijinal sağ görünüşü ayrıca dublikat edilir. 4 istiqamətdə 36 mənbə kadrı, metadata və dublikatın əvvəlki 9 kadrı piksel-piksel dəyişməz qalır.
- 32×32 canvas, eyni 16px tile ölçüsü, palette, pivot və ground anchor. 17 bone, 16 lay. Dörd əl ilə işlənmiş native poza (neytral, hazırlıq, enmə, aşağıda dayanma), eyni pozaların fərqli müddətlə ardıcıllığı: 180/90/70/290/100/125/190 ms. 7 kadr, non-loop. Diz/ayaq əyilməsi yeni çəkilmiş pixel-cluster laylarında; baş deformasiyası və ya avtomatik şəkil generatoru yoxdur.
- Dəqiq layer-level `draw.stroke`, `timeline.cel`, `skeleton.pose`, `timeline.frame`, `timeline.clip` və toplu `workflow.batch` istifadə edilir. Əsas prioritet yerə dəyən çəkmələrin sabitliyi və baş-boyun nisbətinin saxlanmasıdır. Baş, saç, boyun bir yerdə yer dəyişir; omba və gövdə fərqli ağırlıq istiqamətində projeksiya olunur.
- Native sağ görünüşdə aşağıdakı poza dayaz çömbəlmədir, tam dərin squat/kneel deyil. Sol, ön/arxa istiqamətlər, obyektlə kontakt, avtomatik retarget və bədən ölçüləri arasında ümumiləşdirmə bu proof-a aid deyil.

## Texniki sübut

- 7/7 native kompozit gözlənən fırça layer-lərinə uyğun; hər iki boot layer 7 kadrda exact, görünən yaxın sole `x=13..16,y=29`, uzaq sole `x=18..19,y=28`, bütün kadrda eyni. Perspektiv səbəbilə uzaq ayaq bir piksel yuxarıdadır. 7/7 dörd qonşulu connected silhouette, kəsilmə və yarımşəffaf kənar yoxdur.
- 7/7 CLI + compact/lean MCP actual PNG hash uyğun; SDK held frame exact, portable reopen bütün 16 kadr exact. Source fayl SHA yoxlanılır.
- Godot və Phaser atlasları: 7/7 kadr PNG regionu, kadr vaxtı, non-loop metadata exact. Real playback mövcud mühərrik verifier ilə aparılıb: hər mühərrikdə 3 klip/16 frame occurrence (köhnə idle+walk və yeni crouch), Godot yeni non-loop klip bitməsini müşahidə etdi.
- Faktiki `export.asset` 1× və 4× GIF, 7 kadr, non-loop; 125ms GIF 130ms-ə centisecond yuvarlaqlaşır, engine JSON 125ms-dir. Müstəqil Python PNG/GIF yoxlaması texniki ölçüdür, bədii qiymət deyil. Mövcud skeleton/portable validation/clip motion/timeline selection/Python motion və phase focused regression 18/18 keçdi, 0 fail/skip (OpenCV olan optional Python mühiti).

## Vizual keyfiyyət və qərar

1× və 4× native frame board-a baxış: dayaz enmə və qalxma oxunur, başın irəli getməsi və dizlərin ağırlıq hissi görünür. 32px ölçüdə ən aşağı pozada bud/baldır bölgüsü məhdud oxunur, əlin hərəkəti hələ təbii balanslı ağırlıq reaksiyası qədər güclü deyil. Müstəqil 1×/4× vizual baxışın nəticəsi **7.5/10** (yalnız bu sağ crouch workflow): qısa ayaqlar və sabit baş müsbətdir, hərəkət oxunur; əl bloklaşması və dayazlıq səbəbilə ağırlıq mərkəzi kifayət qədər dominant deyil. Premium iddiası, avtomatik reward və köhnə character replacement yoxdur. Bu dar təcrübədə yeni runtime aləti yazmağa ehtiyac aşkarlanmadı: mövcud vasitələr kifayət etdi. Əlavə bədii qəbul olmadan bütün body profillərinə tətbiq etmə.

## Replay

```sh
SF_CROUCH_ENGINE_PROOF=/tmp/sf-crouch-runtime node sample/character-crouch-workflow/replay.mjs
python3 sample/character-crouch-workflow/verify-native.py
node sample/character-crouch-workflow/verify-entrypoints.mjs
CHROMIUM=/tmp/chromium node sample/character-native-interaction-pro/runtime/run-phaser.mjs /tmp/sf-crouch-runtime/phaser.zip /tmp/sf-crouch-runtime/phaser
```

Godot ZIP-ni ayrıca scratch layihəsinin `pack/` qovluğuna çıxar, eyni scratch layihəsinə `generic-proof.json` və mövcud `sample/character-animation-original-pro/scene/verify-clips.gd` verifier-i yerləşdir; Godot import və headless script işlə. Proof faylları `sample/character-crouch-workflow/proof/`-da; real runtime logları oradadır. UI browser manual authoring testi bu pilotun tərkibində deyil, SDK/MCP/CLI eyni app core-undan istifadə olunub.
