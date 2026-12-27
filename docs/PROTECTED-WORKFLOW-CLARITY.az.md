# Qorunan sahələrdən redaktəyə bir addımlı keçid

Baza: 8326359530e52f78eb350ca540b370030919037b (0.6.0-rc.1, versiya dəyişmir). Ayrı branch: work/quality-workflow-clarity. Məqsəd yeni alət əlavə etmək deyil, artıq işləyən seçim, qoruma və material tonları əməliyyatlarının gündəlik əlaqəsini rahatlaşdırmaqdır.

## Real istifadə problemi

PixelKiln-in [agent iş axını](https://pixelkiln.griffen.codes/docs/agents) və [başlanğıc bələdçisi](https://pixelkiln.griffen.codes/docs/getting-started) mövcud nəticəni qoruyub nəzərdən keçirməyi, redaktə edilən variantı ayrıca saxlamağı və təsdiqli pikselləri paketləməyi önə çəkir. [Texel Studio](https://github.com/EYamanS/texel-studio) alət əsaslı, mərhələli piksel çəkimini və görünən nəticəyə görə düzəlişi nümunə göstərir. SpriteForge-un mövcud protected_regions, material_ramp və editable project axını artıq lokal, ayrıca nüsxə və preview ilə həmin prinsipə uyğundur. Xarici layihədən heç bir kod və sənət nümunəsi köçürülməyib; yeni canlı AI paint xidməti iddia olunmur.

İstifadəçi orijinal sprite açıb əvvəlcə Protected areas panelinə daxil olarsa, hələ kətan seçimi olmadığından sahəni saxlaya bilmir. Əvvəlki dialoq yalnız yazılı göstəriş və Close verirdi. Real EN1440 brauzerdə modal bağlanmalı, sonra alət panelindən Select seçilməli idi (2 klik). AZ390-da həmin modal bağlandıqdan sonra kitabxana açıq qalırdı, Select düyməsinin üstünü örtürdü; kitabxananı əlavə bağlamaq lazım gəlirdi (3 toxunma). Qoruma saxlanandan sonra istifadəçinin mövcud seçimi hələ aktivdir. Eyni rənglər qorunan sahənin daxilində olduqda birbaşa material əməliyyatı onu dəyişməyəcək.

## Kiçik, təkrar istifadəli düzəliş

- Qorunan sahələr dialoqunda seçim yoxdursa **Kətanda seç**, seçim mövcuddursa **Kətanda başqa sahəni seç**. Hər iki düymə birbaşa mövcud referenceSelect action-a keçir, düzbucaqlı əvəzedici seçim rejimini aktivləşdirir, mobil yan panelləri bağlayır. Yeni MCP aləti, core əməliyyatı və ya avtomatik model yoxdur.
- Davam düyməsi yalnız eyni cari layihə, asset və layer kontekstində işləyir. İstifadəçi növbəti kətan seçimini özü çəkir; düymənin özü layihə versiyasını, qoruma maskasını və pikselləri dəyişmir.
- Saxlamadan sonrakı aydın izah qorumanın yerində qalacağını göstərir. Disabled Save-in tünd temada görünməyən yazısı bu dialoq daxilində neytral üsluba keçir; AZ və RU-da çatışmayan Saved protected areas etiketi də lokalizasiya edilib. Global CSS, mövcud 35 Reference Studio aləti, manual lasso və digər seçimlərə toxunulmayıb.

## Faktiki brauzer müqayisəsi

Tam Git checkout-da əvvəlki dialoq modulu 8326359-dan götürülərək yalnız baseline brauzerinə servis edilir; eyni core, giriş yolu, fayl, alətlər və nəticə ölçüləri tətbiq olunur. Hər sınaq ayrıca boş SQLite iş sahəsidir. Əvvəl görülmüş native 71×44 apothecary shelf orijinalı PNG Import ilə açılır; bu native rəsmin ölçü/palitra saxlanması üçün qəsdən Prepare Reference transformasiyası işə salınmır. Sol butulkanı əhatə edən explicit 23×31 maska təsdiqlənir, sonra istifadəçi bütün kətanda üç mövcud şüşə tonunu dəyişir. Beləliklə eyni RGB-lər maskanın içində və xaricində də sınaqdan keçir.

| No-selection panelindən seçimə keçid | Əvvəlki | Yeni |
| --- | ---: | ---: |
| EN desktop 1440 | 2 klik | 1 klik |
| AZ dar ekran 390 | 3 toxunma | 1 toxunma |
| Qoruma maskası | 713 kətan pikseli | 713 |
| Qorunan və dəyişiklikdən kənarda qalan uyğun rəngli piksellər | 192 | 192 |
| Qoruma xaricində həqiqi rəng dəyişiklikləri | 431 | 431 |
| Material əməliyyatı / seçim / Undo Redo yazıları | 6 | 6 |

Dörd real Playwright A/B yolu (EN1440 əvvəl/sonra, AZ390 əvvəl/sonra) **4/4 keçdi**. AZ390 ilk keçid toxunma ilə, kətan seçimi Chrome DevTools Input.dispatchTouchEvent ilə faktiki touch-drag olaraq icra olunur. CDP touch-drag-dan sonra Playwright synthetic tap bəzən klik göndərmədiyi üçün sonrakı dar ekran navigasiyası adi pointer klikləri ilə yoxlanılıb; fiziki telefon istifadəçisi və ya müstəqil yeni insanın müşahidəsi deyil. Sərhəd daşması və səhifə JavaScript xətası yoxdur. Script əməliyyat vaxtları browser-ab.json-da yazılıb, insan sürəti və ümumi iş vaxtı kimi təqdim edilmir.

- Dörd nəticənin native RGBA SHA256: ac26083aaa9d5b77bf963fc130da7599ba14bdf3e0dbc8547107e20b12b3fca3.
- 3 rəngdən başqa heç bir ton, şəffaflıq və qorunan ərazi dəyişməyib. Preview orijinalı yazmır. Apply ayrıca copy yaratdı, bir Undo copy-ni çıxardı, Redo eynisini bərpa etdi. PNG + JSON-un native pikselləri preview ilə dəqiq eyni, portable layihənin təkrar açılmasında orijinal və copy pikselləri, orijinalın qoruma maskası saxlanıldı.
- 23/23 fokus Node testi (protected-regions, material-ramp, reference-material-ui, reference-guide-target, browser-module-routes), sıfır fail/skip. Runtime core və registry dəyişmədiyindən bu mərhələdə bütün suite yeni ədədlə iddia olunmur.
- Real native görünüşdə dəyişiklik yalnız həmin üç şüşə rəngidir; bu sahə-səviyyəli redaktə/UX sınağıdır, premium artwork balı deyil.

Tam Git checkout üçün [əvvəl AZ390](../sample/quality-protection-workflow/before-az-no-selection.png), [sonra AZ390](../sample/quality-protection-workflow/after-az-no-selection.png), [qoruma saxlandıqdan sonra](../sample/quality-protection-workflow/after-az-protected.png) və [EN1440](../sample/quality-protection-workflow/after-en-protected.png). [Hər iki dildə baytına qədər eyni ixrac edilmiş 71×44 native PNG](../sample/quality-protection-workflow/reviewed-native.png) final UI yoxlamasından götürülüb. Şəkillər və browser-ab.json source-only sübutdur, npm runtime-a və curated source preview-a daxil deyil.

## Agent alətlərinin kəşf auditi (baza, ayrıca növbəti boşluq)

Mövcud stdio compact lean MCP ilə faktiki 19 startup tool görüldü. Exact protected_regions.save, material_ramp.preview və material_ramp.apply adları düzgün həll olunur. Lakin təbii ifadələrdə:

| Baza sorğusu | Göstərilən ilk nəticə / problem |
| --- | --- |
| protect selected region | palette.map_layers (write), uyğun qoruma aləti deyil |
| protect selected pixels | 5 ilk nəticədə protected_regions.save yoxdur |
| change material tones | reference_style.preview (read), material_ramp.preview deyil |
| seçilən sahəni qoru | 0 nəticə |
| material tonlarını dəyiş | 0 nəticə |

Bu ayrıca task-discovery boşluğudur; hazırkı branch həmin axtarış alqoritmini dəyişmir. UI fayda dəlili ona bağlı deyil. Exact namespace alətləri ilə təhlükəsiz plan: selection.create_mask → protected_regions.save → material_ramp.preview → reviewed material_ramp.apply. Növbəti ayrıca MCP işi təbii ifadələr üçün doğru əməliyyat və read/write semantikasını dəqiqləşdirmə, mövcud discovery regression və unsupported sorğuların qorunmasıdır.

## Təkrar sınaq

Repo kökündə:

~~~sh
npm ci
SPRITEFORGE_BROWSER_PATH=/path/to/chromium node scripts/check-protected-workflow-browser.js output/protected-workflow --compare
node --test tests/protected-regions.test.js tests/material-ramp.test.js tests/reference-material-ui.test.js tests/reference-guide-target.test.js tests/browser-module-routes.test.js
~~~

--compare üçün tam Git checkout və dəqiq tarixi commit tələb olunur; yalnız cari versiyanı sınamaq üçün həmin flag-i buraxın. Yeni UI müqaviləsində 44px canvas-keçid düyməsi, disabled Save etiketi və eyni piksellərə real preview/apply yoxlanır. Main merge, push və release yoxdur.
