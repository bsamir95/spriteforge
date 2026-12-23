# Pilot15 — independent plan, native layer and constructor acceptance

Purpose: validate production building constructor, not judge a pre-created PNG. The oracle enumerates each input room's occupied cells and adjacent edges directly; it must not call the implementation when deriving expected occupancy, exterior edges, interior joins or blocking coverage.

| Case | Acceptance |
|---|---|
| Unseen asymmetric connected rooms | No overlaps, exact occupied union, distinct room metadata, exact perimeter (including concave inner corner), shared edges are joins not exterior walls |
| Unseen T plan + nonblocking porch | Room and porch are both occupied geometry, but only closed room footprints block; touching edges and room identity survive |
| Native pitch/roof forms | Valid roof forms receive nonempty opaque native layers; meaningful geometry differences are verified from pixels/masks, not only text metadata |
| Canvas, pivot and placement | Layers and PNG exactly native canvas, alpha binary, nonempty visible bounds, no clipping, palette locked when requested; no upscale/resampling of prior assets |
| Failure atomicity | Duplicate/overlapping/disconnected/holed/out-of-bounds/oversized plans, invalid style values, fingerprint mismatch and stale revisions fail without modifying workspace or source assets |
| Preview/apply | Preview is read-only; repeated identical inputs native RGBA byte exact; one apply writes one revision, source assets remain unchanged; editable layer order preserved |
| Save/Undo/Redo/portable | Apply renders identical PNG, Undo removes draft atomically, Redo/portable restore exact pixels and metadata; editable export/import where format supports fields |
| Real tool parity | Same inputs through SDK, CLI and actual compact/lean MCP share PNG + reviewed fingerprint/metadata; one native image in compact response |

Artistic grade is separate from technical acceptance. Constructor roof/wall geometry does not imply complete interior simulation, automatic gameplay collision, or one roof silhouette for every possible input. Any unsupported capability or geometry rejected by bounded contract is not promoted as validated.
