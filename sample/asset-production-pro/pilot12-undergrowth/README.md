# Woodland undergrowth, pilot 12

Original native pixel-art props, authoring fixture `node scripts/fixtures/asset-production/woodland-undergrowth.js`. All four props are created as independent layered SpriteForge assets using `draw.stroke` through `workflow.batch`; no external source image, generated image or scaled existing sprite. The accepted quiet meadow source project is imported into an independent in-memory project and remains untouched.

| Asset | Native canvas | Foot/pivot (pixels) | Scene footprint |
|---|---:|---:|---|
| Woodland fern | 24×22 | 12,18 | nonblocking |
| Meadow tuft | 20×18 | 10,14 | nonblocking |
| Yellow woodland wildflowers | 20×22 | 10,18 | nonblocking |
| Low woodland bush | 30×24 | 15,20 | 12×6, centered at foot |

Nonblocking members omit collision fields; the existing scene schema rejects empty footprint arrays. Pixel scale 1 at a 32px tile. Palette harmonizes with Pilot10 quiet meadow and restrained upper-left light; flowers intentionally have slightly stronger warm accents. Native PNGs and corresponding editable archives accompany the proof. The 448×320 clearing is rendered through `scene.stage.preview` with sparse hand-selected group placement, not a claim of a new prop brush algorithm. The separate PNG sheet shows native art on accepted meadow and a nearest-neighbor 3× preview.

Proof checks: all assets binary alpha, no clipped edge, palette locked, unique PNG hashes, pivot and optional collision metadata, independently restored editable archives matching PNG exactly, saved scene and imported portable project exact render, unchanged original source bytes. Four distinct plant species/forms, not four variants of one species. No engine runtime retest in this fixture.
