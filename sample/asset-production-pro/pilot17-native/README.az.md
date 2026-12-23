# Native material brush pilot
İki yeni obyekt və iki ayrıca şəffaf stamp SpriteForge SDK-dən, boş kətandan çəkilib. Nə import, nə AI şəkli, nə də preset generator. Material fırçası konkret base rənglərə və native seçim sahəsinə tətbiq edilir.

- Daş yol nişanı (48×56): dörd fırça nöqtəsi, 29 dəyişən piksel; ox/üst qat qorunur. Native 7.2→7.5 subyektiv; daha təbii kiçik daş qrupları.
- Parça çadır (64×56): üç fırça nöqtəsi, 21 dəyişən piksel; giriş/iplər/kənar qorunur. 7.2→7.2; xırda toxuma görünür, lakin boz yan səthin material oxunuşu hələ zəifdir.
- Hər iki stamp ayrıca 13×11 şəffaf qatdır, 26/18 qeyri-şəffaf piksel. Yalnız 1px native rəng kopyalanır, resize yoxdur.
- Dəyişən RGBA mask, source palette və alpha sabitliyi müstəqil təsdiqlənib. Preview read-only, ayrı source eyni, Undo/Redo, project reopen exact. Bədii bal texniki nəticə deyil, 8.5 iddiası yoxdur.

Reproduksiya: əvvəl draw-native-material-studies.js ilə blank layihəni yaradın, sonra material-brush API olan checkout-da apply-native-material-studies.js. Hər ikisinin output directory arqumenti eyni olmalıdır.
