# Native interaction donor — müstəqil QA

Dörd ayrı 32×32 donor eyni təsdiqlənmiş personaj üslubu və mövcud rig ilə sınanıb. Donor-level qəbul yeni world əməliyyatını, bütün görünüşləri, başqa rig-ə retarget və ya premium estetik səviyyəni sübut etmir.

- 1× və 4× actual native faza baxışı: `visual-review.json` (plant və chop ilkin 7,5-dən sonra reviziya 7,8; harvest/atış 7,8).
- `accept-donor.mjs`: SHA, qorunan 8 original asset, 9 əvvəlki kadrın metadata/composite/16 layının exact RGBA, orijinal rig bone + binding və mövcud integrated chain topology uyğunluğu; 6–8 unikal 1-shot kadr, sabit canvas/pivot/anchor, binar alpha, sərhəd, hər kadr IK və limb-length; faktiki composited ownership, event-specific visible-contact, inactive extra laylar; real `export.asset` sheet PNG/JSON, crop/duration/order/event/pivot/anchor exact. Texniki gate `eventSemanticReviewPending:true` çünki bədii/semantik qəbul həmin ayrı manifestdədir.
- `check-motion-previews.py`: 1× və 4× GIF-in real source RGBA (sakit fon ilə) pikselləri, nearest çevrilmə, centisecond timing. Atışda eyni son iki kadr GIF-də birləşsə də orijinal native klip 7 kadrdır; orijinal timing export-dadır.
- Harvest qavrama event-də world→held eyni RGBA və eyni mövqe, hər post-event kadrda əl təması, heç bir ikiqat obyekt yoxdur. Chop iki əl və qırıntı yalnız event-də. Atışda hər kadrda görünən rod↔hand, rod↔line, line↔bobber. Plant event-də görünən toxum və ≤2px əl yaxınlığı, pouch digər əldə hər kadrda.

Təkrar:
```sh
cd sample/character-native-interaction-pro
for row in 'plant-front plant plant_seed plant' 'harvest-front harvest harvest_grasp harvest' 'fish-right fish-cast fishing_cast fish' 'chop-right chop chop_wood chop'; do
  set -- $row
  node qa/accept-donor.mjs "$1/$4.spriteforge" "$1/proof.json" "$2" "$3" "/tmp/$1-proof.json" "qa/$1.config.json"
done
python qa/check-motion-previews.py /tmp/interaction-motion-proof.json
```

## Sağ fishing wait/reel əlavə donor
Ayrı native donor 4 loop gözləmə (0 event) + 6 one-shot reel (yalnız index2 `fishing_reel`), eyni 3 avadanlıq rolu. Yeni config/proof faylları əvvəlki donor sübutlarını əvəz etmir. `check-fish-transitions.mjs` actual portable-lardan cast son→wait ilk/reel ilk və reel son→cast ilk composite + 19 isolated layers + world pose exact, 10 tip↔line↔float visible path, event daxil 3 reel housing↔far hand contact, gözləmə 16 bədən layı sabit. `check-fish-wait-reel-motion.py` PNG/GIF visible exact; reel native 915ms, GIF 910ms centiseconds; native reel one-shot, təqdimat GIF təkrar göstərilir. Bədii nəticə `fish-wait-reel-visual-review.json` hər ikisinə 7,8/10.
