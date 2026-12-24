# Personaj anatomiyası və yerimə — V3 (24 dekabr 2026)

## Məqsəd və qəbul vəziyyəti

Kritik vizual audit (bf31ba1) ayaq anatomiyası, qolların gövdədən ayrılması, yan şlyapa/saç uyğunluğu və suvarma qabının çantanı örtməsi problemlərini üzə çıxardı. Bu mərhələ həmin **bir 32×32 orijinal personajın** keyfiyyətini artırır; yeni klip, şablon generatoru və ya generativ AI əlavə etmir. V2 orijinal, rig və audit toxunulmazdır. İş yeni `work/character-anatomy-walk-pro` branch-indədir, main, release və remote push yoxdur.

Bədii qiymət subyektiv: V2 5.7/10 → V3 neytral 7.5, yerimə 7.8, suvarma 7.5. Premium 8.5 hədəfi **təsdiqlənməyib**. Duruşda bir qədər sərtlik və yan ayaq dərinliyində sadəlik qalır. Qab əyilir, lakin su axını effekti yoxdur. Bu, bütün personajlar üzrə avtomatik anatomik həll deyil.

## 1–2. Native neytral duruş və istiqamətlər (7fc666c, 1dadaee)

Dörd unikal 32×32 native görünüş, 18 ayrı redaktə olunan lay. Daha qısa tunic, anatomik bud/baldır/çəkmə, bədənə yaxın qollar. Sağ/sol Face/Hair/Hood tam güzgü piksel uyğunluğu. Ön/arxa görünən bud 0→16, hər boot 15→17, yan bud 0→8/7, hər yan boot 19 görünən piksel. V2 native composite və hər bir lay eyni. Yeni neytral source ayrıca arxivdədir; static default anchor [0.5,1], actual rig/scene köhnə müəllif anchor [0.5,29/32] saxlayır. Brauzer EN1440/AZ390: editable project import, 4-view manual constructor, 1 piksel manual frame edit, bir Undo, preview/caption, no overflow and no write after review; source unchanged.

## 3–4. Hərəkət və geyim (0c16a18)

Mövcud template yalnız rig/timeline strukturunu verir. Yeni rest pose və explicit projected FK; 12 limb layer cel per frame, 24 əlavə Water can cel (cəmi 1272), birbaşa SpriteForge SDK/Engine native pencil ops. Sabit sümük uzunluğu IK yox: burada proyeksiya və müəllif cel redaktəsi ilə görünən ayağın oxunaqlılığı prioritetdir; active IK sıfır, maxIK null, yeni keyfiyyət bununla şişirdilmir. 16 klip, 104 native kadr, əvvəlki klip hadisələri/müddətləri, 18 bağlı/redaktə olunan lay və [16,29] anchor saxlanır. V3 duplicate frame-də 1 piksel edit və bir Undo exact; project portable reopen 104 hash exact, 15 istifadə olunan rəng 18 rəngli locked palette daxilində, binary alpha, kənar kəsilmə yoxdur.

| Eyni real kadr ölçüsü | V2 | V3 |
|---|---:|---:|
| Ön/arxa Walk bir boot tam örtülüb | 3/16 | 0/16 |
| Hər iki bud görünmür | 82/104 | 0/104 |
| Ön Water çanta tam örtülüb | 3/6 | 0/6 |
| 4-neighbor ayrı qruplu kadr | 2/104 | 0/104 |
| Görünən boot minimumu Walk down/up | 11/16 | 32/32 |
| Görünən boot minimumu Walk right/left | 15/13 | 27/27 |

Water can yalnız 24 Water kadrında, hər birində 34 görünən piksel, digər 80-də 0. Çanta hər suvarma kadrında görünür; ön/yan minimum24, arxa27. Qabın spoutu continuous native contour, əl handle-ın önündə; rəng üçün yeni RGB əlavə edilməyib. Terracotta variant bütün 104 frame-də 2664 kompozit piksel dəyişir, 520 layer-frame dəqiq palette map, 1352 digər layer-frame eyni. Bu eyni klip daxilində rəng dəyişməsi deyil. Etiketli müqayisələr `qa/` altında.

Walk 24px/s, Run 30.769px/s dəyişməyib. Axial 3 kadr, yan 4 kadr müəllif planted Walk ranges. Hesabi solved FK joint drift ≤1.8e−15; görünən sole bottom row centroid hesabi maksimum 0.44px. Actual Phaser sample-da 0.6px maksimum (60Hz/Raf sampling və native raster quantization). Bu, subframe və bütün daban konturu lock iddiası deyil; dəqiq faza başlanğıc ölçüsüdür. Gedişin sərtliyi ayrı bədii meyar olaraq qalır.

## 5. Reusable diaqnostika (35a87bc)

