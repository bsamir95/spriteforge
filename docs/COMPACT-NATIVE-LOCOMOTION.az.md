# Compact native insan — yerimə və qaçış

**Baza:** `405f7c301b3811299be9ab3b88bda347bae8214c`. Stage C-dəki 28px görünən hündürlüklü, 16px tile-a uyğun original compact master-in **surəti** üzərində iş. Məqsəd 4 istiqamətdə personajı həqiqətən animasiya etməkdir, yeni generator, avtomatik recolor və ya skelet sistemi yazmaq deyil.

## Faktiki native müəllif işi

- 32×32 canvas, eyni 1:1 pixelScale, palette, pivot, root/ground anchor [16,29]; 17 sümük, 16 editable raster lay, mövcud 4 FK/IK chain və direction-set. Baş, saç, üz, boyun eyni native klaster olaraq birlikdə hərəkət edir. Foreshortened frontal/arxa bud-baldır və side knee/elbow native cel-lərdə yenidən çəkilib. Eyni rig topologiyası/mövcud `skeleton.pose`, `timeline.frame`, `timeline.cel`, `draw.stroke`, `workflow.batch` və `timeline.clip` istifadə olunub.
- **Walk:** 8 faza × 4 istiqamət, contact / weight / pass / toe-off, qarşılıqlı qol və ayaq. 90/110ms dəyişən vaxt, dövr 800ms; 20px/s nominal dünya sürəti. Dəstək ayağı projected world track boyunca 2px addımlarla gedir, swing diz qabağa əyilir. Baş bob-u 0/+1/0/−1px. Bir detached side boot namizədi reject edildi və ayrıca toe-off shin klasteri yenidən çəkildi.
- **Run:** 6 faza × 4 istiqamət, contact / compression / flight, əks ayaq üçün təkrar; 65/60/65ms, dövr 380ms (GIF centisecond quantization 400ms). Nominal 48px/s; side daha uzun stride, qabağa 1px lean, əyilmiş qol, flight zamanı yığılan diz və hər iki boot visible support line-dan yuxarı. İkinci maksimal split namizədi tuck/recovery silueti ilə dəyişdirildi. 4 istiqamətli actual run sprite clip-i var, bu baza engine scene-də cardinal run controls yoxdur.
- Hər yeni kadrda 16 isolated layer exact və native kompozit exact. 56/56 dörd qonşulu connected silhouette, yalnız alpha 0/255, canvas clipping yoxdur. Uzaq əl side walk görünüşünün 2 kadrında tam örtülür; həmin layer-də müəllif çəkdiyi əl pikselləri mövcuddur, buna görə itən əza deyil. Çəkmələrin hər biri bütün kadrda qismən və ya tam görünür. Baş/üz/boyun klasterlərində recolor yoxdur.
- Ümumi 4 neutral + 32 walk + 24 run = **60 actual kadr / 12 klip**. Original compact 4 neutral, əvvəlki 36 native original və 11 iri adult master arxivləri dəyişməzdir; default change yoxdur. Portable project və SDK re-open 60/60 exact, Godot/Phaser atlas rect və frame müddətləri exact.

## Həqiqi oyun mühərriki və dünya hərəkəti

- Actual Godot 4.8 `AnimatedSprite2D` və Phaser 4 playback: **12/12 klip, 60/60 frame occurrence**; bunun içində bütün walk və run native klipləri.
- Willow Market, mövcud Scene Editor, 384×320, 120 editable terrain cells / 12 prop, original terrain/props/style dəqiq qalıb. 4 istiqamətli actual Godot və Phaser scene walk/idle, 20px/s ölçülən fixed-step sürət, hər istiqamətdə 8/8 observed walk frame, real quyu collision. Anchor [16,29] explicit authored. Göstərilən scene-də import edilmiş flattened playback copy istifadə olunub; ayrıca native project editable qalır.
- Nominal world-speed ilə visible native sole projected max drift: walk 0.80px, run 0.12px (yalnız authored trajectory). Actual Phaser walk fixed-step frame-onset samples ilə yoxlamada bütün 8 istiqamət/ayaq cütü üçün **12 tam support window**, max sampled visible contact drift **0.84px**. Bu sampled onset ölçüsüdür, frame-lər arasındakı bütün fasilələrdə “0 sliding” iddiası deyil.
- Bu bazada Scene Editor 4 istiqamət + `runSpeed` sorğusunu açıq rədd edir: `Run requires eight directions, an explicit walk speed and a faster run speed`. `proof/scene/run-unsupported.txt` real xəta. Buna görə cardinal **run scene physics test edilməyib**; run generic actual engine playback və atlas verified, scene movement yalnız walk. Runtime cardinal run işi ayrıca scope-dur.

