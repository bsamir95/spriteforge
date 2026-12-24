# Native bel — sol baxış

Məqsəd işlək ön və sağ bel animasiyalarına həqiqi sol istiqamət əlavə etməkdir; bütün sprite-i güzgüləmək deyil. Mənbə styled-walk.spriteforge faylındakı ayrıca sol görünüşdür. Sol fiziki əl ön IK zənciri, sağ əl arxa zəncir, mövcud sol dayaq və zəncir istiqaməti qorunur. Belin native shaft/blade rasteri eyni sərt lokal həndəsədən yeni sol bucaq üçün hesablanır; işıq klasteri ekranın sol işığına uyğun çəkilib. Baş, göz, saç və bədən sol baxışın yerli rendererindən və həmin kadrın həlli ilə yaranır.

7 yeni bir dəfəlik kadr: hazır, qaldırma, endirmə, torpağa təmas, qaldırma, bərpa, hazır. dig_ground yalnız faktiki görünən başlıq–torpaq təmas kadrında (klip indeksi 3, native asset indeksi 12). Torpaq layının aşağı görünən üç pikseli [2,31] [3,31] [4,31], anchor [16,28]-ə nəzərən [-14,3] [-13,3] [-12,3]. Y31 bir piksellik niyyətli torpaq işarəsidir; native raster kənarından daşma yoxdur. Gardening spade və Soil contact cue ayrı, redaktə olunan laylar. Bu donor dünya xəritəsində özbaşına torpaq redaktəsi etmir.

İlk vizual iterasiyada üst əl üzlə çox yaxın görünürdü. İkinci iterasiyada sol tərəfdə alət sapının üst tutuşu aşağı və irəli aparılıb, əyilmə fazasının baş mövqeyi də nizamlanıb. Üçüncü iterasiyada üst ovuc ayrıca daha dar native tutuş silueti və üzə baxan tünd kənarla yenidən çəkilib. Bədən/avadanlıq və işıq sol native istiqamətdən qurulub.

Müstəqil texniki nəticələr: 102 orijinal asset metadata-sı, 9 əvvəlki kompozit, 144 əvvəlki ayrı lay renderi eynidir. 14/14 görünən ovuc–alət kontaktı, 1 görünən blade–soil kontaktı, sabit ayaq IK və izolə çəkmə maskaları, 7.5 px sərt tutuş məsafəsi, kəsilmə və yarı-şəffaflıq yoxdur. Maksimum IK xətası 3.67×10⁻¹⁵. Portativ 18 lay × 16 kadr = 288 ayrı render eynidir. Godot və Phaser atlas/timing/event eyni; faktiki 3 klip/16 kadr (Idle, Walk, Dig), sol dig_ground kadrı 276/276 opaque framebuffer pikseli eynidir.

dig.spriteforge: SHA-256 601eb292cca70253fc5b2b1d647dd2df63610a55ca48108ca3ada1abe14f532f. Aktivi 3bbe7036-6d8. Vizual qəbul ayrıca qeyd olunur; texniki doğruluq premium bədii keyfiyyət iddiası deyil.

Təkrar icra:

    node sample/character-native-field-pro/dig-left/replay.mjs
    node sample/character-native-field-pro/dig-left/independent-check.mjs
    python sample/character-native-field-pro/dig-left/presentation.py
    # replay generasiya olunan yeni ID-ni proof.json-dan götürür
    node sample/character-native-action-pro/qa/check-single-master.mjs sample/character-native-field-pro/dig-left/dig.spriteforge 3bbe7036-6d8 sample/character-native-field-pro/dig-left/runtime
    bash sample/character-native-interaction-pro/runtime/run-godot.sh sample/character-native-field-pro/dig-left/runtime/godot.zip sample/character-native-field-pro/dig-left/runtime
    node sample/character-native-interaction-pro/runtime/run-phaser.mjs sample/character-native-field-pro/dig-left/runtime/phaser.zip sample/character-native-field-pro/dig-left/runtime
