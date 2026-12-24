# SpriteForge — tile-relative balanslı bədən bazaları

Samir V5 vizualını rədd etdi: ayaqlar anormal uzun idi. Məqsəd bir fermeri kor-koranə dəyişmək yox, hər ölçüdə bütöv bədən nisbəti və sonra çoxlu personaj variasiyası/animasiya qurmaqdır. Reference [Slynyrd55](https://www.slynyrd.com/blog/2025/3/24/pixelblog-55-top-down-character-animation), [Slynyrd22](https://www.slynyrd.com/blog/2019/10/21/pixelblog-22-top-down-character-sprites) oxundu. Referansdakı hazırlıq axını (çılpaq forma deyil, rəngli, qeyri-cinsi bədən sxemi → orientasiya müqayisəsi → hərəkət → geyim), siluet/appendage consistency və native tile footprint əsasdır. Mülkiyyətli nümunə pixeli götürülməyib. V5 yalnız rədd edilmiş tarixçə saxlanılır; V4 və bütün əvvəlki branch-lər qorunur.

## 1. Native bazalar (ilk vizual prototip)

16px world tile pilotu; tile vahidi dəyişəndə yeni native art profili lazımdır. Bunlar nə universal humanoid proporsiyası, nə də detallı hazır oyun personajıdır.

| Profil | Canvas | Üslub |
|---|---|---|
| compact-1x1 | 16×16 | Yığcam, kiçik bədən |
| adult-1x2 | 16×32 | Yetkin, dar şəffaf cell |
| adult-2x2 | 32×32 | Enli bədən |
| lean-2x2 | 32×32 | Eyni cell-də arıq bədən |

Bir parametrli `native-design.mjs` recipe hər profile `head/torso/leg/arm` native dimensions, tileUnits, anchor, explicit per-view joints və palette. Orijinal row/cluster çəkimi, eyni primitive və layer role; piksel böyütmə və 1x1-i vertikal dartmaq yoxdur. 4 profiles ×4 directions ×2 neutral modes =32 native source renders, 16 component layer hər biri (512 mənbə layı); source+linked actual 64/64 composite RGBA exact, 8/8 sağ-sol mirror geometry, 32 source portable reopen exact. V6 neytral, round shoulder/torso taper, ayrı qol/əl, native ayaq həcmi. 8 turntables×2 scale; static orientation animation only, yerimə deyil. Sadə bədən formalarıdır; material/saç/işıq və perspektiv üzrə daha yüksək art refinement ayrıca, owner hələ vizual qəbul verməyib.

## 2. Reusable native rig contract

`profile-rig.mjs` `compileRig` explicit native dimensions, tile footprint, root/anchor, joint coordinates, unique role layer names validate: existing `asset.update`, `skeleton.add_bone`, `skeleton.bind_layer`, `workflow.batch` ilə 16 bone. Neytral source archive preview/restore ayrı layihəyə; 4 profile project, 8 mannequin/dressed rig each, 32 total. Actual rest composite PNG exact; source untouched; solved 16 joints/profile view actual explicit coordinates match; `character.create_direction_set` duplicates linked set 4 dirs; portable reopen exact. No unequal-size skeleton.reuse, no raster scale. Per-profile `.spriteforge` `rigs/` və `qa/native-rig-proof.json` actual groups. Whole-user library imported and mutated is not needed; profile projects isolated. Production core/schema dəyişməyib, artıq UI/MCP tools istifadə olunur.

Actual SDK/CLI/REST/compact lean MCP 4 profiles ×4 neutral PNG frames exact with matching native cell, anchor and JSON. Source unchanged (`qa/profile-export-proof.json`). Kağız üstündə width/height claim deyil. Rig dəyişiklikləri layer destruction etmir; variant yaratmaq üçün eyni semantic roles ilə yeni native art və fərqli joint data verilə bilər.

## 3. Motion recipe — Geometry acceptance ayrı

`motion-profile.mjs` explicit typed-in-practice profile joint coords, two-link exact segment lengths, bounded physical reach, contact and swing, head/arm/hip semantic pose; 4 frame kompakt, 8 frame digər profile, stride and speed profile-specific, axially projected world displacement explicitly recorded. Parameter geometry validation 6/6 tests; current final profile shapes rerun. Geometry fractional/native raster rounding risk; `.35` depth projection istifadə edən variant screen-space Y velocity də uyğun olmalıdır; single-speed existing engine proof üçün `depthScale:1` seçmək lazımdır. Bu scriptin həndəsi qəbul nəticəsi actual visual walk/engine approval deyil.

Replay native neutral and rig proof:
```sh
node sample/character-balanced-body-pro/replay.mjs
node sample/character-balanced-body-pro/check.mjs
node sample/character-balanced-body-pro/qa/native-rig-proof.mjs
node sample/character-balanced-body-pro/qa/profile-export-check.mjs
node --test sample/character-balanced-body-pro/qa/motion-profile-check.mjs
```
Dondurulmuş artifact-ləri dəyişmədən independent QA: `check.mjs`, `qa/native-rig-proof.mjs` (separate generated rigs), `qa/profile-export-check.mjs`, `motion-profile-check.mjs`. `replay` source asset IDs dəyişdirə bilər, yalnız ayrıca scratch clone-də işlət. Əsas qayda `docs/character-proportion-spec.md` section 6.

## 4. Neutral qəbul və ilkin native hərəkət sınağı

1×2 dar canvas əvvəl x0 toxunurdu; yalnız ön/arxa qollar 1px içə daşındı, yeni x1,w13, sağ/sol və digər profillər dəqiq. 28/32 əvvəlki PNG hash eyni, 4 hədəf PNG dəyişdi. Final source və 32 rig yenidən yaradılıb, portable reopen exact; 64/64 source+linked native render, 4 footprint SDK CLI REST MCP exact. 24 dekabr 15:45 Bakı: Samir bədən quruluşunu ilkin prototip kimi bəyəndi. Baza kimi saxlanacaq, yenidən V5 uzadılmış ayaqlara qayıtmayacağıq.

Mövcud native rig və semantic geometry ilə actual mannequin-only walk study: compact 4×4=16, hər digər profil 8×4=32 (cəmi 112 real PNG kadr), 4 ayrı editable `.spriteforge` project, bütün112 portable reopen hash exact. `depthScale:1`, profile motion screen speed 5px/s compact, 7.5px/s other at 100ms. Joint chain length exact; scope bu experimental stride, universal walk speed deyil. 112/112 visible no detached 8-connected component / missing boot layer; support sole centroid drift .5/.75/.75/.75px (contact start). Compact side 4 playback entry / 3 distinct raster pose, transparency gaps/rotation alias in some frames. 1×2 canvas edge touch 12/32→6/32 final. Bu **vizual qəbul olunmuş animasiya deyil**, native pose-specific cels və material art lazımdır. Generic actual Godot4.8 16 study clips /112 frames pixel-duration-loop exact; Phaser atlas/metadata exact, real Phaser gameplay hələ deyil. No Unity. Geometry test6/6. Bütün texniki nəticə saxlanıb; `motion-study/replay.mjs`, `motion-study/engine-prepare.mjs`, `evidence/engine/`.

Növbəti mərhələ owner təsdiqlədiyi native body base-dən pixel-safe per-frame limb clusters (əvvəl 1×2 və 2×2, kompakt 4 frame), after at least one real quality pilot, native variants with different hair/clothing/face; no unrelated tools. No main/push/release.
