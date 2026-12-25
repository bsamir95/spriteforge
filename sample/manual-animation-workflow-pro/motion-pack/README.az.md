# Müəllifin animasiya paketini yenidən istifadə etmək

Bu alət generator deyil. İstifadəçinin artıq çəkdiyi və sümüyə bağladığı neytral rəsmdə uyğun skeletdən seçilmiş mövcud kliplərin hərəkət açarlarını istifadə edir. Köhnə kadrları əvəz etmir, yeni klipləri bir əməliyyatda əlavə edir.

## Artıq mövcud imkanlar

- skeleton.reuse: bərabər ölçülü laylı artwork-u hazır skeletə explicit layer map və ya unikal adla bağlayıb seçilmiş template klipləri ilə **ayrı** asset yaradır. Source base layer art istifadə edilir; source frame-local cels və pose-specific art avtomatik köçmür.
- timeline.preview_clip_motion + timeline.apply_clip_motion: uyğun iki asset-də **artıq mövcud olan eyniadlı** kliplər arasında FK/IK copy, optional normalized-time, destination timing/event saxlanılır.
- skeleton.save_pose + skeleton.apply_pose: tək saxlanmış pozanın explicit bone-map, chain-map, mirror və scale parametrləri ilə digər rig-ə tətbiqi. Universal avtomatik retargeting yoxdur.
- export.asset format clips: hər named klip üçün PNG + JSON, export.engine Godot/Phaser/Unity runtime, project.export_file editable portable source (skeleton, cels, frame keys). APNG/GIF də mövcuddur.

## Yeni append motion pack

EN və AZ discoverability: system.search query "animation pack", "animasiya paketi".

```json
{
  "assetId": "my-neutral-target",
  "sourceAssetId": "my-authored-motion-donor",
  "tags": ["run", "jump", "pickup", "fishing", "attack", "death"],
  "targetFrame": 0
}
```

timeline.preview_motion_pack read-only olaraq destination art-dan actual native grid image, row metadata, reviewToken və reviewedVersion qaytarır. Yuxarıdakı tag-lar yalnız nümunədir; istənilən actual source tag qəbul olunur, olmayan tag rədd olunur. timeline.apply_motion_pack eyni recipe, expectedVersion:reviewedVersion və reviewToken ilə bir undoable commit edir.

- Eyni native canvas, bone IDs/offsets/parent/limits, chain IDs və facing. Fərqli skelet geometriyası, avtomatik rig, fərqli baxışın çevrilməsi yox.
- Destination seçilmiş neytral frame-də binding olmalıdır; aktiv FK/IK pose rədd olunur. Yeni kadrlar həmin frame-in local art/cel/placement, layer order və ayrıca legacy rig angle dəyərlərini saxlayır. Live cel links ayrılır ki, yeni kadrın rəsm redaktəsi əvvəlki source drawing-i dəyişməsin.
- Donor FK, IK, duration, event, clip direction/loop və explicit reordered/held occurrence sequence saxlanır. Donor bitmap, frame overrides, layer order, action props, hitbox/audio və başqa gameplay metadata köçürülmür. Hər klip üçün rasterDependent, omittedChannels, distinctRenders, staticRender, warnings, blank/edge frame namizədləri və IK residual göstərilir. Edge contact əsl clipping sübutu deyil.
- Yeni frame indices maksimum 240 timeline limiti, seçilmiş 16 tag, məhdud raster/qat büdcəsi. Existing tag rewrite, stale/forged token, unreachable IK və blank frame apply rədd olunur. New action art yenə istifadəçi tərəfindən redaktə oluna bilər.

## Faktiki sınaq

```sh
node --test tests/motion-pack.test.js tests/clip-motion.test.js tests/workflow-discovery-independent.test.js
node sample/manual-animation-workflow-pro/motion-pack/replay.mjs
```

Custom blank-rig testində altı arbitrary named action, 18 unique editable frame və 24 reordered/held occurrence; actual SDK/CLI/REST/compact lean MCP parity, reviewed apply, exact preview pixels, source+target old frame, portable reopen və Godot/Phaser export. Live linked cel qorunması və unreachable target rejection ayrıca yoxlanılır.

Mövcud native 32px side-view actor-dan scene master untouched; source rig-i saxlanmış ayrıca neytral 1-frame target: run, floor-pickup, fish-cast, fish-wait, fish-reel, chop, 40 unique frame. Bütün 6 source clip raster-dependent. Distinct target rasters 8/8, 7/7, 6/7, 1/4, 5/6, 7/8. Fish wait-də 4 frame timing olsa da bir raster göründüyü açıq işarələnir. Bu prop-suz, poza-transferi texniki pilotudur, tam keyfiyyətli balıqçılıq/hücum animasiyası deyil. Preview/apply actual image hash-ləri və iki engine ZIP-də playback/drawing metadata exact. Yeni native attack/jump/death bu köhnə source arxivində yox idi; alət onları özbaşına yaratmır.

Əsl bədii animasiya paketi üçün müəllif pose-specific cels, equipment visibility, occlusion/depth və gameplay contact-ı ayrıca hazırlamalıdır. Artıq işləyən generator və frame-by-frame işləri saxlanır.
