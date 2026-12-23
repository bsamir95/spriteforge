# Pilot 15 — Plan əsasında tikili konstruksiyası

Pilot 14-də native modulların sayını dəyişməklə eni böyütmək mümkün idi.
Bu mərhələdə yeni, müstəqil həndəsə mühərriki bir-birinə bitişik otaqların
planından tikilini hesablayır. Köhnə Modular Construction və Repeat
Modular Span alətləri olduğu kimi saxlanılır.

## İş axını

1. Asset Library → New → **Building Constructor**.
2. Boş plan üzərində düzbucağın iki qarşı küncünü seç. Bitişik yeni otaq,
   eyvan və ya terras əlavə et. Otağın eni, dərinliyi, divar hündürlüyü və
   damı ayrı dəyişir. Otaqlar üst-üstə düşməməli, dörd istiqamət üzrə vahid
   bağlı plan yaratmalıdır.
3. Fasad materialını, damın mailliyini, toxumu və native xana ölçüsünü
   seç. 32 px personajlı dünya üçün standart divar hündürlüyü 34 px-dir;
   alçaq tikili tələb olunarsa onu azaltmaq mümkündür.
4. **Preview building** ilə eyni nüvə tərəfindən hesablanan native PNG-ni
   1×/2×/4× ölçüdə yoxla. Otaq, xana, qat və collision sayları real nəticədən gəlir.
5. Qaralamanı saxla. Native 5 qat (yer kölgəsi, divarlar, dam, açılışlar,
   eyvan/terras) sərbəst piksel redaktəsinə açıqdır. Bir Undo bütün yeni
   qaralamanı geri qaytarır. JSON resepti ixrac etmək, yenidən açmaq və
   seçilmiş hazır binanın planından ayrıca yeni variant yaratmaq olar.
   Əvvəlki əl ilə çəkilmiş dəyişikliklər avtomatik yeni varianta
   köçürülmür; köhnə asset toxunulmaz qalır.
6. Scene Editor-də binanı seç, collision seçimini aktiv saxla. Təsdiqlənmiş
   nəticənin native pivotu və kanonik toqquşma düzbucaqları birbaşa yerləşər.
   Original kadrın RGBA hash-i, ölçüsü və pivotu dəyişibsə avtomatik
   toqquşma rədd edilir. İstifadəçi ya planı yenidən yaradır, ya collider-i
   açıq şəkildə seçmədən yerləşdirib əl ilə qurur.

## Eyni SDK, CLI, REST və MCP nüvəsi

`building_constructor.preview` (read, layihənin cari versiyası tələb olunur):

```json
{
  "recipe": {
    "name": "Hawthorn farmstead",
    "plan": {
      "width": 5, "height": 4,
      "rooms": [
        {"id":"main","x":0,"y":0,"width":3,"height":3,"roof":"gable-y","wallHeight":38},
        {"id":"wing","x":3,"y":1,"width":2,"height":2,"roof":"gable-x","wallHeight":33},
        {"id":"porch","x":1,"y":3,"width":1,"height":1,"roof":"shed","kind":"porch","wallHeight":26}
      ]
    },
    "appearance": {"seed":5,"roofPitch":10,"cellSize":24,"facade":"plaster"}
  },
  "expectedVersion": 12
}
```

`expectedVersion` nümunədə izah məqsədilə 12 göstərilib; real layihənin
`workspace.inspect` cavabındakı cari versiyadan istifadə et.
Preview `data` (PNG base64), normal resept, fingerprint, native ölçü,
pivot, collision düzbucaqları, açılışların ölçüləri, dam qrupları, RGBA
SHA-256 və həndəsə məlumatı qaytarır. `building_constructor.apply` eyni
normal resepti, versiyanı və fingerprint-i tələb edir; ayrıca editable
asset yaradır. `building_constructor.placement` bundan sonra
`{assetId,x,y}` üçün Canvas/Scene Editor ilə eyni prop reseptini qaytarır.
MCP compact/lean rejimdə `system.search`, `system.describe` və
`system.invoke` istifadə edilir.

Original plan, style snapshot, native pivot, ölçü, original pixel hash və
collision düzbucaqları portable layihədə, redaktə edilə bilən
`.sfasset.zip` arxivində və standart `asset.png + asset.json` ixracında
saxlanır. `buildingConstructionPixelsMatch` JSON sahəsi ölçü, pivot və
orijinal RGBA-nın hələ uyğun olub-olmadığını bildirir. Bu metadata canlı
fizika hesablaması deyil.

