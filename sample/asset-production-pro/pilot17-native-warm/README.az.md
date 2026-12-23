# Son məhdud düzəliş
Əvvəlki boz yan səth daş kimi görünürdü. Çadırda həmin səth əl ilə native isti kətan tonuna çevrilib və dam tirindən aşağı ətəyə uzanan bir geniş qırış səthi çəkilib. Sonra əvvəlki dəyişməz stamp resepti tətbiq edilib.

Native qiymət 7.2→7.5, bu artım **manual forma/ton** düzəlişindəndir; fırçanın özü əlavə vizual bal yaratmayıb. 21 fırça pikseli dəyişib; əvvəlki variant saxlanılıb. Daş dəyişməz 29 piksel.

Hər iki assetdə mask preview→save→clear selection→activate real API ardıcıllığı icra edilib. Daş 390, çadır 225 seçilmiş piksel; hər dəyişən piksel mask daxilindədir (müstəqil RGBA müqayisəsi), brush source dəyişməyib, Undo/Redo və project reopen dəqiq. Bu mask koordinat qaydasıdır, avtomatik material semantikası deyil.

Reproduksiya: draw-native-material-studies.js output-dir --warm-side, sonra apply-native-material-named-masks.js eyni output-dir.
