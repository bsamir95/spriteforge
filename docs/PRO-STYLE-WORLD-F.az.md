# Misli Meşə — vahid üslubun istehsal sınağı

Bu sənəd yeni, orijinal sınaq dünyasının **istehsal müqaviləsidir**, universal pixel art standartı deyil. Qaydalar başqa layihələrdə fərqli seçilə bilər. Əvvəlki A–E inteqrasiya namizədi və vizual nümunələr dəyişdirilmir.

## Vahid layihə profili
- Profil: [style-profile.json](../sample/pro-style-world-f/style-profile.json). Native tile 32×32, piksel addımı 1×1, 32 vahidlik dünya miqyası. Personajın görünən hündürlüyü təxminən 28 px; binalar təqribən 90–145 px, yetkin şəxs üçün giriş 23–29 px; propun ölçüsü istifadəsinə görə müəyyən olunur, hamısı eyni kvadrata sıxışdırılmır.
- Yaşıl çəmən, az doymuş yarpaq, isti ağac/mis, soyuq daş və su. 42 rənglik kilidli seçim; hər materialda dörd əsas ton və məhdud işıq/vurğu. Payız və qar üçün ayrıca rəng sıraları. Palitra rənglərinin eyni olması bədii uyğunluğu sübut etmir.
- 3/4 üstdən baxış, obyektin üstü və ön səthi oxunur. İşıq yuxarı soldan; səth işığı və təmas/kölgə ayrıdır. Əsas formanın həcmi böyük məqsədli klasterlərlə qurulur, dekor və tekstura sonra əlavə edilir. Kontur seçici, kölgəli hissələrdə tünd və işıqda material rəngi; avtomatik qara haşiyə yoxdur.
- Eyni ailədə fərqli siluetlər və konstruksiya. Ölçünü dəyişdirmək üçün sadəcə miqyaslama, müxtəlif obyektlərdə oxşar detalı təkrarlamaq və hər küncə səs-küy səpmək qəbul edilmir.
- Kölgə mümkün olduqda ayrıca layda. Döşəmə ilə təmas hissəsi və obyektin yerə oturma nöqtəsi ayrı metadata kimi saxlanılır. Kölgə vizualdır, fiziki toqquşma sahəsi deyil.
- Yarpaqlı, payız, qarlı və yarpaqsız ağac eyni gövdə/əsas budaq həndəsəsini və yer dayağını saxlayır. Payız tacı formaca seyrəkləşir; düşən yarpaq ayrıca kadr/laydır; küləkdə yalnız tac və elastik uclar hərəkət edir. Qar ayrıca örtükdür, gövdəni dəyişmir.

## Mərhələlər və qəbul
1. Profilin mövcud SpriteForge axını ilə daşınması və tətbiqi; dəyişiklik önizləməsi, versiya və undo. Əvvəlki obyektlərin pikselinə avtomatik müdaxilə yoxdur.
2. Yeni tikililər, ağaclar, proplar və insan nümunələri native, təkrar icra edilə bilən müəlliflik alətləri ilə. Hər kateqoriya öz sənədində istifadə olunan alətləri, zəif tərəfləri və orijinal 1× nəticələri verir.
3. Hər material layının açıq verilmiş rol/rəng siyahısına uyğunluğunun, alfanın, piksel sıxlığının, anchor/ölçü və lay/kadr saxlanmasının texniki auditi. Avtomatik semantik tanıma iddiası yoxdur.
4. Ortaq native səhnədə yerləşdirmə: eyni miqyasda dar və geniş strukturlar, fərqli ağac/formalar, istifadəyə yararlı prop və personaj. Sərbəst keçid, real collision və depth sırası yoxlanılır. Külək və yarpaq kadrları preview/ixracda hərəkət etməlidir.
5. Müstəqil bədii baxış: 1× və nearest-neighbor böyütmə; siluet, nisbət, oxunaqlılıq, perspektiv, təbii material, işıq/qar, kölgənin istiqaməti, sakit detal sıxlığı, quruluş və animasiya keçidləri. Xəta aşkarlanarsa yalnız əhəmiyyətli əsas səbəb düzəldilir. Texniki test nəticəsi bədii bal deyil. Premium hədd 8.5; aşağı dəyərləndirmə gizli uğur sayılmır.
6. Native redaktə olunan layihə və oyun ixracı ayrıca doğrulanır. A–E səviyyəsində işləyən funksiyaları qorumaq, yeni funksiya yalnız təsdiqlənmiş boşluğa görə. Main və yayımlama ayrıca təsdiq tələb edir.

## İlham və texniki mənbələr
- [SLYNYRD — Top Down Objects](https://www.slynyrd.com/blog/2019/9/18/pixelblog-21-top-down-objects): müxtəlif obyekt formalarının eyni tile miqyasında işləməsi.
- [SLYNYRD — Top Down Trees](https://www.slynyrd.com/blog/2023/5/22/pixelblog-44-top-down-trees): qatlar, məqsədli yarpaq klasterləri və kölgə.
- [SLYNYRD — Texture](https://www.slynyrd.com/blog/2018/2/15/pixelblog-2-texture): çoxlu detalın səs-küyə çevrilməməsi və yarpaq laylarının hərəkəti.
- [Saint11 — Basic Shading](https://saint11.art/pixel_art_articles/article4/): aydın işıq istiqaməti və böyük forma klasterlərinin prioriteti.
- [Godot — 2D lights and shadows](https://docs.godotengine.org/en/stable/tutorials/2d/2d_lights_and_shadows.html): dinamik işıq, occluder və normal xəritə imkanları; 2D raster oyuna ixrac dinamik işığın avtomatik yaradılması demək deyil.

Bu mənbələrin qrafikaları köçürülmür, yalnız sənət və render prinsipləri öyrənilir.
