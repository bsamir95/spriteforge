# SpriteForge — native bölgə, həcm və canlı dekor alətlərinin auditi

**Məqsəd:** mövcud alətləri fərqli real native assetlər üzərində sınaqdan keçirib konkret darboğazı düzəltmək. Yeni template yığını, eyni assetin sonsuz rənglənməsi və ya əsassız premium balları yoxdur. Baza `383bbe5`; ayrıca `work/native-region-volume-pro`. Main, push və release yoxdur.

## 1. İstehsal alətləri: sübut, prioritet, nəticə

| Sahə | Alət / real boşluq | Nəticə və limit |
|---|---|---|
| Bölgə və material sahibliyi (P0) | `material_masks.preview/save` görünən üst lay eyni RGB altdakı layla üst-üstə düşəndə seçimi itirirdi. | Mövcud alətə opsional `ownership:topmost`. İstixana damı 1994→2088, zindan 148→150, söyüd tacı 1338→2007; həmin yerli layer ground truth üzrə buraxılan 765 piksel tam tapıldı, 0 FP/FN. Köhnə `contribution` rejimi, fingerprint və rəsm qorunur. |
| Həcm və işıq (P0) | `material_relief.preview/apply`: müstəqil yerli hündürlük başlanğıcına malik eyni material səthlərinin sərhədində törəmə hesabı saxta işıqlandırma yaradırdı. | Opsional `guidePlaneLayerId`: müəllifin müəyyən etdiyi 1–255 boz kateqoriya ID-ləri və eyni alfa dəstəyi; hesab yalnız öz səthi daxilində. Qəsr 30→0, istixana 6→0, zindan 14→0 səhv piksel. Həqiqi maili səthdə 75/64/11 dəyişiklik qorunur. Şəkil auto-3D edilmir. |
| Siluet və ölçü (P1) | `component_reshape` mərkəzi 1px qalınlıqdan simmetrik genişlətməni rədd edirdi. | Eyni native piksel zolağı mərkəzdən təkrarlanır. Real quru ağacın nazik detalı 3→9 piksel; 6 əlavə, 0 köçürülmüş, anchor və mənbə qorunub. İstənilən formanın avtomatik deformasiya/3D həlli deyil. |
| Canlı dekor (P0) | `scene.stage` yalnız bir kadrlıq prop qəbul edirdi. | Opsional `props[].animation:{tag,phaseMs}`. Native explicit anchor, 2–32 looping frame, 16 MP ümumi limit. İki qamış, iki kəpənək, iki dalğa: ayrı fazalarla Godot/Phaser playback. Hər instans canvası, y-sort və dayaq nöqtəsi dəyişmir. |
| Müstəqil aktor (P1 növbəti) | Toyuq və ceyran kadrları olsa da scene player təkdir; dekor rolu input və NPC davranışı deyil. | Ayrı typed actor list planı: idle→waypoint, directional source, player-independent collision və runtime. Bu mərhələdə implementasiya iddiası yoxdur. |
| Arbitrar material/forma (P1 növbəti) | Mövcud maskeleme lay/canvas mənşəyindən asılıdır; flatten olunmuş naməlum PNG-də materialı və həcmi avtomatik anlayan etibarlı model yoxdur. | Göstərilən region/plane düzəlişi semantik tanıma deyil. Əvvəlki model testində generalization uğursuz olub. Növbəti mərhələ qapalı test nümunələrində material-owner/shape/plane abstention, manual marker + Python analiz, real held-out visual proof. |

Hər düzəlişdə mövcud işlək yol saxlanır; yeni public tool namespace əlavə edilmir. Sırf istifadə olunmayan alət silinmir.

## 2. Bölgə maskası

Texniki müqayisədə yaşıl/turkuaz maska vizual göstəricidir, assetin yeni rəngi deyil. Söyüddə çatışmayan 669 piksel tacın üçdə birinə yaxındır. Dəqiq topmost seçimi, opaque normal görünən aligned layer, gizli/üst örtük, qismən alpha, qorunan region, seed, boolean, frame layer order, stale fingerprint və Undo/portable round-trip test olunub. SDK/CLI/MCP uyğunluğu. Region/mask aləti mövcud layer sahibliyini daha etibarlı saxlayır, lakin istixana dam layının içindəki trim-i ayrıca şüşə materialı kimi avtomatik ayırmır. Mənbə faylı dəyişmir.

Sübut: `sample/native-region-volume-pro/material-masks/`; native 1× və nearest 3× lövhələr, source ground truth, replay report. Fokus 23/23.

## 3. Relief və həcm

İki ayrı eyni material səthi mütləq bir hündürlük sahəsi deyil. Müəllifin plane label-i həmin səthlərin lokallığını saxlayır. Hündürlük və label same-size aligned guide-dır; label alpha height alpha ilə tam uyğun, şəffaf sahə unknown; opaque 0, rəngli label, partial alpha, alias, yanlış transform/mask rədd edilir. Yalnız author-provided səth daxilində istiqamətli ramp dəyişiklikləri. Mövcud native artwork RGB/fingerprint və source untouched. Plane sərhədini yenidən çəkmir, normal/height-i birmənalı olmayan PNG-dən təxmin etmir.

Sübut: `sample/material-relief-plane-pilot/`; qəsr, istixana, zindan source və local height controls, segmented-flat vs legacy, real slope. Fokus 10/10.

