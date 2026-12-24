# 1×1 doğma anatomik skelet və yerimə

Bu profil 32px personajın kiçildilmiş nüsxəsi deyil. 16×16 piksel, 1×1 tile və 1:1 piksel sıxlığı üçün fiziki ölçülər ayrıca müəyyənləşdirilib. [8,13] yer dayaq nöqtəsi; 30° sabit ortoqrafik proyeksiya; baş mərkəzi doğma ön görünüşdə y=3,7, omba y=9, topuq y=12, görünən neytral ayaq zənciri 3px. 16 fiziki oynaq, 14 dəyişməz anatomik əlaqə; root→hips yer idarəetməsi ayrıca saxlanılır.

4 kadr ×140 ms, 2 vahid addım, 4 vahid dövrə, 560 ms. Kontakt 0/2 (hər iki ayaq dayaqda), keçid 1/3, qaldırılan ayaq maksimum 0,85 vahid. Omba 0,10–0,25 vahid enir. 4 fazada iki ayrı “enmə/qalxma” kadrı yoxdur; daha sıx animasiya bu ölçüdə ayrıca vizual test tələb edir. Dünya sürəti 7,142857 vahid/s; ekran sürəti üfüqi 7,142857 px/s, şaquli 3,571429 px/s, diaqonal təqribən 5,647 px/s. Mühərrik həmin istiqamət proyeksiyasını tətbiq etməlidir.

Gözlər ön və ön diaqonallarda iki fərqli native marker, yan görünüşdə bir marker, arxada sıfır marker. 16px məhdudiyyətinə görə yan görünüşdə burunla göz eyni native xanaya düşür (iki yan görünüş × neytral+4 faza = 10 nümunə). Göz rəngi üstün tutulmalıdır; ayrıca burun pikseli süni əlavə olunmur.

6/6 test: 14 anatomik əlaqə sabitdir; bütün görünən neutral/hərəkət oynaqları və markerləri X/Y üzrə [1,14] aralığında qalır. 3D proyeksiya olunmuş analitik dayaq sürüşməsi ~2,51×10⁻¹⁵ px; yuvarlaqlaşdırılmış ardıcıl dayaq markerinin maksimum fərqi 0,709704 px. Bu faktiki çəkmə rasterinin ölçüsü deyil.

Mövcud SpriteForge rig API-si ilə 8 neytral +32 yerimə marker pozası, 640 real həll edilmiş oynaq, maksimum native mövqe xətası 0. Portativ layihə yenidən açılarkən marker PNG və oynaq nəticələri dəyişmir. Bu texniki marker nümunəsidir, ayrıca native pixel-art və game-engine vizual qəbul deyil.

Fayllar:
- compact-rig.json / compact-rig.mjs — doğma fiziki bədən.
- walk-proof.json / walk-cycle.mjs — dörd kadrın 3D və səkkiz istiqamət proyeksiyası.
- compact-rig-markers.spriteforge / compact-rig-markers.png — editable rig sübutu; solda neytral kadr, sonra dörd hərəkət fazası.
- marker-proof.json — real API həlləri və hash-lər.

Təkrar icra:
    node sample/character-compact-rig-pro/motion/replay.mjs
    node --test sample/character-compact-rig-pro/motion/check.mjs
