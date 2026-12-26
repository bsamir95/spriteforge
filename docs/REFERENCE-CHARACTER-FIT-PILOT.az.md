# Xarici AI personaj referansı → native ölçü və məhdud rig pilotu

Baza `8e5bfb1`, branch `work/pro-reference-character-fit`. İki yeni orijinal GPT ImageGen referansı root agent tərəfindən yaradılıb; heç bir üçüncü tərəf asset-i və kodu istifadə edilməyib. Bu pilot **AI mənbəyinin ölçüyə uyğunlaşdırılması və manuel görünən hissənin bağlanmasıdır**, sıfırdan SpriteForge native personajı və ya avtomatik semantik rig deyil. Runtime kodu dəyişməyib.

## Mənbə və real hazırlıq

Mövcud `reference.prepare_preview` / `reference.prepare_asset` əməliyyatları işlədilib; dörd panelin alpha≥128 sərhədləri ilə explicit kəsim, aspect-ratio saxlanılmaqla nearest-neighbor fit, ayrı staging layihəsində yalnız həmin mənbələrdən çıxan ortaq 32 rəng. Hər source PNG exact saxlanılıb.

| Mənbə | Mənbə SHA256 | Canvas | Görünən ön/arxa/yan |
|---|---|---|---|
| source-eye-level.png | 5b1e6e488d36ac13c7029bcb6e73e8cce5968b209c942a87465d939c40420cc7 | 32×48 | 18×44 / 18×44 / 10×44 |
| source-compact.png | 4180a896e6e5dcfd8c1c389342aadcacf25b885e1a89816ea9faf5df06e99cd6 | 24×32 | 13×28 / 12×28 / 12×28 |

Hər iki source 2172×724 RGBA. Dörd true görünüş var, amma side view-də uzaq qol/ayaq occluded, eye-level perspektiv qalır. Hər 8 native-grid exact və approximate inspect **abstain** edib: no-exact-grid / no-high-confidence-approximate-grid. Son raster ölçüsünü seçmək məlum həqiqi grid-in bərpası deyil. Alpha threshold və kiçiltmə məlumat itkisi yaradır. Native ölçülü hazırlanmış rasterlə onun palette-snap-dan əvvəlki eyni nearest-neighbor nümunəsi arasında isə 8/8 bounds identical və 0 alpha fərqi var. 8/8 editable portable reopen exact.

Mənbədən çıxan ortaq palette ilə native sample-a mean OKLab×100 fərqi 1.10–1.25; mövcud Woodland palette ilə məcburi snap 5.70–7.43. İkinci variant rəngləri qırmızı/bənövşəyi və neon istiqamətinə dəyişib. Woodland variantı **rədd edildi**, cari layihə palette-si dəyişdirilmədi. `comparison-native.png` / `comparison-4x.png`: yuxarı native-sized raw sample, orta source-shared 32 palette ilə hazır reference, aşağı rədd edilmiş default palette. Native proof böyük showcase əvəzinə 1× ayrıca yoxlanıb.

Müstəqil visual reviewer compact reference fit 7.5/10, eye-level 7.2/10, fərqli perspektiv/baş-bədən quruluşu və material interpretasiyası qalır. Heç biri 8.5 premium və ya reward gate deyil. Compact baş/ayaq nisbəti daha uyğun; uzun eye-level model oyunun əvvəlki proporsiyalarına uyğun deyil.

## Yalnız görünən ön qolun manual rig sınağı

Compact ön görünüşün x15–17/y13–21 explicit düzbucaqlı seçimi `selection.create_mask` + `layer.split_selection` ilə ayrıca görünən qol qatına ayrıldı. Mənbə asset duplicate edilib; 2 raster layda neytral görünüş split və bone bind-dən əvvəl/sonra exact. 246 opaque native piksel, qol layı 21 piksel. Manual root [12,29], shoulder [15,14], iki bone binding, 0/−10/−18/−10/0 dərəcə 5 cüzi gesture frame; torso/üz/saçın əsas qatı piksel-piksel eyni qalır. Hər 5 kompozit 4-neighbor connected, amma −18° nearest raster rotation zamanı görünən 1 piksel itir (246→245); bu, production anatomiya proof-u deyil. İlk və son frame exact neutral.

