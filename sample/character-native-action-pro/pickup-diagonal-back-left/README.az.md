# Native arxa-sol diaqonal götürmə və yerə qoyma

32×32 `up-left` istiqaməti, orijinal səkkiz istiqamətli `styled-walk.spriteforge` mənbəyinin real native proyeksiyası və ayrıca redaktə edilən dublikatı. Qabağa/sol-yuxarı baxan dördüncü diaqonal görünüş üçün 7 götürmə və 5 yerə qoyma kadrı əlavə olunub. Klinik yox, oyun üslubundakı əyilmə, yerdə qalan qutu, tutuş, 6 px qaldırma və buraxma mərhələləri real SpriteForge Engine əməliyyatları ilə çəkilib. Kompozit horizontal flip edilməyib. Qutu 9×8 ölçüsündə taxta laydır, yerdəki alt sərhədi y=24, mərkəzi personajdan sola/yuxarıda (bu proyeksiya istiqamətinin həndəsəsinə uyğun). Qutu hərəkəti x boyunca sürüşmür, yerdən qaldırılana qədər mövqeyi və piksel maskası sabitdir. Uzaq əl məkan dərinliyinə uyğun qutunun və gövdənin arxasında qalır; yaxın əl qutunu həqiqi kompozitdə tutur. Qutu bütün mərhələlərdə görünür.

İlk renderdə hazır və son buraxılmış fazada əllə qutu arasında görünən qonşuluq vardı; bu, mövcud tutuş hədəflərinin həddindən artıq yaxın olmasından gəlirdi. Qutu və köhnə personaj kadrları dəyişmədən həmin iki fazada əl duruşu və qutuya yaxınlaşma istiqaməti düzəldildi.

## Sınaqlar

- Asset `420f12e6-4c0`, portable SHA256 `21e4c5fc14314925d0ad073ee81aea5e8641df5fce7e3c7a39032319f0f5a1ba`.
- 12 yeni kadr, 21 ümumi kadr, 4 klip. 357 ayrı lay renderi; portativ yenidən açılış, native atlas/metadata eyniliyi keçib.
- Faktiki Godot AnimatedSprite2D və Phaser Chromium generik playback: hər ikisində 4 klip, 21 kadr keçdi.
- 14/14 izolə edilmiş əl təması, 7/7 görünən yaxın əl təması, uzaq əl 0/7 görünür (örtülmə). Tutulmamış fazada görünən yanlış qonşuluq 0. Tam örtülən qutu kadrı 0.
- 24 izolə çəkmə maskası, 4 ayaq/əl IK zəncirinin uzunluqları sabitdir; maksimum proyeksiya uzunluğu fərqi 2.665×10⁻¹⁵; maksimum IK qalıq xətası 1.776×10⁻¹⁵. Kanvasdan kənar native nümunə yoxdur, gövdə əlaqəli qalır.
- Mənbə 8 asset strukturu, dublikatın 9 əvvəlki kompoziti, rest sümük ofsetləri və köhnə kliplər dəyişməyib.
- `replay.mjs` yenidən çəkmə; `independent-check.mjs` portativdən müstəqil tekisər yoxlama; `presentation.py` actual frame/GIF və örtülmə diaqnostikası üçün istifadə olunur.

## Məhdudiyyət

Müstəqil vizual auditor 1× və 4× nəticəni 7.8/10 qiymətləndirib. Qutunun silueti anlaşılandır, lakin digər istiqamətlərdən ayrıca müəllifləndirilmiş qutu proyeksiyasının forması tam eyni parametrli canonical həndəsi primitivdən çıxarılmayıb; perspektiv/material müqayisəsi və vahid paketə inteqrasiya ayrıca işdir. Bu, 2D solve/proyeksiya sübutudur, arbitrar 3D retarget və ya oyun içində fiziki obyekt bağlanması deyil. İki ayrı əlin eyni vaxtda görünməsi məcburi deyil; uzaq əl izolə edilmiş layer dəlili var, tam rəngli kompozitdə görünmür.
