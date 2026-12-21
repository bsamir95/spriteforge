# Reference style pilot: one 32×32 lantern

This is a controlled SpriteForge art exercise, not a generative model or a new automatic style-transfer feature. Every lantern starts as an original editable pixel asset authored with SpriteForge's drawing commands. No external image, image model, or template was used for the lantern.

| Version | What changes |
| --- | --- |
| 01 Reference | Cool, right-lit reference with an asymmetric hook, tapering glass, metal grille and stepped foot. |
| 02 Palette only | The normal Prepare reference PNG workflow maps the source to the project's palette. The source lighting is still on the right. |
| 03 Native redraw | An editable raster overlay changes contour, directs the metal specular light to the upper left, darkens the lower/right pane and adds the small warm inner flame. The silhouette and placement are identical. |

Judging at 1×: the handle and footprint must survive, the glass must read separately from the metal casing, and the main lit edges should agree with the crate. Review on the same terrain with the same crate and common contact shadows throughout; no global filters. Turn off **Authored contours, light and pane** in the third sprite to see version 02 exactly. An orange flame is an authored material detail, not a required rule for arbitrary references.

The script checks unchanged alpha/silhouette, preserved source and baseline, identical pixels outside the lantern across the three scenes, exact PNG export and native project reopen. With `--browser` it also opens the project through the browser UI, toggles the authored layer and compares the re-render to the exact baseline and finish, then reads the same native PNG through compact/lean MCP.

```sh
node scripts/check-reference-style-lantern.js path/to/output
SPRITEFORGE_CHROMIUM=/path/to/chromium node scripts/check-reference-style-lantern.js path/to/output --browser
```

**Next gate, not passed by this pilot:** apply the same style brief to a previously unseen prop with a different silhouette/material and evaluate it alongside the crate. A successful manual example on a known asset is not evidence that an agent can infer lighting direction, segment materials, or automatically redraw an arbitrary input.
