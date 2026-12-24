# Native 32×32 Run — 8 istiqamət

Qaçış yerimənin sürətləndirilmiş playback-i deyil. Eyni 16 fiziki oynaq və dəyişməz 14 anatomik əlaqədən yeni 3D dövrə qurulub. 8×65 ms = 520 ms; 6 vahid addım, 12 vahid dövr məsafəsi. Dünya irəli sürəti 23,076923 vahid/s (Walk 10), 30° ortoqrafik proyeksiyada şaquli 11,538462px/s. Hər ayağın 3 dayaq nümunəsi var, 3/7-ci fazalarda hər iki ayaq yerdən qalxır. Ombada sıxılma və havada qalxma, 8° önə meyl və daha bükülü qarşılıqlı qol hərəkəti. Sol/sağ fiziki identifikatorlar, baş istiqaməti və vahid bədən ölçüləri qorunur.

64 actual native Run kadrı, hər 8 istiqamətdə fərqli 8 kadr, kənar kəsilməsi və ayrılmış siluet aşkarlanmadı. Faktiki görünür dayaq marker 39/48; 9 naməlum/örtülmüş. 24 ardıcıl görünən müqayisə üçün maksimum 0,534px fərq. Analitik 3D dayaq sabitdir. 3D anatomik pozalar dəqiq olsa da, 2D nonzero FK bucaqlı rasteri ayrıca sınaqda diaqonal inverse-mapped cel aliasing yaratdı. Buna görə əvvəlki işlək native hibrid üsul saxlanıb: proyeksiya edilmiş oynaq ofsetləri və yalnız lazım olan pozaya məxsus native cels. Tam 2D FK/IK mesh deformasiyası iddia edilmir.

Əvvəlki 5-fazalı Idle və səkkizfazalı Walk qəbul edilmiş mənbə layihəsinə qeyri-dağıdıcı şəkildə əlavə olunub. 104 əvvəlki actual kadrın PNG hash-i, müddəti, event, metadata və klip sıra eynidir. Yeni 168 kadr (40 Idle/64 Walk/64 Run), 24 istiqamət-klip. Portable yenidən açma tam eyni. Directional/Godot/Phaser paketlərinin hər birində 168 native atlas kadrı piksel-dəqiq uyğun gəldi; 72 klip sırası, 16 qaçış kontakt event-i. Ayrı runtime Run playback yoxlaması lazımdır; bu fayl oyunun input düymələrini avtomatik dəyişmir.

4/4 fokus testi. Mənbə layihə SHA dəyişməyib. 4x comparison hər istiqamət üçün birinci sıra Walk, ikinci sıra Run. GIF 65ms mənbə kadrına görə GIF formatının məhdudiyyəti səbəbilə 60/70ms növbələşir və ümumi 520ms qorunur; mühərrik paketində faktiki 65ms istifadə edilir. Baş və kontur üslubu eynidir; qaçış fərqi yandan daha aydın görünür, ön görünüşdə daha incədir. Premium bədii qəbul iddiası yoxdur.

Təkrar icra:
    node sample/character-native-action-pro/run/replay.mjs --source sample/character-native-action-pro/idle/native-idle.spriteforge --group-proof sample/character-native-action-pro/idle/native-idle-proof.json
    node --test sample/character-native-action-pro/run/check.mjs
    python sample/character-native-action-pro/run/check_packs.py
    python sample/character-native-action-pro/run/presentation.py