## Bədii qərar və visual proof

- [Slynyrd Walk Cycle](https://www.slynyrd.com/blog/2024/5/24/pixelblog-50-human-walk-cycle), [Top Down Character Animation](https://www.slynyrd.com/blog/2025/3/24/pixelblog-55-top-down-character-animation), [Top Down Character Sprites](https://www.slynyrd.com/blog/2019/10/21/pixelblog-22-top-down-character-sprites) və [Saint11 Pixel Art Tutorials](https://saint11.art/blog/pixel-art-tutorials/) — anatomy, projection, contact, passing, variable timing və run bounce prinsipləri; heç bir reference pixeli köçürülməyib.
- Müstəqil final native 1×/4× bədii review: **walk 7.5/10**, **run 7.5/10**, yalnız compact locomotion scope. Run walk-dan oxunaqlı fərqlənir; frontal/arxa diz və çiyinlər hələ bir qədər march-like, side torso/neck rigid, bir run split pose jump-like görünür. Premium 8.5/reward yoxdur, köhnə master replacement yoxdur.
- `proof/walk-{1x,4x}.png`, `proof/run-{1x,4x}.png` (rows down/left/right/up); `proof/old-new-walk-{1x,4x}.png` (top əvvəlki 26px original, bottom new 28px compact native pixels; no resize 1×). `proof/{down,left,right,up}-{walk,run}-{1x,4x}.gif` actual native SpriteForge export. `proof/scene/scene-native-preview.png` actual native map preview; `phaser-viewport.png` və ayrı direction framebuffer PNG-ləri real engine.
- `proof/compact-locomotion-editable.spriteforge` native asset project. `proof/proof.json`: source checks, member IDs, frame-native metrics, role occupancy/contacts. `proof/python-proof.json`: optional OpenCV independent 56 PNG/8 actual GIF timing, binary alpha, connectivity. `proof/scene/actual-visible-contact.json`: actual Phaser world support samples. Native drawing actual application core + SDK/engine verified; bu mərhələdə editor-da manual mouse drawing ayrıca test edilməyib.

## Replay

```sh
SF_COMPACT_GAIT_RUNTIME=/tmp/sf-compact-gait-runtime node sample/compact-native-locomotion/replay.mjs
python3 sample/compact-native-locomotion/verify-native.py
CHROMIUM=/tmp/chromium node sample/character-native-interaction-pro/runtime/run-phaser.mjs /tmp/sf-compact-gait-runtime/phaser.zip /tmp/sf-compact-gait-runtime/phaser
SF_PLAYER_WALK_SPEED=20 SF_PLAYER_WALK_PROJECTION_Y=1 SF_PLAYER_AUTHORED_ANCHOR=1 node sample/character-animation-original-pro/scene/prepare.mjs . /tmp/sf-compact-gait-runtime/directional.zip /tmp/sf-compact-gait-scene
CHROMIUM=/tmp/chromium node sample/character-animation-original-pro/scene/check-phaser.mjs . /tmp/sf-compact-gait-scene
```

Godot generic pack-i scratch `pack/` qovluğuna çıxar, `generic-proof.json` və mövcud `verify-clips.gd` verifier işlə. Godot scene ZIP-ni scratch layihəyə çıxar, mövcud `verify-scene.gd` ilə actual headless physics check. Actual logs `proof/` və `proof/scene/`-də. Python üçün Pillow/NumPy/OpenCV optional Python mühiti. Fokus reqressiya: ilkin parallel `proof/focus-regression.txt` 21/22, bir Python phase `ETIMEDOUT` (yüklənmiş mühit); eyni test tək serial təkrar `proof/focus-python-phase-rerun.txt` 1/1 PASS. Beləliklə 22/22 fərqli konkret test üçün keçən sübut var, amma ilkin paralel run timeout-u gizlədilmir.  Source-only pilot; runtime alət, versiya və main/release dəyişmir.
