# Gecə personaj variasiyaları — native bədənlər və link-basis FK

Baza `870f8b6` (0.6 RC). Əvvəlki alətlər, 350 animasiya işinin mənbə faylları və standart FK/IK köçürmə davranışı qorunub. Bu işlər yeni bütün-janr generatoru və ya avtomatik anatomiya tanıması deyil.

## Real problem və həlli

Əvvəlki motion-pack retarget yalnız eyni istiqamətə baxan rest-link vektorlarını, fərqli uzunluğu qəbul edirdi. Müstəqil çəkilmiş, fərqli çiyin/omba proporsiyaları olan rig-lər eyni valideyn topology-sinə baxmayaraq rədd oluna bilərdi. `timeline.preview_motion_pack` / `timeline.apply_motion_pack`-ın mövcud `retarget` obyektinə ixtiyari `restBasis:'link'` əlavə olunur. SDK/CLI/REST/MCP eyni core-u çağırır. UI-də açıq seçim və məhdudiyyət xəbərdarlığı var. Default əvvəlki strict `proportion-only` rejimidir. Yeni rejim donor və hədəfin sıfır olmayan rest vektorları arasında lokal FK delta-sı üçün vahid ox çevrilməsi və uzunluq nisbəti tətbiq edir, müəllifin lokal bucağını qoruyur; root ayrıca scale. Preview-də `link-basis-fk-v1`, rest-link çevrilmə ölçüləri görünür. Eyni topology və istiqamət müqaviləsi tələb olunur; >90° çevrilmə, əks istiqamət və aktiv IK rədd edilir. Bu, world-space təmas, automatic body fit, ayaq kilidi, mesh deformasiya və ya arbitrary rig uyğunluğu deyil. Görünüşə donor pikselləri gətirilmir. Apply yalnız preview-dən sonra; mənbə və hədəfin əvvəlki qatları/kadrları dəyişmir, bir Undo ilə geri dönür.

## İki müstəqil müəllif bədəni

- Enli/qısa usta: ön görünən ölçü 18×25, daha geniş çiyin, baş və omba, qısa aşağı ətraflar.
- Arıq/uzun tarla işçisi: ön görünən ölçü 13×28, daha incə omba/çiyin, uzunsov baş və ayaq nisbəti.
- Eyni rəng palitrası — fərq recolor və ya resize deyil. 32×32 native, 1× piksel, 32-lik dünya miqyası, anchor [16,29], pivot [16,16]. Ön, arxa, sağ və simmetrik sol (açıq güzgüləmə; tərəflər üçün eyni real işıqlandırma iddiası deyil).
- Hər görünüşdə 17 ayrı redaktə olunan qat və 17 sümük, 4 IK chain. Əl, ön qol, üst qol, boyun, baş, saç, gövdə, bud, baldır, çəkmə və iş önlüyü ayrı hissələrdir. 4 istiqamət × (1 neutral Idle + 8 native Walk) × 2 bədən = 72 native müəllif kadrı. Cəmi 32 əlavə FK gesture kadrı (16 müəllif, 16 retarget), 24 clip, 104 frame; gesture sadə testdir, premium hərəkət paketi deyil.
- İş önlüyü müstəqil bağlı qatdır: görünüşdə ayrıca açıb/söndürmə, undo/redo, əsas kadrlar və skeleton qorunub. Bütün 64 yerimə kadrı görünüş daxilində fərqli; 14 tam görünən təmas aralığında hesablanmış sole drift 0px, 2 stout yan uzaq ayaq aralığı örtülməyə görə naməlum saxlanıb. Bu, oyunda real world-lock və ya animation interpolation sübutu deyil. Gesture 4 kadrından tall sağda raster fərqi 3, digər 3 istiqamətdə 4; stout donor 3 istiqamətdə yalnız 2 fərqli render verdi. Bütün gesture kompozitləri əlaqəli; native quantization faktı gizlədilmir.

## Yoxlanmış sübutlar

- 18/18 fokuslu motion-retarget, motion pack/artwork/events, workflow discovery, schema və kompakt MCP testləri. Non-collinear link vektoru + iki oxlu local delta + parent rotation, locked source/destination art, SDK/CLI/REST/MCP parity, rejection/Undo testləri. Runtime köhnə test oracle-ları qorunub; yalnız yeni ixtiyari schema sahəsi nəzərə alınır.
- Real Chromium EN1440 və AZ390: iki native bədən arasında strict default rədd, explicit link basis preview/apply 4 kadr, opt-in dəyişəndə apply invalidation, source və əvvəlki 9 kadr/qat/rig dəyişməz, frame PNG hash exact.
- Native replay: portable arxiv/reopen və SDK ikisində 104/104 exact, iki engine paket atlas/JSON 24 clip × 104 frame exact, directional ZIP-lər native PNG ilə eyni, əvvəlki natural human 36 kadr exact. Tarixi 350 kadr bu replay-də yenidən import edilməyib, həmin mənbələr dəyişməyib.
- Godot actual AnimatedSprite2D 24 clip/104 frame playback və görünən RGBA, timing metadata, loop/one-shot; `godot-clips-runtime.log`. Phaser bu mərhələdə yalnız atlas/metadata dəqiqliyi yoxlanıb; ayrıca runtime scene inteqrasiyası nəzərdə tutulur.
- Müstəqil native 1×/3× vizual baxış: 7.5/10. İki həqiqi fərqli bədən silueti və yönlər oxunaqlıdır, əvvəlki boyun/ayaq ayrılması daha sabitdir. Tall yan baldır/çəkmə bəzən iti-uzun, stout yan passing-də ikinci çəkmə az görünür, ön/arxa yerimə marşvari. 8.5/premium həddi keçilməyib. Fərqli fantasy, heyvan, sərbəst IK, run/attack, arbitrary custom rigs qəbul edilmiş kimi təqdim edilmir.

## Təkrar

Repo kökündə:

```sh
node sample/night-character-variations/replay.mjs /tmp/night-body-proof
node --test tests/motion-retarget.test.js tests/motion-pack.test.js tests/motion-artwork.test.js tests/motion-pack-event-contract.test.js tests/workflow-task-discovery.test.js tests/workflow-discovery-independent.test.js
SPRITEFORGE_BROWSER_PATH=/path/to/chromium node scripts/check-motion-link-basis-browser.js /tmp/night-body-proof/night-body-variations.spriteforge /tmp/night-body-proof/manifest.json /tmp/night-body-ui
```

Nümayiş arxivi `sample/night-character-variations/proof/night-body-variations.spriteforge`, manifest-də 8 bağlı görünüşün `id`, `name`, `profile`, `direction`, anchor və animation məlumatı. Native PNG-lər, 1×/3× board-lar, iki directional və iki engine export, ölçülən `proof.json` eyni qovluqda. Godot generic proof: `godot.zip`-i müvəqqəti project-də `pack/`-a aç, `generic-proof.json` və mövcud `sample/character-animation-original-pro/scene/verify-clips.gd`-ni project root-a köçür, `gl_compatibility` project.godot ilə import et, `godot --headless --path <qovluq> --script verify-clips.gd`. Native müəllif artwork üçün `art.mjs` və `replay.mjs` əsas mənbədir; `preview.mjs` yalnız draft gözlənilən native board, acceptance üçün actual replay istifadə olunur.
