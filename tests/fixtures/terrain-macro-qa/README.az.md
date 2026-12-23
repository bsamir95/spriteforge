# Pilot10 — 32px və 16px həndəsə müqayisəsi (müstəqil QA)

Bu, 16px native tileset implementasiyası deyil. Yalnız 640×448 world-pixel raster təcrübəsidir. Mövcud 32px actual SDK hər iki materialın orijinal PNG-lərindən həqiqi atlas və xəritə verir; təcrübədə 16px rənglər böyüdülmür, kiçildilmir və yenisi yaradılmır. Üç torpaq və üç ot variantı dünya 32px koordinatına bağlıdır. Bütün həndəsə müqayisələrində eyni material/world-coordinate pikseli götürülür. 

Ümumi sınaq `common-route.json`: seed97, 640×448, iki dəyişkən enli yol, 3 Chaikin addımı, interpolasiya olunan radius və dünya pikselinin mərkəzinə məsafə. İki diskret yanaşma: hüceyrə mərkəzinin örtülməsi və eyni 15% koridor-örtük həddi (hər iki ölçüyə tətbiq olunur, sonuncu hər iki rasterdə bağlı yol yaradır). 32 və 16 üçün eyni kanonik Blob47 rounded formulası. 32px müstəqil legacy binary mask **hər piksel** üzrə actual SDK renderi ilə bərabərdir. Native actual 32 legacy/organic art və seams checker hər iki seçim qaydasında sınaqdan keçirilib, sıfır seam.

| Variant | Ön planın 4-qonşulu komponentləri | Yol mərkəzi örtülmə | İdeal koridorla IoU | Konturun P95 xətası | ≥12px düz kontur payı |
|---|---:|---:|---:|---:|---:|
| 32px legacy, mərkəz | 7 | 70.769% | .47009 | 19.0px | 72.04% |
| 16px legacy, mərkəz | 1 | 99.21% | .68711 | 12.042px | 83.93% |
| 32px legacy, 15% | 1 | 99.958% | .67560 | 14.765px | 79.72% |
| 32px organic strength2, 15% | 1 | 100% | .67516 | 14.318px | 48.55% |
| 16px legacy, 15% | 1 | 100% | .81798 | 7.616px | 83.89% |
| Davamlı ideal | 1 | 100% | 1.0 | 0px | 3.44% |

İdeal həndəsə (texture guides, kontakt, təsadüfi mikro dalğasız) müqayisə bazasıdır, onun sıfır xətası tərifdən irəli gəlir, vizual bal deyil. Hər iki connected variantda 32px ilə 16px arasındakı fərq real və müsbətdir; amma 16px legacy yenə böyük düz pillə ritmi saxlayır. Hər iki diskret variantın sərhədə çıxan yolları kənarda tam açılmır, halbuki davamlı mask açılır. 16px dəqiq dünya əyri yolun əvəzi deyil.

## Vizual yoxlama
1× 2×2 müqayisəsində (actual 32 organic, eyni tekstura 32, eyni tekstura 16, davamlı mask) 16px daha xırda pillələr, ancaq aydın kvadrat ritm yaradır. Davamlı mask dönüş və qovşaqları xeyli təbii edir. Yeni tekstura daha sakitdir, təkrarlanan ot ləkələri və daşların ritmi tam aradan qalxmayıb. Bu ayrıca raster xəritədir, hazır playable native 16px xəritə deyil. 

## Arxitektura qərarı
- `base-tile-atlas.js` və `authored-tileset.js`: sabit 32px, region, join, ID və halo. 16px logical cell eyni 32px artı saxlayanda ən az dörd world-phase/quadrant tile ilə uyğun gəlməlidir; sadəcə 32-ni 16 etmək sərhəd və piksellərlə səhv verir.
- `scene-stage.js`: spawn ×32+16, xəritə ölçüləri, tileSize uyğunluğu; 16px migrasiya spawn/grid, bounds, collider, pivot və editor koordinatlarını yenidən yoxlamağı tələb edir.
- `tileset-godot-project.js` 32px checker və tile region literal; Godot/Phaser scene runtime-ları və UI dəyişməlidir. Tiled writer tileSize qəbul edir, amma təkbaşına end-to-end 16 dəstəyi deyil.
- 16px atlassız eksperiment dünya pikseli üçün düzgündür; 40×28 logical grid ayrıca native 32-cell scene limit/metadata dəyişiklikləri tələb edir. 16px native sistem ayrıca versioned milestone olmalıdır.
- Prioritet: opt-in dünya-pikseli davamlı əyri yol, eyni editable source material, ayrı alpha və composite output; mövcud Blob47 saxlanır. Collision/export roundtrip ayrıca sınaq olmadıqca iddia edilməməlidir.

