# Bağlı üslublar: bir forma, beş görünüş

## Məqsəd və plan

1. Adlandırılmış vektor qatlarını və rəng rollarını bir ortaq mənbədə saxla. Üslub həndəsəni kopyalamasın.
2. Kətanda forma seç, sürüşdür və uc nöqtəsini dəyiş. Bir tətbiq bütün variantları yeniləsin; undo bir addımda geri qaytarsın.
3. Öncədən baxışı yazısız saxla; aktiv üslubu ayrıca seç; hər variantı şəffaf PNG və ya vektor SVG ixrac et.
4. Səkkiz əl işi forma × beş görünüşdə sabit piksel çıxışı, şəffaflıq, sərhəd boşluğu, fərqli üslub, birə-beş redaktə və undo/redo yoxla. Brauzerdə redaktəni ayrıca yoxla.

## Necə istifadə etmək olar

- Hazır sınaq layihəsi: **Project → Open editable project** → `spriteforge-8-linked-families.spriteforge`.
- Öz rəsmin üçün: kətanda **Layer actions → Draw vector shape** aç, küncləri kliklə və formanı bağla. Hər yeni formanın rəngini seç, sonra **Save vector layer** bas. Mətnlə vektor konturları yazmaq üçün köhnə **Vector paths** seçimi də qalır. Uyğun vektor resursunda **Properties → Link styles from this drawing** seç. Orijinal dəyişmir, yeni bağlı resurs yaranır. İdxalda rəng rolları ilkin olaraq mövcud rəngdən təxmin edilir; lazım gəlsə paneldə dəyiş.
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

### Eyni xəritədə 1× müqayisə

**Environment → Scene Editor**: xəritədə bağlı üslublu dekor yerləşdirib **Compare linked styles on map** seçin. Yan-yana beş kadrda xəritə, işçi ölçü, prop mövqeləri və oyunçu eyni qalır; yalnız bağlı dekorlar həmin üsluba keçir. Böyük xəritədə önizləmə seçilmiş bağlı dekorun ətrafından ən çox 480×320 px göstərir. Müqayisə özü heç nə dəyişmir. Kartdakı **Üslubu səhnəyə tətbiq et** düyməsi və ya **Səhnə üslubu** seçimi bağlı dekorların görünüşünü yalnız bu səhnə üçün dəyişir. **Seçilmiş obyektin üslubu** seçimində bir yerləşdirməyə fərqli üslub verə bilərsiniz; başqa yerdəki eyni resursa təsir etmir. Açıq istisnalar müqayisədə sabit qalır. **Səhnəni saxla** seçimi bu parametrləri layihədə saxlayır. Godot və Phaser ZIP-ləri önizləmədə görünən dekorları ixrac edir; kitabxana obyektləri, personaj, xəritə, toqquşmalar və mövqelər dəyişmir. MCP/SDK/CLI-də `scene.stage.preview`, `scene.stage.save`, `scene.stage.export` üçün `scene.style` və istəyə görə `scene.props[i].style` göndərin; seçim olmadıqda kitabxanadakı üslub qalır.

### Layihə resepti və fərdi istisna

**Project → Project style recipes**: bir üslubun rəng rollarını, konturunu, kölgəsini və teksturasını seçin. Ad verib tətbiq edin və JSON kimi endirin. Eyni resepti başqa layihədə yükləyin, baxın və tətbiq edin. Köhnə palitra reseptləri ayrıca işləyir. Köhnə layihələr yeni ayar yazılmayınca əvvəlki PNG/SVG çıxışlarını saxlayır.

Yalnız bir prop fərqli olmalıdırsa **Style Family → üslubu seç → Edit this asset’s style finish**. Boş sahə layihədəki ayarı götürür; 0 həmin effekti söndürür. Dəyişiklik ancaq seçilmiş üsluba və bu resursa aiddir. Ortaq həndəsəni dəyişdikdə isə beş görünüş yenə yenilənir. Hər əməliyyat bir Undo addımıdır.

MCP, SDK, CLI və REST: `scene.stage.compare_styles`, `style_family.look`, `style_family.recipe_apply`, `style_family.recipe_export`, `style_family.finish_set`. Compact MCP-də `system.invoke` istifadə olunur; müqayisə beş PNG şəkli qaytarır. `node scripts/style-scene-proof.js` eyni ev, sidr ağacı və sandığı olan nümunə layihə yaradır.

### Boş kətandan səhnəyə: Xəzər bazarının liman zəngi

**New asset → New canvas** ilə 36×42 şəffaf kətan aç. **Layer actions → Vector paths** bölməsində öz konturlarını əlavə et; **Link styles from this drawing** yeni bağlı obyekt yaradır, mənbəni saxlayır. **Properties → Style Family** bölməsində konturun rəng rolunu düzəldə bilərsən. Sonra **Environment → Scene Editor** ilə obyekti xəritəyə qoy, görünüşü seç və Godot ZIP-i endir. Bu sınaqda hazır şablon, generativ şəkil və SVG idxalı istifadə olunmayıb. İlkin sınaqda konturlar mətn sahəsinə daxil edilmişdi. İndi “Draw vector shape” aləti ilə eyni obyekt boş kətanda siçanla da çəkilib. Klaviatura ilə ox düymələri və Enter nöqtə qoyur, Backspace son nöqtəni silir. Yarımçıq konturu bağlamadan qat saxlanmır. Bu alət düz seqmentli qapalı formalar çəkir; əyrilər üçün mövcud Vector paths və Style Family redaktəsi qalır.

Təkrarlanan brauzer sınağı: `SPRITEFORGE_BROWSER_PATH=/path/to/chromium node scripts/check-blank-to-atlas-browser.js <market.spriteforge> <output-dir> --click-draw`. Sınaq boş kətanı, orijinalın dəyişməməsini, beş görünüşü, eyni ixrac piksellərini və saxlanılan layihənin yenidən açılmasını yoxlayır.
