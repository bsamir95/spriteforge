# Reference Studio: hissəni işarələyib seçim təklifi almaq

Məqsəd seçilmiş bir nöqtədən redaktə oluna bilən sahəni daha tez tapmaqdır. Bu, şəklin hansı obyekt olduğunu tanıyan model deyil. Alət kliklənən rəng ailəsinin bitişik görünən piksellərini göstərir; modelə şəkil göndərmir və heç bir pikseli boyamır.

## İş axını

1. Statik PNG-ni aç. İstəsən əvvəl toxunulmamalı nişanı **Protected areas** ilə saxla.
2. **Reference Studio**-da **Suggest a sprite part** alətini aç və istədiyin hissənin içində bir nöqtə göstər. Alət seçimin sərhədini önizləmədə göstərir. Şəffaf, qorunan, həddindən artıq kiçik və ya təhlükəsiz ayrıla bilməyən sahə boş qala bilər. Əvvəlcədən sahə çəkilibsə, **Limit to current canvas selection** seçimi təklifi həmin sərhədlə məhdudlaşdırır.
3. Maskanı yoxla. Təsdiqləyəndə yalnız kətanın seçimi dəyişir. Lazım gəlsə adi seçimlə əlavə et və ya çıxar. Kontur və materialı dəyişmək ayrıca əməliyyatdır; dəyişikliyi bəyəndikdə redaktə olunan nüsxə kimi saxla.

Mövcud əl seçimləri və nömrələnmiş görüntü paketi olduğu kimi qalır. Oxşar rəngli iki birləşik material həmişə ayrıla bilməz. Məlumat çatmazsa material adı yazılmır. Şəklin özündən mövcud olmayan qatlar yaranmır.

## API

- `reference_part.preview {assetId,layerId,x,y,useExamples?,withinSelection?}`: PNG vurğusu və təklif, yaxud səbəbi ilə imtina. Seçim və fayl dəyişmir. MCP-də vurğu və maska ayrı PNG kimi gəlir.
- `reference_part.select`: eyni giriş, son önizləmənin `fingerprint` və `expectedVersion` dəyərləri. Yalnız maskanı yazır; bir Undo əvvəlki seçimi qaytarır. Uyğun olmayan və ya köhnəlmiş önizləmə tətbiq olunmur.
- `node scripts/check-reference-part-parity.js`: sintetik rəng zolağı ilə SDK/CLI/REST/MCP nəticəsinin eyniliyini, orijinalın qorunmasını, imtinanı və Undo-nu yoxlayır. Həqiqi material keyfiyyətini ölçmür.

## İki yeni obyektlə sınaq

SpriteForge ilə çəkilmiş su nasosu və kənd zənginin yalnız yastılanmış PNG-si alətə verildi. Müqayisə üçün həqiqi taxta və metal sahələri əvvəlcədən ayrıca qatlardan çıxarıldı.

- **Zəngin metalı:** təklif 393 metal pikselindən 211-ni götürdü, kənar piksel seçmədi. Eyni nöqtədə Magic Wand 3 piksel götürdü. Bu seçimin 193 pikselinə sınaq üçün material işləməsi tətbiq edildi; önizləmə ilə ayrıca nüsxə eyni idi.
- **Nasosun metalı:** əsas klikdə alət seçimdən imtina etdi. Taxta təklifi yalnız 16/314 pikseli tutdu.
- **Ortaq rəng sərhədi:** eyni mürəkkəbli bitişik hissələrə klikdə nasosda 108, zəngdə 57 kənar piksel önizləməyə düşdü. Həmin təkliflər tətbiq edilmədi. Hər iki ayrıca qoruma sınağında alət maska vermədi. Yeni sərhəd seçimi insanın çəkdiyi maskadan kənara çıxmağa qoymur, amma onun daxilində materialı özü ayırmır.

