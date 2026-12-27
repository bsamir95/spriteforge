# Move / seçim preview dəqiqliyi

Baza: `dfe8639`. Əvvəlki UI drag zamanı bütün kompoziti 40% şəffaflıqla köçürürdü. 32×32 sınaqda seçilmiş cyan pixel-lərlə yanaşı aşağı layın qırmızı və seçilməmiş yaşıl pixel-ləri də ghost-da yer dəyişirdi. Faktiki `selection.transform` isə cyan hissəni köçürürdü. Bu real Chromium-da təkrarlandı.

## Düzəliş

- Editor-only `/api/canvas-move-preview`: mövcud `selection.transform` (move/copy) və ya `layer.update` (yalnız x/y) əməliyyatını eyni doğrulama ilə tətbiq edib, cari frame və solo/composite PNG render edir, SQLite tranzaksiyasını rollback edir. Əlavə MCP aləti, yeni generator və schema yoxdur.
- Preview dəqiq non-destructive staging-dir: mənbə silinməsi, copy, alpha, mask, layer sırası, cel pose və clipping eyni core-dan alınır. Layer mask və bone transform üçün ayrıca JS riyaziyyatı yazılmayıb.
- Bir drag üçün maksimum bir request in-flight; aralıq mövqelər yığılmır, ən son mövqeyə keçilir. Hazır native PNG atomik göstərilir; yüklənmə, xəta və limitdə orijinal canvas göstərilir, köhnə və ya saxta ghost yoxdur. Pointerup preview gözləmir, yalnız əvvəlki mövcud tool-u bir əməliyyat kimi commit edir. Capture zamanı asset/project/layer/frame/version dəyişsə stale write rədd edilir. Escape, pointercancel və lostpointercapture ilkin görünüşü qaytarır.
- Preview scope: 1,048,576 canvas pixel və 8,388,608 layer-pixel limitləri. Daha böyük əməliyyatın preview-u yoxdur, lakin mövcud commit aləti işləməyə davam edir. Local origin və `X-Studio: editor`, 4096-byte input cap, strict mövcud tool schema, yalnız iki təhlükəsiz əməliyyat. Heç bir preview history/audit/blob/doc saxlamır.

## Sübut

- Chromium EN1440 və AZ390 (emulated touch-capable viewport, mouse pointer): native 32×32 tam RGBA stage = faktiki committed canvas. Yarımşəffaf seçilmiş rəng aşağı layla birləşir, yuxarı opaque marker örtür; seçilməmiş və aşağı lay marker-ləri sabitdir. Right-copy və bütün layın move-u ayrıca eynidir. One Undo, Escape, xarici versiya dəyişməsi, yavaş preview-də gecikən nəticənin atılması yoxlanıb.
- Son lokal ölçü (pointer movement daxil): cold 84/81ms, hot 138/68ms (desktop/mobile). 300ms süni preview gecikməsi zamanı source görünürdü, 1 preview request; pointerup+commit 38/45ms, preview-yə bağlı deyil. Bu ölçülər universal cihaz performansı deyil.
- Core: alpha/mask/offset/cel/solo/clipping üçün raw PNG exact; row/version/doc/blob/revision/audit/snapshot sayları eyni, rollback. Mövcud flipX/flipY/clear saxlanıb, stale preview və böyük preview rədd edilir. Transport security/invalid route tests də daxil **12/12 fokus test, 0 fail/skip**.
- Müstəqil browser reviewer ayrıca EN1440/AZ390 real screenshot və replay qəbul edib. Faktiki görüntülər düzgün staged composite, source marker hərəkət etmir. Bədii keyfiyyət balı deyil.

```sh
node --test tests/canvas-move-preview.test.js tests/advanced.test.js tests/selection-combine.test.js tests/selection-lasso-combine.test.js tests/transport.test.js
SPRITEFORGE_BROWSER_PATH=/tmp/chromium node scripts/check-canvas-move-preview.js /tmp/sf-canvas-move-proof
```

Browser script PNG before/during/after screenshots və `result.json` verir. Rollback preview ölçü və zaman limiti editor rahatlığı üçündür; universal offline/physical mobile device sınağı deyil.
