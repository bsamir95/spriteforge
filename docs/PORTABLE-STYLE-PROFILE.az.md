# Daşına bilən piksel üslubu profili

**Color Palette → Palette options → Portable style profile** bölməsindən aktiv layihənin üslubunu JSON faylı kimi çıxarmaq olar. Digər layihədə eyni bölmədə faylı seç. **Cari üslub** və **Təklif edilən üslub** sütunları yalnız dəyişəcək sahələri göstərir. Faylın seçilməsi heç nəyi saxlamır. **Apply reviewed profile** dəyişiklikləri bir layihə əməliyyatı kimi tətbiq edir; bir Undo əvvəlki üslubu qaytarır.

V1 sxemi (`spriteforge.style-profile.v1`) mövcud üslub adını, render rejimini, bədii üslub və atmosfer sahələrini, perspektivi, işıq və kölgə istiqamətini, palitranı və onun kilidini, piksel/kafel/dünya miqyasını, konturu, kölgələmə seçimini və materialların dörd pilləli rəng rampalarını daşıyır. Bu, mövcud parametrlərin daşınmasıdır. Məsələn, “işığın istiqaməti” sahəsinin dəyişməsi mövcud PNG-ni yenidən işıqlandırmır. Alətlər profili yalnız öz dəstəklədikləri yerdə istifadə edir. Məsələn, **Reference Studio → Material finish → Light direction → From project profile** yuxarı sol və ya yuxarı sağ işığı tətbiq edə bilir. Əl ilə işıq seçimi qalır; bu əməliyyat kameranı və digər sahələri dəyişmir.

Mövcud və təsdiqlənmiş rəsmlər, istinadlar, master assetlər, Style Family-yə aid ayrıca rəng/finish reseptləri, layihənin qeydləri və xüsusi qaydaları toxunulmaz qalır. Palitra kilidi növbəti uyğun generasiya və redaktə əməliyyatlarına təsir edir, əvvəlki pikselləri palitraya salmır. Material rampaları aktiv layihə üslubuna aid olduğundan faylda göstərilməyən rampalar standart rənglərə qayıdır. V1 yeni üslub modeli öyrətmir və materialları semantik olaraq tanımır.

## SDK və MCP

1. `style_profile.export` aktiv profili JSON obyekt və yüklənə bilən məlumat kimi verir.
2. `style_profile.preview` çağırışında `profile` ötür. Dəyişikliklər, `reviewedVersion` və `fingerprint` cavabda gəlir.
3. Təsdiqdən sonra həmin `profile` və `fingerprint` ilə `style_profile.apply` çağır, `expectedVersion` əvvəlki baxışdan olsun. Kompakt MCP-də `expectedVersion` daxili `args`-da deyil, xarici `system.invoke` sorğusunda verilir. Arada layihə dəyişərsə yenidən önizlə.

Sınaq: `node --test tests/style-profile.test.js`; Chromium və kompakt MCP ilə `SPRITEFORGE_CHROMIUM=/path/to/chromium node scripts/check-style-profile.js output/style-profile`.
