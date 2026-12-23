# Pilot 18 — Redaktə olunan native kontur, portativ xüsusi fırça

## Niyə?

SpriteForge-un məqsədi hazır şəkil presetlərini çoxaltmaq yox, rəssamın və AI agentinin öz orijinal piksel rəsmini sərbəst çəkməsi və sonradan dəqiqliklə dəyişməsidir. Pilot16 konturu native rasterə çevirirdi, amma kontrol nöqtələri tətbiqdən sonra itirdi. Pilot17 isə istifadəçinin öz ştampını dəqiq material sahəsinə tətbiq edirdi, hər dəfə mənbə və parametrləri təkrar seçirdi. Bu iki konkret boşluq bağlanıb.

## Native konturu tətbiqdən sonra dəyişmək

- `native_contour.preview/apply`: qapalı/açıq line/quadratic/cubic resepti, fill, optional outline, dəyişən açıq stroke qalınlığı. Mövcud `draw.native_path` rasterizer-i təkrar istifadə edilir. Preview layihəni dəyişmir; həm tam kompozit, həm yeni native qat şəkli verir. Pixel 1× / 2× / 4×. Apply reviewed fingerprint/revision ilə bir Undo.
- İlk tətbiq ayrıca şəffaf raster qatını yaradır; qatın resepti və ilkin pixel SHA saxlanır. Sonradan `native_contour.inspect` vasitəsilə nöqtələr çağırılır, reviewed geometry təkrar redaktə edilir. Qat yenilənərkən digər qatlar dəyişmir; köhnə forma silindikdə əvvəlki alt qat düzgün görünür.
- Qatın pikselləri əl ilə dəyişdirilibsə, ölçü/offset/opacity/lock/maska/rig uyğun deyilsə və ya qorunan sahəyə (köhnə konturun silinməsi daxil) toxunarsa, alət rədd edir. Əl ilə edilmiş rəsm saxlanır; ayrıca yeni qat yaratmaq mümkündür. Kontur forması digər əl detallarını avtomatik transform etmir.
- UI: əvvəlki native path raster rejimi qalır, yeni independent editable kontur rejimi seçilir. Mövcud reseptli qatda Edit saved contour; kontrol nöqtələri və verteksləri native kətanda sürüşdürmək, koordinatla dəyişmək, exact preview, Apply/Undo. Raster təsvir saxlanır, vektor illüstrasiyası deyil.
- Statik aligned 256×256 rastr, maksimum 24 layer, maksimum128 seqment. Bəzi mürəkkəb əyilmələr və maskalı/rigli qatlar bu alətdə dəstəklənmir. Portable project və .sfasset.zip resepti saxlayır, manual stale isə stale qalır. MCP raw recipe qatın ümumi siyahısına ağır payload kimi əlavə olunmur; inspect xüsusi çağırışdır.

## Xüsusi material fırçasını saxla və başqa layihəyə daşı

- `material_brush_preset.save/list/get/delete/preview/apply/export/import`: 32 adı olan preset, eyni native mənbə crop və parametrlər (baza rəngləri, istiqamət, aralıq, seed, margin). Mövcud material brush mühərriki təkrar istifadə olunur.
- Layihədə preset orijinal crop SHA ilə bağlanır. Mənbənin **crop xaricində** rəsm dəyişməsi bu bağlantını pozmur. Crop daxilindəki rəng və ya mənbə fiziki dəyişibsə/missing isə stale kimi göstərilir, preview və export rədd edir; şüurlu qaydada re-save mümkündür. Köhnə source asseti avtomatik əvəz etmir.
- `.sfbrush.json` portativ faylında ölçü, native RGBA crop, SHA və parametrlər, lisenziya/mənbə məlumatı. İdxal explicit, sərt məhdud ölçü/alpha/checksum/palette/name validation ilə ayrıca editable texture asset + preset yaradır, bir Undo. Yeni layihəyə daşımaq üçün əvvəlki source asset tələb edilmir. Aktiv material seçimi və qoruma qaydaları dəyişmir.
- UI eyni Material brush studio, direct toolbar shortcut, preset seç və saxla/yenilə/sil, export/import; stale ayrıca feedback. Native preview/apply eyni source pin və core-dan gəlir, ayrı UI rasterizer yoxdur.
- Compact MCP yeni contour preview üçün iki və preset preview üçün üç real PNG image block göndərir; struktur JSON-da eyni base64 təkrar qalmır. Köhnə layihə və alətlər saxlanılıb.

