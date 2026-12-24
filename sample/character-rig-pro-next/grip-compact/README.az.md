# 1×1 native 16×16 — iki əllə yeşik qaldırma

32×32 pilotun eyni **məna səviyyəli** hərəkəti ayrı native 16×16 kompakt skeletə tətbiq edilir. 32px bədən və yeşik kiçildilməyib. Native 5×4 taxta yeşik, 4px əllərarası tutma, bir native px qaldırma. 4 timeline fazası (tutma, qaldırılmış, saxlama, endirmə), 1000ms. Kompaktın öz qol sümük ölçüləri 1+2px; 2 real IK chain, 16 unchanged bone, 17 binding. Fiziki sol əl absolute target və sağ əl [-4,0] relative IK target. İlkin dirsək xaricə açılan IK variantında qaldırılmış pozada 1 ayrılmış native piksel yarandı, rədd edildi. Final inward bend həlli 4-connected; body cel override yoxdur. İlk 5 Idle/Walk kadrında yeşik gizli, RGBA exact.

- `node replay.mjs` actual sprite/IK/native art/ixrac.
- `node independent-check.mjs`: 4 actual kadr, 8/8 görünən palm–crate layer-owner təması, projected arm length drift4.44e−16, grip max1.776e−15, 10 sabit joint exact, source8 original structurally exact (only import projectId changes), əvvəlki duplicate5 composite exact, 0 yeni edge və qopmuş piksel.
- `python presentation.py`: native PNG, actual GIF (3 consecutive distinct images, 1000ms; hold eyni şəkil, timeline 4 kadr), skelet diaqnostik overlay.
- `crate-grip.spriteforge`, `crate-grip-sheet.zip`, `crate-grip-godot.zip`: actual output.
- `crate-grip-proof.json`, `independent-proof.json`: real yoxlama.

Əsas məhdudiyyət: 16px-də yeşik yalnız 9–11 görünən piksel, cəmi 1px qaldırma fərqi. Görünüş sadədir; premium animasiya və avtomatik retarget iddiası yoxdur. Bu, ön istiqamətli bel-səviyyəli native IK proof; yerdən qaldırma deyil. Mənbə 16×16 və 32×32 grip əvvəlki kimi qorunur.
