# Native prop preset — müstəqil pilot QA

Alder Meadow 512×384 və Slate Crossing 640×480 ayrı xəritələrdir. Hərəsində eyni saxlanmış iki preset işləyib: 3 ağac ailə forması, 3 laylı qaya ailə forması, native 1px dünya miqyası. Şəkillərdə ağac/qaya materialları və işıq istiqaməti uyğun qalır. Üfüqi xəritədə iki qaya vizual yaxın görünür; şaquli xəritədə ağac sırası bir qədər xəttidir. Bu, təkrar istifadə sübutudur, premium meşə/xəritə keyfiyyəti iddiası deyil. Terrain mövcud kvadrat yoldur.

Əvvəlki pilotun müstəqil check-plan.py skripti iki dondurulmuş planı yoxlayır. Brush radiusu, minimum məsafə, anchor/collider, izinli terrain, blocked/spawn, collider overlap və final props dəqiqliyi yoxlanılıb.
- Alder Meadow: ağac 7/7 (43 cəhd), qaya 6/6 (20 cəhd).
- Slate Crossing: ağac 7/7 (40 cəhd), qaya 6/6 (27 cəhd).
- Cəmi 26 yerləşdirmə, toqquşma yoxdur.

Əsas preset funksiyası üç testdən keçib. Əlavə sərhəd testi: köhnə arxiv importunda 0 preset; köhnəlmiş expectedVersion update/delete atomik rədd edilir; 32 preset limitində yeni yaratma rədd, əvvəlkinin adı dəyişdirilir, ID və sıra eynidir.
