# Reference Studio — üç görünən müstəvi, native material

Baza 6483c7a, work/reference-multiface-pro. No main/push/release. Pilot 39ba1d2. Əvvəlki single-plane və komponent assembly dəyişməyib.

## 1. Arxitektura və vizual müqayisə

İki mövcud upright projection aləti ayrı face yarada bilir; mövcud komponent assembly yalnız native integer translate edir. Amma birlikdə üst səthi və üç ortaq kənarın tək piksel ownership-ni yoxlamır. Source artıq çəkilmiş material hissələrindən istifadə edirik; heç bir gizli səth, avtomatik geometry/lighting inference yoxdur.

[R. Schlitter, Graphical Projection](https://www.slynyrd.com/blog/2018/4/12/pixelblog-4-graphical-projection-part-2) və [More Isometric Pixels](https://www.slynyrd.com/blog/2025/1/23/pixelblog-54-isometric-pixel-art) — material/işıq/piksel klasteri və ayrı lay prinsipləri. [Microsoft rasterization rules](https://learn.microsoft.com/en-us/windows/win32/direct3d11/d3d10-graphics-programming-guide-rasterizer-stage-rules) — shared edge ownership konsepsiyası. Native implementation exact closed outer aperture və deterministic shared-edge tie priority istifadə edir, GPU rasterizer iddiası deyil.

Actual SDK native draw.stroke ilə front24×22, right10×22, top24×8 əldə edildi. Output 64×64, joint [36,23], left[12,23], right[46,15], height22. 528+220+192=940 native visible texel. V1 sadə kub; V2 source framing, tutacaq və grain refinement daha aydın obyekt yaradır. Mövcud müəllif produce-crates daha üzvi və bədii üstün qalır. Premium artwork deyil, işlək üç-face proof.

![V1, V2 və native əvvəlki authored produce crates](../sample/reference-multiface/v2/project-crates-comparison-4x.png)

## 2. Təhlükəsiz birgə proyeksiya

`reference_multiface.preview/apply` contract:
- name, planar:true, canvas width/height, geometry joint/left/right absolute edge coordinates + common upright height; faces front/right/top with native assetId/layerId/sourceRect.
- Front/right exact source width = horizontal dx; height same upright height. Top source width/depth 0.5–2× projected grid size as explicit input. Fully opaque visible isolated native rect, matching project scale and perspective where declared, source protection/no overlap and locked palette.
- Shared far top corner derived from geometry, three planar independent layers. Pixel-center inverse nearest-cell integer math, closed convex outer outline and fixed front→right→top priority only at exact shared edge samples; explicit union coverage invariant. No interpolation/new colors nor hidden side.
- Per-face source/sample/distinct/dropped/rare color loss, no entire source color loss accepted, luma measure numeric (not lighting score). No source writes, preview fingerprint and version, approved copy/new asset one Undo, editable layer stack; spatial metadataNeedsReview true, no inferred collider/pivot.
- Independent synthetic 9,216 geometries/4,202,496 tested centers/12,096 exact seam ties, zero holes/interior overlaps. Independent actual 658px tie geometry (2 shared +4 outer) exact RGBA oracle; separate half-open each face would otherwise miss 3 outer and double 1 joint. A more severe 45° case misses 25 and double 9. Exact ownership matters on oblique planes.

Actual frozen V2 940 native pixels all retained; exact source texture color and source preservation; independent UI-less parity SDK/CLI/REST/compact lean MCP, source, new editable three-layer Props draft, Undo/Redo, portable reopen, guard invalid cases rejected. Numerical source/face data in evidence folder.

## 3. Fərqli material və maili üzlər

İkinci actual SDK original stone plinth, 56×48 native canvas joint[32,24], left[12,20], right[44,18] height12. Front20×12 240/240, right12×12 144/144; top20×8 160 source, 168 projected, 136 distinct source (24 lost, 15%). All source colors retained and no rare loss; 556 opaque, 0 hole/interior overlap, 4 shared seam ties, 0 new color. Mean projected luma front/right/top numeric guide; original source already has directional material ramp. Editable 3-layer native archive reopens exact, source unchanged. Səthləri real source-texel-dən götürür; ümumi materialı və üzvi təbii qayanı avtomatik tanımır.

![Daş plinth və mövcud native sandstone art (fərqli obyektlər)](../sample/reference-multiface/stone/comparison-4x.png)

Native stone plinth memarlıq materialı kimi oxunur, əvvəlki natural sandstone daha üzvi və bədii üstündür; müqayisə material və həndəsə ilə məhdud. Eyni reusable nüvə fərqli material, nisbət, hər iki maili üz və top loss warning ilə işləyir.

### İnterfeys və test

Core + adjacent regression 10/10 (multiface2, plane5, component assembly3); root focused 11/11 (multiface, plane, structure, static module routes); independent new tests 2/2 (actual V2, tie geometry and 14 invalid inputs, SDK/CLI/REST/compact lean MCP PNG parity; one copy/source/Undo/Redo/reopen). Bu run-lar overlap edir, toplama ilə şişirdilmir. Tam repo regression deyil. Actual Chromium EN1440/AZ390: current Reference Studio entry; project-wide source asset/layer selection, rectangles, common geometry, exact native reference 940 pixel, invalid height refused, review invalidation, new 3 editable layers, one Undo, original unchanged, no overflow. Output spatial metadata əl ilə review.

![Actual mobile UI](../sample/reference-multiface/evidence/browser/assembly-preview-390.png)

Native source replay: `node scripts/reference-multiface/draw-wood-faces-v2.mjs /tmp/wood-proof`; `node scripts/reference-multiface/draw-stone-actual.mjs /tmp/stone-proof`. Root PNG byte matches both frozen fixtures.

## 4. Actual oyun scene, eyni üslub və miqyas

Willow Market ayrıca surətdə 384×320 native map, 120 editable tile, 14 props, 32px actor. Wood canvas64×64, görünən 34×30, position[240,219], anchor[25,43], explicit manual footprint 25×8; stone canvas56×48, görünən 32×22, position[302,187], anchor[28,33], footprint24×8, no inferred metadata. Original terrain, style, six input sources unchanged, both exported prop PNGs exact and portable reopen. Actual Phaser4 canvas verifies all 940 timber and 556 stone opaque pixels, specific physics stops y207 and y175. Actual Godot4.8 native TileMapLayer 120 cells, 14 props, 15 reachable footprints+4 world edge, player walk/Y-sort/canopy; headless no framebuffer screenshot. Source replay script creates native scene exact.

![Native actual Willow Market with two assembled assets](../sample/reference-multiface/evidence/scene/scene-native.png)

Wood fits scale and color reasonably; stone still regular/mechanical compared with native arch/rocks. Scene proof indicates real engine compatibility, not premium asset pack or automated full-object reconstruction.

## 5. Üç əvvəllər yoxlanmamış xarici referans

Pinned official CC0 DCSS sealed_door (framed front), misc_lamp (curved metal/flame), misc_box (already projected) native32×32; exact source hash/blob/unknown-license check. Actual SDK import, explicit region selection and style fit, visible RGBA canonical exact. Sealed_door region 252 opaque, lamp 24 opaque+11 partial+29 transparent, box 143 opaque. Raw box PNG trailing content rejected; lossless canonical fallback, original preserved. All three outside default project palette, perspective/lighting unknown warnings. Manual independent review declines multiface: door single flat front, lamp nonplanar/mixed, box already sheared faces and shadow; no independently available front/right/top rectangles. This is an explicit human decision, not an automatic semantic abstention feature. No hidden faces invented, no arbitrary crop forced.

![External reference region review](../sample/reference-multiface/external/selection-review-4x.png)

Sources and attribution: [external holdout manifest](../sample/reference-multiface/external/README.az.md).

## 6. İş axını sürəti — yalnız ölçülmüş sürtünməni azaltmaq

Mövcud panelin ilk defaults bir 64×64 pilotun koordinatları idi; fərqli face ölçüsündə 9 numeric geometry field əl ilə dəyişirdi. Explicit **Fit geometry to selected face sizes** istifadəçinin selected source rect ölçülərindən front level, right slope = top depth, 0–4 native pixel padding hesablayır. Source dəyişmir, heç bir həndəsə tanıması deyil, output coordinates editable; unequal front/right height, invalid top width, clipping/256 canvas reject. Review invalidates on refit. Actual EN1440 V2 8/9 field dəyişiklik button ilə doldu, 42×38, 940 native output/0 source loss; AZ390 stone 9/9 values, 40×28, 544 native output, no loss (different front-level geometry, əvvəlki maili stone 556 output-la müqayisə deyil). SDK preview object actual UI API ilə exact; project version/source unchanged. UI speed step targeted, no redundant screen.

![Əsl fit düyməsi, fərqli stone source dimensions](../sample/reference-multiface/evidence/fit/stone-fit.png)

## 7. Qərar və qalan iş

Verified three-face assembly and source-size workflow; original single-face/structure and component assembly preserved. Artwork simple, rectangular block geometry, arbitrary image material extraction/curved/nonplanar objects, inferred hidden side, automatic consistent lighting, premium game art not solved. Next meaningful direction is **controlled face texture restoration/annotation on an actual real object** rather than many new UI tools. No main/push/release for these new changes.

Final adjacent focused after fit UI: **13/13**, zero fail/skip. External source SDK replay, frozen visual and exact original blob/license data tracked. Scene replay byte-identical. Full repository suite not rerun.
