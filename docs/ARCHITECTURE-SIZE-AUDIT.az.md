# SpriteForge — 26 dekabr arxitektura və şişmə auditi

## Audit bazası və sərhədləri

- Baza: `4000f2576ce222925d70a07f794a3135727fc999`; yoxlanılmış 30 branch-lı bundle bərpa edildi.
- Məhsul versiyası hələ `0.6.0-rc.1` (lokal namizəd); donmuş RC `870f8b68` dəyişdirilməyib.
- Məqsəd işlək alətləri azaltmaq deyil; lazımsız quraşdırma yükünü, təkrarlanan transport məntiqini və ölçülə bilən riskləri azaltmaqdır.
- `origin/main`: `09a62102941a10834bb70b5a5c8ee6440679ef78`. Audit ayrı `work/readme-architecture-audit` branch-ında aparılır.

## Ölçülən baza

| Sahə | Fayl / ölçü | Qərar |
|---|---:|---|
| Tam Git checkout (izlənən məntiqi baytlar) | 9 662 / 1 043 749 706 B | Tam tərtibatçı layihəsi; istifadəçi paketi deyil |
| sample/ | 7 790 / 1 014 389 521 B (97.18%) | Tarixi sübutlar, layihələr; avtomatik silinmir |
| .spriteforge nümunələri | 176 / 679 198 442 B | Lay, kadr və metadata daşıyır, birdəfəlik PNG ilə əvəz edilmir |
| PNG nümunələri | 5 014 / 275 083 928 B | Vizual regressiya dəlili |
| core/ | 219 / 1 982 640 B | Birgə JS mühərriki; ölçü təkbaşına silmə səbəbi deyil |
| public/ | 82 / 2 143 782 B | UI, üç dil, redaktor |
| Python plugin | 9 / 89 287 B | İxtiyari, default deaktiv; araşdırma datası runtime-dan kənar |
| Eyni blob-un əlavə checkout nüsxələri | 910 / 12 604 237 B | Git artıq deduplikasiya edir; tarixi sübutu silmək az fayda verər |
| Git pack-lar (bu bərpada) | 116.04 MiB | Checkout ölçüsündən ayrı ölçüdür |
| npm tarball (4000f257 agent ölçümü) | 6 206 196 B packed / 10 761 401 B unpacked / 536 fayl | Mövcud 8/16 MiB budget daxilində |
| Registry | 374 default + 3 ixtiyari Python; 78 default qrup | İşləyən API saxlanılır |

Engine təmiz prosesdə bir dəfə 408 ms import, 87 MiB RSS göstərdi; full descriptor-ların JSON materializasiyası təqribi 938 473 B / 163 ms idi (lokal ölçü, benchmark və token zəmanəti deyil). Compact MCP 19 alətlik discovery-ni saxlayır; qalan alətlər system.search/describe/invoke ilə çağırılır. README və auditdə bu fərq aydın göstərilir.

Ən iri UI faylları `public/locales.js` (728 123 B, 4 160 effektiv açar, EN/AZ/RU), `public/panels.js` (225 213 B), `public/app.js` (84 092 B); Godot ixracı `core/scene-godot-project.js` (102 546 B). Fayl böyükdür deyə onu və ya tərcüməni silmək əsaslandırılmır. Növbəti domain üzrə modularizasiya davranışı və platforma testini qoruyaraq mərhələli aparılmalıdır.

## Bu mərhələdə edilən davranış-qoruyucu MCP refaktoru

`mcp.js`-də diagnostic PNG çıxaran səkkiz şərt/tsikl qrupu və digər media ardıcıllığı `core/mcp-media.js`-də deklarativ tool→field cədvəlində birləşdirildi. 24 mövcud diagnostic route, direct və `system.invoke`, PNG/ZIP/WAV/scene müqayisəsi/contact sheet üçün extraction sırası və structured metadata qorunur. Yeni alət əlavə edilmir, schema və wire profilləri dəyişmir. Əsas handler 253→193 sətir; köməkçi 66 sətir: bu, sətir sayı iddiası deyil, təkrarlanan qərar məntiqinin bir yerə yığılması və ayrı test edilə bilməsidir.

Fokus: 19/19 (media contract, lean, transport, discovery budget, vision local mock, plane/repair parity), sıfır fail/skip. Commit `bfbfb97a`. `npm audit --omit=dev` cari registry məlumatına görə 0 məlum vulnerability; bu, təhlükəsizlik zəmanəti deyil.

## Təsdiqlənmiş provider riski (düzəldilib)