5/5 Godot və Phaser exported atlas RGBA/duration exact, 5/5 portable reopen. Gesture 1×-da cüzi görünür, müstəqil visual review 7.2/10; tam əl yelləmə, walk, IK rig, gizli anatomiyanın rekonstruksiyası deyil. Side-view joints və uzaq ətraflar həmin rasterdə görünmür. Full rig üçün görünməyən piksellər ayrıca müəllif tərəfindən çəkilməli və yeni native character master-də review edilməlidir. Bu pilotu motion pack-a zorla qoşmaq olmaz.

## Real mövcud xəritə konteksti

Willow Market Scene Editor 384×320, 32 tile, 1× native. Eyni dayaq xəttində soldan sağa mövcud native tall personaj, compact AI-derived reference, eye-level AI-derived reference. 987/987 görünən yerləşdirilmiş piksel exact, yeni 3 rasterin xaricində 0 fərq; əvvəlki scene, asset-lər, palette və source archive dəyişməyib. Scene export / editable reopen exact. Yüksək 44px variant qapının yanında aşırı iri görünür, compact 28px native bədənlə yaxın olsa da eye-level perspektiv və üz kontrastı fərqlidir. Scene real source prop/door/tree ilə eyni piksel sıxlığındadır. Bu, statik staging comparison, AI animasiya və ya premium oyun asset-i deyil.

`scene-context/context-native.png` və `context-2x.png` real render. Tam context editable archive script tərəfindən yeni faylda yaradılır, təkrar böyük snapshot Git-ə əlavə edilmir.

## Reproduksiya

Tam Git checkout, Node 24, `npm ci`:

```sh
node scripts/reference-character-fit.mjs sample/pro-reference-character-fit/source-eye-level.png sample/pro-reference-character-fit/eye-level
node scripts/reference-character-fit.mjs sample/pro-reference-character-fit/source-compact.png sample/pro-reference-character-fit/compact-24x32 24 32 2
node scripts/reference-character-arm-pilot.mjs sample/pro-reference-character-fit/compact-24x32/reference-neutrals.spriteforge sample/pro-reference-character-fit/arm-pilot
node scripts/reference-character-scene-context.mjs
```

Original source-lar, native PNG-lər, kiçik editable pilot arxivləri və proof/metrics saxlanır. Script böyük intermediate crop və context archive-ı yerli ayrıca yaradır. Yeni ID/time səbəbindən generated project manifest SHA fərqlənə bilər; hər run-un daxilində exact PNG/metadata/reopen yoxlanır.

Professional workflow referansları (yalnız sənədlər): [PixelOver bones tutorial](https://docs.pixelover.io/tutorials/bones_animation/) — art hissələrə ayrılır, sonra bone-a bağlanır; [PixelOver layer workflow](https://docs.pixelover.io/tutorials/aseprite_workflow/) — hər hərəkətli hissə ayrıca layer; [Spine attachment setup](https://us.esotericsoftware.com/spine-images) — image attachment və rest pose explicitly; [Godot cutout animation](https://docs.godotengine.org/en/stable/tutorials/animation/cutout_animation.html) — depth və articulated part hierarchy; [Aseprite sprite sheets](https://aseprite.org/docs/sprite-sheet/) — explicit offset/size/frame layers. No automatic hidden anatomy, no third-party code copied.

Mövcud focused regression: reference-formats, exact/approx grid core və tools, reference-component, skeleton-portable-validation və scene-stage — **36/36 pass**, 0 fail/skip (20.65 s). Yeni runtime dəyişiklik yoxdur; tam suite bu ayrıca proof branch-da yenidən iddia edilmir.
