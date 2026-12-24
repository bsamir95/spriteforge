# 0.5.0 — audit üzrə stabilləşdirmə planı

Baza: GitHub `main` — `78cd075ffb3d55177764f3695a1d1f8825425113`. Audit əvvəlki `ae2dcf0` üzərində aparılıb. Baza üzrə 775 əsas test uğurlu, 1 əvvəlki optional test ötürülüb; GitHub brauzer, Windows, Ubuntu uğurlu, macOS job runner təyin edilmədən ləğv edilib. macOS yoxlanılmış sayılmır.

Məqsəd yeni generator yox, mövcud işləyən redaktorun və saxlanılan məlumatın etibarlılığıdır. Bu iş ayrıca `work/release-integrity-pro` branch-də aparılır; publish və main merge nəzərdə tutulmur.

## Qəbul şərtləri

| Prioritet | Sahə | Qəbul meyarı |
| --- | --- | --- |
| P0 | SVG | Arxiv idxal/ixracında yalnız təhlükəsiz vektor məzmunu, aktiv element və xarici istinadlar rədd; düzgün köhnə vektorlar dəyişməz. |
| P0 | Əlaqə bütövlüyü | Silmə və dəyişiklik asılılıqları qırmır; istiqamət dəsti, səhnə, atlas, master və digər faktiki sərt istinadlar yoxlanır. Uğursuz əməliyyat heç bir revision yaratmır. |
| P0 | Portable arxiv | Dəstəklənən maksimum 2048×2048 birqatlı RGBA dəqiq round-trip; köhnə v1 arxivləri işləyir; çox böyük layihənin təhlükəsiz alternativi və aydın limit. |
| P0 | Metadata | UTF-8 ölçüsü, struktur və ümumi büdcə; qüsurlu update atomik rədd edilir, köhnə məlumat səssiz kəsilmir. |
| P1 | Workspace backup | 64 MiB brauzer limitindən böyük DB üçün doğrulanmış tam, tarixçəli backup/recovery; avtomatik silmə yoxdur. |
| P1 | Paket | Runtime və böyük sample sübutları ayrılır; həqiqi təmiz quraşdırma, ölçü büdcəsi və Quick Start. |
| P1 | Test | Transport xətalarında bounded lifecycle; mövcud assertion-lar qorunur; tam regressiya, platform statusu dürüst. |
| P1 | MCP | Mövcud tool ID və contract-lar qorunur; yalnız istənən JSON Schema materializasiya olunur; compact discovery ≤64 KiB və ≤24 birbaşa alət; qalanlar axtarış/invoke vasitəsilə mövcuddur. |

## Ölçülmüş ilkin MCP nəticəsi

371 alət, tam JSON kataloqu 913,834 bayt; compact lean discovery 19 alət, 52,024 bayt. Eyni 5 ayrı Node prosesi ilə cold core import medianı 336 ms → 266 ms (bu cloud mühitində, performans zəmanəti deyil). Tam kataloq JSON SHA-256 dəyişmədi (`fa1e656c48876cbd62d544459960c5ff14a6aa9718a836ce508e949d4875de19`). Focused actual MCP/CLI/REST/SDK discovery və lean testləri 9/9 uğurlu. Digər P0/P1 dəyişiklikləri inteqrasiya ediləndən sonra kataloq ölçüsü və test nəticələri yenidən hesablanır.

Məhdudiyyətlər: xarici plugin-lər üçün startup-da schema validation saxlanılır; bu optimallaşdırma modulları artıq yükləməmək və ya bütün alətləri silmək deyil. Real istifadəçi sınağı və macOS faktiki run ayrıca açıqdır. Yeni versiya nömrəsi və release yalnız qəbul meyarlarından sonra.

## İnteqrasiya sübutları (namizəd)

