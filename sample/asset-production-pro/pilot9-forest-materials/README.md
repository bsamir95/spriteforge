# Forest rocky path · independent authored material study

Four original 32×32 native tiles, made directly through SpriteForge
`draw.pixel_runs`. Grass is a muted moss bed with deliberately sparse
asymmetrical tuft clusters. The rocky path uses warm soil planes and
scattered embedded gray-brown stones with selective upper-left highlights
and earthy lower-right contacts. The material palette is independent of
the previous desert pack. No third-party pixel data.

| Output | Native comparison vs matching primary |
| --- | --- |
| forest-grass-a | primary |
| forest-grass-b | 454 different pixels; identical outer 2px band |
| forest-rocky-path-a | primary |
| forest-rocky-path-b | 481 different pixels; identical outer 2px band |

All four outputs are opaque, use only the declared 17-color palette, and wrap
exactly (north/south and east/west). The alternates deliberately retain each
primary's two-pixel border on all layers, including corners. Actual editable
asset archive restoration in independent projects and full project reopening
both render byte-exact. Every source color cluster, silhouette geometry,
contact/highlight and sparse raster run is in the reproducible authoring script.

```sh
node scripts/fixtures/asset-production/forest-rocky-terrain.js output/forest-materials
```

The provided map preview is actual legacy authored Blob47 rendering, 24×24
cells, all 47 canonical roles, 416 joins checked, zero seams. It is a material
proof and reference for comparison against new organic boundaries. Legacy
geometry remains visibly stepped; the newer compositor must be assessed
independently. The small repeated perimeter motifs remain constrained by
exact edge identity. Sparse ground detail and low contrast are intentional,
so a later art layer (trees, tall grass, props) can be legible.

Suggested optional organic parameters, for the caller to review:
foreground guide colors `#9A9180 #7D7C6B #B1A18B`, background guide colors
`#506F4F #7C9765`; strength 2; optional foreground contact color `#94775C`.

Art principles (not source pixels): [SLYNYRD Top Down Tiles](https://www.slynyrd.com/blog/2019/8/27/pixelblog-20-top-down-tiles)
and [Top Down Tiles Part 2](https://www.slynyrd.com/blog/2023/3/26/pixelblog-43-top-down-tiles-part-2).
The initial dense study was revised to reduce dominant tufts and stones;
a final subtle near-base plane tone pass reduces the repeated checker
appearance while retaining small blade/stone clusters.