## Təkrar
Node/SDK, Python NumPy, Pillow, SciPy lazımdır. Müstəqil qovluq və material qovluğu configurable:

```sh
QA=tests/fixtures/terrain-macro-qa
OUT=/tmp/p10-fine
MATERIALS=sample/asset-production-pro/pilot10-quiet-materials
python "$QA/fine-grid.py" "$OUT"
node "$QA/render-fine-grid.mjs" "$PWD" "$MATERIALS" "$OUT"
python "$QA/fine-grid.py" "$OUT"
```
Son əmr actual SDK organic mask ölçülərini əlavə edir. Əgər real yeni renderer binary maskı varsa, eyni əmrə `--actual-mask <mask.png>` əlavə edib onun nəticəsini ideal ilə müqayisə edin. Mask qara/ağ grayscale formatda foreground 255-dir. JSON nəticələr daxil edilir; PNG-lər təkrar üretilir. 

## Yeni rendererin actual SDK təsdiqi

Real `terrain.path.preview` və `terrain.path.export` edgeStrength 0,1,2 eyni resept və son B/C native art ilə təkrarlandı. Əvvəlki müqayisədəki ideal mask artıq yekun paneldə istifadə olunmur: aşağı sağda actual SDK strength1. SHA, PNG, alpha, native source snapshot, hər 32px dünya sahəsində birbaşa orijinal material pikseli, ground+path compositing, PNG ilə ZIP composite eyniliyi və deterministik təkrar yoxlanılıb. Yol və fon komponentlərində hər köhnə və yeni komponent qarşılıqlı birqiymətli örtüşür.

| Actual strength | Yol pikselləri | İdealdan dəyişən piksel | IoU | P95 kontur xətası | Ən uzun düz hissə | ≥12px düz kontur payı |
|---|---:|---:|---:|---:|---:|---:|
| 0 | 42138 | 0 | 1.0 | 0 | 21px | 3.44% |
| 1 | 42398 | 706 | .98344 | 1px | 22px | 2.25% |
| 2 | 42651 | 1415 | .96717 | 1.414px | 35px | 3.16% |

Hər üç actual mask 100% yol mərkəzi örtüyü, 1 bağlı yol və 4 fon sahəsini saxlayır. Dəyişən piksellər həmişə strength daxilindədir. Strength0 müstəqil Python maskı və eyni dünya-material nümunələri ilə tam RGBA eynidir. Strength1 sözdə yox, 706 piksel həqiqi yumşaq variasiya ilə daha təbii kontur verir. Qovşaq və en həndəsəsi əhəmiyyətli dərəcədə yaxşılaşıb. Səth hələ sadədir, yeni alət heç özü-özlüyündə kommersiya keyfiyyəti və ya oynanıla bilən native TileMap demək deyil.

Core yeni alətlər inteqrasiya olunduqdan sonra eyni repo mənbəyinə qarşı:
```sh
node "$QA/check-continuous.mjs" "$PWD" "$MATERIALS" "$OUT"
python "$QA/check-continuous.py" "$OUT" "$MATERIALS"
```

Bu, `continuous-sdk-results.json`, `continuous-independent-results.json` və 1× native 4 panel müqayisəsini (`actual-comparison-native.png`) yaradır. Sol-yuxarı actual native 32 organic; sağ-yuxarı 32 organic geometriya, yeni renderer ilə eyni world texture sampling; sol-aşağı 16px legacy eksperiment; sağ-aşağı actual continuous strength1. Birinci panel native atlasın öz variant seçiminə malik olduğu üçün, həndəsə müqayisəsində ikinci paneli əsas götürün. 
