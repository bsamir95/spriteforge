# Böyük redaktə olunan layihələr — portativ arxiv v2

2048×2048 RGBA qatın özü 16 MiB-dir. Əvvəlki 12 MB açılmış məlumat həddi buna görə də hətta boş 2048 kətanın saxlanmasına mane olurdu.

- Kiçik layihələr və seçimlər əvvəlki **v1** JSON faylını bitə-bit eyni yaradır (12 000 000 bayt açılmış unikal blob, 18 000 000 bayt fayl).
- Böyük layihələrdə avtomatik **v2**: `format:"spriteforge-project", version:2, encoding:"deflate-raw"`. Hər SHA-256 açarı altında ayrı itkisiz DEFLATE stream-in kanonik base64 mətni saxlanır. Qatlar, kadrlar, ölçülər, maskalar, vektorlar və əlaqələr dəyişmir. V2 köhnə proqramda açıla bilməz; yenilənmiş proqram v1 və v2-ni açır.
- V2 sərhədləri: **48 MiB açılmış unikal blob**, **24 MiB JSON faylı**; base64 əməliyyat arqumenti ən çox 33 554 432 simvol. REST/MCP server nəqli ən çox 34 MiB (digər REST əməliyyatları əvvəlki 26 MB həddində); böyük CLI import-u JSON stdin-dən `-` ilə oxusun. MCP müştərisində də 34 MiB stdio buferi konfiqurasiya edilməlidir. SDK-nın fayla yazma yolundan istifadə edilə bilər.
- Sıxılma nəticəsi məzmundan asılıdır. Bir maksimal yüksək entropiyalı kətan da 24 MiB JSON-a sığır; bir neçə böyük, sıxılmayan qat birlikdə sığmaya bilər. Sistem nə resursları kəsir, nə də pikselləri azaldır: xətanı bildirir. Asılılıqları qorunan daha kiçik seçimləri ayrıca ixrac etmək mümkündür. Bu da həddi aşırsa, orijinal SQLite iş bazasını qoruyun. Brauzer tam iş bazası nüsxəsinin həddi 64 MiB olaraq qalır.
- Oxuyucu ölçü, SHA-256, base64 kanonikliyi, DEFLATE sonundakı artıq baytlar, blob sayı və ümumi açılmış məlumat büdcəsini yoxlayır. Səhv import tranzaksiyası yeni layihəni və onun bloblarını saxlamır. Fayl yalnız cari layihə halını saxlayır; bütün Undo/snapshot tarixçəsi üçün iş bazasının nüsxəsi lazımdır.

Yoxlama: `node --test tests/project-file-v2.test.js`; maksimal yüksək entropiyalı kətanın faktiki SDK/CLI/REST/MCP və backup bərpası: `node scripts/check-project-portable-v2.js`.
