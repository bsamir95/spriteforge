# Mərhələ G — referansı seçmək, yoxlamaq və saxlanmış material maskasına çevirmək

Baza: `dbb594f8d55fd10c7558fc0c36d8fc79e17e745c`, budaq: `work/pro-reference-workflow-g`.

## Real aşkarlanan problem və dar düzəliş
Əvvəlki Reference Studio bütün alətlərin vahid axtarış indeksində «Saxlanmış material maskaları» (EN: Saved material masks) üçün **0** nəticə qaytarırdı. Mövcud material maskası/korreksiya dialoqu yalnız «Edit asset» bölməsində yan keçid idi. Seçim mərhələsində axtaran istifadəçi üçün addım görünmürdü. Hətta aktiv seçimlə mövcud fırça dialoquna daxil olduqda möhür bölməsi açılırdı, maska yox. Faktiki brauzer təcrübəsində bu iki maneə müşahidə olundu.

Vahid marşrut siyahısına mövcud Material brush studio keçidi, seçim mərhələsi və lokal axtarış sinonimləri əlavə edildi; həmin marşrut başlanğıcda maska bölməsini açır. Köhnə Edit shortcut, Properties və toolbar keçidləri əvvəlki başlanğıcı saxlayır. 35 mövcud marşrut qorunub, indeks 36 görünən marşrutdan ibarətdir; yeni MCP tool, schema, material alqoritmi, server, SDK və storage dəyişiklikləri yoxdur. Uyğun olmayan asset üçün əvvəlki eligibility guard saxlanılır.

## Faktiki yoxlamalar

- EN1440 və AZ390, sıfırdan boş layihə və yeni 24×24 sintetik texniki PNG (140 opaque piksel). Əvvəlki real modul və cari modul üzrə axtarış 0→1. Rəng əsasında kənar eyni-rəngli 4 piksel də daxil olan 104 px namizəd. Preview, Save, Activate və faktiki pointer stroke ilə ayırma; 4 çıxarıldı, 100 saxlandı. İkinci metal maska 36 px. Source RGBA və PNG ixracı exact; portable layihə UI-də açıldı, iki maska və bir editable layer saxlandı. Native fit read-only, kamera/işıq məlum olmadan qaldı. Bu, bədii keyfiyyət nümunəsi deyil.
- Yeni orijinal hazırlıq şəklindən (`../prepared/spinning-wheel-native.png`, SHA256 `b9a1d6fa95c0d7299a5e4879ff57c9fc09e1dc2f6a77fc57fb0cd051f7d60fb5`) real EN1440/AZ390 başlanğıc. 56×56 native, 1158 opaque piksel, 23 rəng, partial-alpha 0. İstifadəçi tərəfindən seçilmiş yuxarı çarx fraqmenti (29,3,18×10), 10 exact RGB, 125/125 opaque texel müstəqil koordinat oracle ilə exact. Bu bütün çarxın avtomatik tanınması deyil. Maskanı saxla, native fit yoxla, reusable PNG+JSON ixrac et, portable UI-də aç. Bütün visible RGBA və maska metadata exact, arxivdə raw mask blob da ayrıca exact. Blank default 40 rəng profilinə 0/1158 uyğunluq: diaqnostika xəbərdarlığıdır, rəng zorla dəyişdirilmir, semantik üslub/perspektiv tanıması iddia edilmir.
- **8/8** fokus Node sınağı: maska dəqiqliyi, qorunmuş piksel, stale və no-op rədd, eyni layda ayrı named role, nəqliyyat parity; SDK/CLI/REST/compact lean MCP. Real wheel portable üzərində ayrıca `material_masks.list` + `reference_style.fit` SDK, CLI, stdio compact lean MCP exact (2 çağırış, 1 raw blob); eyni replay sintetik control portable-da 2 çağırış/2 raw mask blob üçün də keçdi.
- Köhnə Material brush Edit shortcut-dan plane relief UI: faktiki EN1440/AZ390/RU1024, preview/apply/Undo exact. Köhnə Reference Quick Start: EN1440/AZ390, blank→import→selection→reviewed editable copy→PNG/JSON→archive reopen. Köhnə simplification A/B skriptinin `e9f24c2` git obyekti bərpa edilmiş checkout-da mövcud deyil; bunu keçmiş saymırıq. Cari baza `dbb594f8` ilə yeni exact A/B sübutu keçir. Hər iki köhnə inventory testi yalnız 35→36 exact say və yeni route assertion ilə yenilənib, heç bir işlək sınaq silinməyib.
- UI-də avtomatlaşdırılmış Playwright Chromium yoxlamasıdır, fiziki mobil cihaz, real ilk istifadəçi və premium bədii qiymətləndirmə deyil. Yeni tam platforma matrisi keçirilməyib.

## Təkrar icra

Repo kökündə (Chromium yolu mühitə uyğun verilir):

```sh
CHROMIUM=/path/to/chromium node scripts/pro-reference-intelligence-g/workflow/acceptance.mjs output/ref-g-control
CHROMIUM=/path/to/chromium node scripts/pro-reference-intelligence-g/workflow/wheel.mjs sample/pro-reference-intelligence-g/prepared/spinning-wheel-native.png output/ref-g-wheel
node scripts/pro-reference-intelligence-g/workflow/transport.mjs output/ref-g-wheel/wheel-en.spriteforge output/ref-g-wheel/transport.json
node --test --test-concurrency=1 tests/material-mask-refinement.test.js tests/material-mask-capacity-parity.test.js tests/reference-style-fit-parity.test.js tests/reference-style-mask-scope.test.js
```

Hazır native mənbə bu budaqda təkrar saxlanmayıb; G inteqrasiyasındakı hazırlıq proof-u ilə birlikdə replay edilir. İkinci mənbə, greenhouse, ayrılıqda specialist segmentation/style həlləri tərəfindən qiymətləndirilir. Main/push/release yoxdur.
