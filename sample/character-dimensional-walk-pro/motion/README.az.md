# Vahid anatomik yerimə dövrəsi

Bu mərhələ bir canonical 3D neytral skeletdən 8 dövr kadrını və 8 istiqaməti hesablayır. Art ayrıca native rəssamlıq qatıdır.

- 14 anatomik link uzunluğu dəyişmir. Yerə bağlı `root→hips` idarəetmə linki ombanın enib-qalxması üçün istisnadır. 16 oynaq və fiziki sol/sağ ID-lər qorunur.
- Dirsək və çiyin ətrafında faktiki vektor fırlanması qolun yerindən ayrılmasını önləyir. Diz iki sabit uzunluqlu linklə, önə qatlanan həndəsi həll ilə hesablanır.
- 0 və 4-cü kadrlar ikiqat dayaq; 2 və 6 keçid; swing pəncəsi yerdən qalxır, dayaq pəncəsi eyni dünya nöqtəsindədir.
- Bədən aşağı/yuxarı 0,12–0,60 vahid hərəkət edir. Başın üz istiqaməti və nisbi həndəsəsi dəyişmir.
- Addım 5 vahid, tam dövr 10 vahid və 800ms. Dünya sürəti 12,5 vahid/s-dir, amma 30° ortoqrafik kamera səbəbindən **ekran** sürəti yan istiqamətdə 12,5, yuxarı/aşağı 6,25, diaqonalda təqribən 9,88 px/s-dir. Oyunun hərəkət vektoru uyğun olmalıdır.
- Fasiləsiz proyeksiya olunmuş dayaq nöqtəsinin sürüşməsi riyazi dəqiqlikdə sıfırdır (maksimal ardıcıl fərq ~4×10⁻¹⁵ px). Təkcə yuvarlaqlaşdırılmış native markerlərdə isə maksimum ardıcıl sürüşmə 1,0453 px-dir. Bu ölçü çəkmənin faktiki piksel siluetinin sürüşməməsini sübut etmir.

## Fayllar

`walk-proof.json` — bütün 8 3D poza, fiziki oynaqlar, proyeksiya, görünən üz markerləri, dünyadakı dayaq və loop sərhədi.

`canonical-walk-markers.spriteforge` — 64 actual marker pozası; mövcud `skeleton.pose` API-si ilə 1024 native oynaq nöqtəsi həll edilib. Neytral kadr qorunub. Yenidən açma zamanı nöqtələr və PNG hash-ləri eynidir. Art keyfiyyəti iddiası deyil.

`canonical-walk-markers.png` — 1× ölçüdə marker sheet; sıra istiqamətləri `down, down-right, right, up-right, up, up-left, left, down-left`, sütunlar ardıcıl səkkiz fazadır.

`marker-proof.json` — həqiqi SpriteForge pozalarının həlli, hash-lər, kvantlaşma ölçüləri.

## Təkrar yoxlama

`node --test sample/character-dimensional-walk-pro/motion/check.mjs` — 6/6 test.

`node sample/character-dimensional-walk-pro/motion/replay.mjs` — 64 actual marker poza və portativ layihə sübutu.

Mənbə canonical rig dəyişdirilməyib. Yekun art, istifadəçinin vizual qəbulu, Godot/Phaser playback və görünən çəkmənin real dayağı ayrıca tələb olunur.
