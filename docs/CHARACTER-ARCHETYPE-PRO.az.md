# Native Character Archetypes Pro — 24 dekabr

Baza f44bd11 (work/character-appearance-eight-pro). Ayrı branch work/character-archetype-pro; əvvəlki 16×16/32×32 master-lər və rig saxlanılıb. Bu dəfə sadəcə palette swap deyil: original native 32×32 cəngavər, ork, qadın arxetipi. Məqsəd reusable layer/rig workflow sübutudur, universal automated generator deyil.

| Arxetip | Editable layers/view | Joint | Clip/frame | Müstəqil vizual qiymət |
|---|---:|---:|---:|---:|
| Cəngavər V2 | 31 (15 yeni zireh/equipment) | 16 | 16/72 | 8.4/10 |
| Ork V2 | 16, yeni native baş/gövdə/qol konturları | 16 | 16/72 | 7.8/10 |
| Qadın V2 | 20 (saç alternativləri, papaq, çanta) | 16 | 16/72 | 7.8/10 |

Hər üçü 8 istiqamət, 8 Idle + 64 Walk (100 ms/kadr), anchor [16,28], 10px/s yerimə, y projection .5. Skelet həqiqi 16 joint; source cadence/pozalar qorunub. Cəngavər 15 əlavə lay, tam dəbilqə/face/hair örtülməsi 72/72, fiziki sol qalxan grip 72/72, 63 görünən və 9 örtülü. V2 arxa qalxan: 27 target layer frames, 20 dəyişən composite, 45 dəyişməyən composite, 1008 digər armor layer-frame hashes exact. Ork yeni iri olive/skin klasterləri və yan profil, V2 bounds V1 daxilində. Qadın yeni native braid/bob, chestnut/copper/ash, tunic, bag və straw hat. 360 actual isolated module renders: saç/papaq minimum 1px native margin, çanta minimum7. 144 alternativ saç renderi, 72 papaq və 72 çanta toggle. V1 Hair edge səbəbindən real variant safety reject; qayda bypass edilmədi, saç top contour bounded düzəlişdən sonra eyni variant aləti işləyir.

## Faktiki QA
- 216/216 Idle/Walk frame occurrences, hər arxetip 8 view/16 clip; 536 lay (248+128+160), editable portable reopen all layer-frame RGBA exact. Flat ZIP roundtrip PNG/metadata exact. SDK, CLI, REST və lean MCP eyni native sheet. Source read-only. Hər master-də 4 əvvəlki ayaq-sərhəd təması; partial alpha 0, disconnected4/8 0. Sərhədə toxunma özlüyündə full out-of-canvas olmadığının sübutu deyil; art preflight əlavə out-of-bounds yaratmadı.
- Structural compare actual hair/clothes etc: hər üç arxetipin 72/72 frame-ində baseline-a qarşı alpha silhouette fərqi, 8/8 idle fərqli. Mean Walk IoU: knight .9139, orc .8995, woman .8584 (shape fərqi ölçüsü, art balı deyil).
- Qadın actual reviewed 2 variant (Copper Bob / Ash Braid + hat/bag, Dusk wardrobe rəng rampı) 16 yeni linked asset, 144 frame motion yoxlanıldı, 128 selected walk; bir atomic commit və Undo, portable reopen exact, source untouched, exclusive hair visibility. Riskli source boundary ilə eyni alpha exact; saç kənara toxunmur. UI matrix yaratılmayıb, layer-lər və mövcud tool istifadə olunur.
- 3 actual Chromium editor Animation Preview Board: hər bir 8 view, 8 frame seek və play, no writes/no JS errors. Hər 3 actual Godot 4.8/Phaser 4 Willow Market scene runtime: 8 istiqamət, walk/idle, collision, 120 terrain cells,12 props. Godot headless harness; Phaser keyboard və framebuffer. Generic export exact, generic playback təkrar işləndirilməyib. No full global suite (core dəyişməyib).
- Müstəqil bədii baxış: cəngavər V1 8.1 → V2 8.4 (real qalxan ön/arxa); ork 7.8 (daha oxunan üz, side torso/boot qalır); qadın 7.8 (arxa hair qövsü yaxşılaşdı, çanta/qol və ətək/boot ayrımı daha yaxşı ola bilər). Premium 8.5+ təsdiqlənməyib.

## Fayllar
sample/character-archetype-pro/{knight,orc,woman}: actual editable .spriteforge, native PNG, directional ZIP, GIF, proof, replay mjs. comparison/: 4 arxetipin x1/x4 müqayisəsi, actual 8×100ms GIF, structural proof. hair-variants/: reviewed project. qa/, browser/, scene/: actual entry point sübutu. Repro scripts presentation.py, structural-compare.py, hair-variants-check.mjs, board-browser.mjs, run-scene-proof.sh, qa/archetype-check.mjs.
V1 git checkpoints: 8971ef4 (knight/orc), e81fb65 (woman). Həqiqi native sprite art çəkilib, xarici şəkil və ya yeni template generatoru yoxdur. Dəyişikliklər ayrıca branch. GitHub push/main/release yoxdur.
