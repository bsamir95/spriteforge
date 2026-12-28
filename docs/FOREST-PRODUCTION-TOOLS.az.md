# SpriteForge — real paket istehsalından çıxan dörd praktiki təkmilləşdirmə

## Problemin mənbəyi
Rural Craft Forest Tree Pack istehsalı (20 ağac növü, 258 native ağac asseti və 189 native oduncaq asseti) göstərdi ki, SpriteForge native qat, kadr, palitra, redaktə və ixrac mexanizmləri işləyir. Bununla belə, bəzi əməliyyatlar xüsusi Python skriptləri və əl ilə təşkil edilmiş çoxlu çağırış tələb edib. Məqsəd işlək funksiyaları təkrar yazmaq və ya yeni sabit generatorlar yaratmaq deyil.

Baza: main `7bd1b71`, PR #4. Yeni inteqrasiya branch-i `work/pro-production-four`. Paketlər repozitoriyaya köçürülmür; yalnız mövcud istifadəçi faylları üzərində holdout sınaqları aparılır.

## Tapşırıqlar və qəbul meyarları

1. **Material bölgüsü:** mövcud Reference Material/Material Mask iş axınını araşdır; eyni palitra rənginə malik materiallar üçün yanlış məcburi sinif əvəzinə açıq qeyri-müəyyənlik/review. Dəqiq RGBA və ayrıca native qatlar, mənbə dəyişməsin.
2. **Variasiya resepti:** eyni baza/qat üçün yoxlanmış overlay əməliyyatının native copy; source layer/frame mapping, eyni dayaq, palitra, qorunan geometriya, kadr müddəti və bir Undo. Hərəkətli overlay yalnız real uyğunluq varsa; gizli geometriya generasiyası yoxdur.
3. **Həcm və kölgə:** mövcud effekt alətində hündür/aşağı obyekt ayrılığı, açıq dayaq/hündürlük, ayrıca yer kölgəsi. Fiziki 3D və güzgü səth işıq düzəlişi iddiası yoxdur. Köhnə nəticələr default olaraq eynidir.
4. **Toplu QA:** mövcud Style DNA pack review üçün idarə olunan seçmə, səhifələmə, qısa xəbərdarlıqlar və sabit layihə versiyası. Qatlar və artwork dəyişməməli, bütün kadrlar yalnız həqiqətən render ediləndə qiymətləndirilməlidir.
5. **İnteqrasiya:** əvvəlki descriptor/SDK/CLI/MCP davranışı və actual UI qorunur. Geriyə uyğunluq, failure modes, palette/alpha, source version/Undo, fresh reopen, real 1× müqayisə. Əgər visual qəbul zəifdirsə, sadəcə test sayına görə qəbul edilmir.

Hər agent ayrıca branch-dədir; main/push/release yoxdur. Sonrakı mərhələ: ayrıca Weather & Nature FX Pack (yağış, qar, su damlaları, küləkdə yarpaq, işıq effektləri) — bu dörd təkmilləşdirmədən sonra.

## İcra olunan konkret dəyişikliklər (27 dekabr)

