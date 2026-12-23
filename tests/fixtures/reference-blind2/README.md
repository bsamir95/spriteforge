# Independent reference holdout 2

Two original 56×56 pixel-art sources drawn with the SpriteForge SDK before the blind reviewer saw the evidence. The JSON ownership maps and binary masks are independent authored truth. The analyst saw the public source and reference_vision.packet only; no truth or scores.

- freeze.mjs regenerates source and exclusive masks.
- packets.mjs <output directory> emits source and guarded packet only.
- frozen-proposals*.json preserves original, geometry, and one overlap repair. Individual raw proposal files are byte-exact.
- grade.mjs <checkout> <proposal file> <output dir> baseline|refined reruns the actual API, precision/recall, protected residual, exact composite and Undo.
- results-summary.json records actual measured outcomes; the six small native contact sheets are unmodified tool outputs. repro-manifest.json hashes all artifacts.

## Outcome

One-pixel opt-in contour refinement adds 10 correct pixels across the two sources with no new wrong selection. Combined recall rises from 49.37% to 49.76%, precision remains approximately 99.76%; F1 rises 66.05%→66.40%. This is a modest, optional algorithmic gain.

A second blind client proposal uses 8 explicit native geometry additions on D and 12 on E. D improves to 906/1056 correct with 8 wrong, while E is rejected because three native pixels overlap between two named parts. One additional client repair appends exactly two subtract rectangles for the reported conflict; E then records 788/1468 correct with 44 wrong. D/E remain incomplete. No human correction actions were measured; the proposal geometry was client-authored, not automatic semantic recognition. Protected pixels and flattened composites remain byte-exact. Three opaque, author-designated ignored highlight pixels in E are wrongly classified in both original and corrected proposal; their appearance is unchanged in the composite.

Reproduce on the final contour+diagnostic core:
    node --test tests/reference-blind2-fixtures.test.js tests/reference-blind2-contour.test.js
