# Reference style pilot: one 32×32 lantern

This is a controlled SpriteForge art exercise, not a generative model or a new automatic style-transfer feature. Every lantern starts as an original editable pixel asset authored with SpriteForge's drawing commands. No external image, image model, or template was used for the lantern.

| Version | What changes |
| --- | --- |
| 01 Reference | Cool, right-lit reference with an asymmetric hook, tapering glass, metal grille and stepped foot. |
| 02 Palette only | The normal Prepare reference image workflow maps the source to the project's palette. The source lighting is still on the right. |
| 03 Native redraw | An editable raster overlay changes contour, directs the metal specular light to the upper left, darkens the lower/right pane and adds the small warm inner flame. The silhouette and placement are identical. |

Judging at 1×: the handle and footprint must survive, the glass must read separately from the metal casing, and the main lit edges should agree with the crate. Review on the same terrain with the same crate and common contact shadows throughout; no global filters. Turn off **Authored contours, light and pane** in the third sprite to see version 02 exactly. An orange flame is an authored material detail, not a required rule for arbitrary references.

The script checks unchanged alpha/silhouette, preserved source and baseline, identical pixels outside the lantern across the three scenes, exact PNG export and native project reopen. With `--browser` it also opens the project through the browser UI, toggles the authored layer and compares the re-render to the exact baseline and finish, then reads the same native PNG through compact/lean MCP.

```sh
node scripts/check-reference-style-lantern.js path/to/output
SPRITEFORGE_CHROMIUM=/path/to/chromium node scripts/check-reference-style-lantern.js path/to/output --browser
```

**Next gate, not passed by this pilot:** apply the same style brief to a previously unseen prop with a different silhouette/material and evaluate it alongside the crate. A successful manual example on a known asset is not evidence that an agent can infer lighting direction, segment materials, or automatically redraw an arbitrary input.

## Second material: glazed clay

Run the same toolchain with `--ceramic`. The jug is a separately authored synthetic source with a different silhouette, a hollow handle, a dark mouth and painted decorative stripes. Use the **same** 32px grid, project palette, light direction, shadows, ground and neighboring crate. The authored finish trades the lantern's thin highlights for wider clay-value clusters, with a few light pixels confined to the glaze. The open handle still shows the background, the mouth stays recessed and the two stripe segments are not removed during relighting.

The jug adds evidence that the art brief can be applied by an artist to a second material. This is not a blinded test on a user's reference. An independent next test should start from a user-supplied PNG and frozen guidance, scoring identity and material at 1× before revising the brief.

## Outside reference: Potion Shelf

Source: [FreeGameSprites – Potion Shelf](https://freegamesprites.com/en/assets/dungeon-potion-shelf), CC0 as stated by the publisher. `00-original-untouched.png` is the 28×32 PNG extracted unchanged from the publisher's ZIP. Its entire canvas is opaque; there is no removable outer solid background. For a controlled comparison we add 2 pixels of transparent padding on all sides instead of guessing which opaque pixels are background. No pixels are resized. The three versions are 32×36 with identical masks and anchor position.

Use `node scripts/check-reference-style-lantern.js --shelf=path/to/original.png path/to/output --browser`. The finish keeps all eleven containers' positions and color families (red, blue, amber, violet), lays broad warm highlights along the wooden rails, keeps dark cavities behind the glass, and introduces compact glass highlights on the upper left. The dark original, default palette fit and manually adapted result all appear with the same crate, ground and shadow. The adapted sprite has separate **Wood** and **Glass** raster overlays; hiding both restores the exact palette-only baseline. Nothing outside the subject changes in the scene.

This is a repeatable example for this one external PNG. The material notes, shelf rails and anchors were authored for this item; this is not arbitrary PNG segmentation, automated lighting inference, or a trained model.
