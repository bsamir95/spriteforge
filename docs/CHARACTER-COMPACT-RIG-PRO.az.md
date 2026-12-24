# 1×1 native 16×16 compact character

Baza 7c49142, work/character-compact-rig-pro. User 24 dekabr 16:51 əvvəl 32×32, sonra 1×1 native profil və müxtəlif əlavələri yoxlamağı istədi. 32×32 art/rig/animation və əvvəlki V6 compact source qorunub.

## Compact anatomy, not downscaled art
- Separate canonical compact 16×16, [8,13] authored root/anchor, 1×1 16px world tile, independent physical proportions, shortened 3px projected neutral leg, head center y3.7, shoulders width5.5, 30° ortho yaw8, 16 persistent physical joints. Face marker eye/nose side same native cell (eye priority; disclose, no duplicate dot). Native pixel body authored layered clusters, not resize 32.
- motion compact-rig.json, walk-proof.json: 4 phase ×140ms, 560ms loop, step2 world units, physical speed7.142857px/s; screen x7.142857,y3.571429, diagonal magnitude 5.6469/vector x5.05076,y2.52538; fixed 14 physical links, root→hips control. 6/6 focused tests; actual 8 neutral+32 native marker frames, 640 solved joints max native error0, source unchanged, continuous world contact ~2.51e-15px, quantized theoretical max .709704px. Original physical model not scaled from 32.
- Actual Blender4.3.2 ortho guide, 16 bones and 8 poses, four keyed walking states×8 yaw=512 projected joint comparisons max .00002243px, pose cadence7.142857fps exactly. Blender optional proof only.

## Actual native art, clips, and visible contact
- art/compact-neutral.spriteforge and compact-walk.spriteforge, 8 linked direction × 1 Idle+4 Walk (40 native frames), 16 editable layers/bindings exact, 512 actual posed joint matches. All32 connected/no crop. Head/Hair rigid frame translation exact 64 layer renders; no equivalent head redrawing/duplicated face pixels. Eye count exact, nose collision priority; source V6 and 32 not replaced. SDK/CLI/REST/compact lean MCP PNG+JSON40 exact. 38/48 actual visible same-boot native marker samples, 10 unknown; measured cardinal max.5, dia .709704 target .5 not met. Wrapped actual first frame verification. No fake zero for hidden foot.
- Independent art QA 7.8/10 scoped 16px pilot. V6 comparator less detailed, new 8 yaw and clearer unique face/hair. Side/diagonal boots briefly overlap naturally and near/far arm 1px low-density detail weak; premium not claimed. Sufficient compact base for separate appearance/attachment tests, not a wholesale wardrobe claim.

## Actual usage
- Existing opt-in eight directionMode with projection .5 and authored [8,13], no production core changes. Native 16×16 in actual Willow Market Godot4.8 / Phaser4 both all8 inputs, 4 frames each, measured x7.142857/y3.571429, diagonals ±5.050763/±2.525381, collision y≈193, original120 native terrain cells /12 props unchanged. Actual Phaser framebuffer, generic Godot16 clips/40 frames. Original editable rig retained, scene import flattened playback. EN1440/AZ390 actual UI 8-view preview seek/play four frames, 560ms, no writes. No new full regression claim; previous 32 core affected49/49.
- Next one focused accessories/appearance test including 16 and 32, separate source and recipes, preserve head/body/pose/cadence/anchor/visibility. No push/merge/release.
