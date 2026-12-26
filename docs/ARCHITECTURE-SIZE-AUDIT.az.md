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

## Yekun inteqrasiya — README, paket və arxitektura

- İngilis və Azərbaycan README-ləri yeniləndi. 15 yeni real native media (variasiya səhnəsi, üç bina, dörd ağac, iki bədən, dörd istiqamətli yeriş, balıq atışı və ağac kəsmə, sahil, qış tüstüsü, material/terrain, actual UI/runtime), 191 lokal keçid/anchor, 26 embedded şəkil; köhnə 11 PNG-nin RGBA/ölçüsü exact, 4 köhnə GIF byte-exact. Qalereya 1 113 216 → 815 262 B (−297 954 B, −26.77%). Mənbə və provenance: [GALLERY.md](images/native/GALLERY.md).
- İkon və Phaser vendor qatında tam runtime dependency əvəzinə yalnız eyni upstream browser distribution + bütöv lisenziyalar. Tam npm development versiyaları pinlənib; `scripts/vendor-runtime.js` exact source hash və lock integrity yoxlayır. Heç bir tarixi sample silinməyib; `git diff 4000f257 -- sample` boşdur. [Paketi ayrıca ölçən audit](PACKAGE-SIZE-AUDIT.az.md).
- **İnteqrasiya code tree `dd6b3f769d852d27d641a5e486a33c4e953b37a6`: 1032/1032 full regressiya, 0 fail/skip/cancelled, 452 592 ms.** Node v24.24.0, optional Python və həqiqi tileset route flag aktiv. Real package browser sınağı və mənbə ZIP testi ayrıca.
- Yekun təmiz npm consumer: **124 841 017 → 37 953 886 B** (−86 887 131 B, **−69.60%**). Baza pinli eyni Lucide/Phaser versiyasıdır. Bu rəqəm quraşdırılan regular file-ların məntiqi ölçüsüdür, full Git checkout, development `npm ci`, RAM və ya açılış sürəti deyil.
- Yekun tarball: **6 962 719 B packed / 12 379 805 B unpacked, 561 fayl**; mövcud 8/16 MiB budget daxilində. Təmiz quraşdırılan CLI, SDK, compact lean MCP, HTTP, actual Chromium EN desktop/mobile/AZ, optional Python analytics, hər iki Phaser ZIP-də exact vendor və Godot scene ZIP keçdi.
- Yekun source preview: **15 701 442 B, 1 849 entries**, SHA256 `5d9f74980cf95c28ba2c76c24415e42ca85156fe91cea6d2cf2cb7c8561b0b40`. Təmiz çıxarışda 17/17, full-scope guard, vendor pinlər, MCP Godot/Phaser ixracı, HTTP və byte-identical repack keçdi. Bu source ZIP yalnız `dd6b3f76` tree-sinə aiddir; son audit mətninin əlavə edilməsi release deyil.
- Tam `npm audit` (vendor dev pins daxil) cari advisory nəticəsi: 0 məlum zəiflik. Yeni report yalnız sənəddir; heç bir tool ID, təsdiqlənmiş raster, köhnə layihə, versiya, main və ya tag dəyişdirilməyib.
- Test loglarının SHA256-ları:
  - `sf-audit-full.log` — `c3e7de574ad9091813d79aab268f982acb4381b03a84b03d705108bb38d51126`
  - `sf-audit-final-package.log` — `d0699d577dd7c163b3777c9ba0a4f6ec2e4b03c25840362c33d8b6c6c781b976`
  - `sf-audit-final-source.log` — `ab895bc8d16cee73cfae9a034df2208062d872fc6f7d024af4df632f9fe5c91f`
  - `sf-audit-final-npm.json` — `06462a8fe597e1c603320130b56d3734626381139b015c5de0ef67fa02713bb2`

**Yekun qərar:** bu branch stabil lokal namizəddir. Remote CI, Windows/macOS və canlı provider qəbul yoxlaması hələ açıqdır. Tarixi DB revision optimallaşdırması, UI domain modularizasiyası və engine template sərtliyi növbəti real işlərdir. Release/publish və main merge bu auditin səlahiyyətinə daxil deyil.
