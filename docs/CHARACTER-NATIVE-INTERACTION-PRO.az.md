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

## Mərhələ 2 — balıqçılıq və odun kəsmə (sağ görünüş)
- Fish-cast 7 kadr (6 unikal), event `fishing_cast` index3; fish-wait 4 loop kadr (3 unikal), hadisəsiz, bobber ±1px; fish-reel 6 nonloop kadr, `fishing_reel` index2. 17 native action frame, near palm/rod-tip/line/bobber visible continuity; reel 3 actual far palm/makara təması, event-də ip qısalır. Cast son→wait/reel ilk və reel son→cast ilk piksellər, 19 lay və solved bone pose exact. Bu, local 32px tilov action-larıdır, su sahəsinə atmaq/məhsul balıq tutmaq/məsafə simulyasiyası deyil.
- Üç balıqçılıq klipi eyni `Fishing rod`, `Fishing line`, `Fishing bobber` native redaktə olunan laylarını paylaşır; ayrıca duplicate laylar yaratmır. Reviewed merger v2 yalnız eyni rig, exact şəffaf base layer + eyni property, non-bound equipment rolunu reuse edir; növbəti donorun loop və bir/zero reviewed event, contiguous order, həqiqi source hash/role set yoxlanır. 6 adversarial review yolverilməz və qismən output yoxdur.
- Chop 8 native right frame, `chop_wood` index4; 16/16 actual iki palm/axe təması, eyni blade↔wood cue yalnız təmas kadrı. Ayrı Woodcutting axe / Wood contact cue; ilkin çəkicəbənzər blade konturu dəyişdirildi. Real tree fall/collider/inventory hələ deyil.
- Müstəqil art QA: fish-cast/wait/reel/chop hər biri 7.8/10; native 1× və nearest4× sheets/GIF-lər, GIF rounding native müddəti dəyişmir. Visual QA JSON və independent proofs `qa/`.
- Bütün mərhələlər birləşəndə 405 native frame / 62 clip. Əvvəlki 380 frame və 7271 isolated layers exact, +25 frame/467 donor layers, 8221 portable reopen render; 483 inactive-layer yoxlaması, eyni rig/anchor/asset IDs/style. İlk mərhələ `dcce8e6`, son master SHA `cf66b0a2edbabd7f6e39483b60ae90fedb927b1779f2b6355c33975ef3c13174`.
- Real Godot 4.8 və Phaser 4 hər biri 62 actual clip/405 frame; 9 real Canvas event crop, opaque pixels exact (yeni plant315, harvest291, cast256, reel252, chop252), wait loop no event. Native action metadata yüklənib, real frame callback; bütün dünya mexanikaları qoşulub iddiası yoxdur. EN1440/AZ390 browser-direction board hər klipin həqiqi istiqamət availability/3 seek/loop & 4 one-shot playback, source read-only, no fallback; yeni 6 tag 1/8.
- ZIP timestamp parity problemi faktiki CLI/SDK müqayisəsində aşkarlandı. Yalnız generic `export.engine` və `character.export_direction_set` ZIP mtime 2000 tarixi; bütün əvvəlki uncompressed entries exact (6/6 Godot, 6/6 Phaser, 2/2 direction), repeat byte exact. Godot ZIP e1797fc4cfa9317ae71a3a7c610825048f2748add8b50eae870c8ced53777824, Phaser ad302760028e84c9642f08bf468172c16745d85e10bfe26d27b1a6124e1064ff, locomotion 003224620582a3bd688d0807603da96522e229023f681ba1179d7d9961af2cd1. Son deterministic packs actual engines yenidən PASS. Engine proof `integrated/final/runtime/`.
- Earlier verified real E/R field and 3-facing carry scenes exact same directional IDs replaced with final actor: BOTH Godot/Phaser old ZIP hashes bit exact, original source unchanged, 136 added blobs. Scene file size 17,830,635 and 17,811,276 bytes, raw 11,635,032 and 11,622,744; actual import/reopen cap 18 MB/12 MB still passes, but first scene only 169,365 bytes headroom. New clips before next larger scene require an explicit dependency-closed editable project/scene export strategy; do not raise caps casually or delete source. Audit existing reusable_pack/project references, implement only when safe; then more directions and world state.
- 25 focused reqressiya tests pass; deterministic export + directional restore suite 7/7 (includes 37 legacy clips roundtrip), total 32 separate focused tests pass, previous 762 full suite is last baseline, not a new claim.

## Təkrar icra
```sh
node sample/character-native-interaction-pro/integrated/check-reviewed-negative.mjs /tmp/interaction-negative
node sample/character-native-interaction-pro/runtime/verify.mjs /tmp/merged /tmp/runtime
node sample/character-native-interaction-pro/integrated/surface-parity.mjs sample/character-native-interaction-pro/integrated/final/interaction-actions.spriteforge sample/character-native-interaction-pro/integrated/final/proof.json /tmp/interaction-parity
node sample/character-native-action-pro/qa/directional-action-board.mjs sample/character-native-interaction-pro/integrated/final/interaction-actions.spriteforge /tmp/interaction-board
node --test tests/animation-export-reproducible.test.js
```
No push/main/release.

Yekun səth yoxlaması: eyni final portable SDK, CLI, REST, compact lean MCP hər üç ZIP-i (Godot, Phaser, 168-locomotion) bit üzrə eyni verir; actual runtime ZIP hash-ləri də eynidir. 12 natamam action tag ×4 surface =48 dürüst direction rədd cavabı. SDK-də undefined metadata sahələri JSON nəqlində buraxılır; müqayisə JSON ilə serializə edilmiş real metadata və xam ZIP bytes üzərindədir. No write.
