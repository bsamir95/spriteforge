# Blank-to-Game Benchmark Pro — mərhələli iş planı

Məqsəd: mövcud SpriteForge alətlərinin əvvəldən çəkilməmiş müxtəlif assetləri real native piksellərlə yaratmaq qabiliyyətini yoxlamaq; eyni nümunəni sonsuz rəngləmək və ya yeni tool uydurmaq deyil.

**Baza** 67902d1; yeni work/blank-asset-benchmark-pro. GitHub push/merge/release yoxdur. UI/SDK/MCP/CLI nüvəsi qorunur. Mənbə faylları silinmir. Hər agent öz müvəqqəti blank layihəsində işləyir. Ortada vahid 32px logical tile, 1:1 native pixel, three-quarter, upper-left light, locked 28 color profile (`scripts/blank-asset-benchmark/profile.json`); geometry/palette profile not existing art. Different palette only as documented experimental need with comparison; do not force style badly. Original native pixel drawing with current existing tools; no downloaded art/imagegen, existing sample material not used as output.

## Qruplar
1. Tikili/prop: anvil+maşa, qəsr, şüşəli istixana, modul hasar. Native drawing/assembly and known edit/export.
2. Botanika/season: yeni fərqli struktur (söyüd, ağcaqayın, quru/əyilmiş forma), 4 fəsil/struktur dəyişiklikləri; no mere recolor.
3. Göl dekorları/terrain: su zanbağı, qamış, su kənarı daş/dekor, bataqlıq (və ayrıca yeni terrain material variant), edge/mask/seam.
4. Toyuq: 4 native istiqamət, yeriş/idle (və peck mümkünsə); actual four views, no human rig pretending.
5. Ceyran: 4 native istiqamət, walk/idle; ayaq anatomiyası/contact/baseline.
6. Hərəkətli mühit: külək, sahilə vuran su, kəpənək loop, fəsil fərqi ilə əlaqəli real mövcud animation routes. Native edit, timing, loop, export.
7. Lead/QA: hər nəticənin actual SDK tool log, input/output sha, 1× board, editable archive, source preserved, native context; compare tool calls/time/visual readability, Python only when meaningful (native pixel alpha, grid, palette, animation frame consistency, terrain repeats, mask). Record unsupported, abstain and exact tool gap. No score invention, no model re-training with unlicensed inputs. Independent visual review, technical pass not premium.

Maksimum 2 meaningful attempts per subject, no repeated micro-color. User explicitly wants all tested; if actual support missing, report precise gap instead of faking. Group milestones separate and restore bundles. Tool decision only based on observed concrete evidence: keep, improve, overlap/review candidate. Lack of use in this sample is not proof of redundancy; don't delete production code before dependency/coverage audit and explicit named scope approval.

## Reference principles (visual benchmarks, not copied assets)
- [Slynyrd Top Down Trees](https://www.slynyrd.com/blog/2023/5/22/pixelblog-44-top-down-trees): volumetric branching and foliage bundles. [Plant Life](https://www.slynyrd.com/blog/2019/3/7/pixelblog-15-plant-life)
- [Noricsqu Pixel Tree Pack](https://noricsqu.itch.io/pixel-tree-pack): birch/pine/willow and seasonal form variety. [Pinterest pixel-art sprite inspiration](https://www.pinterest.com/ideas/pixel-art-game-sprites/898503547606/): general discovery only, no downloading/copying.
- [Slynyrd Top Down Objects](https://www.slynyrd.com/blog/2019/9/18/pixelblog-21-top-down-objects), [Top Down Tiles Part 2](https://www.slynyrd.com/blog/2023/3/26/pixelblog-43-top-down-tiles-part-2): logical tile scale, layer composition, calm texture.
- [Water in Motion](https://www.slynyrd.com/blog/2018/10/12/pixelblog-10-water-in-motion): staged loop and shoreline/water animation.
