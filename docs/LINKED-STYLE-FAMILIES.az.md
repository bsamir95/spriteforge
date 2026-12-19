# Bağlı üslublar: bir forma, beş görünüş

## Məqsəd və plan

1. Adlandırılmış vektor qatlarını və rəng rollarını bir ortaq mənbədə saxla. Üslub həndəsəni kopyalamasın.
2. Kətanda forma seç, sürüşdür və uc nöqtəsini dəyiş. Bir tətbiq bütün variantları yeniləsin; undo bir addımda geri qaytarsın.
3. Öncədən baxışı yazısız saxla; aktiv üslubu ayrıca seç; hər variantı şəffaf PNG və ya vektor SVG ixrac et.
4. Səkkiz əl işi forma × beş görünüşdə sabit piksel çıxışı, şəffaflıq, sərhəd boşluğu, fərqli üslub, birə-beş redaktə və undo/redo yoxla. Brauzerdə redaktəni ayrıca yoxla.

## Necə istifadə etmək olar

- Hazır sınaq layihəsi: **Project → Open editable project** → `spriteforge-8-linked-families.spriteforge`.
- Öz rəsmin üçün: kətanda **Layer actions → Vector paths** ilə vektor qatları yarat. Uyğun vektor resursunda **Properties → Link styles from this drawing** seç. Orijinal dəyişmir, yeni bağlı resurs yaranır. İdxalda rəng rolları ilkin olaraq mövcud rəngdən təxmin edilir; lazım gəlsə paneldə dəyiş.
- **Properties → Style Family** aç. Şəkildən və ya siyahıdan bir forma seç. Bütöv formanı, seçilən düyünü və ya Bézier əyrisinin tutacağını sürüşdür; ox düymələri və piksel dəyərləri alternativdir. **Apply shape edit** saxlayır. **Set active style** əsas kətanın görünüşünü seçir. PNG və SVG ayrıca endirilir. **Download all styles** hər beş görünüşün PNG və SVG-sini, kətan ölçüsünü və pivotu saxlayan `asset.json` faylını bir ZIP-də verir.
- Beş variant: **Flat**, **Cartoon**, **Color Wash**, **Ink**, **Neon**. Color Wash vektorda rəngin toplanmasını və zərif dənəvərliyi göstərir; fiziki akvarel simulyasiyası deyil. Köhnə layihənin görünüşü dəyişmir. Yeniləmək üçün **Upgrade style rendering** seç; Undo əvvəlki rendererə qaytarır. Hamısı eyni forma və pivotu saxlayır.

## Sınağı təkrarlamaq

`node --test tests/style-family*.test.js` və `node scripts/render-style-family-proof.js`. Hazır 40 PNG, 40 SVG və qatlı sınaq layihəsi şəbəkəyə çıxmadan əl işi həndəsə mənbələrindən istehsal olunur. Alətlər REST, MCP və SDK-da `style_family.create/adopt/inspect/edit/activate/preview/export/pack/upgrade`; CLI-də `node cli.js style_family.preview OPTIONS_JSON` və analoji əmrlər. Compact MCP-də `system.invoke` vasitəsilə çağırılır. Browser sübutu: `SPRITEFORGE_BROWSER_PATH=/path/to/chromium node scripts/check-style-family-browser.js`.

Əlavə: [90/100 iş axını qiyməti və SVG/Godot sınaqları](STYLE-FAMILY-SCORECARD.az.md).

## Layihə palitrası

**Project → Linked style palettes** hər üslubun material və işıq rənglərini bütün bağlı resurslar üçün saxlayır. **Download palette recipe** eyni rəngləri başqa layihəyə daşıyır. Resept yüklənəndə layihəyə avtomatik yazılmır, **Save project palettes** tələb olunur.

## Sərhədlər

İlkin mərhələ statik vektor rəsmləri üçündür. PNG, AI referansı, raster fırça izi və animasiyanı avtomatik üslublaşdırmır. Vektor girişi mütləq explicit M/L/H/V/Q/C/Z əmrləri, normal görünüş və 16–512 px kətandır. Redaktor mövcud düyünləri və Q/C tutacaqlarını redaktə edir. Düz və ya əyri seqmentə orta düyün əlavə etmək, etibarlı son düyünü silmək mümkündür. Formanı birləşdirmə/kəsmə və sərbəst vektor çəkmə daxil deyil. Bağlı resursda raster və timeline dəyişikliklərinin bloklanması aktiv görünüşün ortaq mənbədən ayrılmasının qarşısını alır.

İnterfeys qərarlarında [Inkscape-in düyün və tutacaq anlayışları](https://wiki.inkscape.org/wiki/InkscapeTerminology) və [Illustrator-un ortaq rəng nümunələri](https://helpx.adobe.com/ph_fil/illustrator/how-to/global-color-swatch.html) istinad kimi istifadə olunub. Buradakı konkret fərq bir ortaq vektor formasını beş oyun üslubuna və ortaq pivotlu ixraca bağlamaqdır. Məhsul müqayisəsində üstünlük iddiası deyil.

### Piksel redaktoru və Timeline üçün nüsxə

Style Family-də istədiyiniz önizləməni seçin və **Open editable raster copy** düyməsini basın. Yeni qaralama əsas kətanda açılır. Qat adları, sırası, seçilən görünüş və pivot qalır. Fırça və Timeline nüsxədə işləyir; orijinal və onun aktiv üslubu dəyişmir. Nüsxə vektor düyünlərini daşımır və sonrakı üslub dəyişikliklərini izləməz. REST, MCP, SDK və CLI üçün eyni əməliyyat: `style_family.fork_raster` (`assetId`, istəyə görə `style` və `name`).