- SVG: inert, qapalı vektor qrammatikası; idxal və ixracda hash, ölçü və markup yoxlaması. V1/v2-də 31 təhlükəli nümunənin rəddini və düzgün vektorların qorunmasını actual engine testləri əhatə edir. Lokal SQLite blob-dan oxunan RGBA də ölçü, dekompressiya və hash ilə yoxlanır.
- Əlaqələr: mərkəzi typed graph, sərt asset/atlas/direction/scene istinadları və native səhnə həndəsəsi, köhnə səhvlərin avtomatik silinməməsi, preview/batch/mutation rollback. Soft preset provenance əvvəlki kimi stale/missing ola bilər; bütün bədii və runtime qaydaları üçün universal semantik validator iddiası deyil.
- Arxiv v2: maksimum 2048² yüksək-entropiyalı RGBA, 16 777 216 B raw; 22 378 433 B v2 fayl, exact SHA `01274ff958a7d0de180c8a56eeb57cde89aabe335de82693b415531a96e1c833`. Actual browser, SDK, CLI, REST, compact lean MCP, SQLite backup və selected fallback eyni hash. 24 MiB fayl, 48 MiB açılmış büdcə, oversized istehsalında aydın fallback. V1 oxunması saxlanılır.
- Bərpa: 71 536 640 B (68,22 MiB) faktiki iş bazası; 91 blob, 67 həqiqi revision, snapshot/redo/audit və aktiv WAL. CLI tam disk backup + yeni fayla restore; brauzer 64 MiB həddi qalır. 16 problemli data tarixçəsi nümunəsi restore-da rədd edilir, backup özü qorunur. Etibarlı mənbə DB üçün nəzərdə tutulub.
- Paket: baza 106 993 062 B tarball, 908 972 852 B unpacked. Orc geriləməsi düzəldilmiş namizəd 5 398 192 B tarball, 8 707 913 B unpacked, 438 fayl; tracked source sample/pilot saxlanılır. Actual clean npm install + SDK, CLI, compact MCP, HTTP, Godot/Phaser ZIP və interactive Quick Start keçib. Paket əslində ayrıca bağımlılıqları olan tarball-dır, desktop EXE deyil.
- 137/137 source checkout içindəki bütün əvvəlki `.spriteforge` arxivləri actual Engine import vasitəsilə açıldı. 30/30 fokuslanmış inteqrasiya testi; 6/6 real browser smoke. Source ZIP extraction + npm ci + 11 fixture testi + repack byte-equality keçib. Actual Godot 4.8 native TileMapLayer, Terrain Connect, 240 cells, player collision/Y-sort; Phaser 4.0.0 Canvas actual keyboard/movement, world bounds, prop collision və framebuffer Y-sort. Tiled və macOS bu namizəddə ayrıca real runtime kimi yoxlanılmayıb.

- İlkin tam suite 800 total, 796 pass, 3 fail, 1 əvvəlki skip. İki real Orc 24-asset variasiya testi 4 MiB ümumi cap səbəbilə rədd edilmişdi (faktiki sənəd 5 160 026 B). Düzəliş: yalnız yoxlanmış native frame encodings sərbəst 4 MiB büdcəsindən ayrılır; tam struktur sənədi 12 MiB; sərbəst/unknown sahələr və bütün per-field limitlər qalır. Üçüncü geriləmə path overlay-in əvvəlki actionable error mətni idi; həmin mesaj təhlükəsiz yoxlama daxilində qorundu. Dəyişdirilməmiş Orc testləri və əlavə adversarial metadata testləri 11/11, scene-path/dependency 5/5 keçdi.

## Yekun qəbul (24 dekabr 2026)

Kod namizədi `1e99aff2734aab289a6a335348be2f3b15caac50`: **802 test — 801 keçid, 0 xəta, 0 cancelled, 1 əvvəlki optional skip** (`npm test`, 193695.48 ms). Orc regresiyası həll edildikdən sonra yenidən tam 137/137 legacy arxiv açıldı; 6/6 real browser core smoke və clean installed runtime Quick Start uğurludur. Təmiz çıxarılmış source ZIP-də inventory, SHA, npm ci, 11/11 fixture, real MCP scene export, served SVG və byte-identical repack yoxlanıldı. Paket CI ölçü büdcəsi, phase-bound transport testləri və macOS matrix saxlanılır.

**Açıq qəbul şərtləri:** bu namizəd üçün Windows/macOS GitHub CI yenidən işləndirilməyib; əvvəlki macOS runner növbədə ləğv olunmuşdu. Faktiki Tiled runtime və 3–5 müstəqil yeni istifadəçi sınağı burada aparılmayıb. Brauzer full backup 64 MiB qalır, böyük iş sahələri üçün sınaqdan keçmiş CLI alternativi var. Tam tarixçənin avtomatik garbage collection-u qəsdən əlavə edilmədi; istifadəçi məlumatı/Undo silinmir. Runtime npm paketi yüngülləşdi, source proof nümunələri Git-də qalır. Universal AI rekonstruksiya və bədii premium səviyyə iddiası yoxdur. Release 0.5.0 hələ development preview-dur; push, main merge və nəşr ayrıca təsdiq tələb edir.

Əlavə optional Tileset route test (`SPRITEFORGE_TILESET_ROUTE_CHECK=1 node --test tests/tileset-pilot.test.js`): **4/4**, o cümlədən əvvəlki skip olan real UI-independent SDK/CLI/REST/MCP parity; Blob47 və Edge16 deterministic hash. Beləliklə əvvəlki optional ssenari ayrıca da keçdi.
