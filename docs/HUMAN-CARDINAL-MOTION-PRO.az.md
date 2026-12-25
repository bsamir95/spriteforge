# İnsan dörd istiqamətli hərəkət paketi və native təmas QA

Baza ebae091, branch work/human-cardinal-motion-pro. Məqsəd hazır animasiya generatoru deyil: əvvəlki native editable insan rəsminin öz laylarını, skeletini və action pack-ı yenidən istifadə edərək keyfiyyətli fərqli görünüşlər hazırlamaq. Slynyrd top-down prinsipləri, Spine slot/pose və Godot rest/IK referansları əvvəlki planla eyni. Mənbə və user data dəyişmir.

## 1. Dörd istiqamət üçün ümumi paketin ilk sabit mərhələsi
Əvvəlki sağ native master 95/16 klip (attack/jump/death mövcud), sol 60/9, ön 74/11, arxa 21/3 idi. Üç müstəqil doğru native rig ilə müəllifin açıq pozaları: sol +10, ön +10 və arxa +10 kadr. 3×3 yeni clip. Hücum silahsız jest; tullanma vizual fazadır, oyun hündürlüyü deyil; ölüm/yıxılma stilizə edilmiş side-fall. Yeni frame-lərin native silueti 1×/4× baxıldı. Sağ tərəfdəki mənbə dəyişməyib. Dörd yönlü eyni shape generator-u deyil. Tam bədii keyfiyyət/physical game acceptance iddiası yoxdur. Arxa yıxılma bucağı stilizə edilib, jump amplitudu aşağıdır; bu açıq əl ilə redaktə edilə bilən modeldir.

Müstəqil source arxivləri eyni Project Style Profile-a aiddir və əvvəlki shared asset ID fərqləri byte-exact yoxlanır, ziddiyyət olduqda birləşmə rədd edilir. Source-only `package-cardinal.mjs` rəsmi `project.import_file` validasiyası və `character.create_direction_set` ilə Linked 4-view variant yaradır. Bu universal project merge tool deyil.
- Yekun 84 down / 70 left /95 right /31 up = **280 unique frame**, 48 clips, **288 occurrence**. Common clip: idle/walk/run/attack/jump/death (132 occurrence, dörd istiqamətli sheet). Actual Godot4.8 & Phaser 4: 48/288, native atlas, duration/event/order metadata exact; selected portable reopen 280/280 exact.
- Sol 60, ön 74, arxa 21 əvvəlki frame-lər və sağ 95 frame exact. Source and shared blob identity protected. Sol/ön/arxa ayrıca actual engine playback da keçib.
- Fishing/chop hələ hamısında deyil; arxa pickup əvvəlki source materialının ayrıca auditini tələb edir; qutu gameplay və visible grip deyil.

## 2. İlkin skelet draft zəifliyi
Single-view duplicate directional lineage metadata daşıyırdı; `skeleton.rename_bone/chain` onu real group member sayıb yenidən rig yaratmağı məcbur edirdi. Yalnız həqiqətən reciprocal member olduqda linkedSet tələb edilir. Detached draft öz sümük/chain ID-sini təhlükəsiz dəyişə bilir, source group unchanged, directionSet lineage saxlanılır, linked export hələ alias üçün qadağandır. Native 4-view archive üzrə source, bütün frame/layer render, Undo/Redo, portable exact.

## 3. Boot sole vs skeleton contact
Mövcud `quality.audit_animation` skeletal anchor ölçüsü pozulmadı. İxtiyari `contacts[].sole:{layerId,tolerance}` artıq açıq bağlanan çəkmə qatının görünən ən aşağı piksel sırasının centroid-ini native anchor ilə ölçür və müəllifin world velocity trajectory vaxtını əlavə edir. Bütün intervalda ölçülmə mümkün deyilsə drift null; qarışıq, qismən alpha, mesh, örtülü, canvas kənarında qat naməlumdur; sole-occluded eyni rəngli cover də sayılır. Özbaşına support phase və fiziki təmas təyin edilmir.
- Native cardinal 64 Walk/Run: 16 mərhələ (joint hamısı <=0.5px), 12 sole ölçülə bildi <=0.5 px, 4 interval natamam; 45 measured /15 occluded sample.
- 53 pickup/putdown/fish native frame: 200 IK target residual max5.03e-15 px, 18 stationary foot interval, 7 tam 0px; 51 measured/55 occluded. Bu, eyni görünən hand/sole physical game doğrulaması deyil. Up pickup absent və fishing right-only ilkin mənbə.
- Native right controlled +2px raster offset, bone 0→0, sole 0→2px; source exact. EN1440/AZ390 read-only UI actual near boot measured 0px, rear boot unknown with visible reason, horizontal overflow 0–1px.
- Lean MCP text summary adds measured/not comparable count, exact records structuredContent.

## 4. Redaktə olunan Godot live IK ayrıca pilot
Əvvəlki 6 FK klip pilotunu əvəz etmir; real sağ native pickup/putdown/carry idle/walk 4 clip, 24 unique/occurrence. 16 Bone2D, 26 independent raster Sprite2D. Actual Godot4.8 non-headless X11/OpenGL 4.5 llvmpipe, 24/24 RGBA byte-exact 24576 pixels, 92 target test max2.70e-6px; 19 relative alignment max1.49e-7 rad. Live editable FK-input və target tracks, custom bounded GDScript solver; solved rotation baked deyil. +1px near target variant 23 native pixels and relative target variant 5, SpriteForge native probe exact; ayaqlar unchanged/restore exact; unreachable rejected. Python independent SHA/PNG, fresh ZIP import same proof. Runtime-only, editor @tool preview, arbitrary mesh/scale/limits/other directions, production exporter və reverse roundtrip deyil. [Sınaq və təkrar icra](../sample/human-cardinal-motion-pro/godot-ik/README.az.md).

## 5. Test nəticələri
53/53 related focus, 0 fail/skip. İlk frozen anatomy schema test əvvəlki hash-i gözləyirdi, yalnız yeni optional sole property çıxarılıb və legacy hash dəyişmədiyi sübut edildi; rerun bütün focus keçdi. Lean yoxlaması və frozen discovery əlavə 7/7 təkrar keçdi (eyni testlər). Native scripts, JSON evidence, actual engine proof source-only saxlanıb. Full new-branch regression/release real user acceptance qalıb; 0.5.0 provisional, no push/main/release. Texniki test ≠ premium art.
