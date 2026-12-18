# Pixel-art layer mesh

1. Choose a layer directly bound to a bone. For a bend, use artwork spanning a joint (for example, a sleeve drawn as one layer over the upper and lower arm).
2. Open **Animation → Timeline tools → Layer mesh** and choose the second bone.
3. The nine weights are arranged in three rows and three columns across the original canvas. **0** follows the primary bone only, **1** follows the secondary bone only. Start with a gradient preset and place the transition near the joint in the authored canvas.
4. On a frame where the bones move differently, choose **Preview this frame**; the left image is the rigid comparison and the right image uses the proposed weights. Saving applies to that layer across the clip; **Return to rigid binding** removes only the deformation, not its artwork or bone binding.
5. Inspect the clip at 1× and fix silhouettes on individual cels where stiff rotations or strong compression lose pixels. The mesh uses nearest-neighbor sampling (no new colors) and does not automatically extract body parts. Separate attachments remain rigid; keep props on their normal bone/attachment.

The bounded mesh uses eight triangles and two bones, with no freeform vertices, automatic weight painting, or cloth physics. Extreme folding may overlap or lose pixels. The editable mesh is in .spriteforge projects; sheet and engine exports bake the resulting pixels. MCP uses skeleton.layer_mesh and skeleton.preview_layer_mesh.
