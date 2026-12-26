# Birləşdirilmiş səhnə: orijinal referans, native personaj və küləkdə ot

Ayrı source-only pilot, baza `b2b7758`. [Native 384×320 nəticə](../sample/pro-reference-environment-combined/combined-native.png). Tile 32, pixelScale 1. Əvvəlki Willow xəritəsi, materialları, bütün orijinal aktivləri və Style Profile saxlanılıb.

![Birləşdirilmiş real Scene Editor səhnəsi](../sample/pro-reference-environment-combined/combined-native.png)

- 3 referans-derived bina, 4 ağac, 3 köhnə native obyekt (quyu, tağ, qaya), 10 sakit ot instansı və 4 istiqamətli native kompakt personaj. Köhnə səhnədə statik müqayisə üçün yerləşdirilmiş iki insan yeni variantdan çıxarıldı; öz source asset-ləri silinmədi.
- Mövcud `editable_asset.export` animasiyalı/rig-li asset-ləri düzgün olaraq rədd edir. Heç nə düzləşdirilmədi: xüsusi source-only proof-da `selectProjectAssets` ilə dörd artıq bağlı istiqamətin 16 asset-lik tam dependency closure-u seçildi; orijinal exact project/asset metadata (yalnız təbii yeni project ID remap), raster blob və laylar mövcud `exportProjectFile/project.import_file` validator vasitəsilə yeni staging layihəsində saxlanıldı. Bu, arbitrary project merge API və ya yeni istifadəçi aləti deyil.
- Mövcud native grass recipe real SDK ilə, mövcud Willow palitrasının 4 yaşıl rəngi vasitəsilə çəkildi. 3 siluet × 8 kadr, 10 instance, ayrı fazalar; bütün fazalarda 3 338 görünən grass piksel-place yoxlanışı yaşıl terrain və digər obyektlərdən boş sahəyə düşdü. İlk placement cığır üstündə olduğuna görə avtomatik testlə rədd edildi və təkrar baxıldı. Personajın ilk spawn-u ağac altında qismən gizlənirdi; yeni variantda [6,5] açıq mərkəzi yol seçildi. Ayaq anchor 16,29, walkSpeed=20. Run hazırkı source-only proof-da açılmayıb; xam donor Run kadrları portable closure daxilində saxlanır.

## Təsdiqlənmiş nəticələr

170/170 source composite frame və 2 137/2 137 source layer-frame exact; 165/165 seçilmiş portable frame reopen exact; 10 statik prop, 80 animasiyalı ot kadr occurrence, 36 Idle/Walk occurrence üzrə Godot və Phaser export native PNG/RGBA və duration exact. Engine metadata, terrain PNG və scene preview exact. Source actor/context/grass recipe fayllarının hash-ləri və bütün əvvəlki source aktivləri qorunur. Bu mərhələ engine payload sübutudur, canlı oyun playback iddiası yoxdur. Parent cardinal Run inteqrasiyasından sonra ayrıca canlı sınaq apara bilər.

| Kateqoriya | Görünən müxtəlif RGB | Köhnə 28-rəng Style Profile xaricində |
| --- | ---: | ---: |
| Terrain | 44 | 40 |
| 7 referans-derived aktiv | 32 | 32 |
| 3 əvvəlki native prop | 24 | 0 |
| Native personaj (bütün 60 locomotion kadrı) | 21 | 21 |
| Otun bütün kadrları | 4 | 0 |
| Asset rəng birliyi | 117 | 93 |
| Render edilmiş scene kompoziti | 123 | 99 |

Bu rəqəmlər eyni palitra iddiasını təkzib edir: terrain və actor öz mövcud düzgün rasterlərini saxlayır; kompozit partial-alpha qat qarışması ilə əlavə rənglər yarada bilər. Bütün aktivləri köhnə 28 rəngə avtomatik məcbur etmək əvvəlki pilotda bədii problem yaratdı. Ot üçün istisna deyil: dörd yaşıl rəngin hamısı orijinal layihə palitrasındadır. Forma miqyası uyğundur, amma daha yumşaq referans ağacları və materialları ilə qalın native kontur, ground-contact və kamera bucağı tam eyni deyil. Premium nəticə və ya universal style transfer iddiası yoxdur.

## Reproduksiya

Tam birləşdirilmiş checkout-da, əvvəlki source proof skriptləri və branch-lar mövcud olduqdan sonra:

```sh
node scripts/reference-environment-fit.mjs
node scripts/reference-environment-scene.mjs
node scripts/reference-environment-combined.mjs
```

Sonuncu skript optional argv ilə `<context.spriteforge> <actor.spriteforge> <grass.mjs> <output>` qəbul edir. Default input-lar müvafiq source pilot qovluqlarıdır. `SF_COMBINED_RUN=1` yalnız cardinal Run dəstəyi inteqrasiya edildikdən sonra explicit runSpeed=48 üçün istifadə oluna bilər; bu baza üzərində sınaqdan keçirilməyib. İki böyük project archive və 2× PNG təkrar istehsal olunur, eyni məlumatı repository-də yenidən yığmamaq üçün yalnız native kompozit, proof JSON, reproduksiya skripti və bu sənəd saxlanılıb. Tam portativ layihə ayrıca handoff üçün mövcuddur. Main/push/release yoxdur.