## 4. Canlı dekorun dar, istifadəyə yararlı v1-i

- Source cels yeni asset kimi kopyalanmır; save/portable source dependency və distinct frames yoxlanır.
- Scene Editor-də `Place animated decor`: hazır explicit loop seçilir, phase ms verilir, native yerə qoyulur, seçilmiş dekor phase dəyişir; redaktor deterministik phase still preview göstərir. Godot və Phaser oyunlarda müstəqil zamanla oynadır. Redaktorda live playback iddia edilmir.
- yalnız vizual kliplər: frame events/SFX, directional actors, style family, carry/field, collision override yoxdur. Static prop brush və variety animated səhnədə v1-də fail-closed; static prop manual placement qalır. Bu məhdudiyyəti sonra exact data-preservation proof ilə aradan qaldırmaq olar.
- Mənbə animasiya bağlantısı dəyişdirilərsə xəritənin pozulmasına səssiz icazə verilmir. Məlumat tipi, phase aralığı, frames və rastr ölçüləri, alpha/bounds, missing refs, archive import/export və memory budget test olunur.
- Animated dekor **animated terrain deyil**. Sahilə uyğun birləşən native tile frame/mask isə ayrı terrain işi; testdəki dalğa sprite-i hələ hazır sahil estetikası yaratmır. Əvvəlki water/world.motion pipeline qorunub.

Sübut: `sample/blank-asset-benchmark/live-decoration/` actual source clips, editable archive, export ZIP, runtime log, screenshot. 6 dekor instance, 44 playback frame PNG entry, Godot 4.8 və real Phaser 4 Chromium. Core fokus 24/24, əlavə 4/4 son visual-only guard. UI EN1440/AZ390 real yerləşdirmə+phase+move+save+reopen, əvvəlki actor, scene save, static brush yoxlamaları keçir.

## 5. Növbəti inkişafın konkret qəbul meyarı

1. **Material xüsusi geometriya:** şüşəli istixanada çərçivə/pane fərqi, daş və ağac kənarında author region ownership və overlap; ölçü və piksel sıxlığı saxlanmalıdır. Region ground truth/holdout üzrə precision və coverage ayrıca. Heç bir semantic inference false confidence ilə deploy olunmur.
2. **Çoxsəthli həcm:** yerli hündürlük/plane authoring daha rahat, explicit front/side/top və aid material ramp; sabit səthdə sıfır saxta gradient, yalnız real slope-da dəyişiklik. Native 1×/səhnə konteksti, eyni işıq/perspektiv. Həqiqi 3D/avtomatik hidden geometry iddia edilməsin.
3. **Siluet:** incə budaq, sütun, deşikli forma, asimmetrik və concave mask; anchor, hole, protected region və seçilməyən layer 100% saxlanır. Çəkim alətləri reusable, asset-specific recipe yox.
4. **NPC actor:** iki ayrı actor + player, dörd istiqamət idle, real path/collision, y-sort və deterministic waypoint; Godot/Phaser/Editor parity, dependency import + save. Sonra quadruped rig.
5. **Material-aware terrain motion:** əvvəldən işlək sahil, boşluq və qıvrım çay variantlarını qoruyaraq shoreline animasiyasını tile mask və dayaz/dərin rənglərlə həqiqi birləşdirmək; 1× tikiş və bütün kadrların seam testi, yeni qar/bataqlıq nümunələri. Dekor sprite ilə əvəz etməmək.

**Qərar qaydası:** alətin konkret boşluğu, ölçülə bilən real test, source/legacy qorunması, actual UI+engine (tətbiq olunursa), ayrıca bədii qiymət. Texniki skor premium demək deyil.

## 6. Yekun qəbul

- Tam real regresiya: 930 test, 929 pass, 0 fail, 1 şərti skip (326,32 saniyə). Şərti Tileset Creator ayrıca route check 4/4 keçdi; **930 fərqli test keçib**, 0 uğursuz.
- Native region, plane guide və kontur fokus alətləri; UI real EN/AZ/RU və 1280/390, köhnə static Scene Editor/brush/player; yeni animation decor EN1440/AZ390 phase/preview/move/save/reopen və original 14 source frame hər locale exact. Son kiçik UI copy və compatibility guard dəyişikliklərindən sonra həmin iki scene UI yolu təkrar keçdi.
- Godot 4.8: 1740 native texture/depth/anchor müşahidəsi, 130 exact phase/boundary nümunəsi və 160 real process tick. Phaser 4: 1020 real timeline/depth/anchor müşahidəsi, 105 boundary və 72 framebuffer sample; bütün 6 obyekt bütün frame-lərə çatıb dövr edir. 0 page error, bütün request-lər lokal. Bu texniki dekor testidir, native shoreline tile animation deyil.
- Full/compact/lean MCP frozen oracle 4/4. Əlavə public tool sayı 0. Mövcud npm runtime budget yoxlaması. Bu branch Linux cloud və faktiki lokal Chromium/Godot yoxlamasıdır; ayrıca GitHub cross-platform CI icra olunmayıb.

Xam log: `sample/native-region-volume-pro/regression/`. Yekun project/asset arxivləri, engine ZIP, vizual 1×/zoom və actual UI screenshot-lar saxlandı. Heç bir hissə main-ə push/merge edilməyib.
