# Native sağ görünüş: suvarma — Water

32×32 kanvasda səkkiz istiqamətli stilizə personajın həqiqi sağ görünüşündən ayrıca redaktə olunan 8 kadr. Əvvəl qəbul edilən ön suvarma ilə eyni 1210ms fazalar, palitra və canonical pour hadisəsi; kompozit şəkil güzgülənməyib və əvvəlki 9 kadr dəyişməyib.

- Native sağ proyeksiya, near anatomik sağ əl, far anatomik sol əl. Qabın yan görünüşündə ayrıca çəkilmiş bir qədər dar tutacaq, metal tankın işıqlı üst və tünd yan tonları; lülə personajın qabağına, sağa baxır.
- Qab üç native siluetlə (nominal mərhələ 0/30/55) ayrı Watering can layıdır. Eyni ovuc pivotunun ölçülmüş lülə istiqamətləri 7.125°, 20.556°, 48.814°. Tam rasteri çevirmə və miqyaslama yoxdur.
- Su yalnız 3 pour kadrında görünür (8, 7, 6 native görünən su pikseli), ayrıca Water drops FX layında. İlk suvarma kadrı canonical pour hadisəsidir. Su görünən lülənin ucundan aşağı başlayır; aralı damcılar məqsədli FX-dir.
- 8/8 həqiqi görünən ovuc-qab əlaqəsi. Dörd IK zənciri, hər iki izolə çəkmə rasteri və dörd dayaq/ankle yoxlamasında mövqelər sabitdir. Maksimum qol/ayaq seqment uzunluğu fərqi 2.22e−15 px, IK kontakt xətası 1.78e−15 px.
- Qab, bədən və qabla bədən kompoziti hər kadrda dörd-yönlü bağlıdır. Native primitiv xarici pikseli 0, minimum kanvas sərhəd boşluğu 1 px, qismən alpha 0.
- Əvvəlki 8 istiqamətli mənbə obyektləri struktur üzrə tam eynidir, əvvəlki 9 kadr kompoziti pixel üzrə eyni, ilk və son yeni hazır kadr eynidir. Avtomatik universal animasiya/retarget deyil.
- Vizual qiymətim **7.8/10**: sağ siluetdə qabın tutacağı/spout və su istiqaməti oxunur. Uzaq ayaq və qol perspektivə görə örtülə bilir; 32px məhdudiyyəti və qısa torso hərəkəti qalır. Ön görünüşdə olduğu kimi, oyundaxili torpaq dəyişməsi və suvarma düyməsi deyil.

```sh
node sample/character-native-field-pro/water-right/replay.mjs
node sample/character-native-field-pro/water-right/independent-check.mjs
python sample/character-native-field-pro/water-right/presentation.py
```

water.spriteforge redaktə olunan layihə, proof.json və independent-proof.json həqiqi kontakt/rastr sübutu, 1×/4× GIF və PNG, skelet diaqnostika lövhəsi.

Actual Godot 3 concurrent AnimatedSprite2D klip/17 kadr və Phaser 3 klip/17 kadr uğurludur. 306 native lay renderi portable yenidən açılma ilə dəqiqdir, atlas və animasiya JSON-u hər iki mühərrikdə eynidir. runtime/ sübutları.
