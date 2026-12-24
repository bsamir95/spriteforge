# Original orchard worker — actual engine proof

Bu, yeni native müəllif artwork və seçilmiş motion layihəsinin **ayrı QA nüsxəsidir**. Willow Market-in ilkin 384×320 səhnəsi (120 redaktə olunan terrain xanası, 12 prop) dəyişməyib. Original directional PNG+JSON ZIP import edilib; bu, flattened playback import-dur, rig və redaktə olunan orijinal qatlar motion layihəsində saxlanır. Səhnə nüsxəsində eyni pixel scale, project style, prop PNG və map exact; portable reopen eyni təsvir verdi. Heç bir başqa şablon personaj və ya səs yaradılmayıb.

## Native playable səhnə

- Hər istiqamətdə Idle4 və Walk8: 48 PNG/timing/event məlumatı mənbə sheet ilə eyni, Godot və Phaser paketlərində də eyni. Səhnədə Run və Water mexanikası yoxdur.
- Legacy scene anchor aşağı Idle görünən sərhədindən [16,30] hesablanırdı; müəllifin anchor-u [16,29] idi. Yeni optional `anchorMode:'authored'` ilə 4 görünüşün eyni integer anchor-u [16,29]; legacy davranış ayrıca sübutda qalır. Müəllif pivot [16,16] və anchor orijinalda dəyişməyib.
- Explicit walkSpeed 24px/s. Phaser 4 actual Arrow keyboard: 0.4px/60Hz, ölçülən 24px/s, bütün 4 facings 8/8 playback index, düyməni buraxdıqda uyğun Idle. Güncəl frame framebuffer-də 255–331 opaque actor pixels təsdiqlənib (native çəkilişlərdəki frame-dən asılı). Mövcud well collision y193. Actual native screenshot-lar və viewport faylı əlavə edilib.
- Godot 4.8 headless **actual exported scene** ayrıca test harness ilə: 4 istiqamət, 8/8 playback index, 23.9996338px/s fiziki addım, same Idle transition, 120 native TileMapLayer xanası, 12 prop və Y-sort, well collision y192.9985. Bu, engine script-i dəyişdirməyən ayrıca harness-dir; fiziki Godot keyboard injection və Godot framebuffer capture edilməyib.

## Təmas ölçüsü

Orijinal rig-in çözümlənmiş near/far-foot joint pozisiyaları və müəllifin seçdiyi təmas aralıqları (Walk 0–3,4–7; Run 0–2,4–6) ilə hesablama: 24px/s Walk və 30.7692px/s Run üçün max authored joint drift ≈1e−8px. Köhnə hardcoded sürətdə eyni Walk təmasında hesabi drift Godot108px/s: 23.94px, Phaser110px/s: 24.51px olardı (runtime köhnə sürətlə cari karakteri oynatdıq iddiası deyil). Actual Phaser frame onset nümunələrində 8 Walk kontakt fazası max 0.24000001px; fixed-step/RAF kvantlaşması nəzərə alınır. Bu **skelet joint** təmasıdır, görünən bütün boot sole piksellərinin və subframe animasiyanın sabitliyi iddiası deyil.

## Generic animation engine pack

Orijinal Idle, Walk, Run, Water dörd istiqamətdə 16 clip/104 frame PNG+metadata export-u exact (hər iki Godot/Phaser generic pack). Actual Godot 4.8 AnimatedSprite2D bütün 16 klipdə hər frame-ə çatdı, loop/one-shot və duration/event metadata yoxlandı, alpha və görünən RGBA exact. Water-un sprite animasiyası oyunda suvarma sistemi deyil; scene adapter-də generic Water və Run input/state yoxdur. Səs yoxdur. Unity və live Godot viewport yoxlanmayıb.

## Təkrarlanan playback sıra — yalnız QA

Ayrı müvəqqəti flattened playback import-da right Walk [4,5,6,7,8,9,10,11] sırasına ilk kadrın əlavə təkrarı: [4,5,4,6,7,8,9,10,11]. Scene export 9 playback entry verir; 1-ci və 3-cü eyni PNG adını, müddət və native anchor saxlayır. Actual Phaser/Godot sağ yöndə 9/9 frame index, digər 3 istiqamətdə 8/8, real 24px/s və collision işləyir. Bu qəsdən kontakt pozasını dəyişən QA sıra sınağıdır, orijinal animasiyanın təmas keyfiyyəti haqqında iddia deyil; orijinal directional ZIP untouched.

## Vizual hökm

Native map miqyasında adamın ölçüsü digər prop-larla uyğundur, sağ/sol üz və çanta oxuna bilir. Aşağı/yuxarı yerişdə dərinlik sıxlaşır və bəzi kadrlar sadə görünür; bu scope-da premium bədii nəticə təsdiqlənmir. Bu, original custom character-in native engine proof-udur, yeni bütün-janr generatoru deyil.

Təkrar repo kökündən:
```sh
SF_PLAYER_WALK_SPEED=24 SF_PLAYER_AUTHORED_ANCHOR=1 node sample/character-animation-original-pro/scene/prepare.mjs . sample/character-animation-original-pro/motion/worker-directional.zip /tmp/sf-worker-scene
node sample/character-animation-original-pro/scene/check-phaser.mjs . /tmp/sf-worker-scene
node sample/character-animation-original-pro/scene/foot-drift.mjs . sample/character-animation-original-pro/motion /tmp/sf-worker-scene
node sample/character-animation-original-pro/scene/held-order.mjs . sample/character-animation-original-pro/motion/worker-directional.zip /tmp/sf-worker-held
node sample/character-animation-original-pro/scene/check-phaser.mjs . /tmp/sf-worker-held
```
Godot scene: yuxarıdakı Godot ZIP-i aç, `verify-scene.gd`-ni həmin müvəqqəti qovluğa köçür, `godot --headless --editor --path <qovluq> --import`, sonra `godot --headless --path <qovluq> --audio-driver Dummy --script verify-scene.gd`. Generic pack: ayrıca project.godot (gl_compatibility) olan QA project-də animation-godot.zip-i `pack/` qovluğuna aç, yaradılmış `generic-proof.json` və `verify-clips.gd`-ni project root-a köçür, import et, sonra `--script verify-clips.gd`. Təsdiqlənmiş actual jurnallar buradadır; böyük təkrarlanan ZIP/JSON build məhsulları repo-ya əlavə olunmur.
