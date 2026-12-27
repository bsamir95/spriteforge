# Native tikili — qarlı material, dam həcmi və kontakt kölgəsi

**Baza:** `3f94523`. Məqsəd yeni tikili generatoru və ya hazır şəklin ümumi rəngini dəyişən filter deyil. Mövcud native, redaktə olunan bir tikilinin quru və qarlı vəziyyətində materialın həcm və dərinliyini yoxlamaq.

## Audit və seçilmiş orijinal

- Mövcud Building Constructor (müxtəlif dam, modul açılış/otaq) və əvvəlki Northwind qış seti işləyir. Onlar təkrar yazılmayıb. Stage D-dəki image reference cottage/forge yalnız forma və material keyfiyyəti hədəfidir, donor piksel və ya gizli həndəsə deyil.
- **Hearthstone workshop**: əvvəlki original Willow Market 96×96 native 6-layer tikilisi. Düzgün qapı/yan divar/şüşə, maili damın iki görünən üzlü səthi, baca və kontakt kölgəsi artıq var; bu həndəsə olduğu kimi saxlanır. PixelScale 1, tileSize 32 (mənbə metadata), pivot [0.4375,0.875], anchor [0.5,1], collision [x15,y66,w66,h18]. 28px compact personaj eyni native pixel sıxlığında ölçü müqayisəsi üçün uyğundur.
- Quru tikili approved mənbədir; weather state ayrılıqda `asset.duplicate` kimi yaradılıb. Original 6 layer və bütün mənbə artwork byte-exact. Original qapı, şüşə, baca yan divarı, anchor/pivot/collision, style profile dəyişilməyib.

## Beş editable native weather layer

Mövcud `layer.create`, `layer.update`, `draw.stroke` (native polygon/pencil) və `workflow.batch` ilə 54 məqsədli klaster/stroke. `recipe.mjs` yalnız həmin tikilinin əllə aid edilmiş görünən səthləri üçün source-only authoring reseptidir; ümumiləşdirilmiş weather aləti deyil.

1. **Foundation pockets/contact:** daş özülün yaxınlığında aşağı soyuq kontakt kölgəsi, üstündə açıq snow klasterləri. Qapı yolunun mərkəzi boş qalır; böyük vahid ağ platforma yoxdur.
2. **Two roof planes:** yuxarı-sol işığa uyğun daha açıq dar sol üz, əsas sağ üz cooler mid/edge. İki birləşən yığılmış snow həcmi və aradakı midtone saddle, aşağı qalın eave pocket, açıq qalan isti kirəmit/eave. Qar qalınlığı üst ridge-də 4 native pixel-lə vizual həcmdir; tikilinin struktur həndəsəsi dəyişmir.
3. **Chimney lee shade:** ayrıca dəyişdirilə bilən 55 pixel-lik soyuq kontakt shade. Yalnız həqiqətən çəkilmiş dam snow mask-ı üzərinə düşür; dry roof/wall recolor deyil. Baca orijinal layer daha yuxarıda qalaraq qar/işıq səthini örtür.
4. **Sill/steps:** ön və yan pəncərə sill, giriş pilləsinin kənarları və planter üstündə məhdud snow. Şüşə, qapı və mərkəzi giriş yolu tutulmur.
5. **Chimney crown:** görünən daş crown-un işıqlı üst rim-ində nazik snow. Gizli baca çıxışı uydurulmur.

Yeni layer rəngləri əvvəlki native Northwind qış palitrasının soyuq rampasıdır: #536b73 (84), #65858f (217), #829fa8 (54), #88a8af (204), #b1cbd0 (326), #d5e3e2 (419), #f0f1e6 (93) — 1397 dəyişən composite piksel. Bunlar Willow-un açıq 28-rəngli ilkin profilindən kənar 7 xüsusi seasonal material rəngidir; quru palitra və profil dəyişilməyib, bütün səhnənin sərt 28-rəng konsistensiyası iddia edilmir. Bütün weather layer alpha 0/255; əvvəlki qismən şəffaf ground shadow olduğu kimi saxlanır. Mövcud işıq istiqaməti və 3/4 projection qorunur.

