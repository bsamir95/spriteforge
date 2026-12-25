# Human Natural Anatomy — yeni native bədən pilotu

**Məqsəd (25 dekabr):** Samir əvvəlki personajın baş, boyun və ayaqlarının forması ilə bağlı əyrilik, xəstə duruş təəssüratı bildirdi. Əvvəlki 350 native kadrın işləməsi və 999 testin keçməsi bu estetik qüsuru aradan qaldırmır. Yeni ayrı **`work/human-art-rebuild-pro`** branch, baza `2b68d69e`; köhnə character/clip-lər dəyişdirilmir.

## Faktiki iş

- 32×32 native, 16px tile ilə müqayisə olunan 2×2 footprint. 26px görünən neytral fiqur, ön/arxa eni 17px, yanlarda 11px. Eyni `[16,29]` ground anchor və `[16,16]` pivot; böyüdülmüş PNG rəsmi deyil, 1:1 pixel cluster. Yeni bədən əvvəlinin numeric resize-ı və recolor-u deyil.
- Əl ilə yazılmış original native pixel run-ları: yumru kəllə, iki ayrı ön göz, yan burun/çənə, saç və boyun layları; baş üstə əyilmir, boyun uzun nazik çubuq kimi dayanmır. Boyun/çiyin birləşməsini yüksəltmək və çənəni qısaltmaq, omba/ayaq həcmi, qısa enli çəkmələr və ayrı qol silueti əsas vizual dəyişiklikdir. Yumşaq işıqlı simmetrik body üçün sol yandan sağın pixel-mirror-u, ayrıca 4 native view. İlk neutral namizədin uzun boynu və tək oxunan gözü rədd olundu; yenidən qurulub sonra motion-a keçildi.
- 16 redaktə olunan raster lay: torso, boyun, baş, saç, hər iki bud/baldır/çəkmə, üst qol/said/əl. 17 müəllif bone və 4 chain; hər kadrın joint mövqeyi ayrıca. 4 neytral + 32 yeriş kadrı (dörd istiqamətdə 8 faza), hər kadr native fırça və cel override ilə çəkilib. Mövcud `asset.create`, `layer.create`, `draw.stroke`, `skeleton.add_bone/add_chain/bind_layer/pose`, `timeline.frame/cel/clip` və `character.create_direction_set` işlədilib. Yeni generator, runtime API və ML model yoxdur. Author edilmiş FK translation + cel override-lar formanın perspektiv dəyişməsini qoruyur, rigid avtomatik skelet retarget deyil.
- 83ms kadr, 24px/s native dünya sürəti. `contact/down/passing/swing` dörd faza və əks ayağın dörd fazası. Yanlarda qarşılıqlı qol yellənməsi və fərqli daban/təmastan çıxma; ön/arxada addımda sole-ların Y-depth fərqi. Hər iki ön/arxa çəkmə minimum 16 görünən pixel, yan passing fazasında far-boot qismən örtülü (minimum 3 pixel). Bu sonuncu normal perspektiv occlusion-dur, ayağın bütövlükdə itməsi deyil. İlk kontur sınaqlarında ön/arxa çəkmənin 4 pixel-ə qədər örtülməsi rədd edildi, yeni authored fazalarda 16 minimumdur.

