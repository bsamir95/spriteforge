# Native Field Action Pro — başlanğıc pilotları

`work/character-native-field-pro`, baza `dc4b935`. Əvvəlki 7-view load master və bütün legacy kliplər qorunur. Dig/Water ayrı native single-view editable source duplicate-lardır, hələ yeddi istiqamətli master-ə əlavə edilməyib.

- `b303d0e` Dig: 7 native front frame, `dig_ground` yalnız torpaq kontaktı kadrında; actual visible blade/soil contact, 14/14 palm, old9 + source8 exact, 288 layer renders, actual Godot/Phaser 3 clip/16 frames each. SHA `dbb238543b73a5b6b6639697196a4d06137d059ffb13a9af52d990bbe8ae5a1d`. Alət/sap, soil FX ayrı editable; FX y31 boundary, crop aşkar edilməyib. Art 7.2→7.8 (dörd variant); full excavation gameplay deyil.
- Water: 8 front frames, 3 visible FX frames, `pour` event first wet frame; 8/8 held visible palm, feet exact, min2px margin, body+tool connected, intentional separate water drops. 306 individual layer, actual Godot/Phaser 3clip/17 frames each. SHA `db2f5399e6e4c52d16717d4cf15264fb5f2d07d039fd9ce7fd1728a506bfae3c`. Art 7.8. Native authored tilt states, arbitrary continuous rotation deyil.

## Növbəti konkret iş

1. Real world pickup/drop pilot: bir explicit prop və native action klipləri, mövcud Scene Editor opt-in. Yerdə world prop görünür, grasp zamanı collider və prop hide; exact held authored composite preserves natural occlusion; release sonrası dünya prop yeni yerində görünür. Ground/held socket metadata from actual isolated crate; prior Run/Dig/default exports exact. Only directions with accepted clips; straight back unsupported until contextual physical/visual proof. No fake foreground/glow. Real keyboard + collisions + timing tests Godot/Phaser; full rollback/invalid inputs.
2. Reusable action attachment/merge plan: same rig, exact source/palette/frames, explicitly validated layer/chain role mapping and independent prop layers, non-destructive preview; no new arbitrary framework without need. Current crate-specific merger is fixture, not public API.
3. Dig/Water side/diagonal/back pilots with true tool grounding, event timing, art gate, integration to same actor once compatible. Plant/Harvest thereafter. No claim all 37 native clips complete.
4. Keep native 1× resolution and map-scale object consistency; use shared component geometry for diagonal box shapes. Art and technical separately scored. No main/push/release without approval.