- **Material:** `reference_material.preview/apply` üçün `reviewed-swatches` opt-in rejimi; ortaq rənglər, naməlum və qorunan piksellər təklifdə ayrılmır. Palıdın üç müəllif qatından alınmış cədvəl 12 ayrı taxta holdout nümunəsində qiymətləndirildi: 5 401 uyğun piksel, 2 743 düzgün, 4 səhv, 2 654 imtina; qəbul edilmiş 11 duplikat exact, yanlış 1 nümunə QA-da rədd. 99,85% şərti precision / 50,79% düzgün əhatə, avtomatik semantik model deyil. 15/15 fokus və 2/2 EN Chromium (1280/390). Bax: [Reviewed swatches](REVIEWED-SOURCE-SWATCHES.az.md).
- **Variasiya:** `workflow.variant_overlay_preview/commit` (iki yeni əsas alət) eyni görünən baza rəsmini yoxlayır, konkret donor layı və hər kadrın map-i, native əvvəl/sonra müqayisəsi, fingerprint, version və bir Undo. 8 az qar + 8 bol qar, 6-kadrlı real palıd mənbə + uyğun müəllif overlay sınağı, uyğunsuz statik donor rədd. Gerçək fərqli poza üzərinə qar generasiya etmir. 11/11 fokus, compact MCP, EN desktop UI. Bax: [Variant overlay](VARIANT-OVERLAY.az.md).
- **Kölgə:** mövcud `pixel_effect.preview/apply` üçün opt-in `ground-shadow`: hündürlük, işıq istiqaməti, profil, dayaq, ayrı kölgə asseti; source static/unrigged. Native palıd, kötük, aşmış gövdə, budaq sınağı, source exact; 14/14 fokus, EN1440/AZ390 Chromium. Güzgü diffuse işığı və fiziki 3D simulyasiya əlavə olunmayıb. Bax: [Ground shadow](GROUND-SHADOW.az.md).
- **Toplu audit:** `quality.review_style_pack` mövcud item kontraktını saxlayan opt-in scope, project-version pinned cursor, ən çox 100 kadr/16MP/səhifə, optional asset detail. 258+189 asset, 458+189=647 kadr 7 səhifə, palette-outside 0/partial alpha 0/anchor warning 0/contract error 0; native RGBA, original project və source arxiv exact. Scope compact request 1 202 B vs manual explicit 43 534 B; cavab 58 122 B vs 55 469 B, yəni əsas fayda daha az əl ilə seçimdir, sürət və cavab ölçüsü üstünlüyü iddia edilmir. 9 fokus və uyğunluq testi, real EN1440/AZ390 Chromium. Bax: [Pack review](STYLE-PACK-RUNTIME.az.md).

İnteqrasiya commit-ləri: `ffd4f8f` (material), `d3e123f` (kölgə), `1d7b360` (variations), `7c5912e` (batch). Başlanğıc MCP compact 19 dəyişmir. Dörd dəyişiklik bir-birinin state-lərini örtmür; additive frozen registry testləri birləşdirilib.

### Müstəqil inteqrasiya yoxlaması
Son UI-only mobile layout düzəlişi `7176044`. Final checkout-da **20/20 fokus test** (0 fail, 0 skip), bütün dörd real Chromium iş axını, o cümlədən variant transfer EN1440/AZ390; material preview EN1280/390. Əlavə müstəqil yoxlama: 5 növdə 15 real oduncaq qar nüsxəsi donor RGBA/lay/anchor/reopen/Undo exact, 3 palıd kölgəsi exact. Əsas compact registry 19; full 376. Real iki paket QA 647/647 kadr, source SHA dəyişməyib. Mənbə paketlərinin ZIP-ləri repo-ya daxil edilməyib.

### Geniş Linux regresiyası (27 dekabr)
Tam checkout `7c5912e` (bütün dörd core dəyişiklik və UI ilkin inteqrasiyası), `SPRITEFORGE_TILESET_ROUTE_CHECK=1 SPRITEFORGE_BROWSER_PATH=/tmp/chromium CHROMIUM=/tmp/chromium node --test --test-concurrency=3 tests/*.test.js` — **1107 test, 1077 pass, 0 fail, 30 opt-in skip**, 833 saniyə. Son `7176044` yalnız variant dialogunda mobil düymə layout-unu dəyişir; final checkout-da müstəqil 20/20 fokus və actual desktop/mobil UI keçib. Final UI-only düzəlişdən sonra bütün 1107 test təkrar icra olunmayıb. Windows/macOS yoxlaması bu branch üçün yenidən icra edilməyib; main-in əvvəlki CI nəticəsi bu branch-in nəticəsi deyil.
