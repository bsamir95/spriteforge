# Mərhələ H — əl ilə saxlanmış hissənin təhlükəsiz əvəzlənməsi

Baza `12d79154fe012e011dc5ef34463a5fa11af4710c`; ayrı budaq `work/pro-reference-workflow-h`. Məqsəd yeni alət yaratmaq yox, mövcud «Saxlanmış seçimləri ayrı qatlara böl» iş axınındakı konkret problemi aradan qaldırmaqdır.

## Faktiki problem

EN1440 və AZ390 Chromium-da əvvəlki real panel modulu müqayisə üçün saxlanıldı. İki hissə saxlandıqdan sonra istifadəçi eyni adlı hissəni düzəltməyə çalışanda təkrar ad rədd edilir. Əvvəl hissəni silib sonra yeni seçimi saxlamaq tələb olunurdu: əgər yeni seçim boşdursa, əvvəlki düzgün qaralama itir və hissələrin sırası dəyişir. Source pikseli itmir, amma istifadəçinin sessiya daxilində topladığı hissələr itə bilər.

İndi hər hissədə **Cari seçimlə əvəz et** düyməsi var. Yeni native maska mövcud `reference_component.capture_selection` çağırışı ilə yoxlanıldıqdan sonra yalnız həmin qaralamanı əvəz edir. Rədd olunduqda əvvəlki maska, ad və sıra saxlanır; köhnə preview təsdiqi invalid edilir. Selection, source fingerprint, overlap, protection və version guard-ları eyni core-dadır. Heç bir yeni MCP ID/schema/algoritm və storage formatı yoxdur. Əvvəlki «Capture», «Remove part», «Select next part», «Preview» və «Save copy» funksiyaları saxlanıb.

## Orijinal nümunə və 4 faktiki A/B sınağı

Yeni 48×56 zəng dayağı mövcud SDK-nın 55 `draw.stroke` əməliyyatı ilə əl ilə native çəkilib. Üç materiallı (daş, ağac/örtük, bürünc) sadə texniki prop nümunəsidir; premium art və ya avtomatik tanıma iddiası yoxdur. Mənbə editable layihə və PNG ayrı saxlanılır.

- İlk seçilmiş geniş hissə 396 px, dam örtüyü 475 px; **57 ortaq piksel** səbəbilə core preview düzgün rədd edir. Sonrakı boş seçim baseline-da bir hissənin qaralamasını itirir (2→1); yeni UI-də hər iki maska exact qalır (2→2).
- İstifadəçinin əl ilə düzəltdiyi aşağı bürünc sahə 226 px. İki hissə 701 px, təyin edilməyən qalıq 776 px. Əvvəlki UI yenidən saxlayanda sıra dəyişir (dam, bürünc); yenisi (bürünc, dam) sıra və adları qoruyur. Source composite və hər üç ayrı native lay əvvəlcədən hesablanmış piksel oracle ilə exact.
- Faktiki canvas pencil əməliyyatı yalnız seçilmiş bürünc layın (22,32) pikselini dəyişir. Dam, qalıq, orijinal mənbə exact. Oyun üçün PNG/JSON ixrac native RGBA hash `e6c0f8bd6b780218dd6c5923f9ea96383a8b16729fbfa0d82f7f71be85ae32ec` hər 4 run-da eynidir. Portable UI-də açılır, üç ayrı layın metadata və raw pixel blob-u exact.
- EN1440 və AZ390 hərəsində baza+cari: 4/4. Köhnə manual capture desktop1280 və touch390: 2/2. Mövcud core multipart testləri **7/7**, yeni original bell üzərində ayrıca 2 capture + 1 review çağırışı SDK/CLI/compact lean MCP-də exact metadata və bir PNG payload; read-only. Tətbiq bir Undo revision. JS xəta yoxdur, səhifədə horizontal overflow yoxdur. Fiziki telefon və real insan usability sınağı deyil.

## Təkrar icra

Repo kökündə:

```sh
node scripts/pro-reference-workflow-h/author.mjs output/ref-h-author
CHROMIUM=/path/to/chromium node scripts/pro-reference-workflow-h/check.mjs output/ref-h-ui
node scripts/pro-reference-workflow-h/transport.mjs output/ref-h-transport.json
node --test --test-concurrency=1 tests/reference-multi-component.test.js
SPRITEFORGE_CHROMIUM=/path/to/chromium node scripts/check-reference-multipart-browser.js
```

Mənbə PNG testdə repository-dəki saxlanmış native nümunədir. A/B üçün baza commitinin panel modulu lazımdır; fərqli base və ya production core uydurulmur. Əlavə avtomatik semantik klassifikasiya, perspektiv rekonstruksiyası, mühərrik runtime və platformalararası tam CI bu dar UI mərhələsində yoxlanmayıb. Main/push/release yoxdur.
