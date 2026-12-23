# Terrain Landscape — 5 tapşırıq

Baza 31f3caa, 352/352 test. 23 dekabr 09:37 Bakı: saxlanmış tam Git bundle-dan bərpa olundu. Yeni iş branch-i `work/terrain-landscape-pro`; main və yayımlanan versiya dəyişdirilmir.

1. Vahid orijinal kənd terrain xəritəsi: yaşayış/əkin sahələri üçün məntiqli kompozisiya; real, istifadə edilən resept və ixrac.
2. Ot, torpaq, çınqıl, daş keçidləri: seçilə bilən yeni art reviziyası, köhnə piksellər və maskalar qorunur.
3. Şərq və qərb rampaları: yüksək/aşağı hüceyrə əlaqəsi, həqiqi proyeksiya və graph, native sınaq.
4. Şəlalə: doğrulanmış hündürlük fərqi, mənbə və hövzə; təhlükəsiz animasiya və ixrac. Dəstəklənməyən topologiya rədd olunur.
5. Yüksək yollarda proyeksiya, rampa ilə təhlükəsiz əlaqə; qarışıq xəritə sınaqları.

Referanslar: Stardew Valley rəsmi media (https://www.stardewvalley.net/media/), SLYNYRD top-down tiles (https://www.slynyrd.com/blog/2023/3/26/pixelblog-43-top-down-tiles-part-2), Kenmi Cute Fantasy (https://kenmi-art.itch.io/cute-fantasy-rpg). Heç bir oyun asseti köçürülmür.

Qəbul: native 1× piksel nəticəsi, deterministic seed, legacy hash, qadağan edilmiş overlap, source recipe save/reopen, Godot real graph/animation, bütöv regresiya, yoxlanmış tam Git ehtiyat nüsxəsi. UI real istifadəçi sınağı hələlik təxirə salınıb. Nəticə referansla eyni keyfiyyətdə deyilsə bu açıq yazılır. Bu mərhələ bağlandıqdan sonra Reference Studio prioritetdir.
