# Native profil animasiyası və görünüş variasiyaları — texniki prototip

**Status: bədii qəbul YOX.** 24 dekabr 15:52 istifadəçi yeni görünüşlərdə qolların bədənə yapışmasını, piksellərin sadə görünməsini tənqid etdi. 15:53 Pixelblog55-dəki 3/4 həcmli dönmə prinsipi yenidən tələb olundu. Ön/arxa/yan 4 istiqamətli native kadrlar texniki olaraq işləyir, amma bunlar premium personajlar deyil. Əvvəl bədən forması üzrə 15:45 qəbul edilmiş neytral V6 baza silinmir; bu prototip onun üstündə ayrıca saxlanır.

## Nəticə və sərhəd

- 4 profil (16×16, 16×32, 32×32 broad/lean); ayrı 16 named lay və 16 sümük. 2 Idle, 4/8 Walk; hər istiqamət, həm maneken, həm geyimli. Kadrlar native cel override, hərəkət üçün actual pose edilmiş rig və əl ilə təyin olunan piksel klasterləri. Geometrik 3D dönüş deyil. 288 kadr (144 geyimli), 4 editable portativ layihə, 8 Direction ZIP; 32 Idle0 neytral eyni.
- 288 source/reopen/crop piksel yoxlaması, 64 ilkin asset metadata/rig/lay exact (import projectId rebind istisna); 0 kənara toxunan, 0 ayrılan 8-connected siluet, 0 itmiş boot **layı**. 184 tam görünən support sample sürüşmə 0px, 40 qismən/gizli ölçülə bilmədi. Compact yan görünüşdə uzaq ayaq tam örtülə bilər, bu statistik nəticə bədii qəbul deyil.
- Altı neytral görünüş (saç/başlıq, dəri, geyim), 24 view; 6 editable project. 24/24 export və reopen. Bitkiçi motion replay 40 kadr/640 layer-frame, palette mapping painted cel-lərə, Hair/Torso patch yalnız native integer translation sübut olanda tətbiq; source və ayaq qatları, skeleton, anchor/pivot exact. Arbitrary pose deformation üçün avtomatik replay iddia edilmir.
- SDK/CLI/REST/compact lean MCP: 144 geyimli frame-dən ibarət 4 directional PNG+JSON eyni; Godot/Phaser pack atlası və metadata byte-exact.
- Godot4.8 actual AnimatedSprite2D: 32 clip, 144 frame playback. Phaser real Willow Market native scene: 16×32, 10px/s, 4 istiqamətdə 8 walk kadrı, framebuffer RGBA və well collision y193; original map/style/props dəyişmədi. Godot scene yox, generic actual playback testidir.
- Actual Chromium EN1440 və AZ390: üç tile footprint constructor import, native 1px edit+Undo, SDK parity. Legacy original worker test də keçdi. Test harness xaricində production core/UI/schema dəyişmədi; tam regression yenidən işə salınmayıb.

## Təkrar yoxlama

`sample/character-profile-motion-pro/motion/qa/check.mjs`, `qa/motion-export-check.mjs`, `qa/engine-prepare.mjs`, `variants/motion-replay.mjs`. Runtime nəticələri `evidence/runtime/`, UI `evidence/ui/`. Source bundle V6 dəyişdirilməyib. Yalnız branch, push/merge/release yoxdur.

## Növbəti vizual gate

[SLYNYRD Pixelblog 55](https://www.slynyrd.com/blog/2025/3/24/pixelblog-55-top-down-character-animation): 3/4 top-down həcm, istiqamətlərdə müqayisəli anatomiya, dönüş ardıcıllığı, ətrafların qalınlığı və uzunluğu, ön və arxa səthlərin kölgəsi, dəqiq qol/əl rəngi. Sadəcə sağ-sol flip və ya skeletin perspektivdə düz xətt üzrə sıxılması həcmli dönüş deyil. Orijinal piksel artwork istifadə edilmədən bir 32×32 pilotda əsas bədən və ayaq ölçülərini qoruyaraq native qol/əl, çiyin, başın üst səthi və siluet təkmilləşdirilir. Dönüş proof-u əvvəlcə neytral vəziyyətdə. Daha çox görünüş və animasiya yalnız bədii gate keçəndən sonra.

## Tək 32×32 dönüş pilotu — 15:59

A/B/C: yalnız 6 qol layı native redraw, C-də Head/Hair/Torso/Neck occupied RGB klasterləri; kardinal bədən hündürlüyü və ayaq qatları dəyişməyib. A/B/C 12 actual PNG, 16 rig unchanged, source and portable reopen exact; ön/arxada y17–21-də 1–3px məqsədli separation. C və 4 yeni diaqonal native görünüşdən 8 istiqamətli editable Direction Set (16 lay/16 sümük hər view). Diagonal rig ayrıca authored, sol diaqonallar simmetrik geometry; 3D mesh deyil. Hamısı anchor [16,29], tək bağlı silhouette, 8/8 PNG portable reopen exact; SDK/CLI/REST/compact lean MCP 8 direction export PNG/JSON exact; actual render və solved joint overlay `arm-study/turntable-rig-labelled.png`, native dönüş `arm-study/turntable-4x.gif`. Real dönüşü göstərir, 8 istiqamətli locomotion DEYİL. İstifadə olunmuş rəng və outline fərqi native piksel klasteridir; bütün ölçülərdə 1× grid dəyişməyib. Müstəqil art reviewer: C yaxşılaşma, amma side depth, baş və qol/ayaq pozunda diaqonal həcmi həmişə inandırıcı deyil. Premium qəbul edilmir; 8-view neytral bazanı bədii gate kimi saxla, əvvəlki 288 kadrı avtomatik dəyişmə. Bu art pilotu art acceptance-dən sonra motion cels-ə uyğunlaşdırılmalıdır.
