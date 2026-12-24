# SpriteForge 0.5.0 · Development preview

This is development source for 0.5.0, not a tagged or published release. The last published source preview remains [0.4.0](RELEASE-0.4.0.md). Run from source with Node.js 24, `npm ci`, and `npm start`. No installers, registry publication, or itch.io update are included here.

## Highlights

- **Reference Studio** brings local PNG and JPEG preparation, checked selection edits, protected regions, material tone adjustments, and export together. Reviewed changes can be saved as an editable copy.
- **Selection** supports adding or subtracting freehand contours, keeping chosen colors, and trimming fully transparent pixels. Assisted suggestions are experimental: the tool may abstain when adjoining regions share ink.
- **Style profiles** can be saved and reused. Supported settings may be opted into for material ramps, light direction, contours, and the procedural Item Kit's camera and pixel scale. Profiles are not a general raster style-transfer system.

## Verification

The security and data-integrity work based on merged `78cd075` is a separate release candidate, not a publication. See [audit acceptance gates and evidence (AZ)](RELEASE-INTEGRITY-PLAN.az.md) for the updated limits, archive compatibility, runtime package and remaining verification. Historical test counts below apply to the earlier reference candidate only.

- 287 automated tests passed on the Reference Studio candidate. One optional Tileset Creator transport-parity test was skipped in that run.
- A separate Chromium run imported a 48×48 lantern PNG, previewed the palette and material changes, saved an editable copy, and exported PNG + JSON. All 189 pixels targeted by the three metal tones were changed; all 805 wood and glass pixels stayed unchanged relative to the prepared reference. The exported PNG matched the preview. Godot 4.8 headless checked its dimensions and pivot.
- The candidate does not demonstrate automatic separation of shared contours. An independent first-use trial and Unity Editor playback were not verified.

See the [README](../README.md#reference-studio) for the workflow and the [roadmap](ROADMAP.md) for what is supported and what remains open.

For the incremental stabilization work, see [Phase 1 evidence and remaining checks](PHASE-1-STABILITY.az.md).
