# Native foliage pilot

Original authored pixel art using only SpriteForge native draw operations from blank raster layers. No imported or AI-generated pixels. The visual design uses indirect principles of upper-left light, broad intentional pixel clusters, distinct material masses, and asymmetrical silhouette. This is a practical art/brush evaluation, not a universal generator.

* Wind-bent alder: 64×80, five layers, trunk pivot (32,70), collision rectangle x26/y61/12×11.
* Dwarf juniper: 40×40, four layers, pivot (20,33), collision rectangle x12/y28/17×7.
* Shared locked 28-color palette, 32px world tile, 1 native pixel density.
* `*-plain.png` is the authored canopy without surface details; `*-tool.png` records the isolated foliage cluster tool at commit ea5a888 (selected green2, shadow green1, mid green2, highlight green3; seed 42, density 70; sizes alder 12/juniper 8). Manual art remains canonical. The tool does not replace macro light planes.
* Exact PNG hashes and layers/operation recipes in JSON. Exported layered asset ZIP and project both restore exact native PNG.
* Reproduce: `node scripts/draw-foliage-pro.js sample/foliage-pro`. With foliage cluster brush integrated, add `--compare-tool` after destination for comparison and exact undo verification.

Independent visual review: alder plain 6.0, brush 6.6, manual final 7.5/10; juniper plain 5.7, brush 6.3, manual final 7.2/10. Final modest silhouette polish retained without raising ratings. Neither asset is claimed premium. Tool adds useful clusters but lacks macro-volume lighting in this comparison.
