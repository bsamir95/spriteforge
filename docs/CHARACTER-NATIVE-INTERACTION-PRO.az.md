# Native Interaction Pro — əkin, məhsul, balıqçılıq və odun

Baza `c89addd` (Scene Native Field Pro), branch `work/character-native-interaction-pro`. Legacy generator-da plant/harvest/chop/fish-cast/wait/reel artıq mövcuddur; burada onları təkrar implement etmirik. Məqsəd təsdiqlənmiş 32×32 eyni native rig və 366 kadr/56 klip olan personaja yüksək keyfiyyətli, ayrıca redaktə edilə bilən action klipləri əlavə etməkdir. Yeni gameplay və ya bütün istiqamətlər iddiası yalnız ayrıca real sınaqdan sonra.

## Mərhələ 1 — əkmə və məhsul tutma (ön görünüş)
- Plant, 7 kadr: `plant_seed` klip indeksi 3, açıq əl və seed yerə buraxılır; Seed pouch / Planting seed ayrıca. İlk vizual 7.5 → təmas uzadıldı, son müstəqil 7.8. Əvvəlki 9 ×16 isolated body layer exact, 102 source asset exact, native 1px margin, əl/pouch/seed təması.
- Harvest, 7 kadr: `harvest_grasp` indeksi 3, dünya məhsul layından ələ eyni koordinatda/pikseldə mülkiyyət keçidi; Harvest planted turnip / Harvest held turnip ayrı. 3 world +4 held kadr, pregrasp 0, held 4 visible palm contacts, sabit feet/rig. Art 7.8. Crop inventar, grow simulyasiyası deyil.
- Vahid layihə 380 kadr/58 klip. Əvvəlki 366 kompozit və 6681 isolated layer exact; 14 yeni 252 donor lay renderi, 7271 reopen exact; əvvəlki metadata/anchor/rig/üslub dəyişmir. Partial direction export rədd olunur, 168 locomotion frame saxlanır.
- Actual Godot 4.8 AnimatedSprite2D və Chromium Phaser 4: 58 klip / 380 real frame occurrences hər biri; ordered source frame, durations/event metadata, atlas exact. Plant contact Canvas 315 opaque pixels, Harvest 291 exact. Mənbə actor dəyişməyib. Integrated portable SHA cb7acb77018e8594a6ca14a355c0d08de3580b4c56aaafbbb43970232b6cbbfd, proof və runtime screenshots `sample/character-native-interaction-pro/integrated/plant-harvest` qovluğunda.
- `merge-field-actions.mjs --review` açıq reviewed same-source donors qəbul edir; default Dig/Water merge re-run 336 old /30 new, 5691/6681 layer exact və 56/366 əvvəlki contract. Reviewed input hash/tag/direction/event/count/layer allowlist; eyni rig geometry və original source exact. Yeni API və arbitrary retarget deyil.

## Planın qalanı
- Balıq cast + wait/reel (sağ), odun chop (sağ) — edited native layers, real event və ayrı visual QA; sonra birləşdir.
- Sonrakı real playable planting/harvest/wood/fishing state, digər istiqamətlər və vahid carry/field interaction engine. No automatic unsupported direction extrapolation.
- No main/merge/push/release.
