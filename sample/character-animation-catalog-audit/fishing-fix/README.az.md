# Fishing line — konkret native rotasiya qırılmasının düzəlişi

Cari generatorun 32×32 local fishing line cels əvvəlcə 8-connected idi, lakin rig-in nearest-neighbor inverse rotation rasterləşməsi görünən sapda pixel boşluqları yaradırdı. 108 ilkin sample (3 preset) 21 visible qopma, **0 line occlusion**; `../visual-legacy/fishing-line-proof.json`.

Düzəliş yalnız author pose üçün minimal native line texel-ləri əlavə edir: actual isolated rod+line union-un 8-connectivity-si, exact renderer mapping, qorunan palette/bobber/rod/grip/rig bind. Yeni edge və yarımçıq düzəliş rədd edilir. Post-retarget hook yalnız yeni generatorun 32px bodyShape asset-lərində; user-in köhnə/custom asset-i və ümumi render/core raster dəyişmir. Sərbəst gələcək rotasiya və 64px retarget universal zəmanətli deyil.

Actual archived master müqayisəsi, 4 preset×4 directions×9 active sample =144:
- visible qopma 26→0; isolated rod+line union split 32→3 (bədənlə bağlı görünən, hələ isolated union split).
- 32 line cels dəyişdi, cəmi 34 yeni native lokal texel. Köhnə lokal pixel silinməsi/recolor 0, yeni edge 0, pisləşmə 0.
- 3296 timeline frame state (Fishing line pixels xaric) exact; bütün əvvəlki layers, skeleton bones/chains, timing, event unchanged. 
- Scale2 representative farmer 64×64 36 sample: rod+line union split0, visible whole split0. Bütün retarget ölçüləri test edilməyib.

`node export.mjs` actual after-fix farmer right fish-reel index131 və orc down fish-cast index125; hər birinin əvvəlki/sonrakı PNG, editable project, bütün 37 klip həmin view üçün Godot/Phaser ZIP. `runtime-proof.json` source/after hash. `comparison-4x.png` yuxarı əvvəlki, aşağı düzəldilmiş actual art. Runtime playback root QA ayrıca. `../visual-legacy/fishing-regression-proof.json` bütün4 published preset archive müqayisəsi.

Qalan 3 isolated union split və KO/death edge kontaktı, 37 klipin bədii keyfiyyət problemi bu lokal dəyişikliklə avtomatik həll edilməyib.
