# SpriteForge: paket və repo həcmi auditi

26 dekabr 2026; baza 4000f257, work/modular-variation-night. Məqsəd
işləyən alətləri və redaktə edilən mənbələri silmədən real quraşdırma
yükünü azaltmaqdır. Aşağıdakı rəqəmlər faylların diskdə məntiqi bayt
ölçüsüdür (Git object-pack istisna). 0.6.0-rc.1 hələ lokal namizəddir.

## 1. Ölçülən checkout — əsas yük sübut və editable layihələrdir

Git ls-tree -l -r HEAD nəticəsi (tarixçə, node_modules, lokal
output/data daxil deyil):

| Qovluq | Tracked fayl | Bayt |
| --- | ---: | ---: |
| sample | 7,790 | 1,014,389,521 |
| docs | 281 | 13,063,818 |
| tests | 724 | 8,246,427 |
| scripts | 543 | 3,679,828 |
| public | 82 | 2,143,782 |
| core | 219 | 1,982,640 |
| plugins | 9 | 89,287 |
| **Bütün tracked checkout** | **9,662** | **1,043,749,706** |

Checkout həcminin **97.19%-i sample/** qovluğudur. 176 .spriteforge faylı
679,198,442 B, 5,014 PNG 275,083,928 B, 1,381 JSON 56,375,104 B,
419 ZIP 10,648,514 B. Əsas hissə tarixi source project, native kadr,
replay və QA sübutudur. Ən böyük fərdi fayl
sample/character-scene-field-pro/evidence/runtime/scene-field.spriteforge
16,939,920 B; sample/asset-production-pro 169,912,487 B,
sample/character-native-action-pro 143,658,516 B.

Git blob SHA ilə eyni məzmunun əlavə checkout yükü 910 yol /
12,604,237 B (cəmi ~1.21%). Git object səviyyəsində bu bloblar artıq
deduplikasiya edilir; bərpa edilmiş branch-lərin packed tarixçəsi
116.04 MiB idi. Bu yollar test, sübut və manifest istinadlarıdır.
Onları silmək, symlink/hardlink ilə əvəz etmək və ya bütün editable
arxivləri yenidən yazmaq təhlükəli və az faydalıdır; heç biri edilmədi.
Git-də tracked node_modules, SQLite DB və ümumi build/output qovluğu
aşkar edilmədi. Gələcəkdə açıq fixture inventarı əsasında sübutların
ayrıca arxivlənməsi müzakirə oluna bilər. Bu refaktor full checkout-ın
~1 GB yükünü azaltdığını iddia etmir.

## 2. Real npm quraşdırma yükü — düzəldilən problem

Baza həqiqi npm tarball-u 6,206,196 B sıxılmış, 10,761,401 B açılmış /
536 fayl. Paketin 4,005,473 B-si üç icazəli sample faylı,
2,449,924 B sənəd, 2,143,782 B UI, 1,982,640 B core, 87,507 B optional
Python mənbədir. İki iri orijinal raster Woodland ilkin məzmununa
lazımdır; yenidən encode edilmədi. Tarixi research, pilot archive,
Python çəkiləri və test data artıq runtime paketinə daxil deyil.

Lakin boş consumer həmin tarball-u quraşdıranda iki iri npm paketinin
bütün məzmunu yüklənirdi:
- server.js yalnız lucide/dist/umd/lucide.min.js (527,195 B) oxuyurdu;
  Lucide 1.92.0 tam paket 25,748,723 B.
- core/scene-phaser-project.js və core/world-engine-project.js yalnız
  phaser/dist/phaser.min.js (1,351,807 B) və orijinal LICENSE.md
  (1,120 B) oxuyurdu. Phaser 4.0.0 tam paket 62,681,457 B,
  eventemitter3 asılılığı 74,386 B. Digər birbaşa Phaser npm
  istifadələri yoxlama/development skriptlərindədir.

Yalnız upstream-in dəyişdirilməmiş browser distribution-u və tam
lisenziyaları core/vendor/ altında saxlanıldı. Hər iki tam npm paketi
dəqiq versiya ilə devDependency olaraq qalır (köhnə scripts və npm ci
mənbə workflow-u əskilməyib). Native scene və Terrain World eyni daxili
phaserVendor() oxuyucusunu paylaşır, export-a ayrı buffer qaytarılır.
HTTP /icons.js route və Phaser ZIP fayl adları, raster, API/schema,
UI dəyişməyib. İkonlar kəsilməyib, üçüncü tərəf kodu dəyişdirilməyib.

| Ölçü (Linux Node 24.24.0) | Əvvəl | Sonra |
| --- | ---: | ---: |
| Npm tarball sıxılmış B | 6,206,196 | 6,678,820 |
| Tarball açılmış B | 10,761,401 | 12,644,884 |
| Tarball fayl sayı | 536 | 541 |
| Boş consumer node_modules (SpriteForge daxil, regular-file B) | 124,841,017 | 38,218,965 |

Real quraşdırma yükü **86,622,052 B (69.39%)** azaldı. Baseline
consumer Lucide-i 1.92.0-a sabitləyərək eyni lock versiyaları
müqayisə edildi; köhnə caret manifest default 1.96.0 seçəndə
125,017,422 B idi. Pin həmin gizli versiya fərqini də bağlayır.
Cədvəl README/media yeniləməsindən və audit sənədindən əvvəlki
ölçüdür; yekun inteqrasiya fərqli ola bilər. Mövcud 8 MiB sıxılmış /
16 MiB açılmış limitlər artırılmadı. Development npm ci ölçüsü
azalmır. Sürət/RAM barədə ölçmədən iddia yoxdur. Windows
quraşdırıcısız EXE və macOS bu sınaqda yoxlanmayıb.

## 3. Provenance və təkrar yoxlama

- Lucide 1.92.0: [npm lock artefaktı](https://registry.npmjs.org/lucide/-/lucide-1.92.0.tgz),
  ISC + Feather MIT notice bütöv saxlanıb.
- Phaser 4.0.0: [npm lock artefaktı](https://registry.npmjs.org/phaser/-/phaser-4.0.0.tgz),
  MIT notice bütöv, orijinal CRLF baytları saxlanıb.
- scripts/vendor-runtime.js dəqiq lock versiyası, registry URL, npm
  integrity, script və lisenziyanın SHA-256 pinlərini yoxlayır.
  --write yalnız bütün girişlər əvvəlcədən pinlə tutuşduqda onları
  dəyişdirilməmiş şəkildə köçürür. .gitattributes xətt-sonu
  çevirməsindən qoruyur. Upgrade zamanı dəqiq development versiya +
  lock integrity + hash + tam lisenziya + runtime test birlikdə
  yoxlanmalıdır.
- Tam npm audit (dev dependencies daxil) aparılmalıdır, yalnız
  --omit=dev kifayət deyil. Bu auditdə **0 məlum zəiflik**;
  bütün sistemə təhlükəsizlik zəmanəti deyil.

| Fayl | SHA-256 |
| --- | --- |
| lucide/lucide.min.js | 29856d7121d43d074cbf90a4f555bbf5a35b968792ee9f40d0070ee0414f26b8 |
| lucide/LICENSE.md | b495047bd93a9b06913511076f504daba17d5bbeb3e0650f3bb53a4220329c57 |
| phaser/phaser.min.js | 84f08d1161b9b0adde36dd8bc89343eada10f57a90c0615ef9a1ffedb1c9be0b |
| phaser/LICENSE.md | d59c20a9deb5dc240614b428dce5246ae561d15efeeebea0e069d73f0a78fbff |

## 4. Dəlil

- tests/runtime-vendor.test.js: 3/3 pass. Həqiqi HTTP icon request,
  SDK scene və standalone world Phaser ZIP SHA/byte equality, upstream
  lisenziya və mutation-isolation.
- scene-stage, scene-world-graph və browser-module-routes 14/14,
  ayrıca yeni testlərlə birlikdə 17/17. Frozen legacy world engine
  export bütün əvvəlki byte hash-lərini saxlayır (Godot, Phaser, Tiled,
  animated Godot).
- check-runtime-package.js --install --browser: boş npm consumer,
  full Phaser/Lucide modulu yoxdur, vendor hash-ləri exact; CLI,
  SDK, compact lean MCP, HTTP, Godot/hər iki Phaser ZIP, real
  Chromium Quick Start desktop/mobile/AZ keçdi.
- Source ZIP təmiz çıxarış: 17/17 test, full-suite guard, iki engine
  ZIP, HTTP, byte-identical repack. İlkin vendor mərhələsi (audit
  sənədindən əvvəl) 15,404,095 B /1,826 entries, SHA
  66dc3ab909e609f4c9cbf9f1524db598c0de4a1c5fe53971ba6469cc1d6a5506.
  Tam Git suite və yekun inteqrasiya ayrıca yoxlanmalıdır.

Work/package-size-audit lokal branch. Əsas main və release namizədi
dəyişdirilməyib; push, merge, release yoxdur.
