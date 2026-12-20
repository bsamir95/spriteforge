# Caspian Fish Market · Atlas Style pilotu

Bu paket bir oyun səhnəsində Atlas Style-ın nə etdiyini göstərir. PNG yalnız baxış üçündür; SpriteForge və Godot layihələri redaktə oluna bilir.

## SpriteForge-da aç

1. ZIP-i çıxart və SpriteForge-da **Project → Open editable project** ilə `Caspian-Market.spriteforge` faylını aç.
2. **Environment → Scene Editor → Open saved scene** yoluyla **Caspian Fish Market** səhnəsini aç.
3. **Compare linked styles on map** seç. Xəritə böyüdülmür, müqayisədə bütün baxışlar 1× ölçüdədir.
4. **Sea-glass Market Counter** və ya **Fishers’ Buoy Rack** obyektini açıb qatları və konturu redaktə et. Eyni kontur dəyişiklikləri beş görünüşdə əks olunur. **Project → Project style recipes** vasitəsilə `sea-glass-recipe.json` başqa layihəyə tətbiq edilə bilər.

## Godot-da aç

`Caspian-Market-Godot.zip` faylını ayrıca çıxart. Godot 4.8 Project Manager-də `project.godot` faylını import et və **Run Project (F5)** seç. Ox düymələri ilə daş meydandan taxta körpüyə keç. Xəritə yerli **TileMapLayer**-dir; prop, toqquşma sərhədi və personaj ayrı qalır.

## Nəyi gözləməməli

Beş görünüş yalnız əl ilə konturları qurulmuş iki obyektə aiddir. Raster fon, evlər, ağaclar və personaj avtomatik yenidən çəkilmir; bu, sərbəst PNG-ni üsluba çevirən alət deyil. Səhnə üçün seçilmiş görünüş dəniz-yaşıl örtüklü gündüz variantıdır. Neon və qalan görünüşlər imkan müqayisəsidir, ayrıca hazır oyun paketi deyil. Personajın Idle və Walk klipləri var, hər istiqamət ayrıca çəkilməyib.