## Real, original, native art

[1×](../sample/asset-production-pro/pilot18-cart/native-drawing-board.png) · [3×](../sample/asset-production-pro/pilot18-cart/native-drawing-board-3x.png).

- **Bazar arabası (76×60)**: boş kətanda ağac gövdə, metal/rim, təkər, meyvə/keramika, taxta dirəklər ayrı çəkilib. Parça damı ayrıca native editable contour. Nöqtələr yenidən redaktə olundu: 85 raster piksel dəyişdi, gövdə və təkərlər tam eyni. Sonra ayrı hand-authored rəng müstəviləri, parça qırışları və üst-sol işıq. Taxta maskası 532 piksel, sakit wood grain preset 18 dəyişən piksel. Preset ayrıca .sfbrush.json ixrac edildi; orijinal source silinmiş ayrı layihədə import edildi, yeni editable crop ilə exact PNG alındı. Project reopen/Undo/Redo, preview, mask, source pin işləyir. Vizual müstəqil qiymət: ilkin 7.2, tək forma 7.5, final 8.1. Əsas bədii artım hand-authored həcm və material müstəviləri, 18 pikselin özü deyil.
- **Dəmir asma fənər (56×64)**: ayrı şüşə, dəmir korpus, əyri tutacaq və örtük, boşluqlar və xırda highlight. Re-edit qatı ilə 73 cap raster piksel / 64 görünən piksel dəyişdi, digər qatlar eyni. Orijinal variant 7.8; alternativ örtük 7.5 (kiçik asma halqa qismən örtülür). Original üstün saxlanılır; alternatif yalnız texniki sınaqdır.
- Bunlar orijinal SpriteForge native rəsm əməliyyatlarıdır: AI text-to-image, kənar sprite, SVG export/import və preset generator deyil. Müxtəlif detal ölçüləridir, personajla eyni oyundaxili miqyasda paket və premium iddiası yoxdur. Köhnə rəsmləri inandırıcı görünüşə məcburən çevirmə təminatı yoxdur.

İstinad prinsipləri: [SLYNYRD, piksel qrupları](https://www.slynyrd.com/blog/2018/5/16/pixelblog-5-back-to-basics), [projection](https://www.slynyrd.com/blog/2018/4/12/pixelblog-4-graphical-projection-part-2), [Aseprite shading](https://aseprite.org/docs/shading/). Stardew Valley və bənzər oyunlar vizual meyardır; onların sprite pikselləri kopyalanmır.

## Təkrarlama

`node scripts/fixtures/asset-production/replay-pilot18-market-cart.js /tmp/cart`, sonra `node scripts/fixtures/asset-production/edit-pilot18-market-cart.js /tmp/cart`.
`node --test tests/native-contour.test.js tests/material-brush-presets.test.js tests/pilot18-independent-qa.test.js`.
`CHROMIUM=/tmp/chromium node scripts/check-editable-native-contour-browser.js /tmp/contour-ui`,
`CHROMIUM=/tmp/chromium node scripts/check-material-brush-presets-browser.js /tmp/brush-ui`.

Sonrakı məntiqli istiqamət: materiala uyğun həcm/işıq üçün explicit raster height/material xəritəsi (avtomatik semantik tanıma olmadan), maskanı real fırça ilə redaktə edib yenidən saxlamaq, bir stil profilində müxtəlif ölçülü varlıqları real xəritədə sınaqdan keçirmək. Daha çox preset generatoru prioritet deyil.
