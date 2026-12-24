# Native ön görünüş: suvarma — Water

32×32 kanvasda mövcud səkkiz istiqamətli stilizə personajın ön görünüşü üzərində ayrı, redaktə olunan 8 kadr. 1:1 native piksel alətləri və mənbə varisliyi. Orijinal 8 istiqamət obyektləri struktur olaraq eyni və əvvəlki 9 kadrın kompozitləri piksel üzrə eyni qalıb.

- Su qabı ayrıca Watering can layıdır; üç native forma eyni ovuc pivotu ətrafında idarə edilir. Forma 0/30/55 nominal mərhələlər üzrə əllə müəllifləşdirilib, ölçülmüş lülə istiqamətləri 7.125°, 20.556°, 48.814°. Qabı pozan raster fırlatma və ya miqyaslama tətbiq edilməyib.
- Water drops ayrıca məqsədli FX layıdır. Axın yalnız 3 suvarma kadrında görünür (8, 7 və 6 native görünən su pikseli). İlk suvarma kadrı canonical **pour** hadisəsidir; başqa kadrda hadisə təkrarlanmır. Su lülənin görünən çıxışından aşağı başlayır. Damcıların aralı olması FX-dir, bədən qırılması deyil.
- 8/8 real görünən ovuc-qab əlaqəsi; 4 IK zənciri; hər iki çəkmənin izolə piksel rasteri və dayaq nöqtələri sabitdir. Qol və ayaq hissəsi uzunluğunda maksimum 2.22e−15 px fərq; IK kontakt maksimum 1.78e−15 px.
- Qab, bədən və qabla bədən kompoziti bütün kadrlarda 4-yönlü əlaqəli formadır. Native primitivlərdən kanvas xaricinə çıxan nümunə 0, ən kiçik kənar boşluğu 2 px. Qismən alfa pikselləri yoxdur.
- water animasiyası qeyri-dövrü 1210ms, əvvəl və son hazır kadrı eyni. PNG/JSON ixracında animasiya sırası, müddəti, anchor və pour hadisəsi dəqiq uyğun gəlir. Layihə yenidən açıldıqda native kompozitlər eynidir.
- Vizual qiymət **7.8/10**. Metal qabın əyilməsi, lülənin forması və damcı axını oxunaqlıdır. Digər istiqamətlərdə qabın forması, görünüşü və su perspektivi ayrıca müəllifləşdirilməlidir. Oyundaxili suvarma, torpaq vəziyyəti dəyişməsi və ya tam avtomatik animasiya iddiası deyil.

```sh
node sample/character-native-field-pro/water-front/replay.mjs
node sample/character-native-field-pro/water-front/independent-check.mjs
python sample/character-native-field-pro/water-front/presentation.py
```

water.spriteforge redaktə olunan layihədir; proof.json və independent-proof.json native IK/render/metadata sübutudur. 1×/4× PNG/GIF və diaqnostika lövhələri əlavədir.

Actual Godot 3 concurrent AnimatedSprite2D klip/17 kadr və Phaser 3 klip/17 kadr uğurludur. 306 native lay renderi portable yenidən açılma ilə dəqiqdir; hər iki mühərrikin atlas və animasiya JSON-u eynidir. runtime/ qovluğunda mühərrik sübutları, paketi və nəticə jurnalları var.
