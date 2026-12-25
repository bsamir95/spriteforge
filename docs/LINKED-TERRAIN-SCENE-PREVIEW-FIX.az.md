# Xəritə və səhnə önbaxışının atomik sinxronizasiyası

## Təsdiqlənmiş qüsur

`9bc5c9a` bazasında yaddaşdaxili real SDK ilə 2×2 Grass + Water xəritəsi yaradıldı (`grid:['11','11']`), onun üzərində səhnə saxlandı. `tilemap.paint` ilə `[1,0]` suya çevrildikdə `scene.stage.preview` və mühərrik ixracı yeni xəritəni oxuyurdu, lakin həmin saxlanmış səhnənin `export.asset` PNG-si hələ köhnə xəritəni qaytarırdı. Yəni eyni layihə iki ayrı təsvir təqdim edirdi. Bu vizual dizayn problemi deyil, məlumat bütövlüyü qüsurudur.

## Düzəliş

`tilemap.paint` dəyişəcək xanaları əvvəlcə müvəqqəti grid-də hesablayır. Əlaqəli saxlanmış səhnələr, mövcud `tileset.recolor_linked` alətindəki 48 səhnə və 16 777 216 native piksel büdcəsi ilə eyni köməkçi funksiyada seçilir. Hər bir səhnənin əvvəlki yaddaşdakı rasteri canlı istinadlarla yenidən render edilmiş eyni səhnəyə tam bərabər olmalıdır. Struktur dəyişdirilibsə, səhnə təsdiqlidirsə və ya raster əvvəlcədən köhnə/fərdi dəyişikliklidirsə, xəritə boyanması atomik rədd olunur. Sonuncu iki vəziyyəti təhlükəsiz fərqləndirmək mümkün olmadığından əvvəl səhnəni açıb yoxlamaq və normal **Save scene** əməliyyatı ilə onun önbaxışını yeniləmək lazımdır. Fərdi işlənmiş səhnənin orijinalını qorumaq üçün surət saxlanmalıdır.

Dəyişən grid və native raster saxlanıldıqdan sonra mövcud `refreshLinkedScenePreview` funksiyası əlaqəli səhnələri eyni layihə tranzaksiyasında materiallaşdırır. Səhnə istinadları, obyektlər, animasiya parametrləri, spawn və manual collision məlumatı dəyişdirilmir. Heç bir xana dəyişməyibsə əlaqəli səhnələr yenilənmir. Səhnəyə bağlı olmayan xəritələrin fırça və fill davranışı saxlanır. Əvvəlki alətin schema, çağırış forması və nəticə forması dəyişmir.

## Sübut

- `tests/scene-linked-terrain-paint.test.js`: **6/6** sınaq. İki əlaqəli səhnədə PNG byte eyniliyi, fırça və fill, 1 Undo/Redo, əlaqəsiz səhnə və prop/atlas orijinalı, seçilmiş portable arxiv reopen, Godot/Phaser ZIP metadata xəritə eyniliyi, təsdiqli və dəyişdirilib yenidən kilidlənmiş səhnənin qorunması, real 49 səhnə limiti, 16MP köməkçi funksiya limiti, compact MCP, CLI və REST.
- Mövcud `tests/terrain-brush.test.js`, `tests/tileset-sync.test.js`, `tests/scene-stage.test.js`: **12/12**.
- Native Willow field fixture: bir normal səhnə yeniləndikdən sonra növbəti field səhnəsində torpaq xanalarının şərti pozulanda bütün grid, əvvəl yenilənmiş səhnə rasteri və field rasteri, eləcə də layihə versiyası tam geri qaytarılır.

Bu dəyişiklikdə Godot/Phaser **ZIP** məzmunu yoxlanıb, yeni mühərrik runtime sınağı aparılmayıb. Əvvəlki engine və dar çay animasiya sınaqları ayrıca sübutdur. Python vacib deyil; dəqiq byte eyniliyi native JS rasteri ilə yoxlanıb.

## Açıq işlər (əlavə edilməyib)

- Scene Editor collision hələ explicit manual `scene.blocked` və prop footprint əsasında işləyir. 2×2 Grass+Water map-da spawn xanasını suya çevirmək hələ də öz-özünə blok yaratmır; sonrakı ayrıca opt-in material collision siyasəti lazımdır. Rəngə baxıb su və ya collision təxmin etmək olmaz.
- `terrain.world` real qıvrım çay, yüksəklik, körpü və su routing maskasına malikdir, ancaq raster+graph-step eksportu ilə Scene Editor native tilemap/aktyor kontraktı ayrıdır. Saved world birbaşa scene map kimi qəbul edilmir. Bu, daha böyük inteqrasiya tapşırığıdır.
- Terrain Creator hələ binary 0/1 native 32px linked map ilə işləyir. Ümumi material/terrain qaydası, tile ölçüsü, scene miqyaslı mövsüm və native animasiyalı terrain ayrıca arxitektur mövzudur.
