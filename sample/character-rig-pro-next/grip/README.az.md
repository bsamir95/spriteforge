# Native 32×32 — iki əllə yeşik qaldırma, ön pilot

Bu sınaqda əvvəlki personajın Idle/Walk artı dəyişmir. Mövcud 16-joint rig-in ayrı ön duplicate-nə iki real 2-bone IK qol zənciri və bir native redaktə olunan yeşik layı əlavə olunur. Anatomik sol əl absolute IK target, sağ əl sol ələ görə [-8,0] relative IK target + align. Yeşik sol əl sümüyünə bağlanır; bilək bucağı hər authored pose-da üfüqi qalacaq şəkildə kompensasiya olunur. Əvvəlki 9 composite dəyişmir; yeşik bu kadrların hamısında gizlidir. Yeni altı kadrda **0 əlavə raster cel override**; qol pikselləri həqiqətən skelet tərəfindən pozlanır. Baş, gövdə, ayaq və root dəyişmir.

Bel səviyyəsində dayaqlı tutma → qaldırma → yuxarıda saxlama → endirmə. Bu, yerdən götürmə və ya fiziki yük/çömbəlmə simulyasiyası deyil. Maksimum 3 native px lift seçilib; 4px sınağında dirsəklər həddən artıq üfüqi görünürdü. Final pose-da qol silueti hələ sərt görünə bilər, ona görə texniki sübut premium art deyil. Ön istiqamət; səkkiz istiqamət və başqa bədən ölçüsü/outfit üçün bu klip avtomatik qəbul olunmur.

- `node replay.mjs`: SpriteForge actual IK, render, native art, export.
- `node independent-check.mjs`: actual 6 kadr, 12/12 görünən palm–crate təması (4-neighbor native layer ownership), continuous 2 grip error max 3.55e−15, projected 4 arm lengths max drift1.78e−15, 4-connected/no edge, original 8 member exact (yalnız import projectId dəyişir), duplicate 9 composite exact. 
- `python presentation.py`: actual native PNG, 1×/4× board və diaqnostik skeleton overlay. İkinci sıra Engine `skeleton.inspect_pose` nəticəsi; art layı deyil. Üfüqi qaldırma/saxlama eyni art olduğuna görə GIF-də 5 ayrı görüntü, total1000ms; timeline 6 kadr və hadisələr saxlanır.
- `crate-grip.spriteforge`: 17 editable layers, 16 bones/17 bindings/2 IK chains, isolated front asset. `crate-grip-sheet.zip` və `crate-grip-godot.zip` actual ixrac. Actual runtime ayrıca root QA.
- `crate-grip-proof.json`, `independent-proof.json`: audit.

İstehsalat core dəyişməyib; original project və əvvəlki bütün linked8 asset qorunur. Heç bir push/merge/release yoxdur.
