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
