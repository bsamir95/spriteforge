# Scene Native Carry Pro — real dünya obyekti pilotu

Baza `80b9292`, `work/scene-native-carry-pro`. Əvvəlki 8-view Idle/Walk/Run, 7-view native pickup/carry master və legacy generatorlar saxlanılıb. Bu mərhələ generic animasiya preview yox, oyun daxilində **bir real dünya obyektinin sahibliyini dəyişən** opt-in mexanizmdir. Ön (`down`) istiqamət pilotu: bütün 8 istiqamətdə daşıma iddiası yoxdur.

## Contract və təhlükəsizlik

- `scene.player.carry:{propIndex,carrySpeed}` yalnız explicit eight views, native authored integer anchor, explicit walk speed + Y projection və ≤ walk carry speed. Seçilən statik prop non-colliding, style-familysiz və native exact crop (9×6 ground crate, anchor [4,6]) olmalıdır. Offset [0,2] asset raster bounds əsasında çıxarılır, əl ilə təxmin edilmir.
- Dörd native klip (7 pickup, 5 putdown, 4 idle, 8 walk), once-only `crate_grasp`, `crate_lifted`, `crate_grounded`, `crate_release`. 5 world body-only +19 actual held composite. World draw recomposes exact original native pixels, 38/38 isolation hand contacts held, 0/10 world false contacts; intentional occlusion saxlanır. Qutu crop/palette/scale dəyişməsi, wrong hold/event, yanlış yer/collision reject. Yeni prop snapshot/refs qorunur; portable schema və missing refs reject; preview/save/export yenidən core raster yoxlaması.
- F ilə world→picking→held→putting→world. Native rounded ground anchor match, reject misaligned və unsupported facing; world prop hide yalnız grasp, show/move yalnız release, başqa prop toxunulmaz; colliderli selected prop qəsdən dəstəklənmir. Hərəkət picking/putting kilidli, held yalnız Down/S, Run/Dig/Mine override etmir. Maşın 8 ground px/s × .5 = 4 screen px/s. Real collision stop, idle on obstruction; invalid drop/edge/collider reject. No teleport input; adversarial QA geometry probes may inject position to verify rejection, actual successful loops real input.
- Opt-in generated Godot/Phaser runtime; no-carry legacy bytes exact. Godot əvvəlki 320 valid flag combination same/704 invalid same. Phaser HTML export F help only when opted in. Registry carry sub-schema əlavə 1547 bytes across 7 existing scene tools, compact 19 unchanged; historical frozen oracle untouched, exact previous schema after removing additive carry field.

## Real acceptance və UI

`sample/character-scene-carry-pro/evidence/scene-carry.spriteforge` SHA `cee651808479982cf75c3cd1a9bb72398d42fe86d740d17841e13e73f19538da`, real editable native Willow Market. 384×320, 120 original terrain cells, 12 original props + one exact native ground crate. Runtime each Godot 4.8 and Phaser 4 actual 7 pickup/5 putdown/8 walk frames, 2 complete cycles, 8 exact events, same single prop identity, collision y≈224 and ~4px/s speed, wrong direction/misaligned/blocked/out-of-bounds reject. Godot InputMap F action (not physical OS keyboard injection), Phaser physical Playwright F. Fixture original spawn behind tree; actual visual acceptance additionally separate clear-path fixture at [3,5] with exact unchanged map/actor. Real F→down→F, device scale3× screenshot crops (no postprocess/art replacement), crate moves from (112,178) to (112,190). Source unobscured due normal perspective, render still small native crate and not premium.

Scene Editor optional collapsible section, localized EN/AZ/RU, only eligible front authored actor; explicit prop selection and speed; desktop 1440/AZ390 actual UI select/preview/both ZIPs, disable, save/reopen unchanged actor. User can choose a compatible placed world prop; arbitrary objects, collision carrying, all-direction carry, inventory or full gameplay AI are **not implemented**. Imported crate source must match authored crop. Legacy UI hidden when unavailable; removing selected prop disables carry, removing preceding prop shifts its index; switching map/anchor/direction off clears stale choice.

Reproduce (repo root):

```sh
node sample/character-scene-carry-pro/prepare.mjs /tmp/sf-carry-proof
bash sample/character-scene-carry-pro/run-godot.sh /tmp/sf-carry-proof
node sample/character-scene-carry-pro/check-phaser.mjs /tmp/sf-carry-proof
node sample/character-scene-carry-pro/prepare.mjs /tmp/sf-carry-clear --clear
node sample/character-scene-carry-pro/clear-visual.mjs /tmp/sf-carry-clear
node sample/character-scene-carry-pro/ui-carry.mjs /tmp/sf-carry-ui
node sample/character-scene-carry-pro/surface-parity.mjs /tmp/sf-carry-proof/scene-carry.spriteforge /tmp/sf-carry-parity
```

## Paralel field increment

`0980c7a`: right Dig 7 native kadr, old9/source8 unchanged, 14/14 visible palm, real blade-soil event `dig_ground`, separate soil FX, Godot/Phaser 3 clips/16 frames. SHA `233a3d10248cffad7a8bee9046bdefb397a9d4bcc11e243966ed604692a0265f`. Independent art 7.5 (face/upper far palm yaxınlığı, sap konturu); acceptable but improvement required. `09aea1f`: right Water 8 native frames, identical 1210ms and pour event, visible grips8/8, three separate FX frames, no clip/margin≥1, real Godot/Phaser 3/17. SHA `5f8c184cc96232ff421008dc40444bb729e15f4fbcc2453afca49f66eb21a3b0`. Independent visual7.8. Both source-preserved field prototypes, no runtime crop/soil watering claim.

## Next

1. Reusable same-actor held object contract, support approved side/diagonal pickup/carry with explicit per-facing offset and native object projection, then rear `up` in gameplay context (do not force foreground or oversize qutu).
2. Unified native field action transfer, left/back/diagonal Dig/Water, actual terrain impact/pour event and gameplay; Plant/Harvest after. No gratuitous feature noise; all direction behavior must be honest.
3. Prior world runtime, source palette, native pixel density, test and backup retained. Main/push/release yalnız ayrıca təsdiqlə.

Actual SDK/CLI/REST/compact lean MCP surface parity: same saved editable scene, scene preview PNG and both Godot/Phaser ZIP bytes exact through all four (image delivered separately in lean MCP; no duplicated image base64), source/version unchanged. Proof `evidence/surface-parity.json`. Two focused native carry tests PASS, including four tampered saved archive probes. Desktop/mobile actual UI proof. Full suite result recorded separately when finished.

Full regression: 760 ümumi, 759 keçdi, 0 uğursuz, 1 əvvəlki skip (373365.6 ms), actual node --test --test-concurrency=6 tests/*.test.js.