## Nüvənin sərhədləri

- 1–8 × 1–8 məntiqi xana, maksimum 256×256 native piksel nəticəsi. Düzbucaqlı,
  L, T, asimmetrik bağlı planlar; deşikli daxili həyət, üst-üstə düşən və
  əlaqəsiz otaqlar qəbul edilmir.
- Gable X/Y, hip, shed, flat: eyni profilə aid bitişik dam hissələri vahid
  hündürlük sahəsindən hesablanır. Müxtəlif profillərdə hündürlük fərqində
  fasad materialı və dar birləşmə zolağı istifadə olunur. Native piksellər
  dartılmır və antialiasing yoxdur.
- Üç fasad (plaster/timber/stone) və tənzimlənən seed/pitch/xana/ölçülər.
  Ortaq layihənin kilidli palitrası rəngləri məhdudlaşdırır; açıq
  wood/stone/glass/brick material rampaları və xüsusi rəng override-ları
  işləyir. İlk versiya yalnız 1 px Three-quarter, yuxarı-sol işıq və
  aşağı-sağ kölgə qəbul edir. Başqa kamera və işıq rejimləri dürüst
  rədd edilir, səssizcə yanlış nəticə verilmir.
- Eyvan və terras məntiqi footprint-ə daxildir, yeriyilən açıq hissələr
  bərk otaq collider-i almır. 3/4 skew poliqonu runtime üçün native
  sətrvari düzbucaqlarla təxmini əhatə edilir. Adi prop müqaviləsi əvvəlki
  4/64 px sərhədində qalır; yalnız orijinal, yoxlanmış konstruksiyanın
  kanonik siyahısı 32-dək düzbucaqlı, səhnədə toplam 128 prop collision
  sahəsi qəbul edir. İnteryer, qapının açılıb daxil olmağı, ayrıca sütun
  fizikasını və per-layer roof occlusion-u bu mərhələdə iddia etmirik.
- Bu, həndəsi konstruksiya nüvəsidir, tam memarlıq mühərriki deyil: sərbəst
  poliqonal divarlar, bir neçə mərtəbə, qüllə/tağ, bütün mümkün dam
  birləşmələri, hər pəncərə/qapı üçün interaktiv attachment editor və
  istifadəçi çəkdiyi istənilən dam hissəsinin avtomatik uyğunlaşması
  hələ yoxdur. Köhnə modular assembly fərdi native komponentləri yerləşdirmək
  üçün qalır. Prosedural qapı/pəncərə/çimney yerləşdirməsi ilkin qaydalardır.
- Native yer təması ayrıca shadow qatında, real kənd sınağında isə SDK ilə
  editable path qatına təbii lokal kontakt kimi tətbiq edilir. Torpaq
  kontakt helper-i hazırda ayrıca ümumi UI aləti deyil.

## Görüntü və keyfiyyət

Sərbəst planla hazırlanmış dörd orijinal nümunə:
`sample/asset-production-pro/pilot15-constructor/recipes.json`.
Eyni renderer ilə ev + yan annex + eyvan, daş emalatxana + terras,
T-planlı taxta ev və düzbucaqlı anbar yaranır; sadəcə recolor deyil.
Bütün nümunələrdə PNG/JSON və ayrıca editable arxiv, sonra iki real
tikili bir kənd səhnəsində eyni 32px fermerlə yoxlanılıb.
 
İstinad prinsipləri: [SLYNYRD – Graphical Projection](https://www.slynyrd.com/blog/2018/3/14/pixelblog-3-graphical-projections-1),
[SLYNYRD – Top Down Objects](https://www.slynyrd.com/blog/2019/9/18/pixelblog-21-top-down-objects),
[Stardew Valley – Media](https://www.stardewvalley.net/media/).
Üçüncü tərəfin piksel faylları təkrar istehsal üçün götürülməyib.
Müstəqil bədii baxışda ilkin damlar düz və təkrarlanan görünürdü.
Daha aydın dam silueti, qısa eyvan, kiçik ağac/daş material
qrupları və fasadın dam birləşməsində saxlanması ilə düzəliş edilib.
Texniki uğur premium bədii səviyyə demək deyil: damın teksturası,
fasad kompozisiyası və dünya materiallarının təbii makrovariasiyası
daha çox iş tələb edir.