Buna görə alət hazırda köməkçi başlanğıc seçimidir, avtomatik material ayırma deyil. İstifadəçinin işi daha sürətli bitirdiyi hələ ölçülməyib; testdə yalnız klik, kontur nöqtələri və piksellər sayı nəzərə alınıb.

## Eyni rəngli hissələri ayırmaq: əlavə göstəriş

1. Seçmək istədiyin hissədə nöqtə göstər. Qonşu da eyni rəngdədirsə, onun üzərində ayrıca **kənarda qalmalı nöqtə** işarələ.
2. İki nöqtə hələ eyni rəng sahəsi ilə bağlıdırsa, alət təklifi dayandırır. Ayırmaq istədiyin sərhədə bir və ya bir neçə düz hissədən ibarət xətt çək. Yol xəttin ucundan dolana bilirsə, xətti uzat.
3. Önizləməni yoxla və təsdiqlə. Xətt bağlayıcı piksel kimi seçimə daxil edilmir və əsla şəklin üzərinə çəkilmir. Görünüş düzgün deyilsə, xətti dəyiş və ya sərbəst seçimə keç.

API-də `exclude:[x,y]` kənarda qalmalı nöqtədir. `boundary:[[x,y],…]` 2–32 nöqtədir və `exclude` tələb edir. Bu, eyni rəngli sahədə insanın göstərdiyi sərhədi tətbiq edir, materialın sərhədini özü tapmır. Bir kənar nöqtəsi bütün qonşu materiallara qarşı zəmanət deyil. Göstərişlər, maska və cari layihə versiyası eyni önizləməyə bağlıdır; sonradan dəyişən göstərişi köhnə təsdiqlə saxlamaq olmaz.

### Referanslar və məhsul qərarı

