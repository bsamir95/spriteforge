# Misli Meşə — orijinal kənd aksesuarları (Pilot F)

Dörd fərqli funksional obyekt eyni təsdiqlənmiş 42-rəngli layihə profili ilə 1:1 piksel şəbəkədə sıfırdan çəkilib. Xarici və ya generativ bitmap gətirilməyib. Hər obyektin material və konstruksiya hissələri ayrıca redaktə olunan raster qatlarıdır; yerə düşən kölgə ayrıca qatdır. Kamera üççərək, işıq yuxarı soldan, kölgə aşağı sağa, tile 32px, piksel miqyası 1-dir.

| Obyekt | Canvas | Qat | Vizual məqsəd |
|---|---:|---:|---|
| Taxta əl arabası | 72×49 | 7 | Qutunun açıq həcmli üstü, arxa/ön təkər örtülməsi, yük və tutacaqlar |
| Asma dəmir fənər | 40×66 | 5 | Daş dayaq, metal dirək, asqı, qəfəs, isti şüşə və yer kölgəsi |
| Taxta menteşəli qapı | 72×43 | 5 | Dayaqlar, iki qapı qanadı, çəp çərçivə, metal menteşə və kilid |
| Məhsul rəfi | 62×62 | 6 | Arxa/ön dayaqlar, iki rəf, səbət, kisə, məhsul qutuları |

## Sübut
- 199 native `draw.stroke` əməliyyatı, 23 `workflow.batch` çağırışı.
- 4 kompozit və 23 ayrı qatın hər görünən pikseli kilidlənmiş palitradadır; yarımşəffaf piksel yoxdur. Qatların hamısı boş deyil.
- 4 asset-in anchor, pivot, collision, tile və pixel scale metadata-sı portable faylı SDK ilə yenidən açdıqda eynidir; bütün 23 qat və 4 son şəkil hash ilə tam eynidir.
- Orijinal layihə profili bütün sahələr üzrə portable reopen-dan sonra eynidir.
- Əsl `cli.js` ilə ayrı SQLite layihəsində portable import və 4 native PNG export hash-ı eynidir.
- Sıfır layihədən təkrar SDK resepti 4/4 kompozit və 23/23 qat üzrə tam eynidir.
- Native Undo yoxlaması piksel səviyyəsində eynidir.

İcra:
```sh
node scripts/pro-style-world-f/props/build.mjs
node scripts/pro-style-world-f/props/verify.mjs
```

`board-native.png` və `board-2x.png` real SpriteForge çıxışlarından qurulub, eyni koordinatlı piksel miqyasında müqayisədir. `village-props.spriteforge` redaktə olunan portativ layihədir. `manifest.json` ölçülər, collision/anchor, dəqiq qat və şəkil hash-ı barədə sübutdur.

## Dürüst bədii rəy (müəllifin öz qiymətləndirməsi; müstəqil reviewer deyil)
- Əl arabası: **7.5/10**. Yük, təkər və yan həcm aydın; tutacaqlar nazik, taxta səth bir az geometrik.
- Fənər: **7.8/10**. Hündür siluet və isti şüşə yer miqyasında oxunur; dəmir dirək sadədir, dinamik işıq effektini göstərmir.
- Qapı: **7.2/10**. Taxta qanad və menteşə açıq seçilir; ön görünüş sərt, yan hasarın dərinliyi azdır. Qapı açılma animasiyası bu pilotda yoxdur.
- Məhsul rəfi: **7.2/10**. İki rəf və məhsullar seçilir, lakin sıx kiçik detallar native ölçüdə bir qədər qarışır.

Bu formalar ayrıca redaktə olunan pilotlardır; heç biri 8.5 premium həddini keçməyib. Mühərrikdə canlı scene yerləşdirməsi, collision və digər komandanın obyektləri ilə bədii vahidlik bu sənəddə təsdiq edilmir. Tam dünya sınağı ayrıca inteqrasiya mərhələsinə aiddir. Yeni alət, model, palitra və generator əlavə edilməyib; mövcud nüvə istifadə olunub.
