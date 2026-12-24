# Character Directional Actions Pro — 24 dekabr 2026

Baza `ea0873d`, branch `work/character-directional-actions-pro`. Məqsəd: eyni native 32×32 personajın gündəlik hərəkətlərini ayrı-ayrı demo fayllarından vahid redaktə olunan aktyor master-inə gətirmək. Legacy 37 klip, eyni ölçüdə əvvəlki 8-way Idle/Walk/Run, 16px pilot, Orc və digər arxetiplər dəyişdirilməməlidir. Bədii qiymət texniki testdən ayrıdır; sırf rig xətasının sıfır olması premium demək deyil.

## Əvvəlki source-lar və bu mərhələ

- `6d3431a`: sağ carry (4 idle + 8 walk), 21 əvvəlki kadr exact, 24/24 görünən palm, 7/10 görünən native sole (3 örtülü), 0 görünən drift, actual Godot/Phaser 6 klip/33 kadr. Vizual 7.8.
- `a332e80` + `1785e69`: native sol pickup/putdown və carry, sol rig/aliases ilə, kompozit flip deyil. 12 pickup + 12 carry; pickup 14/14 görünən əl, 24 sabit boot mask; carry 24/24 görünən əl, 7/10 sole 0px drift, 3 görünməyən. Old9/21 exact, real engines 4/21 və 6/33. Vizual 7.8.
- `a10fdab` + `00d5f8a`: ön-sol diaqonal, 12 pickup + 12 carry; 5 art iterasiyası (yuvarlaq qutu, uzaq dirsək artefaktı rədd). 14/14 pickup, 24/24 carry görünən palm. Carry fiziki drift ~0, 9/10 görünən support, raster fərq max .791px, iki toe y31, native outside 0. Real 4/21 və 6/33. Vizual 7.8.
- `84034fd` + `f11c6a3`: ön-sağ diaqonal, 12 pickup + 12 carry; daha iti taxta qutu konturu, əvvəlki old frames exact. 14/14 pickup və24/24 carry görünən palm. 9/10 support, max .791px raster drift, iki toe y31, native outside0. Real 4/21 və6/33. Vizual 7.8.
- `8786881`: düz arxa eksperiment **qəbul edilməyib**. 9×6 eyni miqyasda, 2px yan yerləşmə; 14/14 izolə grip, 5/14 görünən, qutu 2/12 tam örtülü. 24 boot mask exact; real 4/21. Art 6.3/10: qutu görünüşdə çətin seçilir. Böyük 17px qutu yalnız rədd edilmiş diaqnostik şəkildir; master-ə daxil edilmir. Qutunu əsassız foreground-a çəkmək və ya böyütmək fiziki perspektivi pozar. Oyun kontekstində ayrıca world prop və düzgün z-order ilə təsdiq lazımdır.
- `5f9d702`: arxa-sol diaqonal 12 pickup/putdown, 7/7 near görünən, far 0/7 örtülü, 14/14 izolə, 0 false unheld, bütün kadrlarda qutu qismən görünür. Real 4/21. Vizual 7.8.
- `2ba3212`: arxa-sağ diaqonal 12 pickup/putdown, 9×8 native qutunun üslubu up-left ilə uyğunlaşdırılıb; 14/14 izolə, 7/14 görünən; uzaq əl məntiqi örtülür; real Godot/Phaser 4/21. Son variant 7.8-ə yaxın, hələ premium deyil.

## Vanilla UI və istifadədə dürüstlük

`db85ab6`: Animation preview board seçilmiş klipin neçə istiqamətdə mövcud olduğunu göstərir. Olmayan klip heç bir fallback pose göstərmir, uyğun kartda “Bu istiqamətdə klip yoxdur” yazılır. Floor-pickup və floor-putdown AZ/RU label-ları; API tagları dəyişmir. 390px-də klip select tam en, 44px oynatma, mobil controls iki sütun. Desktop/AZ390 həqiqi browser board, exact üç seek vaxtı, missing card, real loop və one-shot playback, layihə dəyişməz. Test `sample/character-native-action-pro/qa/directional-action-board.mjs`.

## Davam planı

1. Rear diagonal carry, sonra 7-direction vahid master; direct rear ayrıca eksperimental. Əvvəlki 168 frame və bütün əlaqəli asset/style qorunur; bütün 8-də hazır olmayan klip native 8-way direction export-da dürüst reject edilməlidir.
2. Qutunun bütün istiqamətlərində eyni həndəsə, material, palette və işıq əsaslı konfiqurasiya; ayrı world-object və held socket mexanizmi (hazır generic atlas proof gameplay interaction deyil). Düz arxa occlusion-u kontekstdə həll et; yanlış layer-order/ölçü yox.
3. Field action: front native Dig/Water (paralel başlanıb), daha sonra bütün istiqamətlərdə təsdiqlənmiş event/timing/IK ilə Plant/Harvest. Mövcud legacy funksiyalar yenidən yazılmır. Scene gameplay üçün ayrıca actual physical input and impact validation.
4. 1×1/1×2, fərqli bədən/gear və istiqamətlər sonra. Orc ayrıca bədən planı user təxirə salıb.

Main/push/release yalnız istifadəçinin ayrıca təsdiqi ilə. Tested milestone ayrı commit, tam Git bundle ehtiyatı; test edilməmiş iş tam elan olunmur.

## Yekun 7/8 master və regression

- `8437f8d` arxa-sol carry, 24/24 izolə grip (12/24 görünən), 8/10 görünən dayaq, max .918px raster drift, continuous ~0; source21 exact, 6/33 real mühərrik, visual7.8.
- `bc22575` arxa-sağ carry, ilk hold mismatch düzəldildi, exact pickup→carry; 24/24 izolə, 12/24 visible, 10/10 support max .791px, 1px margin; real 6/33. Art 7.5 — əl rəngi ilə qutunun görünən paneli bir qədər birləşir; təbii occlusion saxlanır.
- `sample/character-native-action-pro/directional-integrated/directional-actions.spriteforge` SHA `94eef4477aa7a1f17dceee4f8d97ff9ebb8527fad7aeddc6611131e7b374534d`. 168 əvvəlki +168 yeni exact frame =336 kadr/52 klip; real Godot və Phaser actual. 2688 old +2856 new isolated layer exact, 5691 portable reopen, 119/126 other assets exact, style/ref/locomotion exact. 10 negative rejection/no partial write, 168 locomotion pass. Fixture merger default 7 accepted donors; straight up partial remains honest unavailable. No gameplay object physics, arbitrary retarget or 8/8 action claim. Full regression actual 758 total, 757 pass, 0 fail, 1 prior skip (454496ms). User-facing new board coverage and mobile CSS verified in Chromium.
