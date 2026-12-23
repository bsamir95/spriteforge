# Terrain World, v1 (opt-in mixed raster)

One canonical recipe is rendered by the shared application core. The elevation
height grid determines the width and height (4–24 cells, 32 px per cell);
rivers/lakes/bridges and trails are expressed in world pixels. The projected
image uses the elevation renderer's originY padding and raised surface
projection. Routing PNG is in unprojected coordinates: white = water or bridge
rail, black = dry ground or deck. Cliff connectivity remains in cardinal
elevation links; links crossing blocked mask pixels are removed. Do not use the
mask alone for elevation movement.

`terrain.world.example` returns a complete example recipe. Preview validates
the whole recipe and composes the ground/water, projected elevation and dry
trail while preserving bridge pixels. Water and bridge footprints are
disallowed within 5 pixels of raised/changed projected terrain. Trails that
overlap those surfaces, wet water or bridge rails are rejected. These are
conservative v1 constraints: water and paths are restricted to lower ground;
the renderer does not support elevated waterfalls or grade-following paths. A trail may meet the dry lower apron of an organic south-facing ramp only where the projected renderer proves the final pixel belongs to level-zero ground, not an occluding cliff or ramp face. To make this join reproducible despite
stochastic trail edge noise, the optional endpoint property `rampApproach:[rx,ry]`
marks a south-facing ramp cell. Its path endpoint must be centered eight pixels
south of that cell, width eight. The renderer validates each pixel in the
six-pixel-wide connector strip against final projected level-zero ownership;
misplaced markers and unsafe ordinary paths are rejected. Deleting the path
also deletes its marker; an edited endpoint must keep the exact coordinates or
remove the marker.

`terrain.world.stroke` atomically previews the existing elevation brush kinds
(height/erase/ramp/remove-ramp), validating the complete result. `save` takes
the reviewed fingerprint and expected project version, creates one editable
raster draft and stores the recipe. `open` recomputes the source recipe, not
external pixel edits. Undo removes the saved draft as one revision.
`terrain.world.export` creates world.png, world.json (recipe, metadata, hashes),
and routing-mask.png; there is no native tile-map claim in this export.

Current map construction is an original pilot guided by the readable
grass–shore–cliff hierarchy in Stardew Valley official media, SLYNYRD's
top-down tile tutorial, and terrain metadata principles in Tiled and Godot.
No third-party artwork is included. Visual quality requires further review.

### Dry ground materials
An optional `materials` map matches the elevation grid, with character codes `g` (grass), `s` (soil), `v` (gravel), `f` (flagstone). Old recipes lacking the field retain their exact raster. The browser Material brush uses the same core operation `terrain.world.material_stroke` with `stroke:{kind:'soil'|'gravel'|'flagstone'|'grass',points:[[x,y]],radius:0,selection:'stroke'|'fill'}`. Four-neighbour fill is bounded by eligible dry flat cells and the existing material. A stroke touching blocked cells is rejected atomically; grass erases material. All rendered material pixels remain within painted tiles, and trails render above material. The renderer protects an 8 px buffer around water, bridges and altered elevation. This intentionally conservative first pass supports only level-zero ground; it is not a native autotile atlas or multi-height painter. Saved recipe replay preserves material and does not change routing. Visually inspect a preview before saving.

Opt-in `materialArt:'organic'` (Ground material style → Organic) rounds soil and gravel boundaries with coherent world-space irregular retreat, and replaces repetitive tile marks with jittered clusters and subdued tones. Flagstone keeps its classic paving pattern, and `classic` or absence of the option preserves previous pixels. The mode paints only within eligible selected cells; routing and trail overlay are unchanged.

An opt-in `materialArt:'landscape'` mode joins adjacent different dry materials without the double-grass gap. Grass borders retreat through a coherent distance field, compacted soil and gravel use original world-space jittered clusters, and flagstone uses deliberate staggered masonry. The earlier classic and organic variants remain byte-compatible. The brush still respects selected grid cells rather than freely shaping arbitrary terrain; all water/elevation exclusion rules are unchanged.
### East/west grade connectors
Optional organic-only `elevation.lateralRamps:[{x:7,y:2,direction:'east'},{x:2,y:2,direction:'west'}]` declares a high cell with one-level-lower landing in the named direction and a level high approach behind. Both approaches must be ordinary flat cells and the south side must be exposed (at most the lower level). This prevents projecting the slope under an adjacent upper face. Old `ramps:[[x,y]]` still means south-facing and renders exactly as before. The graph links the high approach to the slope and the slope to the lower landing, but blocks perpendicular crossings on a lateral ramp. The organic grade function projects each cross-section down continuously; its south-exposed rock face is retained rather than painting a dirt stripe on a vertical cliff. The brush direction dropdown also exposes these options in Terrain World. Short surface-only flared aprons visually connect the grade to both landings. Add using the ramp brush with `direction:'east'|'west'`, remove with the existing remove-ramp brush. This does not implement north-facing ramps, arbitrary diagonal movement, steep multi-level slopes or free-motion physics. Run `node scripts/check-lateral-elevation.js` for native Godot graph proof.
### Raised organic paths

