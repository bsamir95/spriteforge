# Waterway motion pilot
Opt-in motion uses six deterministic 120ms frames (720ms loop) on the existing recipe's exact static raster and masks. It adds staggered 2–4px ripples with restrained ink from the same water palette. Only existing deep-water base pixels can change; shore bands, static original highlights, bridge/deck and submerged shadows are immutable. No extra palette colors, no smoothing or alpha changes.
- SDK/MCP: `terrain.waterway.motion_preview` accepts the waterway recipe and `frame` 0–5.
- `terrain.waterway.motion_export` exports a 3x2 native PNG atlas, JSON frame coordinates, durations, frame and sheet hashes, same water mask and optional bridge/routing masks.
- `node scripts/water-motion-proof.js path-prefix` writes a native contact sheet and exact-palette GIF.
- `node --test tests/waterway-motion.test.js tests/waterway-bridge.test.js tests/waterway.test.js` tests exact pixels, deterministic cycle and real compact/lean MCP parity.

Currently standalone raster animation. No flow-direction field, waterfall geometry or native engine playback; a waterfall should follow a validated vertical height difference and dry/wet connection in the unified terrain system, not simulated by painting arbitrary streaks on this flat raster.

## Standalone elevation waterfall
`terrain.elevation.waterfall_preview` / `terrain.elevation.waterfall_export` accept a composite recipe with grid elevation, matching-size waterway world, and `upperCell`. The receiving cell is directly south. Exactly one/two levels are permitted; both wet regions must be linked, have a continuous aligned 8–24px shared lip, and fit inside the two cells. Conflicting ramps, bridges, unsupported organic relief or foreground occlusion are rejected. Source and basin water are projected into the real elevation image, and the falling-water height is the level difference multiplied by the configured rise. The six-frame atlas and two masks (all projected water and falling face only) use the same 120ms duration. Animation and water composition never alter pixels outside the projected water mask. This is a bounded proof, not unified scene integration or engine collision.

## Canonical mixed-world water motion
`terrain.world.motion_preview` / `terrain.world.motion_export` compose using the canonical `renderWorld` contract and its original seed, dimensions and optional water art revision. Deep-water changes are copied at the projected origin only if the static composed RGBA still equals the original water source. Six 120ms frames use the unchanged route graph, native routing mask and an explicit projected motion-candidate mask. Both water art revisions 1 and 2 preserve static art; each uses existing palette tones. Export remains a native raster atlas/JSON, not a live animated engine scene. World waterfall is still a separate bounded proof.

For browser playback, `terrain.world.motion_atlas_preview({recipe})` returns one PNG sheet with the same exact coordinates, timing and hashes as the exported ZIP; clients should clip/draw the frame regions locally, not issue six preview calls.

### Opt-in Godot loop
`terrain.world.motion_godot_export` reuses the canonical route project including original static world PNG, runtime graph and routing mask byte-for-byte. Its background is an AnimatedSprite2D loaded from the native atlas with 6 frames at 120ms and nearest-neighbor filtering; existing static export is unchanged. Run `node scripts/check-world-motion-godot.js` (or set GODOT_BIN) to compare actual decoded RGBA frame hashes and playback timing, then execute the existing graph/ramp/bridge traversal verification. This is a standalone raster route demo, not a native animated TileMap.
