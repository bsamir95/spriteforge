# Rustwater — göl/bataqlıq və ikinci terrain benchmark

## Mənbə və real iş axını

Yeni **blank project**, vahid Rustwater Style Profile (32px logical tile, 1×, upper-left, locked 28 rəng). Əvvəlki sample art, xarici PNG, generator və imagegen yoxdur. Beş original göl dekoru: çiçəkli zanbaq, yanaşı yarpaqlar, qamış/cattail, suya düşmüş qırıq ağac və sahil daşları. Native rəsmlər 2–4 qatla real SpriteForge `asset.create`, `layer.create`, `draw.pixel_runs` əməliyyatları vasitəsilə çəkilib. Piksellər birbaşa RGBA import edilməyib. Hər rastrda source əmrlərinin hash-i, qat və piksel ölçüsü `proof.json`-da qeyd olunur.

Dörd ayrı materialın (dayaz su, palçıqlı sahil, qar, ot) hər birində 3 native 32×32 variant; 2px sərhədi qorunan faktiki rəsm. Existing `tileset.preview` / `baseTiles` ilə iki Blob47 cütü, organic `contactProfile` (NW, sparse, ayrı material vurğu rəngləri); 7 mümkün alternate slotdan material variantları və qalan transition slotları. Artıq mövcud baked authored rev4 route-da `extendEdges:true` yalnız wetland xəritəsinin xarici kənarını düzəldir, arbitrary 3 material əlavə etmir.

- **Wetland:** shallow water + mud bank; bitkilər ayrıca native props. 512×384 (16×12), 14 dekor, 60 water cell manual blocked, spawn land cell. Suyun dayaz/dərin gameplay sistemi, arbitrary multi-terrain və auto-water collision iddia edilmir.
- **Snow-grass:** 384×320 (12×10), ikinci distinct material cütü. Fixed 28 rəng palitrasında ağ qar açıq krem/mavi ton təsiri verir; vizual olaraq hələ peşəkar qar standartı deyil.
- `decor-native-sheet.png` beş native 1× obyekt; `decor-nearest-3x.png` eyni native piksellərin zoom-u (yeni art deyil). `material-native-sheet.png`: 4 material ailəsi × 3 variant.
- `wetland-scene-native.png`, `wetland-map.png`, `snow-grass-map.png` faktiki SDK renderer. `wetland-first-final-native.png` solda ilk, sağda ikinci (final) native 512×384 görüntü; əlavə reviziya edilməyib.

## Faktiki yoxlama

17 orijinal asset, 38 native `draw.pixel_runs` layer əməliyyatı. Hər iki terrain cütündə bütün 256 kombinasiya→47 mask, 420 seam cütü / **0 seam** (foreground/background/repeat ayrı yoxlanır). 2× map brush edit/reverse: hərəsində 4 tile ID təsirlənib; əvvəlki PNG dəqiq bərpa olunub. Eyni inputs preview eynidir. Real save, source asset arxivlər, canonical PNG+JSON export, ayrı project-də cattail editable arxiv+iki tileset ZIP import/preview, portable project reopen 17 asset + 2 map + scene eynidir. Manual blocked spawn mənfi testdə düzgün rədd edilib. Godot/Phaser ZIP scene manifestində 60 blocked water cell və 14 non-collision dekor eynidir. **Engine runtime bu pilotda icra edilməyib**; export ayrı sübutdur.

Optional independent Python (`wetland-qa.py`) faktiki SDK PNG-lərini Pillow/NumPy ilə oxuyur: 17/17 palette membership 100%, partial alpha 0, ölçü/bounds/hash eynidir; dörd ailənin bütün kənarları primary və alternativlərdə exact, pairwise fərqlər 18–100 px. Map-lar 100% palitra, water 8 görünən rəng, snow/grass 6 rəng. Suyun final RGB bölgəsindəki highlight share ilk 1.185%-dən 0.537%-ə düşüb (scene dekorları da bu RGB-ləri istifadə edir və dəyişən outer edge denominator-a təsir göstərir; bu, su anatomiyası ölçüsü deyil). Exact 32px/64px/128px variant ID recurrence `proof.json`-da ayrıca. Native grass/water ritmi hələ görünür.

## Vizual qiymətləndirmə

Lily notch, blossom və qamış başları fərqli oxunur, 1× kontekstdə obyektlər native miqyasını saxlayır. Driftwood bir qədər qayıq kimi görünə bilər. İlk renderdə səthdə çoxlu əyri xətlər və xarici map water strip vardı. Final variant daha sakit və xarici sərhəd problemsizdir; yenə lake makro forması grid pillələrinə bağlı, palçıq sahəsi geniş və yastıdır, real həcmli sahil və dayaz→dərin gradient hələ yoxdur. Qar cütündə soyuq vurğular artırılıb, lakin palitra məhdudiyyəti səbəbindən bəzi hissələr quma bənzəyir. Texniki uyğunluq bədii premium demək deyil. Bal/reward verilmir.

## Referans prinsipləri (kopiya deyil)

- [Slynyrd — Plant Life](https://www.slynyrd.com/blog/2019/3/7/pixelblog-15-plant-life): bitki yarpaqlarında və gövdəsində oxunaqlı siluet, az sayda məqsədli piksel klasteri.
- [Slynyrd — Top Down Tiles Part 2](https://www.slynyrd.com/blog/2023/3/26/pixelblog-43-top-down-tiles-part-2): hər dörd tərəfdə continuity, material tile-larında balanslı detal.
- [Slynyrd — Water in Motion](https://www.slynyrd.com/blog/2018/10/12/pixelblog-10-water-in-motion): iri simmetrik dairə əvəzinə uzunsov və qeyri-bərabər ripple; burada yalnız static water oxunuşunda tətbiq olunub, animasiya iddia edilmir.

## Reproduce

`node scripts/blank-asset-benchmark/wetland-pilot.js`

`python scripts/blank-asset-benchmark/wetland-qa.py`

Python opsional QA-dır; əsas native yaradılma və gameplay export JS SDK-dadır. Heç bir runtime/core tool əlavə edilməyib. Original archived project və bütün assets müstəqil yenidən açılır.
