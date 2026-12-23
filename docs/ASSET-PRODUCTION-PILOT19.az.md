# Pilot 19 — Həcm, rəng uyğunlaşdırması və real oyun miqyası

## Əsas məqsəd

Rəssamın öz materialına nəzarəti, həmçinin oyundakı həqiqi miqyas və vizual uyğunluq. Əvvəlki material fırçası, maskalar, kontur reseptləri və terrain işləməyə davam edir.

### Material Relief

`material_relief.preview/apply`: əl ilə çəkilmiş eyni canvas ölçüsündə grayscale native hündürlük bələdçisi, verilən dəqiq material rəngləri, tünddən açığa palitra rampası və işıq istiqaməti. Mərkəzi fərqlər və istiqamətli 45° işığa görə N·L hesablanır, düz səthin cavabı çıxılır, rəng rampasında məhdud pillə dəyişdirilir. Mümkün qədər native 1 px klasterlər, təsadüfi səs-küy və blur yox.

- Düz bələdçi yeni tekstura yaratmır; sərhəddə uyğun qarşılıqlı nümunələr yoxdursa törəmə sıfır olur. Bələdçi şəffaf deşikləri və material sərhədindən sıçramır. Qatın yalnız seçilmiş görünən opaque exact baza rəngləri dəyişir; qorunan, örtülmüş, digər material və şəffaf piksellər, digər qatlar və guide saxlanır.
- Manual istiqamət və ya uyğun layihə işığı, manual ramp və ya style material rampı. Dərinlik/radius/pillə/deadzone məhdud parametrləri. Native 256px statik raster; grayscale guide eyni ölçüdə, hər piksel 0/255 alpha. Locked art palette dəyişdirilmir. Guide ayrıca editable native asset və ya gizli eyni-asset layer ola bilər; onun yaradılması üçün rəssam grayscale rəngləri seçməlidir. Normal map generatoru və avtomatik semantik material tanıma deyil.
- Preview read-only, before/after/changed mask exact PNG; Apply reviewed fingerprint/revision ilə bir Undo.

### Saxlanılan material maskasını yeniləmək

`material_masks.update_preview/apply`: cari binary canvas seçimini mövcud adlandırılmış maskaya reviewed dəyişiklik kimi tətbiq edir, əlavə/silinən/retained/blocked piksel saylarını və overlay göstərir; ID/name dəyişmir. `selection.paint_mask` mövcud fırçası ilə add/subtract. Qorunan köhnə membership maskada saxlanır, yeni qorunan piksel əlavə edilmir; aktivləşdirəndə cari qorunma çıxılır. Cari selection və digər maskalar/piksellər dəyişmir. Undo və arxiv bərpası.

### Portativ brush palette adaptation

`material_brush_preset.inspect_file` əvvəl mənbə .sfbrush.json formatı/checksum/native alpha yoxlayır, source RGB və base material rəngləri göstərir. `remap_preview/remap_import`: bütün istifadə olunan rənglər üçün explicit from→to mapping, o cümlədən dəyişməyən rənglər. Locked palette target rəngləri tam uyğun olmalıdır; duplicate/missing/unused mapping və köhnə fingerprint rədd edilir. Ştamp ölçüsü, şəffaflıq, müəllifin orijinal faylı/assetləri qorunur. Apply yeni editable source və preset yaradır; rəng uyğunlaşdırması optimallaşdırılmış avtomatik material transferi deyil. Core 272 rəng union limiti.

## Actual original native proof