- [Aseprite: Context Bar](https://aseprite.org/docs/context-bar/#paint-bucket) rəngə tolerantlığı və piksel qonşuluğunu ayrı idarə edir. SpriteForge-da küncdən toxunan pikseli birləşdirməmək üçün 4 istiqamətli qonşuluğu saxladıq.
- [GIMP: Foreground Select](https://docs.gimp.org/3.2/en/gimp-tool-foreground-select.html) seçiləcək və kənarda qalacaq sahəni işarələməyə, nəticəni maska kimi görüb sonra təsdiqləməyə imkan verir. Bizdə də göstəriş rəsmi boyamır, təsdiq isə yalnız seçimi dəyişir.
- [Segment Anything: predictor](https://github.com/facebookresearch/segment-anything/blob/main/segment_anything/predictor.py#L869-L896) həm hədəf, həm kənar nöqtə qəbul edir və qeyri-müəyyən giriş üçün alternativ maskalar qaytara bilir. Bu, gələcək müqayisə üçün namizəddir; SpriteForge bu mərhələdə həmin modeli işlətmir.

Seçimim: əvvəlcə lokal və aydın yoxlanılan seçim saxlanılsın. Yaxşılaşmanı **kənar piksel sayı, düzgün piksellərin əhatəsi, əl düzəlişi vaxtı** ilə ölçək. Xətanı düzəltmək kənar nöqtə və bir qısa xətdən çox iş tələb edirsə, istifadəçini alətlə mübarizəyə məcbur etmədən sərbəst seçimə keçid verək. Avtomatik model yalnız əvvəldən görmədiyi piksel nümunələrdə bu göstəriciləri yaxşılaşdırsa əlavə dəyər verir.

### Yeni sərhəd sınaqlarının nəticəsi

| Sabit PNG, metal seçimi | Yalnız hədəf nöqtəsi | Hədəf + kənar nöqtə + tam xətt |
| --- | --- | --- |
| Dəmir yol nişanı | 38 yanlış taxta pikseli; 78,4% dəqiqlik / 49,4% əhatə | 0 taxta, amma 7 başqa detal; 95,6% / 46,4% |
| Köz qabı | 22 yanlış taxta pikseli; 60,7% dəqiqlik / 52,7% əhatə | 0 taxta, amma 118 başqa detal; 62,2% / 47,3% |

Kliklər və xətlər ilk sınaqdan əvvəl müəyyənləşdirildi. Tək kənar nöqtə və qısa xətt yenə bağlı yol olduğunu aşkarlayıb maska vermədi. Qorunan detalları ayrıca göstərdikdə səhv maska təsdiqə buraxılmadı. Bu nəticələr daha çox pikseldən deyil, işarələnən qonşunun düzgün kənarda qalmasından xəbər verir. İstifadəçinin real vaxtına dair nəticə deyil.

Təkrarlamaq: `node scripts/check-reference-boundary-matrix.js` (64 istiqamət/yerləşmə sınağı və 256×256 kətanda bir piksellik boşluq), `node scripts/check-reference-part-parity.js` (SDK/CLI/REST/MCP), `node scripts/check-reference-boundary-browser.js` (Chromium, 1280 px siçan və 390 px toxunuş).

### Seçimi təsdiqləməzdən qabaq düzəlt

İşə yarayan ilkin təklifdən sonra **Add to preview** və ya **Remove from preview** seç. Vurğulu şəklin üzərində kontur çək; klaviatura ilə də nöqtə yerləşdirmək olar. **Undo last draft** yalnız son qaralama düzəlişini geri qaytarır. **Close** bütün qaralamanı atır. **Use as canvas selection** görünən son maskanı bir dəfəyə yazır; bir layihə Undo-su əvvəlki seçimi qaytarır.

Əlavə əməliyyatı yalnız hədəfin tərəfində görünən, qeyri-şəffaf piksellərə şamil olunur. Təyin edilmiş qoruma, başqa görünən qatla üst-üstə düşmə, ayırıcı xətt və seçilmiş kənar nöqtə keçilməz. Başqa rəngdən dolama yol kənar nöqtəyə çatırsa, əlavə etməyə icazə verilmir; çıxarma hələ işləyir. Hər əlavə yeni material tanıması deyil: kənardan piksel əlavə olunanda əvvəlki material təklifi etibarlı sayılmır. Alət əvvəlki seçimdən imtina edibsə, sərbəst kontura keç.

API-də `corrections:[{mode:'add'|'subtract',points:[[x,y],…]}]` əlavə olunur: ən çox 8 kontur, hərəsində 3–64 nöqtə. Ardıcıllıq və son maska önizləmənin izinə bağlıdır. `refinement` statistikası xalis əlavə olunanı, xalis çıxarılanı və bloklanan pikselləri ayrı göstərir. Boş maska təsdiqlənmir. `scripts/check-reference-draft-parity.js` və `scripts/check-reference-draft-browser.js` yoxlama üçün.

**İki ilkin nəticə.** Bürünc tavada iki qaralama konturu dəqiqliyi 66,2%-dən 92,6%-ə, əhatəni 50,1%-dən 93,1%-ə qaldırdı. Yenə 26 arzuolunmaz piksel qaldı və 95/95/0 həddi keçilmədi. Bir yazıda saxlanılması əvvəlki 29 əməliyyatla eyni keyfiyyət demək deyil. Yeni bürünc kiliddə ilk verilən lazımsız ayırıcı xətt rədd edildi. Xətti götürüb təkrar etdikdə alət eyni hissəyə başqa rəngdən dolama yol tapdığı üçün 308 əlavə pikseli blokladı; əhatə həddi yenə keçilmədi. Bu hallarda sərbəst kontur əsas seçim olaraq qalır.

`node scripts/check-reference-draft-fixtures.js` tava sınağını təkrarlayır; paketdəki yeni kilid üçün verilən `fixture.json` həmin skriptin ilk arqumentidir. Bunlar ölçülmüş piksel müqayisələridir, istifadəçi sürəti deyil.