Optional `elevatedPaths:[{level:1,points:[{x:95,y:64,width:12},{x:176,y:72,width:15},{x:176,y:120,width:8,rampTop:[5,4]}]}]` works on the default example. Each path is rendered in world space and projected only onto the final visible owner of a same-level organic top surface. A path crossing a different coarse or organic level, a ramp cell, an occluded pixel, a face, water or bridge is rejected in its entirety. The explicit `rampTop` marker requires the endpoint eight pixels outside a real south, east or west ramp mouth and a matching-level flat high cell; a strictly validated six-pixel strip reaches the upper ramp mouth without painting the ramp itself. The lower approach is authored with `rampApproach` in the existing low-level paths array (level zero only). For a ramp at cell (rx, ry), use width 8, y=ry*32+16 for lateral approaches, and x=rx*32-8 (west low or east high) or x=(rx+1)*32+8 (east low or west high). Both markers refer to the ramp cell, and direction comes from the canonical connector. South coordinates remain unchanged. This does not add new movement links or arbitrary slope painting. The projected `elevated-path-mask.png` is exported with its hash in metadata for audit. Recipe replay and SDK save/open work; the exact JSON recipe editor can edit these optional fields.
### Grid waterfall integration (bounded, opt-in)

The canonical world recipe accepts an optional separate
`waterfall:{upperCell:[x,y],rivers:[...],lakes:[...]}` feature. It uses the
same standalone waterfall geometry and six-frame renderer, and requires a
grid south-facing drop of one or two levels with an aligned wet lip, connected
wet source and receiving basin. Organic relief and lateral ramps are not yet
supported: their different projection needs a dedicated ownership model.
The two source/basin cells are conservatively blocked in the world routing
mask and graph (not a swimming or free-physics system). Regular water/bridge,
path and painted materials cannot overlap the reserved cells or the projected
waterfall pixels. Decoration is excluded as well. Invalid recipes fail before
save. The ordinary waterway may be authored separately away from the fall.
Source and face masks are exported as `waterfall-mask.png` and
`fall-face-mask.png`. The existing world motion and animated Godot exports
also accept waterfall-only recipes and retain six-frame timing and identical
routing geometry. A native example recipe is
`scripts/fixtures/world-waterfall-recipe.json`. Enter it via the editor's
exact JSON control or API; there is no dedicated waterfall drawing brush yet.

Optional `waterfall.artRevision:2` selects longer gravity-aligned ribbons,
subtle impact rings, and restrained highlights; omitted/1 retains the
original exact artwork. It does not change projection, occupancy, collision,
or the maximum 24px lip. Compare the one-level baseline fixture with
`scripts/fixtures/world-waterfall-refined.json` (two levels, 48px drop).
Both remain bounded two-cell grid-waterfall pilots rather than continuous
elevated river networks.

The optional `t` material code (`kind:'tilled'` in the material-stroke operation) renders deliberately aligned furrows for cultivated ground. Natural soil remains `s`. Rows share world coordinates across selected cells, end inside a compact soil rim, and follow the existing dry-ground safety policy. This is an authored ground texture, not a crop-state simulation.

### Reconstructed cliff appearance

For organic elevation, `elevation.artRevision:3` exposes a reconstructed
sculpted stone appearance (Terrain World → Cliff appearance → Sculpted rock).
It uses broad irregular facets, directional shading and a broken grass lip
rather than the previous small masonry-like courses. Granite and sandstone
remain selectable. Existing recipes keep revisions 1 and 2 unchanged;
the new art does not change elevation geometry, route links or collision.
The village proof uses revision 3. This is a new reconstruction inspired
by the saved December 22 output, not a pixel-exact recovery of lost source.

### Opt-in natural dry trail art

Set `pathArt:"natural"` on a Terrain World recipe to select curved-trail renderer revision 3 for both ground and elevated cığırlar. This mode uses the existing variable-width curve raster and preserves its exact alpha coverage, bridge and ramp validation, and projected ownership. Warm earth, short discontinuous edge incursions, quiet compact soil tones and small seed-based clusters replace the continuous darker rim. Same-level elevated trail branches share a union render, so one branch cannot impose an artificial interior outline on another. Existing recipes without `pathArt` still replay revision 2. The standalone `terrain.trail.preview/save` also accepts `rendererRevision:3`.

Reference principles: [SLYNYRD top-down tiles](https://www.slynyrd.com/blog/2019/8/27/pixelblog-20-top-down-tiles), [part 2](https://www.slynyrd.com/blog/2023/3/26/pixelblog-43-top-down-tiles-part-2) (restrained contrast, balanced reusable clusters). No third-party artwork was copied. This is an art-only revision; paved-junction geometry and round end caps are unchanged and remain a separate authoring concern.

For new work, `elevation.artRevision:4` is an optional natural rock and
earthen ramp finish, and `pathArt:"natural"` selects refined dirt paths
(in both cases through the Terrain World controls or the shared recipe).
The same-level path network is rendered together to avoid crossing outlines.
Dirt routes terminate at the actual painted flagstone/tilled material
boundary rather than drawing rounded ends over them. Graph, elevation,
path geometry, collision, water and bridge rules are unchanged. Reopening
older recipes does not silently opt them in.