İstinadlar (yalnız iş metodunun analizi, heç bir pixel/art köçürülməyib): [Slynyrd 22 — 4 view, tile və sadə bədən](https://www.slynyrd.com/blog/2019/10/21/pixelblog-22-top-down-character-sprites), [Slynyrd 50 — 8 faza](https://www.slynyrd.com/blog/2024/5/24/pixelblog-50-human-walk-cycle), [Slynyrd 55 — top-down turntable, həcmlər](https://www.slynyrd.com/blog/2025/3/24/pixelblog-55-top-down-character-animation).

## Dəlil və məhdudiyyət

- Engine native expected map ilə faktiki SpriteForge canvas RGBA **36/36 exact**. Portable açılışı və ayrıca SDK import/render **36/36 exact**. 16 lay/17 bone/4 chain × 4 view. 36 kadrın hər biri native 32×32, alpha 0/255, kəsilmə/margin pozuntusu yox, tək 4-connected siluet. 4×9 frame hər view-də fərqli PNG. Independent Python `verify-native.py` ayrıca faktiki disk PNG hash və piksel ölçülərini təsdiqləyib; ML təlimi yoxdur.
- 8 dəstək intervalı × 3 sample: müəllif sole yolu və görünən son boot sırasının world centroid drift maksimum **0.016px**, 24px/s, 83ms. Sole görünməsi 3/3 və minimum 3 bottom pixel. Bu hesabi authored-support seçiminin sübutudur; bütöv animasiyaya real fiziki contact acceptance verilmir.
- `verify-editable.mjs` ayrı neutral sağ duplicate: əlin `near-grasp` hədəfi `[16,21]`-ə dəyişdirildi, hesablanmış qalıq 0, faktiki PNG dəyişdi, bir Undo/Redo exact və köhnə source toxunulmadı. Bu yalnız neutral sağ editable IK sınağıdır; bütün action reuse iddiası deyil.
- Əvvəlki `SpriteForge-Chop-Expanded-Native-Pack.zip` SHA256 `83598ed52694280fe00cc109018b6aebf87f49a3f1f7a0565ef69bd0be172115` ayrıca read-only import. Köhnə bütün **350/350** native render hash, **60** clip və project metadata dəyişməyib. İki layihə bir-birinə qarışdırılmayıb.
- Godot4.8 real `AnimatedSprite2D` və Phaser4 actual clip playback: **8/8 klip, 36/36 kadr** hər mühərrikdə, PNG və müddət exact. Scene Editor-a ayrıca flattened directional playback copy ilə existing Willow Market 384×320, 120 native TileMapLayer hüceyrə, 12 prop. Godot və Phaser eyni 4 istiqamətdə 8/8 animasiya mövqeyi, 24px/s, walk→idle; real quyu collision stop y≈193. Phaser actual frame capture-da bütün opaque character pixel-lər exact, köhnə terrain/props/style dəyişməz; screenshot-lar `proof/scene/`-dədir. Editable project ayrıca saxlanıb. Yeni fəsil, generator, action və gameplay mexanikası bunun tərkibində deyil.
- Estetik baxış: independent reviewer 1×/3× native before/after-ı müqayisə etdi; boyun/baş alignment, ön ayaqların görünməsi, yan addımda həcmlər və qarşılıqlı qol hərəkəti əvvəlkindən aydın. Ön/arxada yüksək addım və kvadrat çiyin/qol forması hələ daha rahat casual yerimə deyil. Əldə olunan **brisk, stylized** walk ayrıca pilot kimi saxlanır. Premium 8.5 iddia edilmir, əsas old character replacement edilməyib. User bədii qəbulundan əvvəl digər 60 köhnə klip yeniyə keçirilməyəcək.

## Təkrar icra

```sh
node sample/human-natural-anatomy-pro/replay.mjs /path/to/SpriteForge-Chop-Expanded-Native-Pack.zip sample/human-natural-anatomy-pro/proof
python3 sample/human-natural-anatomy-pro/verify-native.py sample/human-natural-anatomy-pro/proof
node sample/human-natural-anatomy-pro/verify-editable.mjs sample/human-natural-anatomy-pro/proof/natural-human-editable.spriteforge sample/human-natural-anatomy-pro/proof/proof.json sample/human-natural-anatomy-pro/proof/editable-proof.json
CHROMIUM=/tmp/chromium node sample/character-native-interaction-pro/runtime/run-phaser.mjs sample/human-natural-anatomy-pro/proof/phaser.zip sample/human-natural-anatomy-pro/proof/phaser-runtime
SF_PLAYER_WALK_SPEED=24 SF_PLAYER_WALK_PROJECTION_Y=1 SF_PLAYER_AUTHORED_ANCHOR=1 node sample/character-animation-original-pro/scene/prepare.mjs . sample/human-natural-anatomy-pro/proof/natural-human-directional.zip /tmp/sf-natural-human-scene
CHROMIUM=/tmp/chromium node sample/character-animation-original-pro/scene/check-phaser.mjs . /tmp/sf-natural-human-scene
```

Godot generic pack `godot.zip`-i `pack/`-a çıxarın, `proof/generic-proof.json`-u layihə kökünə qoyun, mövcud `sample/character-animation-original-pro/scene/verify-clips.gd` verifier ilə import+script işə salın. Scene pack üçün eyni qovluğun `verify-scene.gd` verifier-i. Actual loglar `proof/godot-runtime.txt` və `proof/scene/godot-runtime.txt`. Preview GIF-in centisecond zaman kvantlaşması PNG+JSON duration sübutu deyil; runtime 83ms metadata exact.

Source-only nümunə: runtime paketinə yeni generator/model əlavə edilmir. GitHub push/main/release yoxdur.

Mövcud skeleton/body-profile/direction-set/scene-custom-player-motion/skeleton-portable-validation fokus: **16/16 keçdi, 0 fail/skip** (`proof/focus-regression.txt`). Bu branch yalnız source-only bədii pilot və sübutlardır; son tam 999/999 ayrıca integration branch-ına aiddir.
