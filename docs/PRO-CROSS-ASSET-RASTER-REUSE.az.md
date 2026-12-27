# Native rastr hissələrinin başqa sprite-da istifadəsi

Baza: `8e5bfb1`. Mövcud seçimin eyni qatda köçürülməsi, frame artwork transfer və Reference Component alətləri işləyir. Lakin real Chromium-da native sprite üzərində seçim etdikdə `Selection controls` menyusunda piksellərin başqa aktivin qatına köçürülməsi yox idi. Komponent çıxarma ayrıca aktiv yaradır; frame transfer animasiya kadrlarına, transform isə həmin aktivə aiddir. UI-dan PNG ixrac və yenidən import kimi dolayı üsullar əlavə aktiv və qat işinə gətirir. Core-da hazır native region oxuma/yazma və atomic batch kifayətdir.

Peşəkar iş axını referansları: [Aseprite Edit menyusu](https://aseprite.org/docs/edit-menu/) seçilmiş məzmunu aktiv qat və clipboard kontekstində idarə edir; [Pixelorama seçim təlimatı](https://github.com/Orama-Interactive/Pixelorama-Docs/blob/master/docs/user_manual/selecting.md) seçilmiş artwork-un başqa cel/layihədə yerləşdirilməsinə imkan verir. SpriteForge bu alətlərin kodunu və artwork-unu götürmür; hazır native API-dan istifadə edərək məhdud, təhlükəsiz eyni-layihə əməliyyatı əlavə edir.

## İstifadə

1. Statik sprite və lazım olan rastr qatı seçin, Select aləti ilə native piksel sahəsini işarələyin.
2. Selection controls → Copy selected pixels. Editor müvəqqəti lokal yaddaşda yalnız həmin qatın seçilmiş görünən piksellərini saxlayır; copy layihə reviziyası və mənbə seçim maskasını dəyişmir.
3. Eyni layihədə başqa sprite açın, uyğun boş sahəsi olan redaktəolunan rastr qat seçin (lazımdırsa mövcud New layer əməliyyatı ilə yeni qat yaradın).
4. Selection controls → Paste copied pixels. Mənbə/hədəf adı, seçilmiş native hissənin ölçüsü və piksel sayı, hədəf üst-sol koordinatları göstərilir.
5. Paste yalnız görünən pikselləri yazır. Alpha və RGB olduğu kimi saxlanır; feather seçimi alpha-ya tətbiq olunur. Şəffaf boşluqlarda heç nə yazılmır. Hədəf qatdakı mövcud görünən pikselin üstündən yazmaq və çərçivədən çıxmaq rədd edilir. Başqa qatlara toxunulmur. Bir Undo/Redo nəticəni bərpa edir.

Burada `render.preview(selection:true)` + `canvas.read_region` + `canvas.write_region` mövcud əməliyyatları istifadə olunur. Yalnız görünən piksellərin düzbucaqlı hissələri yazılır, şəffaf piksellərdəki görünməyən RGB baytları belə dəyişmir. Mürəkkəb seçim üçün maksimum 100 hissə bir `workflow.batch` tranzaksiyası və bir Undo ilə işləyir. Yeni MCP ID, input sxemi, server endpoint, raster alqoritmi və ya export formatı yoxdur. Layihənin cari version-u maska/region oxumalarında və commit-də məcburidir.

## Məhdudiyyət

- Sistem clipboard-u, browser localStorage, fayl və xarici xidmət istifadə edilmir; səhifə yenilənəndə və ya layihə dəyişəndə bufer silinir. İstifadəçi copy edilmiş snapshot-ı yalnız eyni açıq layihədə başqa sprite-a yapışdırır.
- Maksimum 256×256 native, statik standalone, düzülüşü dəyişməyən, görünən, 100% opacity normal-blend rastr qat. Rig, vector, attachment, animasiya, linked atlas/world/scene/style/construct və digər əlaqəli asset-lər yoxdur. Hədəfdə aktiv seçim, qorunan sahə və ya material maskası olduqda paste bloklanır; native contour qatına yapışdırma dəstəklənmir. Kilidli/approved hədəfin üzərinə yazılmır. Kilidli palitra xaricində rəng varsa rədd edilir, rənglər gizlicə dəyişdirilmir.
- Bu universal cross-project clipboard, cut, merged-copy, animasiya, sürüklənən floating transform və ya mürəkkəb layer kompozisiyasının əvəzi deyil. Paste koordinatla yerləşdirilir, renderdən sonra baxış və Undo mövcuddur; hotkey və placement overlay bu mərhələdə əlavə edilmir. Hədəfin başqa qatlarında yerləşən piksellər öz qatlarında qalır; yeni detail qatı vizual olaraq onların üstünü örtə bilər.

## Native vizual pilot

Mövcud SpriteForge Northwind Lodge-un 112×104, 6 laylı orijinalından seçilmiş ön pəncərə: 22×23 bounding box, 484 native görünən piksel. Müstəqil mövcud native stroke ilə çəkilmiş 60×64 sadə taxta workshop fasadına öz redaktəolunan detail layında köçürüldü. Source, selection mask, bütün digər laylar, boşluqdakı əvvəlki hədəf pikseli və dəqiq RGBA saxlanıldı. Bu, alət iş axını pilotudur, yeni premium bina/oyun asset paketi deyil.

![Native 1×: mənbə ev, müstəqil fasad, pəncərə köçürüldükdən sonra](../sample/pro-cross-asset-raster-reuse/native-transfer.png)

Sübutlar tam Git checkout-da [sample/pro-cross-asset-raster-reuse](../sample/pro-cross-asset-raster-reuse/). Real Chromium EN1440 və AZ390 viewport (touch-enabled emulyasiya, fiziki telefon/real yaradıcının qəbul sınağı deyil). Source-only replay: `node scripts/check-cross-raster-browser.js <out>`. Baza yoxlaması üçün `SPRITEFORGE_BASELINE_CWD` açıq 8e5bfb1 checkout-u göstərir.

Fokuslanmış testlər: 13/13, 0 fail/skip (2 yeni raw RGBA/alpha/atomic/portable və adversarial test daxil). EN1440 və AZ390 hər iki actual browser testdə overlap, kilidli palitra, xarici version konflikti, qorunan hədəf rədd edildi; source və hədəfdəki qalan laylar qorundu. Baza Chromium seçim menyusunda copy/paste yox idi. Tam reqressiya ayrıca inteqrasiya mərhələsində aparılır.
