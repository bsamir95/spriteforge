# Reference-to-Game Asset — xarici holdout nümunələr

Bunlar SpriteForge generatorunun çıxışı deyil və SpriteForge tərəfindən çəkilməyib. Əvvəlcədən dondurulan yerli QA girişləridir, hazır premium asset paketi kimi təqdim etməyin.

- tree.png, rock.png və furniture.png: Pixel-boy / Sparklin Labs, [superpowers-asset-packs, e8674a0](https://github.com/sparklinlabs/superpowers-asset-packs/tree/e8674a03ab4456802f71f848c4df79eccca23f7a), [CC0 1.0](https://github.com/sparklinlabs/superpowers-asset-packs/blob/e8674a03ab4456802f71f848c4df79eccca23f7a/LICENSE.txt). Dəyişiklik: orijinal native atlasın konkret koordinatlarında şəffaf PNG kəsimi, resampling yoxdur.
- complex-fountain.png: Twemoji / Twitter and contributors, [original 26f2.png](https://github.com/jdecked/twemoji/blob/b6b55fef1e8636b540a6d016a4729ca8cdf2e60b/assets/72x72/26f2.png), [graphics license](https://github.com/jdecked/twemoji/blob/b6b55fef1e8636b540a6d016a4729ca8cdf2e60b/LICENSE-GRAPHICS), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Dəyişiklik: eyni RGBA yenidən PNG kodlanıb; şəkil redaktə edilməyib. Bu, anti-aliased, fərqli perspektivli mənfi nəzarət nümunəsidir, oyunda uyğun asset kimi istifadə olunmur.

`sources.json` dəqiq mənbə commit-i, kəsim, lisenziya, SHA256 və ölçüləri saxlayır. Sonrakı dəyişdirilmiş nümunələrin mənbə və dəyişiklik qeydlərini qoruyun. Bu üçüncü tərəf test materialları layihənin MIT lisenziyası ilə yenidən lisenziyalanmır.

- crawl-tree.png: Dungeon Crawl Stone Soup contributing artists, [released CC0 artwork selection](https://github.com/crawl/tiles/blob/a6ea1655db5c044829d9eea19a232fa6fcac87b0/README.md), [original mangrove1.png](https://github.com/crawl/tiles/blob/a6ea1655db5c044829d9eea19a232fa6fcac87b0/releases/Nov-2015/dngn/trees/mangrove1.png). 32×32 native sprite, 116 görünən RGB; eyni RGBA PNG yenidən kodlanıb. Ayrı müəllifin daha yüksək ton müxtəlifliyi.

`tree-constrained-seeds.json`: əvvəlcədən vizual seçilmiş altı işarə və per-part dəqiq swatches. Real browser proof:
```sh
CHROMIUM=/path/to/chromium node scripts/check-seeded-segmentation-browser.js output/seeded-segmentation-browser sample/reference-to-game-holdouts/tree.png sample/reference-to-game-holdouts/tree-constrained-seeds.json
```

`reviewed/` altındakı tree/rock/bookcase editable surətləri yuxarıdakı CC0 mənbələrdən SpriteForge-un local alətləri ilə hazırlanmış sınaqlardır; mənşə eynidir. `tree-constrained` seed-based extraction, `tree-reviewed` və `furniture-reviewed` explicit manual reviewed mask; `rock-reviewed` bütöv birqat material. Final ağac və qaya surətlərində Willow Market palitra tonları + ayrıca explicit source ink remap. `tree-ramp-ab.png` və `crawl-style-ab.png` rədd edilmiş variantları da ehtiva edir. Dəyişikliklər material qatları/tonları və kontur rəngi; shape, alpha, native ölçü toxunulmaz. Heç bir yeni səhnə üçün generativ art iddiası yoxdur. Crawl comparison ayrıca [CC0 source](https://github.com/crawl/tiles/blob/a6ea1655db5c044829d9eea19a232fa6fcac87b0/releases/Nov-2015/dngn/trees/mangrove1.png), test variantları SpriteForge palette remap-dır.
