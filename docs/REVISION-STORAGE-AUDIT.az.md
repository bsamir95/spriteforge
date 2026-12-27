# SQLite redaktə tarixçəsinin ölçü auditi — 0.6.x

Baza: `8326359530e52f78eb350ca540b370030919037b`. Bu mərhələ yeni generator, yeni MCP aləti, verilənlər bazası formatı və ya avtomatik tarixçə silmə əməliyyatı **əlavə etmir**. Real artım problemini ölçür və risksiz arxiv saxlama yolunun artıq mövcud olduğunu yoxlayır. Aktiv DB artımı açıq P1 olaraq qalır.

## Reproduksiya

Tam Git checkout, Node 24 və `npm ci` ilə:

```sh
node scripts/audit-revision-storage.mjs
node --test tests/workspace-disk-copy.test.js tests/workspace-pixel-integrity.test.js tests/metadata-budget.test.js
```

Birinci skript mövcud `sample/character-scene-field-pro/evidence/runtime/scene-field.spriteforge` faylını (16 939 920 B, SHA256 `ee7282b2e66d95f620dc188926b32a418c0046228613ad8e139e532637ebea51`) **yalnız oxuyur**. Bütün sınaq DB-lərini müvəqqəti qovluqda yaradır, iş sonunda təmizləyir. İstifadəçinin cari DB-si, mövcud layihələr və Git asset-ləri dəyişmir. Fixture layihənin əvvəlki real səhnə işi, `docs/SCENE-NATIVE-FIELD-PRO.az.md`-də sənədləşdirilib; arxivdəki 144 asset-in hamısının license sahəsi `Unspecified`-dır. Bu audit mövcud repository faylını lokal ölçmə üçün istifadə edir, heç bir yeni asset yayımı, ML training icazəsi və ya ayrı asset lisenziyası iddia etmir. Curated source preview ZIP-də bu böyük tarixi fixture yoxdur; komanda tam Git checkout üçündür.

## Real ölçmə

| Metrik | İdxaldan sonra | 5 description update sonra |
|---|---:|---:|
| Layihə revision sayı | 1 | 6 |
| Revision JSON UTF-8 baytları | 2 014 597 | 12 087 262 |
| SQLite səhifə sayı (4 096 B) | 709 | 3 170 |
| Checkpoint sonrası DB faylı | 2 904 064 B | 12 984 320 B |
| Raster blob sayı (bütün workspace) | 2 153 | 2 153 |
| Raster blob data baytları | 461 421 | 461 421 |

Beş kiçik metadata əməliyyatı diskdə **10 080 256 B** (9.61 MiB) artım yaratdı; raster blobları və onların SHA256 sübutu dəyişmədi. Bu, bütün aktiv istifadə ssenarilərinin orta ölçüsü deyil; konkret böyük real fixture-də ölçülmüş nəticədir. WAL ayrıca böyüyə bilər; cədvəl yalnız həmin DB-də checkpoint-dan sonrakı faylı göstərir.

Səbəb: `core/store.js` içində `Store.save` hər uğurlu redaktə üçün layihənin tam JSON mətnini yeni `revisions.doc` sətrinə yazır. Bu yanaşma etibarlı Undo/Redo və snapshot təmin edir. Raster blobları onsuz da hash əsasında təkrar istifadə edilir. `VACUUM` canlı, saxlanmalı revision-ları aradan qaldırmır.

## Arxiv üçün mövcud ən təhlükəsiz yol

Sınaq eyni workspace-də 6 metadata revision-u, ayrıca snapshot, aktiv redo və təsdiqlənmiş asset üçün qoruma qaydasını saxladı. Mövcud CLI və adi gzip vasitəsi ölçüldü:

| Fayl | Ölçü |
|---|---:|
| `workspace-backup` | 13 004 800 B |
| `workspace-backup --compact` | 12 984 320 B |
| Kompakt standalone SQLite faylının adi gzip-i (level 6) | 2 359 994 B |
| Gzip-dən açılmış standalone / `workspace-restore` | 12 984 320 B |

Kompakt nüsxənin adi gzip-i arxivdə **81.82%** daha kiçik oldu. Gzip-dən açılmış SQLite nüsxəsi orijinal kompakt backup-la **bayt-bayt eyni** idi. Bu, aktiv işləyən workspace DB-nin 81.82% kiçildilməsi demək deyil. Gzip yalnız saxlanılan ehtiyat faylıdır; SpriteForge-a verməzdən əvvəl açmaq lazımdır. Mövcud CLI yeni fayla bərpa edir; ilkin DB-ni və backup-ı əvəz etmir.

Adi, müstəqil arxivləşdirmə proqramı ilə `.sqlite` backup-ı ZIP/gzip etmək kifayətdir. Yeni xüsusi SpriteForge formatı və ya əlavə CLI parametri yaratmaq bunun yanında dəyər vermir. `--compact` yenə SQLite boş səhifələrini yığışdırır; tarixçə silmir. Browser backup/recovery-nin 64 MiB limiti **açılmış SQLite faylı ölçüsünə** aiddir; gzip ölçüsü həmin limiti keçmək üçün istifadə edilə bilməz. Böyük DB-lər üçün mövcud disk CLI yolu var.

## Bərpanın real sübutu

