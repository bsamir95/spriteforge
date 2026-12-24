# Arxa-sol diaqonal yüklə daşıma

Qutu götürmə və yerə qoyma pilotunun dəyişməz dublikatına real 4 kadrılı dayanaraq daşıma (`carry-idle`, 2 fərqli native kompozit) və 8 kadrılı yavaş yerimə (`carry-walk`, 8 fərqli native kompozit) klipləri əlavə olunub. İlk daşıma-idle kadrı məhz əvvəlki götürmənin son beldə saxlama kadrı ilə RGBA səviyyəsində eynidir. 9×8 native qutu layı, əvvəlki istiqamət, 2 əl və 2 ayaq IK zəncirləri saxlanıb. Hər iki əl həqiqi qutuya nisbətən eyni hədəflərə bağlanır; uzaq əl kamera örtülməsi ilə gizlənir, yaxın əl bütün kadrlarda görünür. Yalnız qutunun hündürlüyü pelvisin 1 px yüklü hərəkətinə uyğun dəyişir.

## Texniki qəbul

- Asset `f970feaa-791`; SHA256 `bbbe04bfd9ae11efb6df7173878bf5cceed7536756ea6498d5574d9ef0388b4d`. Əsl götürmə masterı və onun 21 kadrı dəyişməyib.
- 33 ümumi kadr, 6 klip, 561 actual native layer renderi; portable reopen və generic engine atlas parity.
- Faktiki Godot AnimatedSprite2D və Phaser Chromium generik playback: hərəsində 6 klip, 33 kadr keçdi.
- 24/24 izolə əl–qutu təması, 12/12 yaxın görünən əl təması, uzaq 0/12 örtülü; bütün 12 kadrda qutu silueti aydındır.
- 4 IK zəncirinin maksimum qalıq xətası 3.972×10⁻¹⁵, maksimum proyeksiya uzunluq fərqi 2.22×10⁻¹⁵.
- 8 px cycle məsafəsi (4 px addım), 8×125 ms = 1000 ms. Fiziki koordinatda 8 px/s, diaqonal ekran proyeksiyasında x≈−5.657 px/s, y≈−2.828 px/s. Yerdəki davamlı fiziki dayaq sürüşməsi maksimum 3.972×10⁻¹⁵. 10 yoxlanılan markerin 8-i görünür, 2-si örtülüb və raster sürüşməsi naməlumdur. Görünən marker quantization fərqi yaxın ayaq 0.710 px, uzaq ayaq 0.918 px; hər ikisi 1 pikseldən aşağıdır.
- Qəbul edilən bütün kadrlarda opaque/transparent native alpha, komponent bağlılığı və 1 px canvas margin qorunub.
- `replay.mjs`, `independent-check.mjs`, `presentation.py`, `proof.json`, GIF və sheet metadata ilə yenidən sınaq mümkündür.

## Məhdudiyyət

Səkkiz istiqamətli ümumi action masterı, digər diaqonal qutu proyeksiyasının vahid 3D primitivlə eyniliyi və oyun zamanı scene entity pickup/drop bu mərhələyə daxil deyil. Bu, real native editable kliplərin render və generic playback sübutudur, gameplay fiziki qarşılıqlı əlaqəsi deyil. Şəxsi vizual qiymətləndirməm: 7.8/10. Qutunun sabit proyeksiyası yaxşı oxunur, lakin yavaş diaqonal addımlarda təbii perspektiv örtülməsi ayaq/pəncə siluetinin qismən birləşməsinə səbəb olur.
