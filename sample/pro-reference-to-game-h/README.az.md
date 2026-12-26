# H — orijinal AI referansından redaktə və oyun mühitinə

Bu, keyfiyyət qapısında rədd edilən **iş axını sınağıdır**, yeni generator və ya hazır premium asset paketi deyil.

- ImageGen orijinal üç forma: taxıl təmizləyici, təsərrüfat tüstüxanası, armud ağacı və taxta dayaq. Üç hissə ilkin şəklin özündən deterministik native region() ilə ayrılır; xam sheet dəyişməyib.
- Mənbənin alpha maksimumu 249-dur (255 yoxdur); standart 128 həddində ağ fon qalıqları ciddi idi. Mövcud Reference Prepare 128/190/210/230 müqayisəsi və əl ilə seçilmiş 230 variantı ilə yoxlanıb. Bu avtomatik fon ayırma və ya orijinal grid bərpası deyil: hər 3 exact və approximate grid yoxlaması dürüst abstain verir. Seçilmiş ölçülər 64×64, 96×96, 80×80; ümumi bir dünya ölçüsü (1 px, tile 32) açıq şəkildə təyin edilib, infer olunmayıb.
- Mövcud lasso + capture_selection + multi_preview/apply ilə yeddi görünən sahə ayrıca layda: 707 + 2138 + 795 = 3640 piksel; 1282 + 3744 + 2345 = 7371 qalıq. 6 asset, 13 izolə layın portable açılışı tam RGBA eynidir. Ayrılan hissələrin arxasındakı gizli geometriya yaradılmayıb. Seçilmiş çarx 3/4 perspektivdə örtüldüyünə görə avtomatik döndərilmir.
- Ayrı game review səhnəsində əvvəlki işlək native çəmən/cığır xəritəsi və 4 istiqamətli insan yalnız miqyas nəzarəti üçün istifadə edilib. Üç yeni obyekt integer anchor və əl ilə müəllifin təyin etdiyi yerdə təmas collision footprint ilə yerləşdirilib; üst-üstə düşmə və clipping yoxdur. 39 native frame və 586 izolə lay portable təkrar açılışda tam RGBA eyni. Godot/Phaser export manifest eynidir, 3 prop PNG hər iki engine paketində source RGBA ilə tam eynidir. Bu konkret səhnənin runtime hərəkət testinə ayrıca iddia edilmir.
- Müstəqil görsel rəy: tüstüxana 7.5, maşın 7.2, ağac dayağı 6.9, ümumi xəritə üslub uyğunluğu 6.6/10. Eyni palitra və crisp pixel grid yetərli deyil: həddən artıq tekstura xırdalanması, ağ/krem matte qalıqları, zəif təmas kölgəsi və sakit native personaj/terrain ilə kontrast. Heç biri 8.5 həddindən keçmədi. Rənglə kor-koranə oynamaq və ya sonsuz threshold tuning əvəzinə redaktə sübutu mənbə kimi qorundu.

## Yenidən icra

Repo kökündə (Node quraşdırılmış, npm ci):

    node scripts/pro-reference-to-game-h/prepare.mjs
    node scripts/pro-reference-to-game-h/review-parts.mjs
    node scripts/pro-reference-to-game-h/scene-review.mjs

Hər mərhələnin PNG və JSON sübutu var. Böyük törəmə səhnə arxivi (təxminən 10 MB) və oyun paketləri təkrar yaradıla bildikləri üçün runtime npm paketinə və yeni Git-ə dublikat kimi əlavə edilmir; ayrıca təqdim olunur. Əvvəlki qovluqlar və alətlər dəyişməyib.
