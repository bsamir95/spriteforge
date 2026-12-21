# SpriteForge 0.5.0 · Sabitlik yoxlaması

Bu, əvvəlki [main həddi](https://github.com/bsamir95/spriteforge/commit/07b7f1ab2c0c86100b647abb79d0f630a0a17fe0) üzərində qurulan buraxılış namizədinin inkişaf qeydləridir. Versiya müvəqqətidir. GitHub Release və itch.io yenilənməyib.

## Nə düzəldi

- **Paketləmə.** İki izlənən JPEG test nümunəsi mənbə ZIP-inə daxil deyildi. Mənbə paketinə əlavə olundu; təmiz çıxarış yoxlaması indi JPEG-in EXIF istiqamətini, progressive nümunəni və yanlış girişləri də sınayır.
- **İlk açılış.** Quick Start-da vektor bələdçisi düzgün adlandırılıb; **Piksel rəsmi çək** və **Reference Studio** yuxarıda ayrıdır. Xəritə bələdçisi plitənin 32×32 px olduğunu və iki PNG üçün mövcud düyməni göstərir. README şəkilləri real Chromium çəkilişləridir.
- **Uyğunluq.** Şəffaf hissələri seçimdən çıxarma əməliyyatı SDK, CLI, REST və compact/lean MCP-də eyni maskanı verdi. Undo əvvəlki maskanı qaytardı, hər iki rəsmin PNG-si dəyişmədi. Tileset parity və Reference Studio axını ayrıca GitHub Actions yoxlamalarına əlavə olunub; bu namizəd remote-a göndərilməyib.

## Ölçülən sübut

- Chromium: EN/AZ/RU parametrləri, Quick Start, dar ekran, redaktor ixracı, xüsusi personaj və layihə bərpası keçdi. Reference Studio-da 1280 və 390 px-də PNG hazırlığı, qoruma, tonlar və eyni PNG-nin ixracı yoxlandı.
- Godot 4.8: 240 hüceyrəli redaktə olunan TileMapLayer, yolun uzadılıb yenidən açılması, oyunçunun hərəkəti və toqquşma. Phaser 4.0: həmin səhnədə hərəkət, gövdə toqquşması, ağac tacının arxasından keçid və dərinlik sırası; real 640×384 çıxış bütövlükdə yoxlandı.
- MCP, eyni lokal nümunədə: tam alət siyahısı 488 988 bayt, compact/lean siyahı 52 018 bayt; eyni kataloq sorğusu 30 656 → 14 343 bayt. Bunlar ötürülən cavabın ölçüləridir, gecikmə və token hesabı deyil. Artıq işləyən formatı daha çox daraltmadan əvvəl qəbul meyarı ilə ölçmək lazımdır.

## Nə qalır

- **Müstəqil ilk istifadəçi.** [15 dəqiqəlik terrain sınağı](TERRAIN-FIRST-USE.az.md) insanla aparılmayıb. Avtomatlaşdırma düymələrin işləməsini yoxlayır, tapılma rahatlığını yox.
- **Platforma sərhədi.** Node/npm olmayan təmiz Windows-da portativ .exe və Unity Editor oxutması təsdiqlənməyib. Son yaşıl üç platformalı GitHub yoxlaması əvvəlki main həddinə aiddir; bu namizəd üçün yeni remote CI iddiası yoxdur.
- Bu namizəd yayımlanmazdan və ya main-ə birləşdirilməzdən əvvəl sahibin ayrıca təsdiqi lazımdır. [Mərhələlərin qəbul meyarları](ROADMAP.md#versioned-milestones) növbəti mümkün işi göstərir.