## Dəqiq native sübut

- Native SDK replay: 6/6 original isolated PNG exact, 5 yeni ayrı editable layer, 17 total dry+snow portable layer re-open exact. Winter variant-da bütün 5 weather layer-i eyni batch ilə gizlətmək dry composite-i byte-exact qaytarır; **1 Undo** winter state-i tam qaytarır.
- Final 1156/1597 actual visible roof pixels snow mask altındadır (~72%); yalnız 4 explicit ridge lip pixel-i actual source roof alpha xaricində. 1397 composite changed pixel yalnız authored weather union sahəsində. Protected door/glass/chimney side və qapı approach exact. Python/Pillow/NumPy independent PNG yoxlaması eyni mask/alpha/region confinement-i təsdiqləyir.
- Həqiqi Scene Editor 384×320 native map: əvvəlki Willow Market terrain, 12 prop, prop anchor/collision və coordinates eynidir. Yalnız house asset variantı əvəzlənir, eyni yerdə 28px compact original neutral **static scale marker** var. 1374 actual scene pixel change yalnız house düzbucaqlısında. Bu controlled material comparison qəsdən eyni quru terrain-dədir; whole-winter world, gameplay/animasiya testi iddiası yoxdur.
- Əvvəlki winter native map fixture yalnız flattened PNG şəklində idi, editable terrain/scene portable yoxdur; yeni qış xəritəsini uydurub və ya başqa prop-un üstünə örtüb “real scene” demirik. Yeni weather house portable ayrı actual winter scene-ə eyni native pixel density ilə yerləşdirilə bilər.

## Vizual dəyərləndirmə

[SLYNYRD — Top Down Objects](https://www.slynyrd.com/blog/2019/9/18/pixelblog-21-top-down-objects), [Graphical Projections](https://www.slynyrd.com/blog/2018/4/12/pixelblog-4-graphical-projection-part-2) və [Saint11 — Consistency](https://saint11.art/blog/consistency/) perspektiv, işıq, material forması və native world pixel scale üçün istinad. Heç bir third-party asset və ya AI reference pikseli kopyalanmayıb. Snow main slope-un bir qədər hamar qalması/toy olmayan qar qalınlığı əlavə bədii inkişaf mövzusudur; Müstəqil vizual QA yalnız weather overlay üçün **7.8/10** qiymət verdi; premium deyil və reward verilmir.

Faktiki native və integer böyüdülmüş proof: `proof/dry-snow-{1x,4x}.png`, `proof/scene-dry-snow-1x.png`, `proof/scene-house-context-{1x,3x}.png`. `proof/hearthstone-weather.spriteforge` içində dry source `b004bb3c-bbc` və qar state ID `93525721-972` (təzə replay-də yeni ID yaranır; `proof.json`-dan oxu).

```sh
node sample/building-weather-depth/replay.mjs
node sample/building-weather-depth/scene-compare.mjs
python3 sample/building-weather-depth/verify-native.py
```

Actual SDK replay, Scene Editor native preview, independent PNG mask tests aparılıb. Hər iki dry/snow səhnə üçün real SDK Godot və Phaser export ZIP-ləri açılıb: 13/13 prop native PNG, atlas/map/tileset/scene manifest engine-lər arasında exact; dry/snow terrain, anchor/collision və digər 12 prop exact; yalnız house SHA fərqlənir, Godot native preview exact. Nəticə `proof/scene-export-proof.json` faylındadır. Bu paket yoxlamasıdır, faktiki oyun mühərriki playback icra edilməyib. Source-only art pilotdur; yeni runtime/MCP tool, schema, versiya və main/release dəyişikliyi yoxdur. Bu mərhələdə ayrıca ağır browser/game engine regression başladılmayıb.