- Beş backward + beş forward Undo/Redo addımında orijinal `revisions.doc` mətni dəqiq müqayisə edildi; yenidən serialize edilmiş surət deyil.
- Real `history.snapshot` və bir aktiv redo saxlandı, bərpa edilmiş DB-də redo əvvəlki exact revision-a qayıtdı.
- Disk backup və restore zamanı bütün cədvəllərin hər sahəsi uzunluqla bölünmüş SHA256 sübutuna daxil edildi: 2 project, 8 revision, 1 snapshot, 19 audit və 2 153 raster blob. Bərpa və yeni Engine-də identik sıralanmış cədvəl hash-ləri.
- Müvəqqəti fixture asset-in approval qaydası həm ilkin DB-də, həm bərpa edilmiş DB-də approval-dan əvvəlki vəziyyətə Undo-nu `APPROVED` xətası ilə blokladı. İstifadəçinin artwork-u təsdiqlənmədi.
- Real `project.export_file` nəticəsi bərpadan sonra byte-exact; mövcud browser recovery reader-in plain SQLite-dan seçilmiş layihə ixracı da eyni bytes qaytardı.
- İlkin DB-nin bütün cədvəl sübutları və mənbə portable faylının SHA256-sı dəyişməyib.
- Mövcud üç focused test faylı: 13/13 pass, 0 fail/skip; xüsusən 71 536 640 B (>64 MiB) real CLI backup/restore, malformed historical JSON/identity/graph, raster integrity, metadata cap və SDK/REST/MCP. Linux/Node 24-də yoxlanılıb; Windows/macOS bu benchmark-la yenidən sınaqdan keçirilməyib. Heç bir yeni runtime format və ya feature iddiası yoxdur.

## Aktiv DB üçün növbəti təhlükəsiz qərar

Eyni 6 revision-un UTF-8 mətnini ayrı-ayrılıqda lossless DEFLATE level 3 ilə sıxmaq 12 087 262 B-dən **2 033 689 B**-dək (83.18%) düşdü; hər revision eyni exact UTF-8 bytes-a açıldı. Bu yalnız kodek ölçmə dəlilidir, tətbiq edilmiş SQLite disk qənaəti deyil. Eyni ardıcıl beş kiçik redaktədə exact UTF-8 common-prefix/suffix delta hesabı: ilk full snapshot (2 014 597 B) + 5 replacement payload cəmi 1 143 B, ən böyük replacement 243 B; ümumi payload-only 2 015 740 B. Beş reconstruction byte-exact. Bu sadə delta yalnız konkret metadata redaktələri üçün nümunədir; offset/header, indeks, checkpoint, audit, WAL və başqa redaktələrə aid xərclər yoxdur. ID/time dəyişdiyindən sıxılmış nəticə təkrar icrada bir neçə bayt fərqlənə bilər; hər run öz exact hash-lərini yoxlayır. SQLite səhifələri, indekslər, audit, raster blobları, WAL və CPU xərci bu hesabın xaricindədir.

İdeal istiqamət sadəcə sıxılmış full snapshot yox, content-addressed metadata blokları və ya lossless revision delta + periodik full checkpoint-dir; eyni metadata sahələri təkrar saxlanmamalıdır. Tam migration proof olmadan bu variantlardan heç biri tətbiq edilməməlidir.

Birbaşa `revisions.doc` TEXT → compressed BLOB dəyişikliyi təhlükəlidir: `Store.load` və metadata preflight legacy JSON mətnini oxuyur, `workspace.inspect` və browser workspace recovery `json_extract` istifadə edir, disk restore isə `json_valid`, identity, shape və duplicate top-level field yoxlamalarına əsaslanır. Köhnə proqram versiyaları BLOB mətnini birbaşa oxuya bilməz. Düzgün işləyən tarixçə validatorunu zəiflətmək və ya əvvəlki DB-ni yerində çevirmək olmaz.

Növbəti versiyada yalnız real fayda və backward-compatibility qəbul edilərsə ayrıca pilot:

1. Mövcud DB default `TEXT` formatda dəyişməz; heç bir avtomatik migration və tarixçə pruning yoxdur.
2. Yalnız yeni, ayrıca və açıq seçilmiş DB nüsxəsində versioned revision codec-i; exact UTF-8 uzunluğu, SHA256, decompression limiti və trailing-compressed-data rədd qaydası. Corrupt codec payload fail-closed. Mövcud `TEXT` oxunuşu saxlanır.
3. Tam checkpoint-lər arasında bounded delta chain, exact parent→child UTF-8 reconstruction, hər revision nəticəsinin SHA256 yoxlaması; eyni blok hash-i dedup edilsə də bütün payload bytes və sıralama qorunmalıdır. Random access və chain corruption test edilməlidir. Undo/Redo parent n, snapshot, audit, blob və approved-state qaydalarını həmin yeni DB-də qorumaq. SQL layihə siyahıları, metadata preflight, köhnə revision preview, bütün backup və recovery oxunuşları ayrıca adapter sınağı.
4. Köhnə proqram üçün yalnız yeni standalone **plain TEXT SQLite** nüsxəsi çıxarmaq; orijinal DB dəyişməz, sıxılmış revision payload decode edilir; mövcud tam history SQL validator-u həmin nüsxəyə tətbiq olunur.
5. Ən azı böyük rig/səhnə, kiçik pixel layihəsi və çoxlu redo/snapshot olan qarışıq workspace-də faktiki disk səhifələri, save/read latency, RAM, corruption rejection, WAL cross-process və hər platformada CLI/browser restore ölçmək; nəticə yetərli deyilsə format dəyişməməlidir.

Bu bir ölçmə və dizayn qərarıdır, 0.6.x-də yeni compression format deyil. Aktiv DB ölçüsünün real optimallaşdırılması ayrıca verilənlər bazası uyğunluğu/performans prioritetidir.