Image provider adapterləri əvvəl `res.json()` / `res.arrayBuffer()` ilə bütün xarici cavabı yaddaşa alır, təsvir ölçüsünü sonra yoxlayırdı. Yeni ortaq `core/provider-response.js` declared və streamed ölçünü toplama zamanı məhdudlaşdırır; limitsiz/chunked, saxta Content-Length, malformed JSON və stream failure hallarını fail-closed edir. Köhnə decoded image <26,000,000 B və Vision 384 KiB limiti saxlanılır, Vision-un mövcud xəta mətnləri və error code invariantdır. Live provider və ödənişli çağırış yox. Lokal Images/Comfy/Vision fixture-ləri ilə 18/18 fokus testi, oversize halda yeni asset/revision/retry yoxdur, normal native PNG eyni; old matte flood-fill-də visited guard artıq var idi, həmin alqoritm dəyişdirilmədi. Agent branch `work/provider-response-bounds` 57068261; inteqrasiya c1ac1f11.

## Qalan real arxitektura işi — DB tarixçəsi (P1)

`core/store.js:save` hər düzəliş üçün bütün project metadata JSON-unu yeni revision kimi saxlayır. Raster blob-lar SHA ilə deduplikasiya olunur, amma metadata snapshot-ları yox. Test: `new Engine(':memory:')`, 16.9 MB `sample/character-scene-field-pro/evidence/runtime/scene-field.spriteforge` import; bir təsdiqlənməmiş asset-də 5 `asset.update` description dəyişməsi. `revisions` count və sum(length(doc)), `blobs` count/sum(length(data)), `PRAGMA page_count/page_size` əvvəl/sonra müqayisə edildi:

| Fakt | Importdan sonra | 5 kiçik metadata düzəlişindən sonra |
|---|---:|---:|
| Revision | 1 | 6 |
| Metadata simvolu | 2 014 487 | 12 086 602 |
| SQLite səhifə (4096 B) | 709 | 3170 |
| Blob | 2153 / 461 421 B | 2153 / 461 421 B |

Təqribən 2.90→12.98 MB DB səhifəsi; +10.08 MB, yeni raster olmadan. Bu, 64 MiB browser backup limitinə böyük layihələrdə tez yaxınlaşma riski yaradır; həmin limit bütün backup faylına aiddir, 5 düzəlişdən sonra həddin keçildiyi iddia edilmir. Disk-copy ayrıca istifadə oluna bilər. `workspace-disk-copy --compact` yalnız boş səhifələrin VACUUM-udur, revision datasını deduplikasiya etmir.

**Bu branch-da tarixçə prun edilmədi və DB formatı dəyişdirilmədi.** Növbəti mərhələdə backward-compatible snapshot/delta və ya sıxılmış metadata dizaynı, migration öncəsi backup, exact Undo/Redo/approved state/portable restore və köhnə DB açılışı, sonra ölçmə. Bu dəyişiklik tarixi itirmə riskinə görə ayrıca qəbul kriteriyası tələb edir.

## Digər audit müşahidələri və prioritet

- 175 sample .spriteforge arxivinin parser hesabında 80 403 blob instansiyasından 71 292 digest/təkrarlanan encoded length dublikatı, təqribən 470 MB potensial təkrar embedded base64 aşkarlandı; 176-cı arxiv tests/fixtures altındadır. Bu **potensial məntiqi** təkrardır, Git pack-dən silinən real disk həcmi deyil. Gələcək pilot sübutları üçün minimal source archive + deterministik replay + manifest seçimi; köhnə tarixi source/proof avtomatik silinməsin.
- UI app↔panels↔guidance dairəvi import mövcuddur. State/controller və domain panellərini növbəti işi gördükcə asılılıq inyeksiyası ilə bölmək; EN/AZ/RU real browser testləri vacib. Framework rewrite tövsiyə edilmir.
- locales.js-də 5 kölgələnmiş quoted açar (cəmi yüzlərlə bayt), 4 160 effective key. Silməklə əhəmiyyətli sürət qazancı yoxdur. Lokal English UI da AZ/RU dictionary-ni yükləyir; real cihaz ölçülmədən lazy split məcbur edilməsin.
- Godot project template-də 52, Phaser project-də 23 raw replace çağırışı. Risk feature kombinasiya artanda anchor drift; yeni patch-lərdə strict/replaceOnce və engine playback müqavilələri. Köhnə frozen rejimlər səbəbindən birdəfəlik template rewrite bu branch-a daxil deyil.
- 89 explicit server route / 76 yerli import; bu auditdə çatışmayan route tapılmadı. Static allowlist saxlanılır.
- 374/377 alət və 19 compact discovery saxlanır; yeni audit yeni funksiyalar əlavə etmir. Hər alətin bütün parametr kombinasiyalarını, real istifadəçi ilk istifadəsini, Windows/macOS və canlı provider-i tam test etdiyimiz iddia edilmir.
