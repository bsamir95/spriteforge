# Spriteforge generator catalog

The Generator Lab shows 18 **built-in procedural illustration subjects**: oak, pine,
cherry, palm, bush, mushroom, flower, grass, rock, cactus, cloud, cottage, tower, fence,
lantern, chest, potion and gem. These are editable designs from known recipes, not
an open-ended model that can draw an arbitrary noun. The **Generator catalog &
limits** section in the Lab and the read-only `generator.catalog` tool explain
the other product paths without presenting them as Lab thumbnail generators.

| Source | Examples and limits |
| --- | --- |
| Built-in procedural | Illustration, oak/pine and cottage shortcuts, seamless material textures, autotile atlases, river-valley layout, four particle recipes, and local keyword routing. A keyword may route to a raster template or fail; it never calls AI. |
| Template-based | Character presets are authored reusable templates; motion, revision, directions and scale are bounded. Well, campfire, sign and barrel prompt variants reuse bundled raster pixels rather than designing a new silhouette. |
| AI-assisted | `image.generate` needs an enabled adapter and model, plus explicit confirmation. It may incur charges. The returned availability reflects configuration, not tested provider connectivity. |
| Imported / sample | Woodland Tales ships with ten imported raster assets drawn from `sample/cottage.png` and `sample/woodland.png`; see `sample/PROMPTS.md` for provenance. `image.import` accepts user-supplied PNG up to 2048 px per side and defaults its license to `Unspecified`. Neither route generates new artwork. |
| Experimental | No entries currently designated. A passing technical check does not classify a draft as release-ready art. |

The illustration renderer accepts **16–1024 px** per edge (default **192×192**),
seed **0–2147483647** (default **42**), and six renderer styles: Pixel art, Flat
vector, Cartoon, Watercolor, Pen & ink and Neon. Pixel art and Watercolor are
raster-only. The other four can include SVG unless the palette is locked.
Pixel resolution **16–512** controls the internal raster sampling, not the output
dimensions. Width and height can differ. Compare, variants and packs accept
**1–32** recipes totaling at most **4,194,304 output pixels**, subject to packing
and visual review. A deterministic QA pass is not visual acceptance.

Use `generator.catalog` to read machine-readable per-family limits/examples
and add them to MCP workflows without duplicating validation. Examples:

```sh
node cli.js generator.catalog '{}'
node cli.js generator.preview '{"kind":"oak","style":"pixel","width":64,"height":64,"seed":221}' oak.png
node cli.js generator.preview '{"kind":"cottage","style":"watercolor","mood":"dusk","width":96,"height":64,"seed":17}' cottage.png
```

The catalog query does not create assets, inspect imported private art, or make
external model calls. `generator.preview` does not save assets. Keep a reviewed
PNG or create an editable draft using the same recipe with `generator.create`.
