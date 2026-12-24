# Character Appearance — native 16 və 32

Məqsəd artıq təsdiqlənmiş native skelet və animasiyanı saxlayaraq redaktə olunan geyim/aksesuar variasiyalarını yoxlamaqdır. Baza bdf4eab; work/character-appearance-eight-pro. 16×16 və 32×32 ayrı müəllif pixel-art layihələridir, biri o birindən resize edilməyib.

## Faktiki nəticə

- Hər master-də yeni, ayrı Cap/Basket layı; 112 Idle/Walk kadrı, 8 istiqamət, 16 joint. Original 1792 lay-kadr rasteri eynidir. Səbət anatomik sol ələ bağlanır; 112/112 ayrı layda tutma əlaqəsi, 86 görünən tutma, 26 occlusion/naməlum. Səbət composite-də 109/112 görünür. Crop/disconnected yoxdur.
- Art master-lər və sübutlar sample/character-appearance-eight-pro/art. 16 və 32 matrix: 2 geyim palitrası × 2 aksesuar vəziyyəti × 8 istiqamət; 32 asset/ölçü. Geyim rəngi Torso və iki upper-arm layına məhduddur. Formanın yeni tikiş geometriyası deyil.
- Mövcud character.preview_variants/create_variants eyni reviewed transaction ilə 4 və 8 istiqamətə işləyir. 32 source əvvəlcədən sərhədə toxunan 4 frame olduğuna görə optional preserveExistingEdgeContact:true; bütün variantlar üzrə sərhəd alpha exact. Default strict qorunur; opt-in crop-un olmadığına zəmanət deyil. Lean MCP nəticəsində bu risk məlumatı saxlanır.
- Actual matrix: 448 frame-in motion/metadata və 2240 qorunan lay rasterinin bərabərliyi. Source exact, yazmasız preview, bir atomic commit, Undo/Redo, portable reopen, SDK/CLI/REST/lean MCP-də eyni board PNG/review token. Hər ölçüdə actual UI Cap və Basket ayrıca gizlətmə + Undo PNG-ni bərpa etdi. Matrix ayrıca UI deyil, mövcud layer editor yoxlanıb.
- Core focused: yeni 8-direction 4 test, registry 4, legacy 4-direction 2 = 10 ayrı test keçib. Son risk/budget dəyişiklikləri üzərində 2 hədəf test təkrar keçib. Full suite bu mərhələdə təkrar edilməyib.
- Willow Market actual Godot 4.8 və Phaser 4: 16 üçün 32 Walk + 8 Idle; 32 üçün 64 Walk + 8 Idle; bütün 8 istiqamət, physics speed/projection, idle transition, collision y≈193. Phaser keyboard və framebuffer yoxlanıb. Godot headless harness, fiziki native keyboard deyil. 120 tile və 12 prop, source scene unchanged. Generic animation export PNG/məlumat yoxlanıb, bu mərhələdə generic playback ayrıca run edilməyib.
- Vizual baxış: 32-də rəng fərqi və papaq oxunaqlıdır, səbət yan/uzaq əlin yanında xırda görünür. 16-də daha məhdud siluet və 3 occluded kadr; premium deyil. Bu, bütün aksesuarların avtomatik yaradılması deyil; müəllif ayrıca laylarda çəkib yoxlayıb. Tam yeni paltar, saç, çanta/armour quruluşu və 1×2 ayrıca hədəfdir.

## Təkrar

Repo kökündən `node sample/character-appearance-eight-pro/qa/matrix-check.mjs sample/character-appearance-eight-pro/art accessory-16.spriteforge e8ba0678-017 16 /tmp/sf-appearance16` (32 üçün accessory-32.spriteforge ad0dd370-440 32). `node sample/character-appearance-eight-pro/qa/layers-browser.mjs`. Actual scene üçün əvvəlki character-animation-original-pro/scene/prepare.mjs və check-phaser.mjs: SF_PLAYER_DIRECTION_MODE=eight, SF_PLAYER_WALK_PROJECTION_Y=.5, SF_PLAYER_AUTHORED_ANCHOR=1, 16 speed 7.142857, 32 speed 10. Native source, variant projects və directional ZIP-lər ayrıca saxlanır.

GitHub push/main/release yoxdur.