Yeni tool əlavə edilmədi: `quality.audit_animation` optional `anatomy` seçimi. Reviewer adlandırılmış laylar, istiqamət/klip və minimum görünən lay/piksel sayı seçir. Exact native opaque normal layer ownership: hidden/empty-source/placed-empty/occluded/partly-occluded/visible. Partial alpha və non-normal blend-də abstain; eyni clip daxilində exact-shape A-B-A rəng reversal candidate və kiçik 4/8 connected fragment candidate. Təbii overlap, intentional flash və ümumi art keyfiyyəti barədə avtomatik hökm yoxdur, görünüş istiqamətinin məzmunu semantik infer edilmir. 16 megapixel layer work limit, 24 bounded evidence, lean MCP summary. V2 real 104 kritik audit eyni; V3 eyni profile 104, 0 abstain və konkret əvvəlki qüsurlarda 0. Native artwork istifadəçi özü seçir.

GUI mövcud Animation quality audit dialog-da optional checkbox, iki common unique lay, explicit min 1/2. EN1440/AZ390 real test, default request untouched, linked strict V2 3/32, down 1/8, min1 0/8, no project write/overflow/errors. SDK/CLI/REST/compact lean MCP parity; actual V3 native directional ZIP 104 frames/16 clips PNG+metadata exact, source unchanged. Registry 369 full, 19 compact; 8 explicit optional input additions (7 öncəki scene + cari anatomy) saxlanıb. Tarixi e9f24c2 oracle dəyişməyib; test optional sahələri çıxardıqda bütün əvvəlki schema hash-ləri exact, current full bytes 900016 vs 897986 (+2030 bytes), compact contract unchanged. No universal latency claim.

## 6. Actual oyun runtime

Willow Market orijinal 384×320 scene nüsxəsi: 120 native terrain cells, 12 prop, project style və PNG exact. 48 Idle/Walk frame engine export exact. Godot4.8 headless actual 8/8 positions hər dörd facing, 23.99963px/s, y192.9985 quyu collision, native terrain layer + Y-sort. Phaser actual keyboard all 4×8 Walk, 24px/s, Idle transition, native actor opaque RGBA match, quyu y193; actual framebuffer screenshot. Scene adapter Run/Water gameplay mexanikasını əlavə etmir. Generic **actual Godot** AnimatedSprite2D 16 klip/104 frame (Idle/Walk/Run/Water), same durations/loops/event metadata; generic Phaser package atlas/metadata exact, generic Phaser real Water gameplay deyil. Son Water revision only non-scene clip; bütün final Godot71/Phaser70 scene ZIP entry byte-equal olan actual runtime sınaq nüsxəsi ilə. Godot əvvəlcə user data/log qovluğu yaratmaq üçün environment warning verdi, bütün physics assertions keçdi; generic test XDG temp data ilə təmiz işləyib. Unity yoxlanmayıb.

Replay:
```sh
node sample/character-anatomy-walk-pro/art/worker-art-v3.mjs
node sample/character-anatomy-walk-pro/motion/replay.mjs
node sample/character-anatomy-walk-pro/motion/review.mjs
node sample/character-anatomy-walk-pro/motion/apparel-variant-proof.mjs
node sample/character-anatomy-walk-pro/qa/neutral-check.mjs
node sample/character-anatomy-walk-pro/qa/visibility-review.mjs sample/character-anatomy-walk-pro/motion /tmp/v3-visibility
node sample/character-anatomy-walk-pro/qa/transport-check.mjs
SF_PLAYER_WALK_SPEED=24 SF_PLAYER_AUTHORED_ANCHOR=1 node sample/character-animation-original-pro/scene/prepare.mjs . sample/character-anatomy-walk-pro/motion/worker-directional.zip /tmp/v3-scene
CHROMIUM=/tmp/chromium node sample/character-animation-original-pro/scene/check-phaser.mjs . /tmp/v3-scene
node sample/character-anatomy-walk-pro/qa/sole-contact-review.mjs /tmp/v3-visibility/audit.json /tmp/v3-scene/phaser-proof.json /tmp/sole.json
```
İxrac pack-i və Godot generic/scene harness-i əvvəlki `sample/character-animation-original-pro/scene/README.az.md` üzrə təkrarlanır. Dondurulmuş native layihələri dəyişmədən yoxlamaq üçün əvvəlcə yalnız review, transport və export script-lərini işə sal. `replay` yeni random asset ID yarada bilər; texniki piksel nəticəsi yoxlanır.

### Yekun regresiya (24 dekabr 2026)

`SPRITEFORGE_TILESET_ROUTE_CHECK=1 CHROMIUM=/tmp/chromium node --test --test-concurrency=3 tests/*.test.js`: **739/739 keçdi, 0 fail, 0 skip**; 302.061 saniyə. Bu, actual working tree-də bütün Node dəstidir, optional Tileset browser route included. Əlavə actual EN1440/AZ390 constructor və anatomy browser harness-ləri, final V3 directional actual transport, Godot/Phaser engine və manual review yuxarıda ayrıca qeyd olunub. Raw test log: `sample/character-anatomy-walk-pro/evidence/full-regression.txt`. Bütün 6 konkret tapşırıq icra olundu; premium vizual qəbul ayrıca hələ açıqdır.
