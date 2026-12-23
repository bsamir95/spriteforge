# Guided Shape Reconstruction — əvvəlcədən dondurulmuş referanslar

CC0 Dungeon Crawl Stone Soup contributing artists, [stone arch](https://github.com/crawl/tiles/blob/a6ea1655db5c044829d9eea19a232fa6fcac87b0/releases/Nov-2015/dngn/gateways/stone_arch.png), [license](https://github.com/crawl/tiles/blob/a6ea1655db5c044829d9eea19a232fa6fcac87b0/README.md). Source commit a6ea1655, original/canonical SHA, damage mask, donor mask, protected mask documented in `arch/frozen-shape-source.json`. Controlled 70 opaque pixel deletion, not original sprite defect; no external AI image generation.

Native original authored SpriteForge holdouts (commit ab33a61):
- paired windows: `sample/asset-production-pro/pilot13-buildings/windows-paired.png`, exact original SHA 0145c8c9…; 90 selected native pixels erased in one window, translated intact counterpart.
- asymmetric negative: `sample/asset-production-pro/pilot13-village-fence/market-sign.png`, SHA 812030c8…; controlled 6 opaque pixel deletion, misleading donor candidate.
- Full source hashes, fixed masks, donor/destination, ground truth and wrong opaque control are in `holdouts/homologous-benchmark.json`.

All images are used to evaluate safe recovery, not claimed as newly generated objects or arbitrary missing-shape reconstruction.
