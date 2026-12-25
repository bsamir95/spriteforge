# Ceyran · native 4 istiqamət

**İcra:** boş SDK layihəsi, paylaşılmış Rustwater 28-rəng palitrası, 48×48 canvas/32px dünya grid, 1:1 native piksel. 5 lay (kontakt kölgəsi, uzaq ayaq cütü, torso/yun, yaxın ayaq cütü, baş-boyun/buynuz/quyruq). Hər istiqamətdə 2 Idle və 8 Walk (110ms; 880ms dövrü); ayrı front/back həndəsəsi, left/right eyni heyvan anatomiyasından müstəqil native vuruşlar və fərqli dünya işığı. Hazır şəkli çevirməklə dört istiqamət imitasiya edilməyib; sol/sağ exact horizontal mirror deyil.

**Təlim deyil:** orijinal, əl ilə yazılmış native polygon/stroke resepti. Hazır xarici asset və ya generator yoxdur. Smithsonian dama gazelle səhifələri (nazik bədən, uzun dırnaqlı ayaqlar, qısa quyruq/buynuz), Slynyrd Motion Cycles (dörd ayaqlı yeriş), Bertram et al. *Linking Gait Dynamics to Mechanical Cost of Legged Locomotion* (dörd-beat və 25% phase qaydası) yalnız ümumi anatomiya/hərəkət prinsipləri kimi oxunub; onların şəkli təkrar edilməyib.

**İki bədii cəhd:** V1-in uzunsov gövdəsi həddən artıq düzbucaqlı, buynuzları antenna kimi, iki ayaq cütü 1×-də zəif ayrılırdı. V2 maili bel/haunch, əyri qalın buynuz, daha uzun stance stride, aşağı təbii kontakt kölgəsi, arxa rump/short tail və dörd fərqli axial projected hoof hündürlüyü verir. Side görünüş V2 daha oxunaqlıdır. Ön/arxa görünüş hələ bipedal/“qol” təsiri verir (uzaq ayaqlar kənarda ayrı görünür), ideal foreshortening və dörd ayaqlı real həcm həll olunmayıb. V2 texniki namizəd, premium qəbulu deyil; avtomatik bədii bal/mükafat yoxdur. V1 board/summary ayrıca saxlanılıb.

**Mövcud alət:** draw.stroke + workflow.batch, timeline.frame/clip, character.create_direction_set, export.asset GIF, character.export_direction_set PNG/JSON, project.export_file/import, render.preview. Final summary-da dəqiq çağırışlar/time. Bütün 40 native linked/reopened frame RGBA exact, hər istiqamətdə 8 unikal walk, Python 40/40 sheet cell exact, palitra/alpha və 8 GIF loop/timing exact. Python audit 160 elan edilmiş hoof center-dən 156-sında actual composite dark hoof rəngi təsdiqləyir, 4 side center oklüziyada; 3/4 planlı stance hər kadrda, projeksiya y-bazası exact, fiziki world-lock və IK art iddiası yoxdur.

**Rig:** ayrıca texniki topology probe-da 13 custom bone, 4 chain, 4 hədəf qəbul edildi. Bu, custom IK primitivi mümkün olduğunu göstərir; şəkillər bu rig-ə bağlanmayıb, quadruped gait retarget avtomatik deyil. Hazır insan FK/IK template-i istifadə edilməyib. Real SDK scene üzərində linklənmiş animated sprite-i NPC prop kimi yerləşdirmə cəhdi "Choose a static prop sprite up to 256×256" ilə rədd edildi. Workaround: 4-direction animal player slotu. Native 256×192 map preview və Godot/Phaser ixrac paketi var; hər paketin 40 frame, 4 direction və anchor [24,40] byte/metadata yoxlanıb. Həqiqi engine runtime işə salınmayıb. Animasiya NPC workflow, frontal/back anatomiyası və in-place ↔ world-speed calibrate açıqdır.

**Təkrar:**
```sh
node scripts/blank-asset-benchmark/gazelle-pilot.js sample/blank-asset-benchmark/gazelle
python scripts/blank-asset-benchmark/gazelle-audit.py sample/blank-asset-benchmark/gazelle
```
Pillow 13.0.0 sistem Python istifadə olunub (optional).
