# Material Reconstruction Pro — real material təması və üzvi kontur

**24 dekabr 2026 · `work/reference-material-contrast-pro` · baza `87c0ce6`**

## Məqsəd və mərhələlər

1. Real materiallarda mövcud rəng xəritəsinin itirdiyi lokal təmas kontrastını ölçmək; hazır edge-aware DP-ni təkrar yazmamaq.
2. Bir izolyasiya edilmiş material + açıq təsdiqli 5–12 layihə RGB çaları üçün təmas qoruması. Etibarlı həll yoxdursa, qorunan detalı pisləşdirmək əvəzinə imtina.
3. Üzvi formanın əl ilə native kontur, mövcud palitra, ayrı faset qatı və non-destructive variantla redaktəsi.
4. Real qaya, ağac, tikili və əvvəlki sarkofaq referanslarında eyni miqyasda vizual baxış; mənfi nəticələr ayrıca.
5. Qəbul edilə bilən native qaya variasiyası real Willow xəritəsində, Godot və Phaser. Branch/evidence/rollback qorunur, main/push/release yoxdur.

## 1–2. Əsas reusable düzəliş

`reference_style.adapt_preview/apply` üçün opt-in `parts[0].preserveContacts:true`, yalnız bir material və explicit `detailPalette` ilə. Mövcud monotonic edge-aware DP-də per-source tone üçün dəyişməz görünən tam opaque 4-qonşulu pikselin OKLab işıqlılıq məhdudiyyəti. Köhnə güclü fərq ≥0.025, yeni eyni istiqamətli fərq minimum 0.005. Şəffaflıq və yarım-alpha qonşulara işıq uydurulmur; yarım-alpha təmaslar sayılır, keçilir. Eyni material daxilində yeni güclü exact və near-collapse/reversal artımı, eləcə də fixed contact reversal artımı varsa imtina; köhnə davranış (flag yoxdur) dəyişmir. Color rank order, locked palette, qorunan/pinned/örtülü piksellər və bir Undo qaydaları saxlanır. `contactContrast.baseline/proposed` yalnız eyni detail palette-in məhdudiyyətsiz variantına qarşı müqayisədir; 4-tone detal müqayisəsi ayrıca qalır. Bu semantik işıq/relyef bərpası deyil.

Real əvvəlki CC0 sarkofaq: 292 explicit ochre pixel, 732 outside native RGBA exact, 7 source tones. 3 reversal: `#403000` ilkin `#404040` boz qonşudan daha tünd, köhnə ən tünd hədəf `#694936` isə daha açıq. İlkin yeddi rəng arasında bu təması qoruya bilən ton yoxdur; opt-in imtina edir. Mövcud Willow palitrasındakı əlavə `#342a32` istifadəçi tərəfindən seçildi. Dörd əvvəlki anchor dəyişmədən hər iki variant eyni 8 rənglə müqayisə edildi: default 3/122 güclü fixed reverse, strict 0/122; contact collapse 0, 428/428 daxili güclü detal, near-collapse 0, 0 yeni RGB və mənbə exact. Ayrı testdə ramp dəyişdirərək mövcud alətlə də 0 reversal mümkün oldu; yeni alətin dəyəri avtomatik məhdudiyyət/imtina və eyni rampada real 3→0-dır, yeni palitra uydurmaq deyil. Rəngin qızılıdan daha yumşaq isti tona keçməsi metal effektini qismən azaldır; premium obyekt iddiası yoxdur.

## 3. Mövcud native konturla asimmetrik qaya

Original `sample/nature-pro/rock.sfasset.zip` 40×32; 14 açıq native kontur nöqtəsi və 15 əl ilə material faseti cizgisi. 134 changed, 59 yeni opaque, 634 əvvəlki opaque exact, 0 kontur xarici; bütün ilkin 4 layer, pivot/anchor/collision, mənbə untouched. Native contour və material fasetləri ayrıca redaktə edilir, fasetlər avtomatik deformasiya edilmir. Undo/Redo və editable archive reopen exact. İlk cəhd yapışdırılmış tünd detal görünürdü, rədd; növbəti yerli muted tonla yumuşaldı. Yeni asimmetrik ledge forması map miqyasında oxunur, böyütmədə qapaqvari tikiş qalır. Bu alternativ native formadır, mütləq vizual upgrade deyil. Existing UI EN1440/AZ390 contour smoke pass; konkret qayanın müəllifliyi SDK, UI-da müəlliflik kimi təqdim edilmir.

