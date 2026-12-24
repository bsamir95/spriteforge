# Scene Native Field Pro — real torpaq əməliyyatları

Baza `7f44df0`, branch `work/scene-native-field-pro`. Məqsəd lokal native personaj animasiyasının sadəcə vizual klip olmadığını, oyunda həqiqi vəziyyət hadisəsi yaratdığını sübut etməkdir. Mövcud 366 kadr/56 klip actor source, terrain, əvvəlki daşıma və Run/Dig/Mine rejimləri qorunur.

## 1. Açıq opt-in, native alət və təmas

- `scene.player.field: {mode:'down-right', cells:[[x,y]], dugAssetId, wetAssetId}`, 1–64 unikal nominasiya; cari pilot bir təsdiqlənmiş [3,4] torpaq xanası. Konfiqurasiyada sıfırdan, UI-də birdən başlayan xanalar. Səkkiz actor view, authored integer anchor, explicit walk speed və Y projection tələb. Carry ilə birgə aktivləşmə bu mərhələdə qəsdən rədd olunur.
- Willow xəritəsinin linked 32px soil/grass atlasında hər actual map tile material və tam interior 3×3 yoxlanır; map edge, grass, transition, blocked, prop AABB/footprint və path alpha overlap rədd edilir. İki ayrı redaktə olunan 32×32 tile PNG; binary alpha, bare/dug/wet fərqli, hər nominated tile actual 4px fringe eyni. Runtime bu məhdudiyyətləri ayrıca yoxlayır. Universal yeni əkin texture generator deyil.
- Actual isolated layer owners composite-i pikselə qədər təkrar edir. Dig-in 14 native frame-ində iki palm/tool təması, Water-in 16 frame-ində near hand/can təması; Dig event yalnız blade/soil cue, üç ardıcıl wet flow frame actual spout/drop təması. Export field-dig/field-water alias-ları yalnız down/right views, əvvəlki all-direction Dig/Mine filter dəyişmir. No SFX.
- Native round edilmiş actor anchor-a bütün bottom contact pixel offset-ləri əlavə olunur. Down dig [8,3] [9,3] [10,3], water [10..13,1]; right dig [11..13,3], water [10..13,2]. Offset-ləri bir xana içində birləşməyən hədəf qəbul edilmir. E bare→dug yalnız `dig_ground`, R dug→wet yalnız `pour`; hər iki event index3. Target/facing/anchor action start-da latch; mövcud hərəkət+action, E+R eyni anda, yanlış state/target/unsupported facing və repeat rədd. Pose lock. State yalnız çalışan game session-da saxlanır, project/atlas mutasiya və persistence iddiası yoxdur. Separate field overlay base terrain-dən yuxarı, prop/actor-dan aşağı; eyni node texture dəyişir.
- Actual 384×320 Willow, 12 əvvəlki prop, cloth/palette exact. Bir native 32px base crop və existing pixel tools ilə 89/119 əməliyyat: 312/365 dəyişən piksel, 448 perimeter unchanged. İlk variant düz barlarla ağac kimi görünürdü (7.2/7.5), yenilənmiş qeyri-bərabər furrow və sakit clod: müstəqil dug7.5/wet7.8. Final PNG hashes f610acfc… və 1bc4b8b4…. 1× və nearest4× actual preview; no AI-generated image.
- Məqsəd qəsdən cell-based, bütün hədəf pikselinin patch-in fərdi daxili maskasında qalması məcburi deyil; real sınaq actor-u x107–109 yaxınlığında saxlayır ki, təmas vizual olaraq torpaq ilə üst-üstə düşsün. Future per-pixel interactive brush/multiple nominated variants open.

## 2. Yoxlama və geriyə uyğunluq
- Native editable project import/save/reopen, source unchanged; 8 invalid archives ayrıca rədd. 126 source actor asset metadata exact, 168 ordinary +30 actual field frames across both engine PNG/event/duration exact. Both generated manifests equal. Core test ayrıca 9 invalid scene-save variants no revision and source unchanged.
- Godot 4.8 native actual registered E/R Input action (OS keyboard deyil), fresh replay for each facing, 30 actual animation frame, each event exactly once index3 and state overlay texture full RGBA exact. Invalid/wrong state/lock cases, one overlay node, 14 malformed runtime manifest reject.
- Phaser 4 Chromium actual keyboard E/R, same 30 frames and event, 8 idle/state and 4 contact screenshots (4× crops only nearest). Full visible wet plot 1024/1024 pixels exact after moving away; static base unchanged. Shared validator 14 malformed input cases independently rejected. Native camera roundPixels false only field opt-in, retains actual 1:1 texels.
- Prior front and three-direction carry preview/Godot/Phaser exact previously frozen SHA, 384 accepted Godot legacy flag combos byte exact and 3712 same rejects; no-field legacy Phaser 265 generated files byte identical. Full MCP discovery only 7 existing descriptor fields +3675 bytes; compact lean original 19 tools unchanged.
- Scene Editor explicit field details and native art choices, 1-based coordinate input, selected-cell outline, preview validation; disable/reopen. UI is bounded manual configuration, no persistent farming inventory, arbitrary soil art generation, Plant/Harvest, multi-facing field or carry+field gameplay.
- No main/push/release.

## Təkrar icra
```sh
node sample/character-scene-field-pro/prepare.mjs /tmp/field
bash sample/character-scene-field-pro/run-godot.sh /tmp/field
node sample/character-scene-field-pro/check-phaser.mjs /tmp/field
node sample/character-scene-field-pro/check-portable.mjs /tmp/field/scene-field.spriteforge /tmp/field/portable.json
node sample/character-scene-field-pro/ui-field.mjs /tmp/field/scene-field.spriteforge /tmp/field/ui
node sample/character-scene-carry-pro/surface-parity.mjs /tmp/field/scene-field.spriteforge /tmp/field/parity field
node --test tests/scene-native-field.test.js
```

Növbəti yalnız yeni qərarla: Plant/Harvest native source clip + gameplay event, field/carry ümumi interaction state machine, selectable soil plot brush və art improvements; previous raw source untouched. 

Yekun sınaq: 762 əvvəlki testdən 761 keçdi, 0 uğursuz, 1 əvvəlki skip (520883.91 ms). Yeni `scene-native-field.test.js` ayrıca 1/1 keçdi (30707.87 ms). Cəmi 762 keçən test, 1 əvvəlki skip; iki ayrı real icra. Final Godot ZIP d91118406dcc9a6eb333a715ade70918dcd334b1a88be1cb569d98cbf9fcaaad, Phaser 8e333e0e049709b880d5dbf7dd1cc8cd7747968ce0ac4e10f1e66cbb696fb905 və editable portable ee7282b2e66d95f620dc188926b32a418c0046228613ad8e139e532637ebea51. Eyni portable-dan son SDK/CLI/REST/compact lean MCP exact, final Godot ixracı yenidən faktiki runtime yoxlanıb. EN1440/AZ390 faktiki UI preview/save/reopen/disable/exports, field düymələri >=44px və overlap yoxdur; mobil ilkin sıxlaşma düzəldildi. `f929470` əsas kod/sübut commit.
