# Ölçülü anatomik skelet — texniki pilot

Məqsəd: yeni görünüşü ayrıca çəkib fərqli skelet düzəltmək deyil; fiziki sol/sağ oynaqları saxlayan vahid ölçülü bədəni kameraya proyeksiya etməkdir.

- `canonical-rig.json`: 16 fiziki oynaq, sabit uzunluqlu 3D neytral skelet, 30° kamera yüksəlişi, 32×32 kanvas, [16,29] yer dayaq nöqtəsi, üz və pəncə markerləri.
- `canonical-rig.mjs`: istənilən bucaqda ortoqrafik proyeksiya; yaxın/uzaq görünüş adları fiziki sol/sağ identifikatorlarından ayrıca hesablanır. `near`/ `far` bədənin dəyişməz adı deyil.
- `canonical-neutral.spriteforge`: mövcud `profile-rig.mjs`, `skeleton.add_bone` və `skeleton.bind_layer` vasitəsilə səkkiz redaktə oluna bilən marker rig-i. Mövcud API tam ədədi rest offset tələb edir, ona görə mütləq koordinatlar bir dəfə native pikselə yuvarlaqlaşdırılır.
- `canonical-elbow-pose.spriteforge`: neytral kadrı qoruyaraq eyni fiziki sol əli dirsək ətrafında 45° qatlama nümunəsi; səkkiz proyeksiya mövcud `skeleton.pose` vasitəsilə real həll olunur. 3D uzunluq dəyişmir; 2D proyeksiya uzunluğu dəyişə bildiyi üçün oynağın yerli yerdəyişməsi ayrıca hesablanır.
- `source-overlay-4x.png`: B artının əvvəlki skeletə nisbətən yeni proyeksiya ilə niyə eyni olmadığı üçün diaqnostika. Üst sıra mövcud art, alt sıra texniki marker müqayisəsi. B faylı və PNG-ləri dəyişdirilməyib.
- `rig-1x.png` doğma 1× ölçüdə marker sübutudur; 4× fayl yalnız yoxlama məqsədli nearest-neighbor görünüşüdür.

Fiziki üz markerləri kameraya doğru dönür; ön diaqonalda iki göz mümkündür, yandan tək göz və burun konturu, arxada isə göz/burun markerləri yoxdur. Bu, üzün faktiki piksel-art renderi və ya bütün görünüşlər üçün dəqiq öz-özünə örtüşmə simulyasiyası deyil.

## Təkrar yoxlama

`node sample/character-dimensional-rig-pro/replay.mjs`

`node --test sample/character-dimensional-rig-pro/check.mjs`

6/6 test; səkkiz doğma rig, 128 neutral oynaq mövqeyi; 45° və 1° bucaq qonşuluğu, sabit 3D uzunluqlar, fiziki güzgü simmetriyası, marker görünürlüğü, 2D native kvantlaşdırma, portativ yenidən açma və tək fiziki qol hərəkəti yoxlanıb.

B-də əvvəl mövcud olan görünüş-etiketli oynaq koordinatlarından yeni proyeksiyaya orta fərq 2,904 px, hər görünüşdə iki tərəfin tam yerdəyişməsinə icazə verilən ən yaxın həndəsi uyğunluqda 1,836 px. Bu fərq avtomatik olaraq düzəliş deyil: artın faktiki oynaqlara uyğun yenidən müəllifləşdirilməsi və örtüşmə qaydaları növbəti ayrıca mərhələdir. Mövcud B üzərində avtomatik rebind edilməyib, yerimə və digər oyun animasiyaları hələ qəbul olunmayıb.