## 4. Real müxtəlif materiallar

| Reviewed sahə | Strong daxili | Köhnə variant | Strict nəticə / vizual qərar |
|---|---:|---|---|
| Mangrove canopy, 384px | 500 | abs detail 144 collapse, 2/181 fixed reversal; rel detail 130 collapse, 6 reversal | hər iki rejim infeasible; mavi/flat yarpaq və purple gövdə rədd |
| Mangrove trunk, 97px | 81 | abs detail 11 collapse, 1/117 fixed reversal; rel detail 6 collapse, 1 fixed collapse+3 reversal | infeasible, original saxlanır |
| Native slate, 1113px | 572 | abs detail 0 collapse, 0/364 fixed reversal | strict eyni native original PNG; burada dəyişiklik lazım deyil |
| Native farmhouse roof, 4371px | 1834 | rel detail 1 collapse və 2/183 fixed reversal; abs detail 149 collapse, 0 reversal | relative guard daxili pisləşməni rədd; absolute görünüş daha sərt/repetitive, qəbul edilmədi |

Mənbələrin hamısı dəyişməyib. CC0 mangrove/sarcophagus xarici QA materialı, provenance əvvəlki `sample/reference-visible-surface/sources.json`; slate/farmhouse/rock orijinal repo native nümunələridir. Nəticə **universal style transfer, arbitrary missing geometry reconstruction və pro automatic art deyil**. `sample/material-contrast-pro/real-material-contact.mjs` real SDK preview, exact outside hesablanır. Bəzi variantı məcbur yaratmaqdansa imtina doğru davranışdır.

## 5. Real oyun miqyası

Ayrıca Willow 384×320, 32px cell, əvvəlki 12 prop, eyni terrain/style (120 native cells), A/B eyni 32×32 farmer (orijinal layihədə actor assign edilməmişdi). Native qaya yuxarı sağ ledge variantı 240,219, anchor 20,25, footprint 28×17. Phaser 4 actual native framebuffer 768/768 opaque exact; fiziki ArrowDown prop sərhədində y205.5 dayanır. Godot 4.8 actual headless, 13 prop+player Y sort, 14 prop anchor, 4 world bound və canopy keçidi; actual Godot screenshot yoxdur. Eyni engine PNG, portable reopen və source/terrain/style exact. Rədd olunmuş mangrove və xarici sarkofaq production səhnədə yoxdur. Bütün scene yox, yalnız bu prop workflow qiymətləndirilib. Səhnə native screenshot `sample/material-contrast-pro/scene/rock-phaser-native.png`, A/B native `ab-native.png`.

## Test və qəbul

- Müstəqil native contact oracle, actual sarcophagus eyni ramp/palette 3→0; SDK/CLI/REST/compact lean MCP exact, source+Undo; pinned/protected/partial/other-layer və multi-part invalid atomic.
- Actual EN1440/AZ390, #342a32 yalnız əlavə detail tone, əvvəlki anchor-lar sabit; warm 7 palette refusal, eyni 8 rəngli unguarded 3 vs guarded 0, 122/122; UI SDK full response parity, stale approval, source/profile untouched, one copy/Undo.
- Synthetic near-collapse: RGB fərqli ola bilər, perceptual fərq .005-dən aşağıdırsa əlavə opt-in metriklə qorunur; default exact collapse score dəyişməyib.
- Native replay real cases, organic archive, Godot/Phaser actual scene. Son əlaqəli `node --test tests/reference*.test.js tests/material*.test.js tests/native-contour*.test.js` **242/242**, 0 fail/skip. İlk rerunda yeni near-collapse metrikinin test oracle-da olmaması səbəbilə iki test assertion uğursuz oldu; oracle həmin metrikə müstəqil hesab əlavə edib tam yenidən işlədildi. Production davranışı assertion-u susdurmaq üçün dəyişdirilmədi. Bu full repo paketi deyil.

**Bədii qəbul:** material təması konkret düzəldi, üzvi manual variant işləkdir. Ağac və dam üslub adaptasiyası hələ qane etmir. Bu mərhələnin sərhədli məqsədi bitdikdən sonra sonsuz Reference Studio iterasiyası yox, Character Animation Pro ayrı iş axınına keçmək məsləhətdir; free semantic reconstruction gələcək araşdırmadır.