- [Daş dibçək A/B](../sample/asset-production-pro/pilot19-planter/planter-before-after-3x.png): 40×38 native shape, ayrı grayscale raised leaf guide. Mask 221→218, üç piksel subtract, eyni ID. Depth 1,2,4,8 müqayisəsi: 2 ən sakit; ilkin daha səs-küylü guide 91 dəyişən piksel, sadələşdirilmiş 77 (47 işıq/30 kölgə). Digər rənglər/alpha/guide/Undo/portable reopen exact. Dizaynın hamısı manual native art; ümumi visual7.5/10, relief motivinin clarity ~6.9, 8.5 iddiası yoxdur.
- [Rəng fərqli ştampa uyğunlaşdırılır](../sample/asset-production-pro/pilot19-brush-remap/remap-comparison-4x.png): Pilot18 Quiet oak grain .sfbrush.json yeni muted timber palette-ə dəqiq üç rənglə mapping. Ştampda 12, paneldə 24 visible piksel dəyişdi; source file byte-exact, köhnə birbaşa import palette görə rədd edildi, reviewed import exact. Ancaq flat panel texniki nümunədir, premium art deyil.
- Dünya miqyası: böyük detailed 56×64 asma fənərdən ayrıca native 24×32 street fixture, sonra 16×22 wall lantern sıfırdan çəkildi. Reallaşdırılmış scene-də yalnız kiçik variant (görünən13×19) fasada uyğun; iri variant saxlanılır. 36×32 stacked crates görünən33×25; character 32×32 canvas/23×27 görünən, terrain32; cart76×60 eyni native piksel ölçüsü. [Native scale board](../sample/asset-production-pro/pilot19-world-props/world-scale-1x.png).
- [640×448 native gameplay scene](../sample/asset-production-pro/pilot19-gameplay-scale/scene-native.png): əvvəlki Pilot15 copy, üç redundant nonblocking decor yerinə cart, crates, mounted 16×22 lantern. Original .spriteforge və baseline scene unchanged, source terrain/player faylları byte-exact. 12 MB portable raw limit səbəbindən yalnız copy daxilində köhnə scene snapshot silinib; original Library backup toxunulmaz. Cart native depth anchor, crate contained 26px collider, lamp padded transparent mount/depth canvas, heç bir scale yox. Manual mount, per-layer occlusion iddiası yoxdur.
- Palitra: cart 20 görünən RGB-dən 0 dəqiq old scene RGB, lantern 5/8, crates 12/15. [Explicit palette A/B](../sample/asset-production-pro/pilot19-gameplay-scale/cart-palette-ab.png) sağda scene-dən alınan rənglərə uyğunlaşdırılmış cart, sol orijinal. Sağ parça material oxunuşunu zəiflətdi; sol saxlanılıb. Bu görkəmli rəng əlaqəsidir, tam eyni rəng-ID palitrası iddiası deyil. Müstəqil səhnə balı 7.5→7.8; hələ boş zəmin, fərqli kontur sıxlığı və material texsturası var.
- Real Godot4.8/Phaser: 280 TileMap cell, 32 prop, 26 fiziki collider +4 world edge stop, eyni native animated actor 4 walk frame, cart collider və hər iki building doorway sınağı. Phaser 286720 ground pixels exact, 284319 full composition outside actor exact, 431/443 cart Y-sort opaque overlap sample exact. [Runtime sübut](../sample/asset-production-pro/pilot19-gameplay-scale/constructor-runtime-proof.json). Godot headless fizikası, Phaser actual framebuffer; Godot graphical framebuffer müqayisəsi deyil.

## Məhdudiyyət və növbəti prioritet

Terrain scene hələ polished commercial game world deyil. Zəminin qalın, boş hissələri və ağac/ev/prop konturlarında fərqli bədii ritm hiss olunur. Əsas alətlər real işləyir, daha premium iş üçün material hündürlük guide authoring rahatlığı, üslub profilinə uyğun palette ramp və iri səthi material kompozisiyası, yerli detal sıxlığı, actual map-world style review əsas növbəti işlərdir. Modele avtomatik öyrənmə iddiası yoxdur.

İstinad: [SLYNYRD texture](https://www.slynyrd.com/blog/2018/2/15/pixelblog-2-texture), [Graphical Projection](https://www.slynyrd.com/blog/2018/4/12/pixelblog-4-graphical-projection-part-2). Stardew Valley vizual meyardır, kopyalanmış art deyil.
