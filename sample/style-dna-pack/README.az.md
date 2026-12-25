# Style DNA Pack — Willow Market

Mənbə `sample/scene-editable-closure-pro/evidence/field-selected.spriteforge`; həmin portable arxiv və həqiqi oyun səhnəsinin hash-ləri `proof.json`-dadır. Orijinal arxiv dəyişdirilmir. 14 real, eyni layihədən götürülmüş asset: 8 müxtəlif prop, native 32×32 personaj, 3 torpaq tile-ı (orijinal, qazılmış, yaş), atlas və xəritə. Orijinal torpaq tile-ı xəritənin (3,4) xanasından byte-exact crop-dur. 13 asset scene/link/interaction istinadları ilə birbaşa bağlıdır; 14-cü orijinal torpaq crop-ı eyni layihədə referans kimi saxlanılıb.

**Native vizual sübut:** `native-contact-sheet.png` hər obyekti eyni real 1× piksel ölçüsündə göstərir. Sətirlərdəki nömrələrin məna açarı `proof.json`-dakı `positions` və `rows` sahələridir. `nearest-2x-contact-sheet.png` eyni lövhənin yalnız nearest-neighbor 2× böyüdülməsidir; yeni piksel sənəti deyil. `game-context-native.png` dəyişdirilməmiş mövcud 384×320 oyun səhnəsinin faktiki SDK renderidir. Göndərilən assetlər böyüdülüb-kiçildilməyib; atlas və xəritə props kimi yanlış ölçü limiti ilə yoxlanmır.

## Nəticə və məhdudiyyətlər

- Layout/ölçü: bütün visible pixel contract-lar 14/14 keçdi; role-specific görünən opaque bounds 13/13 uyğun, atlas üçün fiziki ölçü iddiası yoxdur; pixelScale və worldScale metadata 14/14 uyğun. Hero köhnə metadata: tileSize 16, styleVersion 1, 3/4 top-down, projekt tileSize 32/styleVersion 2. Bu fakt fiziki ölçü səhvini sübut etmir, amma review tələb edir.
- Palitra: profil 28 rəngdir və **kilidli deyil**. Səkkiz prop-un bütün görünən rəngləri palitradadır. Hero-nun ilk kadrında 36.31% üzvlük, torpağın üç crop-ında 0%, real saxlanmış atlasda 23.1%, map-da 70.72%. Fərqli rənglər real bədii səhv hökmü deyil; palitra müqaviləsi üzrə xəbərdarlıqdır.
- Perspektiv və işıq metadata/reviewer declaration bir-birindən ayrıdır. Təbii paketdə reviewer declaration verilməyib; faktiki renderdə binalar və props ümumən eyni 3/4 baxış, üst soldan işıq və sakit palitra təsiri verir. Personaj/terrain rəng müqaviləsi fərqlənir, ot/torpaq ritmi təkrar olunur, atlas xəritənin sərt pilləli formasını tam gizlətmir. Grid intent bütün natural assetlərdə dəqiq təsdiqlənməyib. Beş assetdə alpha partial görünür; kölgə ilə əlaqəli ola bilər, avtomatik silinmir.
- **Natural audit status:** 14 review-required; heç bir art balı və reward verilmir. Təbii artın hamısının eyni üslubda olması texniki nəticədən çıxarıla bilməz.
- İki ayrı synthetic kalibrasiya control-u orijinaldan müstəqil portable import-da yoxlanılıb. Müsbət actual palitra rəngi, iri olmayan 16×16 swatch, real 1px grid contract (mövcud Kit Edit identity pivot, pikselləri dəyişmədən). Mənfi magenta xarici rəng, qəsdən yanlış perspektiv/işıq və visible bounds declaration. Nəticə: 1 match, 1 mismatch; natural asset-pack sayına daxil deyil.
- `actor-coverage.json`: 14 unikal real asset, 87 asset-frame (74 hero kadrı + 13 statik). 74 hero kadrında palitra üzvlüyü 30.08–42.80%; 74 tileSize metadata uyğunsuz, görünən ölçü limitində 0 problem. 87 ayrı asset iddia edilmir, real animasiya kadrlarıdır.
- Canonical PNG/RGBA hash-ləri, native render müqayisəsi, portable roundtrip bütün seçilmiş kadrlar və scene hash-i təsdiq edir. Qeyri-sabit ZIP timestamp-ı əvəzinə actual payload hash-ləri saxlanır. Həqiqi engine runtime bu pilotda icra olunmayıb.

## Torpaq palitra fərqinin konkret səbəbi

Rev7 grass-soil source atlas, seed73, project preset: `core/tileset-pilot.js` `profile(style,...,organic)` yalnız organic rev9-da soil ramp-ını snapshot-a əlavə edir, odur ki stored rev7 profile-da grass ramp var, soil ramp yoxdur. `core/terrain.js` rev7 üçün `trailMaterialTile` çağırır; `core/trail-material-art.js` default soil rəngləri #63503f/#81694e/#947956/#a88a61 və wear #70593f/#8b7250 istifadə edir. Aktuallıq: active project soil ramp #694936/#896047/#B47B52/#D9A36A, lakin həmin ramp rev7 mənbə snapshot-ında yoxdur. Unlocked olduğundan nearest-palette snap edilmir. Orijinal, dug, wet crop-ların rənglərinə baxmaq üçün proof-dakı `terrainSource` hissəsinə baxın.

## Rev9 müqayisə, ayrıca, read-only

`terrain-comparison/comparison-native.png`: solda orijinal rev7, ortada rev9 organic unlocked project recipe, sağda eyni rev9 organic yalnız **resept daxilində** locked palette ilə opt-in sınağı. Mənbə xəritə, scene və project style lock dəyişdirilməyib. Eyni seed, grid, lookup və tile IDs; 256 mask→47, əsas 338 və variant 412 cütlük, hər üçündə seam 0. 5 grass +5 soil və 4 transition ailəsində 3 fərqli variant.

- Map palette membership 70.72%→80.84% (unlocked organic), geniş atlas 27.11%→75.64%. Rev9 unlocked **Failed: Atlas exceeds the pilot palette**; 7 iç palitra + 86 xarici atlas rəngi. Bu, yeni texture candidate olub hazır migration deyil.
- Opt-in locked rev9 map+atlas 100%, validation Passed. Vizual müqayisədə rev7 daha sakit və muted, unlocked rev9 iri güclü patch ritmi, locked rev9 daha narıncı və yastı, ot klasterləri təkrarlı görünür. Art qəbulundan əvvəl source rev7 qorunmalıdır; yalnız rəng gate və seam testinin keçməsi premium demək deyil.
- Gələcək həll: mövcud historical renderer output-u dəyişmədən versiyalı material-tərəfli palette ramp/snap siyasəti; 64 rəng limitini süni yüksəltmək deyil, qruplaşdırılmış material ramp-ları və ən vacibi vizual təkrarı azaltmaq.

## Təkrar icra

`node scripts/style-dna-pack/pilot.js`

`node scripts/style-dna-pack/pilot-actor-coverage.js`

`node scripts/style-dna-pack/terrain-comparison.js`

Bütün bunlar SDK vasitəsilə müvəqqəti local database-də oxuma və ayrı synthetic control əməliyyatlarıdır; orijinal portable arxiv və real project data saxlanılır. Bu pilot yeni runtime və export formatı yaratmır.
