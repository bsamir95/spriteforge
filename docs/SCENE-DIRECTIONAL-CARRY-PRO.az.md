# Scene Directional Carry Pro — ön, sol və sağ dünya obyekti

Baza `e1b2188`, branch `work/scene-directional-carry-pro`. Yeni `scene.player.carry.mode:'three'` açıq opt-in. Əvvəlki yalnız ön pilot və carry olmayan rejim default olaraq eyni qalır. Arxa/diaqonal real daşıma hələ dəstəklənmir; 7 native direction klipinə sahib olmaq 7-direction gameplay demək deyil.

## Native reusable contract

- Eyni source actor və native `Wooden floor crate` layer-i; hər reviewed direction öz definite crop/anchor/floorOffset metadata-sını faktiki RGBA-dan çıxarır. Down 9×6, anchor[4,6], offset[0,2]; left8×8 anchor[4,8], offset[-9,3]; right8×8 anchor[4,8], offset[10,3]. Yan proyeksiya 1.5× ölçu guard və ön native object palette subset; arbitrary mirror/3D reconstruction deyil. 72 native action frame (3×24), 15 body+world separated recomposition exact, 57 held exact; bütün held isolated hand contacts, zero erroneous world grips. Art prior approved native profile, premium iddiası yox. Original front crate eyni, əlavə 2 side PNG mənbə actor layer-dən.
- Reuse single world prop node. World orientation sabitdir, only matching facing + rounded exact ground approach accepts F. Held mode down/left/right turning & locomotion, up/diagonal blocked. Release event actual matching variant texture and anchor swap + exact target; invalid side AABB/edge collision reject, grasp only hide, no duplicate or teleport. Run/Dig/Mine unchanged in ordinary world; held interactions lock. Direction/palette/width/offset/clip/event/ownership malformed manifest rejected. Portable optional mode strict, missing side clip/ref rejected.
- Existing saved front actual export byte exact preview/Godot/Phaser. Godot 352 valid earlier flag combinations exact incl32 front-only, 1696 same rejects; Phaser full previous front ZIP hash exact. New optional literal extends only 7 existing descriptor schemas by 287 bytes (compact count unchanged). No new tool ID.

## Actual Godot/Phaser acceptance and pixel quality

`sample/character-scene-directional-carry-pro/evidence/scene-directional-carry.spriteforge` SHA `d67ec61727bd842ae558c84f360590ecde21ca6a6d44897edd8fbbf956c01120`. Source unchanged Willow 384×320,13 props including single watched crate. Actual Godot F input action and actual Playwright F key Phaser: 3 complete pickups/drops, 12 once-only direction events, each 7/5/8 actual clip index; x left/right8px/s, y down4px/s; actual side well collision x166/x126 blocked Idle, wrong orientation and 3px miss rejection, bounds/AABB rejection, repeat lock, up/diagonal unsupported. Other 12 props exact, single node/identity. Invalid geometry tests may inject actor position explicitly through QA hook; successful movement uses real input and events, no gameplay teleport. Actual native exports SHA in fixture proof.

Independent framebuffer oracle caught Phaser4 Canvas roundPixels half-texel width/height expansion, created duplicate edge pixel. Fixed camera roundPixels false **only three mode**, explicitly rounded native positions intact. 7 actual native screenshots and nearest 4× crops verify every sampled opaque actor+crate pixel exact (351,295,298,297,296,316,351). Static comparison versus native editor preview outside actor+crate: 121856 pixels compared; 993 differences exactly ±1 RGB and all on existing semitransparent prop texels; 0 opaque/alpha or >1 discrepancies. Not claiming full compositor byte equality on translucent colors. No image generator/compositing used in screenshots. Godot raw import alpha border dilation may adjust invisible RGB only; visible RGBA exact.

UI optional mode dropdown front-only vs three, help explicitly says world orientation constraint. EN1440/AZ390 actual preview/export, both manifests equal, mode switching/disable/save/reopen, source unchanged. Wrong direction cannot silently show fake action. User-facing F/arrow instructions in Phaser export. Exact approach is deliberate pilot constraint; future UI hint should indicate valid ground position without affecting scene artwork.

## Combined actor & current limits

`3ff9f79` native integrated field actor + `9eeacd1` actual timeline board: 366 frames/56 clips in both engines, previous 336 exact, 30 front/right Dig/Water, 5691 old layer/540 new isolated, 6681 reopen, 450 inactive-layer blank. `evidence/scene-integrated-field-carry.spriteforge` SHA `34137b157d92dc832a25a77e13e406e91c85d2346299d0773d66127c6dc105d1` merges that same actor into real three-direction Willow scene; both generated game ZIPs byte-identical to independently tested three-direction fixture. Editable reopened actor contains field clips. Partial field clips deliberately not active in existing all-direction legacy controls. Field material state (bare→dug→wet) next, not claimed as implemented. See `docs/CHARACTER-NATIVE-FIELD-PRO.az.md` for contact coordinates and plan. No main/push/release.

Reproducible QA (new output dir):

```sh
node sample/character-scene-directional-carry-pro/prepare.mjs /tmp/three-carry
bash sample/character-scene-directional-carry-pro/run-godot.sh /tmp/three-carry
node sample/character-scene-directional-carry-pro/check-phaser.mjs /tmp/three-carry
node sample/character-scene-directional-carry-pro/ui-three.mjs /tmp/three-ui
node sample/character-scene-directional-carry-pro/check-integrated-actor.mjs /tmp/combined-carry /tmp/three-carry
node sample/character-scene-carry-pro/surface-parity.mjs /tmp/three-carry/scene-directional-carry.spriteforge /tmp/three-parity
```

Actual SDK/CLI/REST/compact lean MCP preview PNG and both engine ZIPs match final fixture hashes across all four surfaces, read-only. Evidence `surface-parity.json`, no duplicate image base64. Focused directional carry 2/2, runtime unsupported carry tag negative rejects; latest broad regression recorded separately.

Full regression: 762 total, 761 pass, 0 fail, 1 existing skip; actual node --test --test-concurrency=6 tests/*.test.js (538432.06ms).
