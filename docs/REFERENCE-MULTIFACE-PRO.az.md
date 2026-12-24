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
